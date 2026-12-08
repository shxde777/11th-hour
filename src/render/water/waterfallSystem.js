import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gi } from '../glyphs.js';
import { COMMON_GLSL, LAYER_WATER, LAYER_WATER_REFL } from '../shaderLib.js';
import { FLAG } from '../materials.js';
import { TAU } from '../../core/math.js';
import { prep, carve, mul, STONE, buildBoulder, buildFlagstone } from '../../world/forest.js';
import { GpuRippleSimulation } from './rippleSimulation.js';
import { createReflectiveWaterMaterial } from './waterMaterial.js';
import { ensureWaterBus } from './waterInteraction.js';
import { resolveWaterPreset } from './planarReflection.js';
import { AsciiWeatherSky, AsciiRainSystem } from '../weather/asciiWeatherSky.js';

let wfSeed = 0x62a9d41f;
const wfrnd = () => (wfSeed = (Math.imul(wfSeed, 1664525) + 1013904223) >>> 0) / 4294967296;

// Weighted ASCII glyph pool matching close-up waterfall droplet inspection:
// lowercase 'o' strongly dominates falling drops (>55%), accented by O, °, ., ·, |
const DROP_WEIGHTED_CHARS = 'ooooooooooooooooooOOOO00°°°..··||';
const DROP_PURE_O_CHARS = 'ooooooooooooooooooooOOOO00°°°°°°';
const DROP_MIXED_CHARS = 'ooooooooooooOOOO00°°..··|||~';
const SPLASH_WEIGHTED_CHARS = 'oooooooooOOO°°°*··.';
const MIST_CHARS = '·.°~';

const GLYPH_POOL = Object.freeze({
  drop: [...DROP_WEIGHTED_CHARS].map((c) => gi(c)),
  pureO: [...DROP_PURE_O_CHARS].map((c) => gi(c)),
  classic: [...DROP_MIXED_CHARS].map((c) => gi(c)),
  splash: [...SPLASH_WEIGHTED_CHARS].map((c) => gi(c)),
  mist: [...MIST_CHARS].map((c) => gi(c)),
  tiny: [...'o°..··'].map((c) => gi(c)),
});

const GLYPH_COLORS = Object.freeze([
  [0.98, 1.00, 1.06], // aerated moonlit crest white
  [0.72, 0.88, 1.04], // cool ice blue
  [0.52, 0.72, 0.94], // mid slate-blue droplet
  [0.38, 0.54, 0.76], // outer misted blue-gray droplet
  [0.84, 0.92, 1.02], // crisp silver-white highlight
]);

const WFIELDS = 22;
// 0 x,1 y,2 z,3 vx,4 vy,5 vz,6 age,7 life,8 size,9 sizeEnd,
// 10 r,11 g,12 b,13 alpha,14 alphaEnd,15 glyphIdx,16 rot,17 drag,18 grav,19 stretch,20 seed,21 kind(0 fall,1 bounce,2 splash)

/**
 * GPU-Instanced World-Space ASCII Glyph Waterfall Particle System
 * (`src/render/water/waterfallSystem.js` -> `WaterAsciiGlyphSystem`).
 * Renders thousands of crisp camera-aligned falling ASCII droplets (`o O ° . · | ~`)
 * in a single instanced draw call (`fxScene`), with rock obstacle deflection + droplet shattering,
 * gravity acceleration, curl turbulence, pool impact splashes, and optional mirror-layer shimmer.
 */
