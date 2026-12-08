import * as THREE from 'three';

export const MAX_RIPPLE_IMPULSES = 24;

/**
 * Pure reference damped wave step for analytical assertions & CPU fallback verification.
 * Mirrors the GPU ping-pong shader math without allocations.
 */
export function computeWaveStep(hCenter, hPrev, hLeft, hRight, hUp, hDown, c2 = 0.18, damping = 0.986, impulse = 0) {
  const safeC2 = Math.min(0.24, Math.max(0.01, c2));
  const safeDamp = Math.min(0.999, Math.max(0.85, damping));
  const lap = 0.25 * (hLeft + hRight + hUp + hDown) - hCenter;
  const vel = (hCenter - hPrev) * safeDamp;
  const next = hCenter + vel + safeC2 * lap + impulse;
  return Math.max(-0.85, Math.min(0.85, next));
}

/**
 * GPU Ping-Pong Heightfield Water Ripple Simulation (`src/render/water/rippleSimulation.js`).
 *
 * Uses separated read (`rt[readIdx]`) and write (`rt[writeIdx]`) offscreen render targets:
 *   R = current wave displacement height (-0.85..+0.85 m scaled)
 *   G = previous wave displacement height (for Verlet velocity)
 *   B = advecting/decaying plunge & wake foam intensity (0..1)
 *   A = wave slope magnitude / energy
 *
 * Bounded domain `(centerX, centerZ, spanMeters)` follows the active pond/basin, clamps `dt`,
 * runs up to 2 fixed substeps at CFL-safe Courant coefficient, absorbs reflections at domain edges,
 * queues real impulses (horse hooves, footsteps, splashes, waterfall churn, projectiles, rain),
 * and cleanly degrades to analytical wave rings when `gridSize === 0` or WebGL is absent.
 */
export class GpuRippleSimulation {
  constructor(renderer, {
    centerX = 0,
    centerZ = -15.5,
    span = 22.0,
    gridSize = 128,
    waveSpeed = 0.19,
    damping = 0.985,
    foamDecay = 0.986,
  } = {}) {
    this.renderer = renderer ?? null;
    this.centerX = centerX;
    this.centerZ = centerZ;
    this.span = span;
    this.gridSize = gridSize;
    this.waveSpeed = waveSpeed;
    this.damping = damping;
    this.foamDecay = foamDecay;

    this.enabled = !!renderer && gridSize > 0;
    this.fallbackMode = false;
    this.activeImpulses = 0;
    this.lastStepMs = 0;
    this.totalSteps = 0;
    this._readIdx = 0;
    this._accum = 0;
    this._fixedDt = 1 / 60;
    this._impQueue = [];
    for (let i = 0; i < MAX_RIPPLE_IMPULSES; i++) {
      this._impQueue.push({ u: 0.5, v: 0.5, str: 0, rad: 0.04, vx: 0, vz: 0, foam: 0 });
    }

    // Shared domain bounds vector (centerX, centerZ, span, gridSize) for water materials
    this.bounds = new THREE.Vector4(centerX, centerZ, span, Math.max(1, gridSize));
    this.tOut = { value: null };
    this.isFloatEncoded = true;
    this._rts = null;
    this._scene = null;
    this._cam = null;
    this._quad = null;
    this._stepMat = null;
    this._clearMat = null;

    if (this.enabled) this._initGpu(gridSize);
  }