export class WaterAsciiGlyphSystem {
  constructor(U, {
    max = 3600,
    gravity = -10.5,
    waterY = 0.05,
    obstacles = [],
    additive = false,
  } = {}) {
    this.max = max;
    this.gravity = gravity;
    this.waterY = waterY;
    this.obstacles = obstacles; // [{ x, y, z, r }]
    this.count = 0;
    this.data = new Float32Array(max * WFIELDS);
    this.activeBudgetScale = 1.0;
    this.densityScale = 1.0;
    this.speedScale = 1.0;
    this.turbulenceScale = 1.0;
    this.glyphSizeScale = 1.0;
    this.gravityScale = 1.0;
    this.splashDensityScale = 1.0;
    this.circularGlyphMode = 'balanced'; // 'balanced' | 'pure' | 'classic'
    this.lastImpactAccum = 0;
    this._impactSamples = [];

    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('uv', base.attributes.uv);

    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.iData = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.iColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this._rPos = { start: 0, count: 0 };
    this._rData = { start: 0, count: 0 };
    this._rColor = { start: 0, count: 0 };

    geo.setAttribute('iPos', this.iPos);
    geo.setAttribute('iData', this.iData);
    geo.setAttribute('iColor', this.iColor);
    geo.instanceCount = 0;
    this.geometry = geo;

    this.uniforms = {
      uGlyphAtlas: U.uGlyphAtlas,
      uCamRight: U.uCamRight,
      uCamUp: U.uCamUp,
      uDepth: { value: null },
      uRes: U.uResolution,
      uNear: { value: 1 },
      uFar: { value: 200 },
      uSoft: { value: 0.42 },
      uClipPlane: U.uClipPlane ?? { value: new THREE.Vector4(0, 1, 0, 1e6) },
    };

    const vert = /* glsl */ `
      attribute vec3 iPos;
      attribute vec4 iData;  // size, glyph, rot, stretch
      attribute vec4 iColor; // rgb, alpha
      uniform vec3 uCamRight;
      uniform vec3 uCamUp;
      varying vec2 vUv;
      varying vec4 vColor;
      varying float vGlyph;
      varying float vViewZ;
      varying vec3 vW;
      void main() {
        float c = cos(iData.z), s = sin(iData.z);
        vec2 p = position.xy * vec2(1.0, 1.0 + iData.w);
        p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
        vec3 wp = iPos + (uCamRight * p.x + uCamUp * p.y) * iData.x;
        vW = wp;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        vViewZ = -mv.z;
        gl_Position = projectionMatrix * mv;
        vUv = uv;
        vColor = iColor;
        vGlyph = iData.y;
      }
    `;

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: vert,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlyphAtlas;
        uniform sampler2D uDepth;
        uniform vec2 uRes;
        uniform float uNear;
        uniform float uFar;
        uniform float uSoft;
        varying vec2 vUv;
        varying vec4 vColor;
        varying float vGlyph;
        varying float vViewZ;
        float linearDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 1e-4);
        }
        void main() {
          vec2 uv = clamp(vUv, 0.04, 0.96);
          float col = mod(vGlyph, 16.0);
          float row = floor(vGlyph / 16.0);
          float m = texture2D(uGlyphAtlas, vec2((col + uv.x) / 16.0, (7.0 - row + uv.y) / 8.0)).a;
          if (m < 0.08) discard;
          float sceneZ = linearDepth(texture2D(uDepth, gl_FragCoord.xy / max(uRes, vec2(1.0))).r);
          // Depth cull occluded particles cleanly behind cliff rocks & rider while softening contacts
          if (vViewZ > sceneZ + 0.14) discard;
          float fade = clamp((sceneZ - vViewZ + 0.08) / max(uSoft, 0.08), 0.0, 1.0);
          float a = clamp(m * vColor.a * fade, 0.0, 1.0);
          if (a < 0.02) discard;
          gl_FragColor = vec4(vColor.rgb * a, a);
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'waterfallAsciiParticles';
    this.mesh.frustumCulled = false;

    // Optional mirror-layer mesh sharing exact instance buffers so HIGH/ULTRA planar reflections mirror falling 'o' droplets!
    this.reflMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uGlyphAtlas: U.uGlyphAtlas,
        uCamRight: U.uCamRight,
        uCamUp: U.uCamUp,
        uClipPlane: this.uniforms.uClipPlane,
      },
      vertexShader: vert,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlyphAtlas;
        uniform vec4 uClipPlane;
        varying vec2 vUv;
        varying vec4 vColor;
        varying float vGlyph;
        varying vec3 vW;
        void main() {
          if (dot(vec4(vW, 1.0), uClipPlane) < 0.0) discard;
          vec2 uv = clamp(vUv, 0.05, 0.95);
          float col = mod(vGlyph, 16.0);
          float row = floor(vGlyph / 16.0);
          float m = texture2D(uGlyphAtlas, vec2((col + uv.x) / 16.0, (7.0 - row + uv.y) / 8.0)).a;
          if (m < 0.22) discard;
          float a = m * vColor.a * 0.72;
          gl_FragColor = vec4(vColor.rgb * a, ${FLAG.NONE.toFixed(1)});
        }
      `,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.reflMesh = new THREE.Mesh(geo, this.reflMaterial);
    this.reflMesh.name = 'waterfallAsciiParticlesRefl';
    this.reflMesh.layers.set(LAYER_WATER_REFL);
    this.reflMesh.frustumCulled = false;
  }

  _capMax() {
    return Math.max(120, Math.min(this.max, Math.round(this.max * this.activeBudgetScale)));
  }

  spawnRaw(o) {
    if (this.count >= this._capMax()) return -1;
    const i = this.count++;
    const d = this.data;
    const k = i * WFIELDS;
    const c = o.color ?? GLYPH_COLORS[Math.floor(wfrnd() * GLYPH_COLORS.length)];
    d[k] = o.x; d[k + 1] = o.y; d[k + 2] = o.z;
    d[k + 3] = o.vx ?? 0; d[k + 4] = o.vy ?? 0; d[k + 5] = o.vz ?? 0;
    d[k + 6] = 0; d[k + 7] = Math.max(0.05, o.life ?? 1.2);
    d[k + 8] = o.size ?? 0.22; d[k + 9] = o.sizeEnd ?? (o.size ?? 0.22);
    d[k + 10] = c[0]; d[k + 11] = c[1]; d[k + 12] = c[2];
    d[k + 13] = o.alpha ?? 0.9; d[k + 14] = o.alphaEnd ?? 0;
    d[k + 15] = o.glyphIdx ?? GLYPH_POOL.drop[0];
    d[k + 16] = o.rot ?? 0;
    d[k + 17] = o.drag ?? 0.18;
    d[k + 18] = o.gravity ?? this.gravity;
    d[k + 19] = o.stretch ?? 0;
    d[k + 20] = wfrnd() * TAU;
    d[k + 21] = o.kind ?? 0;
    return i;
  }

  emitCascadeStream(lipX, lipY, lipZ, width, streamDirZ = 1, { count = 10, heightSpan = 0, lanes = 5 } = {}) {
    const scaled = Math.max(0, Math.round(count * this.densityScale * this.activeBudgetScale));
    const gPool = this.circularGlyphMode === 'pure'
      ? GLYPH_POOL.pureO
      : this.circularGlyphMode === 'classic'
        ? GLYPH_POOL.classic
        : GLYPH_POOL.drop;
    for (let i = 0; i < scaled; i++) {
      const u = wfrnd() - 0.5; // -0.5..0.5
      // Carve organic braided stream ribbons separated by dark rock channels so 'o' glyphs never blur into a solid white sheet
      const waveA = Math.sin(u * Math.PI * (lanes * 1.9) + 0.45);
      const waveB = Math.cos(u * Math.PI * 3.4 - 0.65);
      const channel = 0.62 * waveA + 0.38 * waveB;
      if (channel < -0.34 && wfrnd() < 0.76) continue;
      if (Math.abs(u) > 0.45 && waveB < 0.05 && wfrnd() < 0.52) continue;

      const depthLayer = wfrnd() < 0.36 ? 0.42 : (wfrnd() < 0.68 ? 0.08 : -0.28);
      const rx = u * width + (wfrnd() - 0.5) * 0.16;
      const startY = lipY - wfrnd() * heightSpan - (channel < 0 ? 0.32 * wfrnd() : 0);
      const gIdx = gPool[Math.floor(wfrnd() * gPool.length)];
      const sz = (0.068 + wfrnd() * 0.155) * this.glyphSizeScale;
      const col = GLYPH_COLORS[Math.floor(wfrnd() * GLYPH_COLORS.length)];
      const isStreak = gIdx === gi('|');
      const vSpread = channel > 0.22 ? 1.18 : 0.84;
      this.spawnRaw({
        x: lipX + rx,
        y: startY,
        z: lipZ + depthLayer + heightSpan * 0.16 * streamDirZ + (channel > 0.25 ? 0.16 : -0.08),
        vx: (wfrnd() - 0.5) * 0.62 * this.turbulenceScale,
        vy: -(1.65 + wfrnd() * 3.6) * vSpread * this.speedScale * (isStreak ? 1.32 : 1.0),
        vz: (0.44 + wfrnd() * 0.98) * streamDirZ * this.speedScale,
        life: 1.85,
        size: sz,
        sizeEnd: sz * 0.88,
        color: col,
        alpha: 0.52 + wfrnd() * 0.44,
        alphaEnd: 0.08,
        glyphIdx: gIdx,
        drag: 0.06 + wfrnd() * 0.14,
        gravity: this.gravity * (0.82 + wfrnd() * 0.42) * this.speedScale * this.gravityScale,
        stretch: isStreak ? 0.92 : 0.02 + wfrnd() * 0.09,
        kind: 0,
      });
    }
  }

  _spawnShatterBurst(hx, hy, hz, nx, ny, nz, speed) {
    if (HYBRID_LIMIT(this)) return;
    const n = 2 + (hy > this.waterY + 1.0 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const gIdx = GLYPH_POOL.tiny[Math.floor(wfrnd() * GLYPH_POOL.tiny.length)];
      const spread = 0.75 + wfrnd() * 1.45;
      this.spawnRaw({
        x: hx + nx * 0.06,
        y: hy + ny * 0.06,
        z: hz + nz * 0.06,
        vx: nx * spread + (wfrnd() - 0.5) * 1.6,
        vy: Math.max(0.6, ny * spread + wfrnd() * 1.4),
        vz: nz * spread + (wfrnd() - 0.5) * 1.4,
        life: 0.36 + wfrnd() * 0.28,
        size: 0.09 + wfrnd() * 0.09,
        sizeEnd: 0.04,
        color: GLYPH_COLORS[0],
        alpha: 0.88,
        alphaEnd: 0,
        glyphIdx: gIdx,
        drag: 1.1,
        gravity: this.gravity * 0.85,
        stretch: 0.0,
        kind: 1,
      });
    }
  }

  _spawnPoolSplash(px, pz, speed) {
    if (HYBRID_LIMIT(this)) return;
    const baseN = 5 + (speed > 4 ? 4 : 1);
    const splashes = Math.max(0, Math.round(baseN * this.splashDensityScale));
    for (let i = 0; i < splashes; i++) {
      const a = wfrnd() * TAU;
      const gIdx = GLYPH_POOL.splash[Math.floor(wfrnd() * GLYPH_POOL.splash.length)];
      const sz = (0.085 + wfrnd() * 0.145) * this.glyphSizeScale;
      const outRad = 0.22 + wfrnd() * 1.05;
      const upVel = 1.45 + wfrnd() * 2.95;
      this.spawnRaw({
        x: px + Math.cos(a) * outRad,
        y: this.waterY + 0.05,
        z: pz + Math.sin(a) * outRad,
        vx: Math.cos(a) * (1.15 + wfrnd() * 2.85),
        vy: upVel,
        vz: Math.sin(a) * (1.15 + wfrnd() * 2.85),
        life: 0.48 + wfrnd() * 0.38,
        size: sz,
        sizeEnd: sz * 0.44,
        color: GLYPH_COLORS[i % GLYPH_COLORS.length],
        alpha: 0.82 + wfrnd() * 0.16,
        alphaEnd: 0,
        glyphIdx: gIdx,
        drag: 1.55,
        gravity: this.gravity * 0.74 * this.gravityScale,
        stretch: 0.0,
        kind: 2,
      });
    }
  }

  update(dt, time, onPoolHit = null) {
    if (!(dt > 0)) return;
    const d = this.data;
    const obs = this.obstacles;
    const wy = this.waterY;
    const safeDt = Math.min(0.04, dt);
    let w = 0;
    let poolHitsThisTick = 0;

    for (let i = 0; i < this.count; i++) {
      const k = i * WFIELDS;
      const age = d[k + 6] + safeDt;
      if (age >= d[k + 7]) continue;

      let px = d[k], py = d[k + 1], pz = d[k + 2];
      let vx = d[k + 3], vy = d[k + 4], vz = d[k + 5];
      const drag = Math.exp(-d[k + 17] * safeDt);
      const grav = d[k + 18];
      const seed = d[k + 20];
      const kind = d[k + 21];

      // Sinusoidal air curl turbulence on free-falling cascade droplets + velocity streaking
      if (kind === 0) {
        vx += Math.sin(time * 4.5 + py * 1.2 + seed) * 0.95 * this.turbulenceScale * safeDt;
        vz += Math.cos(time * 3.8 + px * 1.3 + seed) * 0.75 * this.turbulenceScale * safeDt;
      }

      vx *= drag;
      vy = vy * drag + grav * safeDt;
      vz *= drag;
      px += vx * safeDt;
      py += vy * safeDt;
      pz += vz * safeDt;

      // Collide against protruding mid-waterfall rocks -> divert flow + spawn shatter droplets
      if (kind === 0 && obs.length) {
        for (let oi = 0; oi < obs.length; oi++) {
          const ob = obs[oi];
          const dx = px - ob.x, dy = py - ob.y, dz = pz - ob.z;
          const rr = ob.r + 0.14;
          const dist2 = dx * dx + dy * dy + dz * dz;
          if (dist2 < rr * rr && dist2 > 1e-6) {
            const dist = Math.sqrt(dist2);
            const nx = dx / dist, ny = dy / dist, nz = dz / dist;
            px = ob.x + nx * rr;
            py = ob.y + ny * rr;
            pz = ob.z + nz * rr;
            const vn = vx * nx + vy * ny + vz * nz;
            if (vn < 0) {
              vx -= 1.45 * vn * nx;
              vy -= 1.15 * vn * ny;
              vz -= 1.45 * vn * nz;
              if (wfrnd() < 0.35) this._spawnShatterBurst(px, py, pz, nx, ny, nz, Math.hypot(vx, vy, vz));
            }
            d[k + 21] = 1; // deflected once
            break;
          }
        }
      }

      // Impact pond surface -> outward upward splash burst + subtle heightfield wave energy
      if (py <= wy + 0.02 && vy < 0) {
        if (kind < 2 && wfrnd() < 0.28) {
          this._spawnPoolSplash(px, pz, Math.abs(vy));
        }
        if (onPoolHit && poolHitsThisTick < 4 && kind === 0 && wfrnd() < 0.06) {
          poolHitsThisTick++;
          onPoolHit(px, pz, Math.min(0.28, Math.abs(vy) * 0.024));
        }
        continue;
      }

      if (w !== i) d.copyWithin(w * WFIELDS, k, k + WFIELDS);
      const o = w * WFIELDS;
      d[o] = px; d[o + 1] = py; d[o + 2] = pz;
      d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
      d[o + 6] = age;
      w++;
    }

    this.count = w;
    this.geometry.instanceCount = w;
    this.mesh.visible = w > 0;
    this.reflMesh.visible = w > 0;
    if (w === 0) return;

    const P = this.iPos.array, D = this.iData.array, C = this.iColor.array;
    for (let i = 0; i < w; i++) {
      const k = i * WFIELDS;
      const t = d[k + 6] / d[k + 7];
      P[i * 3] = d[k];
      P[i * 3 + 1] = d[k + 1];
      P[i * 3 + 2] = d[k + 2];
      D[i * 4] = d[k + 8] + (d[k + 9] - d[k + 8]) * t;
      D[i * 4 + 1] = d[k + 15];
      D[i * 4 + 2] = d[k + 16];
      D[i * 4 + 3] = d[k + 19];
      // Subtle specular sparkle modulation without random frame pop
      const glint = 0.84 + 0.22 * Math.sin(time * 18.0 + d[k + 20] * 3.0);
      const a = Math.max(0, (d[k + 13] + (d[k + 14] - d[k + 13]) * (t * t)) * glint);
      C[i * 4] = d[k + 10];
      C[i * 4 + 1] = d[k + 11];
      C[i * 4 + 2] = d[k + 12];
      C[i * 4 + 3] = a;
    }

    this._uploadRange(this.iPos, this._rPos, w);
    this._uploadRange(this.iData, this._rData, w);
    this._uploadRange(this.iColor, this._rColor, w);
  }

  _uploadRange(attr, rangeObj, count) {
    rangeObj.start = 0;
    rangeObj.count = count * attr.itemSize;
    if (attr.updateRanges.length !== 1 || attr.updateRanges[0] !== rangeObj) {
      attr.updateRanges.length = 0;
      attr.updateRanges.push(rangeObj);
    }
    attr.needsUpdate = true;
  }

  dispose() {
    this.count = 0;
    this.geometry?.dispose?.();
    this.material?.dispose?.();
    this.reflMaterial?.dispose?.();
    this.mesh?.parent?.remove?.(this.mesh);
    this.reflMesh?.parent?.remove?.(this.reflMesh);
  }
}

function HYBRID_LIMIT(sys) {
  return sys.count >= sys._capMax() - 4;
}

/**
 * Soft Depth-Faded Low-Lying Waterfall Mist & Cliff Spray System
 * Uses high `uSoft` clipping so expanding mist clouds blend smoothly into foreground rocks & water.
 */
export class WaterfallMistSystem {
  constructor(U, { max = 220, waterY = 0.05 } = {}) {
    this.max = max;
    this.waterY = waterY;
    this.count = 0;
    this.mistScale = 1.0;
    this.data = new Float32Array(max * 16);
    // 0 x,1 y,2 z,3 vx,4 vy,5 vz,6 age,7 life,8 size,9 sizeEnd,10 r,11 g,12 b,13 alpha,14 glyph,15 rot

    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('uv', base.attributes.uv);

    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.iData = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.iColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this._rPos = { start: 0, count: 0 };
    this._rData = { start: 0, count: 0 };
    this._rColor = { start: 0, count: 0 };
    geo.setAttribute('iPos', this.iPos);
    geo.setAttribute('iData', this.iData);
    geo.setAttribute('iColor', this.iColor);
    geo.instanceCount = 0;
    this.geometry = geo;

    this.uniforms = {
      uGlyphAtlas: U.uGlyphAtlas,
      uCamRight: U.uCamRight,
      uCamUp: U.uCamUp,
      uDepth: { value: null },
      uRes: U.uResolution,
      uNear: { value: 1 },
      uFar: { value: 200 },
      uSoft: { value: 1.05 },
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec3 iPos;
        attribute vec4 iData;
        attribute vec4 iColor;
        uniform vec3 uCamRight;
        uniform vec3 uCamUp;
        varying vec2 vUv;
        varying vec4 vColor;
        varying float vGlyph;
        varying float vViewZ;
        void main() {
          float c = cos(iData.z), s = sin(iData.z);
          vec2 p = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
          vec3 wp = iPos + (uCamRight * p.x + uCamUp * p.y) * iData.x;
          vec4 mv = viewMatrix * vec4(wp, 1.0);
          vViewZ = -mv.z;
          gl_Position = projectionMatrix * mv;
          vUv = uv;
          vColor = iColor;
          vGlyph = iData.y;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlyphAtlas;
        uniform sampler2D uDepth;
        uniform vec2 uRes;
        uniform float uNear;
        uniform float uFar;
        uniform float uSoft;
        varying vec2 vUv;
        varying vec4 vColor;
        varying float vGlyph;
        varying float vViewZ;
        float linearDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 1e-4);
        }
        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          float r2 = dot(d, d);
          if (r2 > 1.0) discard;
          // Soft radial mist puff infused with subtle faint ASCII micro texture
          float radial = exp(-r2 * 4.4) * (1.0 - smoothstep(0.45, 0.96, r2));
          float col = mod(vGlyph, 16.0);
          float row = floor(vGlyph / 16.0);
          vec2 guv = fract(vUv * 3.0) * 0.85 + 0.075;
          float gm = texture2D(uGlyphAtlas, vec2((col + guv.x) / 16.0, (7.0 - row + guv.y) / 8.0)).a;
          float sceneZ = linearDepth(texture2D(uDepth, gl_FragCoord.xy / max(uRes, vec2(1.0))).r);
          float fade = clamp((sceneZ - vViewZ) / max(uSoft, 0.2), 0.0, 1.0);
          float density = radial * (0.76 + 0.24 * gm) * vColor.a * fade;
          if (density < 0.008) discard;
          gl_FragColor = vec4(vColor.rgb * density, density);
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.NormalBlending,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'waterfallSoftMist';
    this.mesh.frustumCulled = false;
  }

  emitMist(cx, cz, spreadX = 4.2, dirZ = 1, windX = 0.2, windZ = 0.1) {
    if (this.count >= this.max || this.mistScale <= 0.05) return;
    const i = this.count++;
    const k = i * 16;
    const d = this.data;
    const a = (wfrnd() - 0.5) * Math.PI * 1.45;
    const gIdx = GLYPH_POOL.mist[Math.floor(wfrnd() * GLYPH_POOL.mist.length)];
    d[k] = cx + (wfrnd() - 0.5) * spreadX * 1.55;
    d[k + 1] = this.waterY + 0.14 + wfrnd() * 0.65;
    d[k + 2] = cz + (wfrnd() - 0.5) * 1.85;
    d[k + 3] = Math.sin(a) * (1.05 + wfrnd() * 1.75) + windX * 0.45;
    d[k + 4] = 0.10 + wfrnd() * 0.24;
    d[k + 5] = (0.75 + wfrnd() * 1.45) * dirZ + windZ * 0.45;
    d[k + 6] = 0;
    d[k + 7] = 1.85 + wfrnd() * 1.35;
    d[k + 8] = 1.25 + wfrnd() * 0.75;
    d[k + 9] = 3.05 + wfrnd() * 1.55;
    d[k + 10] = 0.26; d[k + 11] = 0.40; d[k + 12] = 0.56;
    d[k + 13] = (0.022 + wfrnd() * 0.024) * this.mistScale;
    d[k + 14] = gIdx;
    d[k + 15] = wfrnd() * TAU;
  }

  update(dt, windX = 0, windZ = 0) {
    if (!(dt > 0)) return;
    const d = this.data;
    const safeDt = Math.min(0.05, dt);
    let w = 0;
    for (let i = 0; i < this.count; i++) {
      const k = i * 16;
      const age = d[k + 6] + safeDt;
      if (age >= d[k + 7]) continue;
      if (w !== i) d.copyWithin(w * 16, k, k + 16);
      const o = w * 16;
      const drag = Math.exp(-0.90 * safeDt);
      d[o + 3] = d[o + 3] * drag + windX * 0.24 * safeDt;
      d[o + 4] = d[o + 4] * drag + 0.16 * safeDt;
      d[o + 5] = d[o + 5] * drag + windZ * 0.24 * safeDt;
      d[o] += d[o + 3] * safeDt;
      d[o + 1] += d[o + 4] * safeDt;
      d[o + 2] += d[o + 5] * safeDt;
      d[o + 6] = age;
      d[o + 15] += 0.35 * safeDt;
      w++;
    }
    this.count = w;
    this.geometry.instanceCount = w;
    this.mesh.visible = w > 0;
    if (w === 0) return;

    const P = this.iPos.array, D = this.iData.array, C = this.iColor.array;
    for (let i = 0; i < w; i++) {
      const k = i * 16;
      const t = d[k + 6] / d[k + 7];
      const env = Math.sin(t * Math.PI);
      P[i * 3] = d[k]; P[i * 3 + 1] = d[k + 1]; P[i * 3 + 2] = d[k + 2];
      D[i * 4] = d[k + 8] + (d[k + 9] - d[k + 8]) * t;
      D[i * 4 + 1] = d[k + 14];
      D[i * 4 + 2] = d[k + 15];
      D[i * 4 + 3] = 0;
      C[i * 4] = d[k + 10]; C[i * 4 + 1] = d[k + 11]; C[i * 4 + 2] = d[k + 12];
      C[i * 4 + 3] = d[k + 13] * env;
    }
    for (const [attr, rg] of [[this.iPos, this._rPos], [this.iData, this._rData], [this.iColor, this._rColor]]) {
      rg.start = 0;
      rg.count = w * attr.itemSize;
      if (attr.updateRanges.length !== 1 || attr.updateRanges[0] !== rg) {
        attr.updateRanges.length = 0;
        attr.updateRanges.push(rg);
      }
      attr.needsUpdate = true;
    }
  }

  dispose() {
    this.count = 0;
    this.geometry?.dispose?.();
    this.material?.dispose?.();
    this.mesh?.parent?.remove?.(this.mesh);
  }
}

/**
 * Multi-layer Waterfall Flow Shader Material (curved cascade sheets + wet aerated streaks).
 * Uses domain-warped FBM streams, accelerating downward velocity toward base plunge,
 * jagged side-channel silhouette cutouts around boulder obstacles, and crisp reflected presence.
 */
export function createWaterfallFlowMaterial(U, { layerBias = 1.0, isSecondary = false, supportingOpacity = 0.24 } = {}) {
  const streakGlyphs = [gi(' '), gi('.'), gi(':'), gi('|'), gi('°'), gi('o'), gi('O'), gi('~')];
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uFlowG: { value: streakGlyphs },
      uFlowSpeed: { value: 1.0 },
      uLayerBias: { value: layerBias },
      uSecondary: { value: isSecondary ? 1.0 : 0.0 },
      uSupportingOpacity: { value: supportingOpacity },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlowSpeed;
      uniform float uSecondary;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vN;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Subtle fluid wave flutter intensifying toward base impact
        float spd = max(uFlowSpeed, 0.3);
        float sway = sin(uTime * 4.2 * spd + uv.y * 8.5 + uv.x * 9.0 + uSecondary * 1.7) * 0.075 * (1.0 - uv.y * 0.65);
        wp.z += sway;
        wp.x += cos(uTime * 3.1 * spd + uv.y * 6.0) * 0.03 * (1.0 - uv.y * 0.6);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}
      uniform float uFlowG[8];
      uniform float uFlowSpeed;
      uniform float uLayerBias;
      uniform float uSecondary;
      uniform float uSupportingOpacity;
      varying vec2 vUv;
      varying vec3 vW;
      varying vec3 vN;

      float fbmNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
          mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        if (dot(vec4(vW, 1.0), uClipPlane) < 0.0) discard;
        float fallSpeed = max(uFlowSpeed, 0.25) * (1.1 + 1.15 * (1.0 - vUv.y));
        // Nonlinear stretched vertical acceleration matching real gravity fall
        float vScroll = vUv.y * 4.4 + uTime * 2.35 * max(uFlowSpeed, 0.25) + pow(1.0 - vUv.y, 1.4) * 1.1;
        vec2 warpCoord = vec2(vUv.x * 11.0 + sin(vUv.y * 10.5 + uTime * 2.1) * 0.30, vScroll * 1.65);
        float streamA = fbmNoise(warpCoord + vec2(0.0, uTime * 0.9));
        float streamB = fbmNoise(warpCoord * vec2(2.6, 1.8) + vec2(1.7, uTime * 1.5));
        float streak = fbmNoise(vec2(vUv.x * 26.0 + streamA * 1.9, vScroll * 3.8));

        // Irregular ragged feathery side taper (breaks up ribbon edges into rocky water filaments)
        float edgeWobble = (streamA - 0.5) * 0.28 + (streamB - 0.5) * 0.20;
        float sideArch = pow(clamp(sin(vUv.x * 3.14159265), 0.0, 1.0), 1.68);
        float sideFade = smoothstep(0.11 + edgeWobble, 0.42, vUv.x) * smoothstep(0.89 + edgeWobble, 0.58, vUv.x) * sideArch;
        float lipChurn = smoothstep(0.86, 0.99, vUv.y) * sideFade;
        float baseChurn = smoothstep(0.24, 0.0, vUv.y) * smoothstep(0.10, 0.36, vUv.x) * smoothstep(0.90, 0.64, vUv.x);

        // Multi-braid vertical streams around protruding rocks with high dark porosity (subordinate backing to 3D 'o' particles!)
        float braid = 0.28 + 0.72 * abs(sin(vUv.x * 15.0 + streamA * 3.8));
        float density = clamp((0.08 + 0.45 * streamA + 0.44 * streak) * braid * sideFade + lipChurn * 0.24 + baseChurn * 0.30, 0.0, 1.0);
        if (uSupportingOpacity < 0.02 || vUv.y < 0.08 || density < mix(0.48, 0.60, uSecondary) + (1.0 - clamp(uSupportingOpacity, 0.0, 1.0)) * 0.35) discard;

        // Subtle animated ASCII droplet sparkle inside sparse dark-slate thread volume
        vec2 cellCoord = vec2(vUv.x * 30.0, vUv.y * 54.0 + uTime * 10.5 * max(uFlowSpeed, 0.3));
        vec2 cell = floor(cellCoord);
        vec2 f = fract(cellCoord);
        vec2 dx = dFdx(cellCoord), dy = dFdy(cellCoord);
        float giIdx = uFlowG[int(clamp(floor(density * 7.99), 0.0, 7.0))];
        float gm = smoothstep(0.16, 0.56, glyphGrad(giIdx, f, dx, dy));

        vec3 n = normalize(gl_FrontFacing ? vN : -vN);
        float lit = 0.38 + 0.62 * max(dot(n, normalize(uMoonDir)), 0.0);
        vec3 deepWater = vec3(0.006, 0.012, 0.022);
        vec3 coreBlue = mix(vec3(0.026, 0.056, 0.095), uMoonColor * 0.22 + vec3(0.03, 0.07, 0.12), 0.40);
        vec3 whiteFoam = vec3(0.11, 0.17, 0.24);

        vec3 col = mix(deepWater, coreBlue * lit * uLayerBias, smoothstep(0.32, 0.80, density));
        col = mix(col, whiteFoam, smoothstep(0.64, 0.98, density + streak * 0.18 + lipChurn * 0.22 + baseChurn * 0.20));
        col = mix(col, whiteFoam * 1.25, gm * smoothstep(0.48, 0.96, density) * 0.55) * clamp(uSupportingOpacity * 2.2, 0.0, 1.4);
        col = applyFog(col, vW);
        gl_FragColor = vec4(col, ${FLAG.NONE.toFixed(1)});
      }
    `,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
    depthTest: true,
    depthWrite: true,
  });
}

/**
 * Curved arched waterfall ribbon geometry with optional rocky crest step bulge.
 */
export function buildCurvedWaterfallGeometry({
  x = 0,
  zLip = -19.8,
  zBase = -17.6,
  yBottom = 0.03,
  yTop = 7.6,
  width = 4.2,
  cols = 20,
  rows = 24,
  yaw = 0,
  archCurve = 0.72,
  ridgeBulge = 0.24,
} = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = [];
  const nrm = [];
  const uv = [];
  const idx = [];
  const h = yTop - yBottom;
  const dzTotal = zBase - zLip;

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 bottom plunge, 1 top overhang lip
    const archZ = zLip + dzTotal * Math.pow(1 - v, archCurve);
    const y = yBottom + v * h;
    // Slight mid-drop outward bump over submerged ledge before diving steeper
    const ledgeKick = Math.sin(v * Math.PI * 2.2) * ridgeBulge * (1 - v);
    const w = width * (0.86 + 0.14 * Math.sin(v * Math.PI));
    const ny = 0.22 + 0.48 * v;
    const nz = 0.92;
    const nl = Math.hypot(ny, nz);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const lx = (u - 0.5) * w;
      const waveZ = (Math.sin(u * Math.PI * 3.0) * 0.18 + Math.cos(u * Math.PI * 5.0) * 0.07) * (1 - 0.35 * v);
      pos.push(lx, y, archZ + ledgeKick + waveZ);
      nrm.push(0, ny / nl, nz / nl);
      uv.push(u, v);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c, b = a + 1, d = a + stride, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  if (yaw) geo.rotateY(yaw);
  if (x) geo.translate(x, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-harmonic organic basin geometry (0 = center heart, 1 = irregular shoreline perimeter).
 */
export function buildOrganicWaterSurfaceGeo({
  x = 0,
  z = -15.2,
  waterY = 0.05,
  rx = 7.4,
  rz = 5.2,
  segs = 64,
  rings = 10,
  lobePhase = 0.45,
} = {}) {
  const geo = new THREE.BufferGeometry();
  const pos = [x, waterY, z];
  const nrm = [0, 1, 0];
  const shore = [0];
  const uv = [0.5, 0.5];
  const idx = [];

  const wobAt = (a) => 1.0 + 0.11 * Math.sin(a * 2 + lobePhase) - 0.07 * Math.cos(a * 3 - 0.55) + 0.045 * Math.sin(a * 5 + 0.8);

  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const wob = wobAt(a);
      const px = x + Math.cos(a) * rx * wob * t;
      const pz = z + Math.sin(a) * rz * wob * t;
      pos.push(px, waterY, pz);
      nrm.push(0, 1, 0);
      shore.push(t);
      uv.push(0.5 + (px - x) / (rx * 2.2), 0.5 + (pz - z) / (rz * 2.2));
    }
  }
  for (let i = 1; i <= segs; i++) idx.push(0, i + 1, i);
  const stride = segs + 1;
  for (let r = 1; r < rings; r++) {
    const r0 = 1 + (r - 1) * stride;
    const r1 = 1 + r * stride;
    for (let i = 0; i < segs; i++) {
      const a = r0 + i, b = r0 + i + 1, c = r1 + i, d = r1 + i + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return { geo, wobAt };
}

/**
 * Full Next-Gen Waterfall & Basin Suite Controller used by Testing Grounds, Cinema Grove, and Water Prefabs.
 */
export function createWaterfallSanctuaryController(rng, U, colliders, {
  cliffX = 0,
  cliffZ = -20.6,
  lipY = 7.4,
  fallWidth = 4.2,
  spillZ = -17.9,
  pondX = 0,
  pondZ = -14.8,
  pondRx = 7.6,
  pondRz = 5.4,
  waterY = 0.055,
  stoneGeos = null,
  slabGeos = null,
  bare = null,
  preset = 'high',
  obstaclesOverride = null,
  includeRiver = false,
  includeSkyWeather = false,
} = {}) {
  const g = new THREE.Group();
  g.name = 'nextGenWaterfall';

  // 1. Construct Angular Geological Wet Cliff Gorge, Stepped Ledges, Mid-Stream Divider Rocks & Basin Boulders
  const obstacleSpheres = [];
  const pushStone = (bGeo, wetness = 0.5) => {
    carve(bGeo, {
      col: mul(STONE, 0.56 - wetness * 0.28),
      ao: 0.34 + 0.34 * (1 - wetness),
      moss: (_px, _py, _pz, _nx, ny) => (wetness > 0.38 ? (ny > 0.32 ? 0.68 : 0.22) : 0.14),
      ink: 1.0,
    });
    if (stoneGeos) stoneGeos.push(bGeo);
    return bGeo;
  };
  const buildAngularCliffRock = (s, sx, sy, sz, seedShift = 0) => {
    const gRock = prep(new THREE.IcosahedronGeometry(s * 0.95, 1));
    const pa = gRock.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const vx = pa.getX(i), vy = pa.getY(i), vz = pa.getZ(i);
      // Quantized sedimentary ledge plateaus + angular fracture facets instead of smooth rounded balls
      const tierStep = Math.round(vy * 3.2) / 3.2;
      const strata = 0.78 + 0.28 * Math.sin(tierStep * 4.5 + seedShift) + 0.22 * Math.sign(Math.cos(vx * 2.2 - vz * 2.4 + seedShift));
      const flatTop = vy > 0.25 * s ? vy * 0.72 : (vy < -0.25 * s ? vy * 0.45 : vy);
      pa.setXYZ(i, vx * strata, flatTop * strata, vz * strata);
    }
    gRock.computeVertexNormals();
    gRock.scale(sx, sy, sz);
    gRock.rotateY((seedShift % 6.28) + wfrnd() * 0.35);
    return gRock;
  };

  if (stoneGeos) {
    // Tall tiered fractured cliff gorge + upper reservoir walls + mid-fall angular divider ledges + shore debris
    const cliffLayout = [
      { x: cliffX - 5.4, y: 0.0, z: cliffZ - 0.1, s: 3.1, sx: 1.28, sy: 1.95, sz: 1.18, col: true, wet: 0.56 },
      { x: cliffX + 5.5, y: 0.0, z: cliffZ - 0.3, s: 3.0, sx: 1.30, sy: 1.88, sz: 1.16, col: true, wet: 0.56 },
      { x: cliffX - 4.9, y: 4.5, z: cliffZ - 0.5, s: 2.9, sx: 1.25, sy: 2.05, sz: 1.15, col: false, wet: 0.46 },
      { x: cliffX + 5.0, y: 4.2, z: cliffZ - 0.7, s: 2.8, sx: 1.22, sy: 1.95, sz: 1.12, col: false, wet: 0.46 },
      // Upper gorge feeder walls framing the visible water source reservoir above lipY!
      { x: cliffX - 4.2, y: lipY - 0.8, z: cliffZ - 3.6, s: 2.45, sx: 1.2, sy: 1.45, sz: 2.2, col: false, wet: 0.38 },
      { x: cliffX + 4.2, y: lipY - 0.8, z: cliffZ - 3.6, s: 2.45, sx: 1.2, sy: 1.45, sz: 2.2, col: false, wet: 0.38 },
      { x: cliffX, y: lipY - 0.55, z: cliffZ - 4.8, s: 4.2, sx: 1.55, sy: 0.72, sz: 2.1, col: false, wet: 0.72 },
      // Lip rock sills parting upper outflow
      { x: cliffX - 2.1, y: lipY - 0.25, z: cliffZ - 0.15, s: 1.45, sx: 1.25, sy: 0.52, sz: 1.0, col: false, wet: 0.88 },
      { x: cliffX + 2.0, y: lipY - 0.20, z: cliffZ - 0.25, s: 1.38, sx: 1.22, sy: 0.50, sz: 0.98, col: false, wet: 0.88 },
      // Deep dark fractured backwall behind waterfall streams so 'o' glyphs stand out clearly
      { x: cliffX, y: 4.8, z: cliffZ - 1.95, s: 4.45, sx: 1.45, sy: 2.15, sz: 0.95, col: false, wet: 0.94 },
      // Mid-cascade angular divider ledges splitting main & secondary falls cleanly
      { x: cliffX - 1.65, y: 6.2, z: cliffZ + 1.18, s: 1.28, sx: 1.28, sy: 0.62, sz: 1.05, col: false, wet: 0.92, obs: true },
      { x: cliffX + 1.75, y: 4.3, z: cliffZ + 1.55, s: 1.22, sx: 1.25, sy: 0.62, sz: 1.02, col: false, wet: 0.94, obs: true },
      { x: cliffX - 0.25, y: 2.5, z: cliffZ + 1.85, s: 1.04, sx: 1.18, sy: 0.58, sz: 0.96, col: false, wet: 0.96, obs: true },
      { x: cliffX - 3.35, y: 1.25, z: cliffZ + 1.90, s: 1.36, sx: 1.28, sy: 0.74, sz: 1.05, col: true, wet: 0.88, obs: true },
      { x: cliffX + 3.45, y: 1.15, z: cliffZ + 1.92, s: 1.30, sx: 1.25, sy: 0.72, sz: 1.05, col: true, wet: 0.88, obs: true },
      // Flanking layered basin rim crags + smaller shoreline rubble stones
      { x: pondX - 7.8, y: 0.0, z: pondZ - 1.5, s: 2.25, sx: 1.28, sy: 1.18, sz: 1.18, col: true, wet: 0.64 },
      { x: pondX + 7.8, y: 0.0, z: pondZ - 1.5, s: 2.25, sx: 1.28, sy: 1.18, sz: 1.18, col: true, wet: 0.64 },
      { x: pondX + 4.85, y: -0.15, z: pondZ + 3.95, s: 0.98, sx: 1.22, sy: 0.52, sz: 1.06, col: true, wet: 0.92 },
      { x: pondX - 5.15, y: -0.18, z: pondZ + 3.25, s: 0.92, sx: 1.18, sy: 0.48, sz: 1.02, col: true, wet: 0.92 },
      { x: pondX + 2.45, y: -0.12, z: pondZ - 3.45, s: 0.72, sx: 1.2, sy: 0.46, sz: 1.1, col: false, wet: 0.96 },
      { x: pondX - 2.65, y: -0.12, z: pondZ - 3.15, s: 0.78, sx: 1.25, sy: 0.48, sz: 1.05, col: false, wet: 0.96 },
    ];

    for (let idx = 0; idx < cliffLayout.length; idx++) {
      const c = cliffLayout[idx];
      const b = buildAngularCliffRock(c.s, c.sx, c.sy, c.sz, idx * 2.17);
      b.translate(c.x, c.y, c.z);
      pushStone(b, c.wet ?? 0.5);
      if (c.col && colliders) colliders.add(c.x, c.z, c.s * 0.75, 'stone');
      if (c.obs) obstacleSpheres.push({ x: c.x, y: c.y + c.s * c.sy * 0.35, z: c.z, r: c.s * 0.82 });
    }
  }
  if (obstaclesOverride?.length) {
    for (const o of obstaclesOverride) obstacleSpheres.push(o);
  }
  if (colliders) {
    for (const cx of [-2.2, 0, 2.2]) colliders.add(cliffX + cx, cliffZ + 0.9, 1.35, 'stone');
  }

  // Carved rocky submerged basin bed beneath water plane (visible through refracted crystal-clear shallow water!)
  if (slabGeos) {
    const bed = prep(new THREE.CylinderGeometry(pondRx * 1.05, pondRx * 1.08, 0.14, 36));
    bed.scale(1, 1, pondRz / pondRx);
    bed.translate(pondX, -0.36, pondZ);
    carve(bed, { col: [0.06, 0.11, 0.14], ao: 0.55, moss: 0.35 });
    slabGeos.push(bed);

    // Subtle submerged stepping rocks on basin floor so refraction bending visibly distorts underwater stones!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.3;
      const rad = 0.42 + (i % 3) * 0.18;
      const sx = pondX + Math.cos(a) * pondRx * rad;
      const sz = pondZ + Math.sin(a) * pondRz * rad;
      const subStone = prep(new THREE.CylinderGeometry(0.45, 0.68, 0.24, 7));
      subStone.translate(sx, -0.19, sz);
      carve(subStone, { col: [0.10, 0.16, 0.19], ao: 0.72, moss: 0.42 });
      slabGeos.push(subStone);
    }

    // Shore framing flagstones along front perimeter (wading entry stays smooth & mountable)
    for (let i = 0; i < 14; i++) {
      const a = 0.22 + (i / 13) * (Math.PI - 0.44);
      const px = pondX + Math.cos(a) * (pondRx + 0.34);
      const pz = pondZ + Math.sin(a) * (pondRz + 0.30);
      const slab = buildFlagstone(rng, px, pz, 1.05 + (i % 3) * 0.2, 0.85 + (i % 2) * 0.18, a + Math.PI * 0.5);
      slabGeos.push(slab.geo);
    }
  }
  if (bare) bare.push({ x: pondX, z: pondZ, r: pondRx + 0.95 });

  // 2. Multi-Layer Waterfall Flow Sheets (Primary Curved Curtain + Offset Secondary Spray Sheet + Crest Stream)
  const mainFlowMat = createWaterfallFlowMaterial(U, { layerBias: 1.0, isSecondary: false });
  const secFlowMat = createWaterfallFlowMaterial(U, { layerBias: 1.18, isSecondary: true });

  const mainFallMesh = new THREE.Mesh(
    buildCurvedWaterfallGeometry({
      x: cliffX, zLip: cliffZ + 0.58, zBase: spillZ, yBottom: waterY - 0.02, yTop: lipY,
      width: fallWidth, cols: 22, rows: 26, archCurve: 0.72, ridgeBulge: 0.22,
    }),
    mainFlowMat,
  );
  mainFallMesh.name = 'waterfallPrimaryCurtain';
  mainFallMesh.frustumCulled = false;

  const sideFallL = new THREE.Mesh(
    buildCurvedWaterfallGeometry({
      x: cliffX - fallWidth * 0.24, zLip: cliffZ + 0.66, zBase: spillZ + 0.24, yBottom: waterY, yTop: lipY * 0.86,
      width: fallWidth * 0.52, cols: 14, rows: 18, archCurve: 0.68, ridgeBulge: 0.26, yaw: 0.06,
    }),
    secFlowMat,
  );
  sideFallL.name = 'waterfallCascadeLeft';
  sideFallL.frustumCulled = false;

  const sideFallR = new THREE.Mesh(
    buildCurvedWaterfallGeometry({
      x: cliffX + fallWidth * 0.23, zLip: cliffZ + 0.68, zBase: spillZ + 0.20, yBottom: waterY, yTop: lipY * 0.84,
      width: fallWidth * 0.48, cols: 14, rows: 18, archCurve: 0.65, ridgeBulge: 0.24, yaw: -0.06,
    }),
    secFlowMat,
  );
  sideFallR.name = 'waterfallCascadeRight';
  sideFallR.frustumCulled = false;

  const { geo: upperSourceGeo } = buildOrganicWaterSurfaceGeo({
    x: cliffX, z: cliffZ - 3.2, waterY: lipY - 0.14, rx: fallWidth * 0.56, rz: 3.4, segs: 28, rings: 6,
  });
  const upperSourceMat = createReflectiveWaterMaterial(U, {
    waterY: lipY - 0.14,
    spillX: cliffX,
    spillZ: cliffZ + 0.5,
    flowDir: [0, 1],
    flowSpeed: 1.45,
    distortionScale: 0.65,
    refractEnabled: false,
    isStream: true,
  });
  const upperSourceMesh = new THREE.Mesh(upperSourceGeo, upperSourceMat);
  upperSourceMesh.name = 'waterfallUpperSource';
  upperSourceMesh.layers.set(LAYER_WATER);
  upperSourceMesh.frustumCulled = false;

  const lipStreamGeo = new THREE.PlaneGeometry(fallWidth * 0.96, 4.2, 10, 10);
  lipStreamGeo.rotateX(-Math.PI * 0.5);
  lipStreamGeo.translate(cliffX, lipY - 0.05, cliffZ - 1.35);
  const lipStreamMesh = new THREE.Mesh(lipStreamGeo, mainFlowMat);
  lipStreamMesh.name = 'waterfallUpperSpout';
  lipStreamMesh.frustumCulled = false;

  const fallGroup = new THREE.Group();
  fallGroup.name = 'waterfallCurtainGroup';
  fallGroup.add(mainFallMesh, sideFallL, sideFallR, lipStreamMesh, upperSourceMesh);

  // 3. Reflective + Refracted Pond Water Mesh on LAYER_WATER
  const { geo: pondGeo, wobAt } = buildOrganicWaterSurfaceGeo({
    x: pondX, z: pondZ, waterY, rx: pondRx, rz: pondRz, segs: 64, rings: 12,
  });
  const pondMat = createReflectiveWaterMaterial(U, {
    waterY,
    spillX: cliffX,
    spillZ,
    flowDir: [0, 1],
    flowSpeed: 1.0,
    distortionScale: 0.42,
    refractEnabled: true,
  });
  const pondMesh = new THREE.Mesh(pondGeo, pondMat);
  pondMesh.name = 'nextGenWaterPond';
  pondMesh.layers.set(LAYER_WATER);
  pondMesh.frustumCulled = false;

  g.add(fallGroup, pondMesh);

  // Optional Outlet ASCII River Stream winding out from the pond basin (matches Ref 01 River Flow!)
  let riverMat = null;
  let riverMesh = null;
  if (includeRiver) {
    const rSegs = 28;
    const rGeo = new THREE.BufferGeometry();
    const rPos = [], rNrm = [], rShore = [], rUv = [], rIdx = [];
    for (let i = 0; i <= rSegs; i++) {
      const t = i / rSegs;
      const cx = pondX + pondRx * 0.42 + t * 14.5 + Math.sin(t * 2.8) * 1.9;
      const cz = pondZ + pondRz * 0.55 + t * 16.5;
      const halfW = 1.65 + Math.sin(t * Math.PI) * 0.65;
      const tx = 14.5 + Math.cos(t * 2.8) * 1.9 * 2.8;
      const tz = 16.5;
      const len = Math.hypot(tx, tz) || 1;
      const nx = -tz / len;
      const nz = tx / len;
      for (const side of [-1, 0, 1]) {
        rPos.push(cx + nx * side * halfW, waterY + 0.058, cz + nz * side * halfW);
        rNrm.push(0, 1, 0);
        rShore.push(Math.abs(side) * 0.85);
        rUv.push(side * 0.5 + 0.5, t);
      }
      if (bare && i % 2 === 0) bare.push({ x: cx, z: cz, r: halfW + 0.65 });
    }
    for (let i = 0; i < rSegs; i++) {
      const b0 = i * 3, b1 = (i + 1) * 3;
      rIdx.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1, b0 + 1, b1 + 1, b0 + 2, b0 + 2, b1 + 1, b1 + 2);
    }
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setAttribute('normal', new THREE.Float32BufferAttribute(rNrm, 3));
    rGeo.setAttribute('aShore', new THREE.Float32BufferAttribute(rShore, 1));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    rGeo.setIndex(rIdx);
    riverMat = createReflectiveWaterMaterial(U, {
      waterY: waterY - 0.004,
      spillX: cliffX,
      spillZ,
      flowDir: [0.66, 0.75],
      flowSpeed: 1.25,
      distortionScale: 1.0,
      refractEnabled: true,
      isStream: true,
    });
    riverMesh = new THREE.Mesh(rGeo, riverMat);
    riverMesh.name = 'nextGenAsciiRiver';
    riverMesh.layers.set(LAYER_WATER);
    riverMesh.frustumCulled = false;
    g.add(riverMesh);
  }

  // 4. GPU-Instanced ASCII 'o O ° . · | ~' Waterfall Particle System + Soft Depth Mist + Sky/Rain + Ripple Sim
  let sim = null;
  let asciiSys = null;
  let mistSys = null;
  let skyDome = null;
  let rainSys = null;
  let activePreset = resolveWaterPreset(preset);
  let mistAcc = 0;
  let fallAcc = 0;
  let plungeAcc = 0;
  let rainAcc = 0;
  let registeredBody = null;
  let lightHandle = null;

  const DEFAULT_CONFIG = Object.freeze({
    preset: activePreset.id,
    planarReflections: true,
    dynamicRipples: true,
    refraction: true,
    asciiParticles: true,
    mistEnabled: true,
    rainEnabled: includeSkyWeather,
    cloudsEnabled: includeSkyWeather,
    debugMode: 0, // 0 off, 1 reflection, 2 heightfield, 3 depth/refract, 4 normals
    flowSpeed: 1.0,
    particleDensity: 1.25,
    splashDensity: 1.15,
    circularGlyphMode: 'balanced',
    waterfallHeight: 1.0,
    waterfallWidth: 1.0,
    rippleDamping: 0.984,
    rippleAmplitude: 1.0,
    distortionStrength: 0.42,
    waterRoughness: 0.18,
    mistOpacity: 1.05,
    supportingOpacity: 0.05,
    turbulence: 1.05,
    glyphSizeScale: 1.0,
    gravityScale: 1.15,
    reflectionStrength: 1.0,
    refractionStrength: 0.85,
    foamDensity: 0.95,
    asciiWaterAmount: 1.0,
    rainIntensity: includeSkyWeather ? 0.55 : 0.0,
    rainGlyphScale: 1.0,
    cloudDensity: 0.62,
    cloudSpeed: 1.0,
    moonBrightness: 1.20,
  });
  const config = { ...DEFAULT_CONFIG };

  const applyPresetAndConfig = (game) => {
    const p = resolveWaterPreset(config.preset);
    activePreset = p;
    for (const mat of [pondMat, riverMat, upperSourceMat]) {
      if (!mat) continue;
      mat.uniforms.uFlowSpeed.value = config.flowSpeed * (mat === riverMat ? 1.25 : 1.0);
      mat.uniforms.uDistortion.value = config.distortionStrength;
      mat.uniforms.uRoughness.value = config.waterRoughness;
      mat.uniforms.uRippleAmp.value = config.rippleAmplitude;
      mat.uniforms.uReflEnable.value = config.planarReflections && p.planarReflection ? 1 : 0;
      mat.uniforms.uRefractEnable.value = config.refraction && p.refraction ? 1 : 0;
      mat.uniforms.uSimEnabled.value = config.dynamicRipples && p.rippleMode === 'gpu' ? 1 : 0;
      mat.uniforms.uDebugMode.value = config.debugMode;
      mat.uniforms.uReflStrength.value = config.reflectionStrength;
      mat.uniforms.uRefractStrength.value = config.refractionStrength;
      mat.uniforms.uFoamDensity.value = config.foamDensity;
      mat.uniforms.uGlyphScale.value = config.glyphSizeScale;
      mat.uniforms.uAsciiWaterAmount.value = config.asciiWaterAmount;
    }
    mainFlowMat.uniforms.uFlowSpeed.value = config.flowSpeed;
    secFlowMat.uniforms.uFlowSpeed.value = config.flowSpeed * 1.15;
    mainFlowMat.uniforms.uSupportingOpacity.value = config.supportingOpacity;
    secFlowMat.uniforms.uSupportingOpacity.value = config.supportingOpacity * 0.85;
    fallGroup.scale.set(
      Math.max(0.45, config.waterfallWidth),
      Math.max(0.45, config.waterfallHeight),
      1.0,
    );
    if (game?.water) game.water.rippleAmplitude = config.rippleAmplitude;

    if (game?.pipeline) {
      game.pipeline.setWaterPlane?.(waterY);
      game.pipeline.setReflectionQuality?.(config.planarReflections ? config.preset : 'off');
    }
    if (sim) {
      sim.resize(config.dynamicRipples && p.rippleMode === 'gpu' ? p.rippleGridSize : 0);
      sim.setParams({ damping: config.rippleDamping });
      pondMat.uniforms.uSimBounds.value.copy(sim.bounds);
      pondMat.uniforms.uFloatEnc.value = sim.isFloatEncoded ? 1 : 0;
      pondMat.uniforms.tHeight.value = sim.texture;
      if (riverMat) {
        riverMat.uniforms.uSimBounds.value.copy(sim.bounds);
        riverMat.uniforms.uFloatEnc.value = sim.isFloatEncoded ? 1 : 0;
        riverMat.uniforms.tHeight.value = sim.texture;
      }
    }
    if (asciiSys) {
      asciiSys.activeBudgetScale = config.asciiParticles ? p.particleBudgetScale : 0;
      asciiSys.densityScale = config.particleDensity;
      asciiSys.splashDensityScale = config.splashDensity;
      asciiSys.circularGlyphMode = config.circularGlyphMode;
      asciiSys.speedScale = config.flowSpeed;
      asciiSys.turbulenceScale = config.turbulence;
      asciiSys.glyphSizeScale = config.glyphSizeScale;
      asciiSys.gravityScale = config.gravityScale;
      asciiSys.mesh.visible = config.asciiParticles && asciiSys.count > 0;
      asciiSys.reflMesh.visible = config.asciiParticles && p.reflIncludeParticles && asciiSys.count > 0;
    }
    if (mistSys) {
      mistSys.mistScale = config.mistEnabled ? p.mistDensity * config.mistOpacity : 0;
      mistSys.mesh.visible = config.mistEnabled && mistSys.count > 0;
    }
    if (skyDome) {
      skyDome.mesh.visible = config.cloudsEnabled;
      skyDome.uniforms.uSkyActive.value = config.cloudsEnabled ? 1.0 : 0.0;
      skyDome.uniforms.uCloudDensity.value = config.cloudDensity;
      skyDome.uniforms.uCloudSpeed.value = config.cloudSpeed;
      skyDome.uniforms.uMoonBrightness.value = config.moonBrightness;
    }
    if (rainSys) {
      rainSys.intensity = config.rainEnabled ? config.rainIntensity * p.mistDensity : 0;
      rainSys.glyphScale = config.rainGlyphScale;
      if (!config.rainEnabled && rainSys.count > 0) rainSys.clear?.();
      rainSys.mesh.visible = config.rainEnabled && rainSys.count > 0;
    }
  };

  const controller = {
    group: g,
    pondMat,
    riverMat,
    mainFlowMat,
    secFlowMat,
    obstacles: obstacleSpheres,
    get sim() { return sim; },
    get asciiSys() { return asciiSys; },
    get mistSys() { return mistSys; },
    get skyDome() { return skyDome; },
    get rainSys() { return rainSys; },
    get config() { return config; },
    spot: { cliffX, cliffZ, lipY, fallWidth, spillZ, pondX, pondZ, pondRx, pondRz, waterY },

    setup(game) {
      const span = Math.max(pondRx, pondRz) * 2.55;
      sim = new GpuRippleSimulation(game.renderer, {
        centerX: pondX,
        centerZ: pondZ,
        span,
        gridSize: activePreset.rippleGridSize || 128,
        damping: config.rippleDamping,
      });

      asciiSys = new WaterAsciiGlyphSystem(game.U, {
        max: 9600,
        gravity: -12.6,
        waterY,
        obstacles: obstacleSpheres,
      });
      mistSys = new WaterfallMistSystem(game.U, { max: 360, waterY });

      game.pipeline?.registerParticles?.(asciiSys);
      game.pipeline?.registerParticles?.(mistSys);
      if (asciiSys.reflMesh && !asciiSys.reflMesh.parent) g.add(asciiSys.reflMesh);

      if (includeSkyWeather) {
        skyDome = new AsciiWeatherSky(game.U, {
          moonDir: [0.06, 0.76, -0.65],
          moonBrightness: config.moonBrightness,
          cloudDensity: config.cloudDensity,
          cloudSpeed: config.cloudSpeed,
        });
        game.scene?.add?.(skyDome.mesh);
        rainSys = new AsciiRainSystem(game.U, { max: 1800, waterY });
        game.pipeline?.registerParticles?.(rainSys);
      }

      const wr = game.pipeline?.uWaterRefl;
      if (wr) {
        for (const mat of [pondMat, riverMat, upperSourceMat]) {
          if (!mat) continue;
          mat.uniforms.tRefl = wr.tRefl;
          mat.uniforms.tSceneDepth = wr.tSceneDepth;
          mat.uniforms.tSceneColor = wr.tSceneColor;
          mat.uniforms.uReflMatrix = wr.uReflMatrix;
          mat.uniforms.uReflOn = wr.uReflOn;
          mat.uniforms.uDepthReady = wr.uDepthReady;
          mat.uniforms.uRefractReady = wr.uRefractReady;
          mat.uniforms.uInvViewProj = wr.uInvViewProj;
          mat.uniforms.uNear = wr.uNear;
          mat.uniforms.uFar = wr.uFar;
          mat.uniforms.uRes = wr.uRes;
        }
      }

      // Warm-seed taller, multi-stream braided falling ASCII 'o O 0 ° . · |' droplet streams across drop height
      for (let i = 0; i < 20; i++) {
        asciiSys.emitCascadeStream(cliffX, lipY - 0.15, cliffZ + 0.72, fallWidth * 0.96, 1, {
          count: 82,
          heightSpan: (lipY - waterY) * 0.97,
          lanes: 4,
        });
      }
      // Side rocky trickle sub-falls branching left & right
      asciiSys.emitCascadeStream(cliffX - fallWidth * 0.34, lipY * 0.78, cliffZ + 0.95, fallWidth * 0.34, 1, {
        count: 55,
        heightSpan: (lipY * 0.75 - waterY),
        lanes: 2,
      });
      asciiSys.emitCascadeStream(cliffX + fallWidth * 0.36, lipY * 0.72, cliffZ + 1.0, fallWidth * 0.32, 1, {
        count: 52,
        heightSpan: (lipY * 0.70 - waterY),
        lanes: 2,
      });
      for (let m = 0; m < 18; m++) {
        mistSys.emitMist(cliffX, spillZ + 0.65, fallWidth * 0.95, 1);
      }

      const bus = ensureWaterBus(game);
      if (bus) {
        registeredBody = bus.registerBody({
          id: 'sanctuary_waterfall_basin',
          x: pondX,
          z: pondZ,
          rx: pondRx,
          rz: pondRz,
          waterY,
          sim,
          splashSys: asciiSys ? { spawn: (o) => asciiSys.spawnRaw({ ...o, glyphIdx: typeof o.glyph === 'number' ? o.glyph : gi('o') }) } : null,
          containsPoint(wx, wz, margin = 1.0) {
            const dx = (wx - pondX) / pondRx;
            const dz = (wz - pondZ) / pondRz;
            const ang = Math.atan2(dz, dx);
            const f = wobAt(ang);
            const nr = Math.hypot(dx, dz) / f;
            return nr <= margin ? { normR: nr, edgeDist: (1 - nr) * Math.min(pondRx, pondRz) } : null;
          },
        });
      }

      lightHandle = game.lights?.add?.({
        x: pondX,
        y: 1.75,
        z: spillZ + 1.15,
        color: [0.36, 0.62, 0.92],
        intensity: 0.78,
        radius: 10.5,
        flicker: 0.04,
      });

      applyPresetAndConfig(game);
    },

    setPreset(mode, game) {
      if (mode === 'reference') {
        Object.assign(config, {
          preset: 'high',
          planarReflections: true,
          dynamicRipples: true,
          refraction: true,
          asciiParticles: true,
          mistEnabled: true,
          rainEnabled: true,
          cloudsEnabled: true,
          flowSpeed: 1.05,
          particleDensity: 1.35,
          splashDensity: 1.30,
          circularGlyphMode: 'balanced',
          waterfallHeight: 1.0,
          waterfallWidth: 1.0,
          rippleDamping: 0.984,
          rippleAmplitude: 1.0,
          distortionStrength: 0.38,
          waterRoughness: 0.18,
          mistOpacity: 1.15,
          supportingOpacity: 0.05,
          turbulence: 1.05,
          glyphSizeScale: 1.0,
          reflectionStrength: 1.05,
          foamDensity: 1.0,
          asciiWaterAmount: 1.0,
          rainIntensity: 0.62,
          cloudDensity: 0.65,
          cloudSpeed: 1.0,
          moonBrightness: 1.20,
        });
        applyPresetAndConfig(game);
        return 'reference';
      }
      config.preset = resolveWaterPreset(mode).id;
      applyPresetAndConfig(game);
      return config.preset;
    },

    resetDefaults(game = null) {
      Object.assign(config, DEFAULT_CONFIG);
      applyPresetAndConfig(game);
      return { ...config };
    },

    setParams(patch = {}, game = null) {
      Object.assign(config, patch);
      applyPresetAndConfig(game);
      return { ...config };
    },

    getStats() {
      return {
        preset: config.preset,
        activeGlyphParticles: asciiSys?.count ?? 0,
        activeMistClouds: mistSys?.count ?? 0,
        activeRainParticles: rainSys?.count ?? 0,
        rippleGridSize: sim?.enabled ? sim.gridSize : 0,
        rippleSteps: sim?.totalSteps ?? 0,
        rippleStepMs: +(sim?.lastStepMs ?? 0).toFixed(3),
        reflRenderMs: +(registeredBody ? 0 : 0),
        floatEncoded: sim?.isFloatEncoded ?? true,
        obstacles: obstacleSpheres.length,
      };
    },

    setVisible(on) {
      g.visible = !!on;
      if (asciiSys?.mesh) asciiSys.mesh.visible = !!on && config.asciiParticles;
      if (mistSys?.mesh) mistSys.mesh.visible = !!on && config.mistEnabled;
      if (skyDome?.mesh) skyDome.mesh.visible = !!on && config.cloudsEnabled;
      if (rainSys?.mesh) rainSys.mesh.visible = !!on && config.rainEnabled;
      if (registeredBody) registeredBody.visible = !!on;
    },

    update(dt, game) {
      if (g.visible === false || !(dt > 0)) return;

      // 1. Emit localized waterfall plunge impacts into ping-pong wave heightfield
      plungeAcc += dt * (18 * config.flowSpeed);
      if (sim?.enabled && config.dynamicRipples) {
        const effW = fallWidth * Math.max(0.45, config.waterfallWidth);
        while (plungeAcc >= 1) {
          plungeAcc -= 1;
          const ix = cliffX + (wfrnd() - 0.5) * (effW * 0.68);
          const iz = spillZ + (wfrnd() - 0.5) * 0.72;
          sim.emitImpulse(ix, iz, (-0.11 - wfrnd() * 0.09) * config.rippleAmplitude, 0.42 + wfrnd() * 0.22, 0.18);
        }
      }

      // 2. Rain weather + ASCII Sky Dome integration
      const wMode = game.world?.life?.weather?.mode;
      const dirWet = wMode === 'clear' ? 0 : (game.world?.life?.weather?.wet ?? 0);
      const wet = config.rainEnabled ? Math.max(dirWet, config.rainIntensity) : 0;
      const wAt = game.world?.life?.wind?.at?.(pondX, pondZ) ?? { x: 0.45, z: 0.20 };
      pondMat.uniforms.uRain.value = wet;
      if (riverMat) riverMat.uniforms.uRain.value = wet;
      if (skyDome) {
        skyDome.update(dt, {
          cloudDensity: config.cloudDensity,
          cloudSpeed: config.cloudSpeed,
          moonBrightness: config.moonBrightness,
          windX: wAt.x,
          windZ: wAt.z,
          stormIntensity: wet,
          cameraPos: game.camera?.position ?? null,
        });
        if (wet <= 0.01) skyDome.uniforms.uStormFlash.value = 0.0;
      }
      if (rainSys) {
        if (!config.rainEnabled || wet <= 0.01) {
          if (rainSys.count > 0) rainSys.clear?.();
          rainSys.intensity = 0;
          rainSys.mesh.visible = false;
        } else {
          const focus = game.U?.uFocus?.value ?? game.player?.position ?? { x: pondX, y: 0, z: pondZ };
          rainSys.intensity = wet * activePreset.mistDensity;
          rainSys.update(dt, focus, (rx, rz) => {
            const hit = registeredBody?.containsPoint?.(rx, rz);
            if (hit && sim?.enabled && config.dynamicRipples) {
              sim.emitImpulse(rx, rz, (-0.065 - wet * 0.04) * config.rippleAmplitude, 0.28, 0.03);
              return true;
            }
            return Math.abs(rx - pondX) < 16 && Math.abs(rz - pondZ) < 16;
          });
        }
      }
      if (wet > 0.12 && sim?.enabled && config.dynamicRipples) {
        rainAcc += dt * (4 + wet * 14);
        while (rainAcc >= 1) {
          rainAcc -= 1;
          const a = wfrnd() * TAU;
          const rF = Math.sqrt(wfrnd()) * 0.9;
          const f = wobAt(a);
          const rx = pondX + Math.cos(a) * pondRx * f * rF;
          const rz = pondZ + Math.sin(a) * pondRz * f * rF;
          sim.emitImpulse(rx, rz, (-0.08 - wet * 0.06) * config.rippleAmplitude, 0.30, 0.035);
        }
      }

      // 3. Emit staggered braided GPU-instanced falling ASCII droplet streams ('o O 0 ° . · |')
      if (asciiSys && config.asciiParticles) {
        const effH = (lipY - waterY) * Math.max(0.45, config.waterfallHeight);
        const effTop = waterY + effH;
        const effW = fallWidth * Math.max(0.45, config.waterfallWidth);
        fallAcc += dt * (145 * config.particleDensity * config.flowSpeed * activePreset.particleBudgetScale);
        while (fallAcc >= 1) {
          fallAcc -= 1;
          asciiSys.emitCascadeStream(cliffX, effTop - 0.10, cliffZ + 0.68, effW * 0.96, 1, { count: 11, heightSpan: 0.45, lanes: 5 });
          if (wfrnd() < 0.55) {
            asciiSys.emitCascadeStream(cliffX - effW * 0.35, waterY + effH * 0.78, cliffZ + 0.95, effW * 0.34, 1, { count: 4, heightSpan: 0.32, lanes: 2 });
            asciiSys.emitCascadeStream(cliffX + effW * 0.36, waterY + effH * 0.72, cliffZ + 1.0, effW * 0.32, 1, { count: 4, heightSpan: 0.32, lanes: 2 });
          }
        }
        asciiSys.update(dt, game.time, (hx, hz, str) => {
          sim?.emitImpulse?.(hx, hz, -str * 0.32 * config.rippleAmplitude, 0.36, 0.10);
        });
        asciiSys.reflMesh.visible = activePreset.reflIncludeParticles && asciiSys.count > 0 && config.planarReflections;
      }

      // 4. Emit expanding soft depth-clipped gray-blue cliff base mist driven by world wind
      if (mistSys && config.mistEnabled) {
        const effW = fallWidth * Math.max(0.45, config.waterfallWidth);
        mistAcc += dt * (16 * config.mistOpacity * activePreset.mistDensity);
        while (mistAcc >= 1) {
          mistAcc -= 1;
          mistSys.emitMist(cliffX, spillZ + 0.65, effW * 1.04, 1, wAt.x, wAt.z);
        }
        mistSys.update(dt, wAt.x, wAt.z);
      }

      // 5. Step GPU ping-pong wave heightfield and push current texture to pond + river materials
      if (sim?.enabled && config.dynamicRipples) {
        sim.step(dt);
        pondMat.uniforms.tHeight.value = sim.texture;
        if (riverMat) riverMat.uniforms.tHeight.value = sim.texture;
      }

      if (game.pipeline?.setWaterPlane && config.planarReflections && activePreset.planarReflection) {
        if (game.pipeline.waterPlaneY !== waterY) game.pipeline.setWaterPlane(waterY);
      }
    },

    dispose(game = null) {
      if (registeredBody) game?.water?.unregisterBody?.(registeredBody);
      mainFlowMat.dispose();
      secFlowMat.dispose();
      pondMat.dispose();
      upperSourceMat.dispose();
      riverMat?.dispose?.();
      mainFallMesh.geometry.dispose();
      sideFallL.geometry.dispose();
      sideFallR.geometry.dispose();
      lipStreamMesh.geometry.dispose();
      upperSourceMesh.geometry.dispose();
      pondMesh.geometry.dispose();
      riverMesh?.geometry?.dispose?.();
      sim?.dispose?.();
      asciiSys?.dispose?.();
      mistSys?.dispose?.();
      if (skyDome) {
        skyDome.mesh?.parent?.remove?.(skyDome.mesh);
        skyDome.dispose();
      }
      if (rainSys) {
        rainSys.mesh?.parent?.remove?.(rainSys.mesh);
        rainSys.dispose();
      }
      lightHandle?.remove?.();
    },
  };

  return controller;
}