  _initGpu(size) {
    const r = this.renderer;
    const canHalf = !!(r.extensions?.has?.('EXT_color_buffer_half_float') || r.extensions?.has?.('EXT_color_buffer_float'));
    // Note: UnsignedByte pack works even in software/head-limited drivers where half-float RT cannot bind
    this.isFloatEncoded = canHalf;
    const type = canHalf ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const filter = THREE.LinearFilter;
    const mk = () => new THREE.WebGLRenderTarget(size, size, {
      type,
      format: THREE.RGBAFormat,
      minFilter: filter,
      magFilter: filter,
      depthBuffer: false,
      stencilBuffer: false,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    });
    this._rts = [mk(), mk()];

    const impPos = Array.from({ length: MAX_RIPPLE_IMPULSES }, () => new THREE.Vector4());
    const impVel = Array.from({ length: MAX_RIPPLE_IMPULSES }, () => new THREE.Vector4());

    this._stepMat = new THREE.ShaderMaterial({
      uniforms: {
        tPrev: { value: this._rts[0].texture },
        uTexel: { value: new THREE.Vector2(1 / size, 1 / size) },
        uWaveC2: { value: Math.min(0.23, Math.max(0.02, this.waveSpeed)) },
        uDamping: { value: Math.min(0.998, Math.max(0.88, this.damping)) },
        uFoamDecay: { value: Math.min(0.998, Math.max(0.85, this.foamDecay)) },
        uFloatEnc: { value: canHalf ? 1.0 : 0.0 },
        uImpCount: { value: 0 },
        uImpPos: { value: impPos },
        uImpVel: { value: impVel },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        #define MAX_IMP ${MAX_RIPPLE_IMPULSES}
        uniform sampler2D tPrev;
        uniform vec2 uTexel;
        uniform float uWaveC2;
        uniform float uDamping;
        uniform float uFoamDecay;
        uniform float uFloatEnc;
        uniform int uImpCount;
        uniform vec4 uImpPos[MAX_IMP]; // xy = uv, z = strength, w = radiusUv
        uniform vec4 uImpVel[MAX_IMP]; // xy = dirXZ, z = foamGain, w = unused
        varying vec2 vUv;

        vec2 decodeH(vec4 tex) {
          if (uFloatEnc > 0.5) return tex.rg;
          return (tex.rg - 0.5) * 1.7;
        }
        vec4 encodeOut(float hNow, float hPrev, float foam, float energy) {
          if (uFloatEnc > 0.5) return vec4(hNow, hPrev, foam, energy);
          return vec4(clamp(hNow / 1.7 + 0.5, 0.0, 1.0), clamp(hPrev / 1.7 + 0.5, 0.0, 1.0), clamp(foam, 0.0, 1.0), clamp(energy, 0.0, 1.0));
        }

        void main() {
          vec4 c = texture2D(tPrev, vUv);
          vec2 hC = decodeH(c);
          float h0 = hC.x;
          float hPrev = hC.y;

          vec4 nL = texture2D(tPrev, vUv - vec2(uTexel.x, 0.0));
          vec4 nR = texture2D(tPrev, vUv + vec2(uTexel.x, 0.0));
          vec4 nD = texture2D(tPrev, vUv - vec2(0.0, uTexel.y));
          vec4 nU = texture2D(tPrev, vUv + vec2(0.0, uTexel.y));

          float hL = decodeH(nL).x;
          float hR = decodeH(nR).x;
          float hD = decodeH(nD).x;
          float hU = decodeH(nU).x;

          float lap = 0.25 * (hL + hR + hD + hU) - h0;
          float vel = (h0 - hPrev) * uDamping;
          float nextH = h0 + vel + uWaveC2 * lap;

          // Diffuse & decay surface churn foam smoothly outward
          float avgFoam = 0.25 * (nL.b + nR.b + nD.b + nU.b);
          float nextFoam = mix(c.b, avgFoam, 0.14) * uFoamDecay;

          for (int i = 0; i < MAX_IMP; i++) {
            if (i >= uImpCount) break;
            vec4 ip = uImpPos[i];
            vec4 iv = uImpVel[i];
            vec2 d = vUv - ip.xy;
            float dist = length(d);
            float rad = max(ip.w, 0.006);
            if (dist < rad * 2.5) {
              float g = exp(-(dist * dist) / (rad * rad));
              // Directional velocity push sculpts asymmetric wake trough ahead/crest behind
              float wakeBias = 1.0;
              if (length(iv.xy) > 0.01) {
                float ahead = dot(d / max(dist, 1e-4), normalize(iv.xy));
                wakeBias = mix(0.65, 1.45, ahead * 0.5 + 0.5);
              }
              nextH += ip.z * g * wakeBias;
              nextFoam = clamp(nextFoam + iv.z * g, 0.0, 1.0);
            }
          }

          // Sponge damping near domain rectangle boundary so waves absorb cleanly without reflection artifacts
          vec2 edge = abs(vUv - 0.5);
          float sponge = 1.0 - smoothstep(0.41, 0.495, max(edge.x, edge.y));
          nextH = clamp(nextH * sponge, -0.82, 0.82);
          float energy = clamp(abs(nextH - h0) * 8.0 + abs(lap) * 5.0, 0.0, 1.0);
          gl_FragColor = encodeOut(nextH, h0 * sponge, clamp(nextFoam * sponge, 0.0, 1.0), energy);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this._clearMat = new THREE.ShaderMaterial({
      uniforms: { uFloatEnc: { value: canHalf ? 1.0 : 0.0 } },
      vertexShader: /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uFloatEnc;
        void main() {
          gl_FragColor = uFloatEnc > 0.5 ? vec4(0.0, 0.0, 0.0, 0.0) : vec4(0.5, 0.5, 0.0, 0.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this._quad = new THREE.Mesh(geo, this._stepMat);
    this._quad.frustumCulled = false;
    this._scene = new THREE.Scene();
    this._scene.add(this._quad);
    this._cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.reset();
  }

  get texture() {
    return this._rts ? this._rts[this._readIdx].texture : null;
  }

  setDomain(centerX, centerZ, span) {
    this.centerX = centerX;
    this.centerZ = centerZ;
    this.span = span;
    this.bounds.set(centerX, centerZ, span, Math.max(1, this.gridSize));
  }

  setParams({ waveSpeed, damping, foamDecay } = {}) {
    if (Number.isFinite(waveSpeed)) this.waveSpeed = Math.min(0.23, Math.max(0.02, waveSpeed));
    if (Number.isFinite(damping)) this.damping = Math.min(0.998, Math.max(0.88, damping));
    if (Number.isFinite(foamDecay)) this.foamDecay = Math.min(0.998, Math.max(0.85, foamDecay));
    if (this._stepMat) {
      this._stepMat.uniforms.uWaveC2.value = this.waveSpeed;
      this._stepMat.uniforms.uDamping.value = this.damping;
      this._stepMat.uniforms.uFoamDecay.value = this.foamDecay;
    }
  }

  resize(gridSize) {
    const next = gridSize | 0;
    if (next <= 0) {
      this.enabled = false;
      this.fallbackMode = true;
      this.bounds.w = 1;
      return;
    }
    this.gridSize = next;
    this.bounds.w = next;
    if (!this.renderer) return;
    if (!this._rts) {
      this.enabled = true;
      this.fallbackMode = false;
      this._initGpu(next);
      return;
    }
    this.enabled = true;
    this.fallbackMode = false;
    if (this._rts[0].width !== next || this._rts[0].height !== next) {
      this._rts[0].setSize(next, next);
      this._rts[1].setSize(next, next);
      this._stepMat.uniforms.uTexel.value.set(1 / next, 1 / next);
      this.reset();
    }
  }

  worldToUv(wx, wz) {
    const half = this.span * 0.5;
    return [
      (wx - this.centerX + half) / this.span,
      (wz - this.centerZ + half) / this.span,
    ];
  }

  /**
   * Queue an interactive ripple disturbance in world XZ coordinates.
   */
  emitImpulse(wx, wz, strength = -0.18, radiusMeters = 0.55, foamGain = 0.14, dirX = 0, dirZ = 0) {
    if (this.activeImpulses >= MAX_RIPPLE_IMPULSES) return false;
    const [u, v] = this.worldToUv(wx, wz);
    if (u < 0.03 || u > 0.97 || v < 0.03 || v > 0.97) return false;
    const slot = this._impQueue[this.activeImpulses++];
    slot.u = u;
    slot.v = v;
    slot.str = Math.max(-0.45, Math.min(0.45, strength));
    slot.rad = Math.max(0.008, Math.min(0.18, radiusMeters / this.span));
    slot.vx = dirX;
    slot.vz = dirZ;
    slot.foam = Math.max(0, Math.min(0.8, foamGain));
    return true;
  }

  reset() {
    this.activeImpulses = 0;
    this._accum = 0;
    if (!this._rts || !this.renderer?.setRenderTarget) return;
    const r = this.renderer;
    const prevT = r.getRenderTarget?.() ?? null;
    const prevAuto = r.autoClear;
    try {
      this._quad.material = this._clearMat;
      r.autoClear = true;
      for (const rt of this._rts) {
        r.setRenderTarget(rt);
        r.clear();
        r.render(this._scene, this._cam);
      }
      this.tOut.value = this._rts[this._readIdx].texture;
    } catch {
      this.fallbackMode = true;
    } finally {
      this._quad.material = this._stepMat;
      r.autoClear = prevAuto;
      if (prevT !== undefined) r.setRenderTarget(prevT);
    }
  }

  /**
   * Advance heightfield simulation by `dt` seconds with clamped substeps & strict ping-pong isolation.
   */
  step(dt) {
    if (!this.enabled || !this._rts || !this.renderer?.setRenderTarget) {
      this.activeImpulses = 0;
      return false;
    }
    const safeDt = Math.min(0.05, Math.max(0, Number.isFinite(dt) ? dt : 0));
    if (safeDt <= 0 && this.activeImpulses === 0) return false;

    const r = this.renderer;
    const prevTarget = r.getRenderTarget?.() ?? null;
    const prevAuto = r.autoClear;
    const u = this._stepMat.uniforms;

    this._accum += safeDt;
    const maxSubsteps = 2;
    let substeps = 0;
    while (this._accum >= this._fixedDt * 0.5 && substeps < maxSubsteps) {
      this._accum = Math.max(0, this._accum - this._fixedDt);
      substeps++;
    }
    if (substeps === 0 && (this.activeImpulses > 0 || safeDt > 0)) substeps = 1;

    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    try {
      this._quad.material = this._stepMat;
      r.autoClear = false;
      for (let s = 0; s < substeps; s++) {
        const writeIdx = 1 - this._readIdx;
        const readRT = this._rts[this._readIdx];
        const writeRT = this._rts[writeIdx];
        u.tPrev.value = readRT.texture;
        // Inject queued impulses on the first substep of the frame cleanly
        const count = s === 0 ? this.activeImpulses : 0;
        u.uImpCount.value = count;
        for (let i = 0; i < count; i++) {
          const imp = this._impQueue[i];
          u.uImpPos.value[i].set(imp.u, imp.v, imp.str, imp.rad);
          u.uImpVel.value[i].set(imp.vx, imp.vz, imp.foam, 0);
        }
        r.setRenderTarget(writeRT);
        r.render(this._scene, this._cam);
        this._readIdx = writeIdx;
        this.totalSteps++;
      }
      this.tOut.value = this._rts[this._readIdx].texture;
      this.activeImpulses = 0;
      return true;
    } catch {
      this.fallbackMode = true;
      this.activeImpulses = 0;
      return false;
    } finally {
      if (t0) this.lastStepMs = performance.now() - t0;
      r.autoClear = prevAuto;
      if (prevTarget !== undefined) r.setRenderTarget(prevTarget);
    }
  }

  dispose() {
    this.activeImpulses = 0;
    this._rts?.[0]?.dispose?.();
    this._rts?.[1]?.dispose?.();
    this._rts = null;
    this._quad?.geometry?.dispose?.();
    this._stepMat?.dispose?.();
    this._clearMat?.dispose?.();
    this.tOut.value = null;
  }
}
