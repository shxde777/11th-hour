import * as THREE from 'three';
import { LAYER_WATER, LAYER_WATER_REFL } from '../shaderLib.js';

/**
 * Water Quality Presets (`low` | `medium` | `high` | `ultra`).
 * Controls reflection resolution/activation, GPU ripple simulation grid,
 * waterfall particle density, and refraction sampling cost cleanly per preset.
 */
export const WATER_QUALITY_PRESETS = Object.freeze({
  off: Object.freeze({
    id: 'off',
    planarReflection: false,
    reflScale: 0,
    reflGrassRatio: 0,
    reflCullDist: 28,
    reflIncludeParticles: false,
    reflInterval: 1,
    refraction: false,
    rippleMode: 'off',
    rippleGridSize: 0,
    particleBudgetScale: 0.25,
    mistDensity: 0.3,
  }),
  low: Object.freeze({
    id: 'low',
    planarReflection: false,
    reflScale: 0.25,
    reflGrassRatio: 0.0,
    reflCullDist: 28,
    reflIncludeParticles: false,
    reflInterval: 2,
    refraction: false,
    rippleMode: 'analytical',
    rippleGridSize: 0,
    particleBudgetScale: 0.35,
    mistDensity: 0.45,
  }),
  medium: Object.freeze({
    id: 'medium',
    planarReflection: true,
    reflScale: 0.35,
    reflGrassRatio: 0.24,
    reflCullDist: 36,
    reflIncludeParticles: true,
    reflInterval: 1,
    refraction: true,
    rippleMode: 'gpu',
    rippleGridSize: 128,
    particleBudgetScale: 0.72,
    mistDensity: 0.78,
  }),
  high: Object.freeze({
    id: 'high',
    planarReflection: true,
    reflScale: 0.50,
    reflGrassRatio: 0.42,
    reflCullDist: 44,
    reflIncludeParticles: true,
    reflInterval: 1,
    refraction: true,
    rippleMode: 'gpu',
    rippleGridSize: 128,
    particleBudgetScale: 1.0,
    mistDensity: 1.0,
  }),
  ultra: Object.freeze({
    id: 'ultra',
    planarReflection: true,
    reflScale: 0.65,
    reflGrassRatio: 0.62,
    reflCullDist: 58,
    reflIncludeParticles: true,
    reflInterval: 1,
    refraction: true,
    rippleMode: 'gpu',
    rippleGridSize: 256,
    particleBudgetScale: 1.45,
    mistDensity: 1.25,
  }),
});

export function resolveWaterPreset(mode) {
  const k = typeof mode === 'string' ? mode.trim().toLowerCase() : 'high';
  return WATER_QUALITY_PRESETS[k] ?? WATER_QUALITY_PRESETS.high;
}

const _sgn = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);
const _clipCamSpace = new THREE.Vector4();
const _qVec = new THREE.Vector4();
const _normalMatrix = new THREE.Matrix3();
const _invTranspose = new THREE.Matrix4();

/**
 * Modify a perspective projection matrix in-place so its near clipping plane aligns
 * exactly with an oblique world-space water plane (Eric Lengyel / Game Programming Gems 5).
 * Eliminates all underwater / behind-mirror geometry leakage without shader discards alone.
 *
 * @param {THREE.Matrix4} projMat Target projection matrix to update cleanly
 * @param {THREE.Matrix4} camMatrixWorldInverse Reflected camera's `matrixWorldInverse`
 * @param {THREE.Vector3} planePoint Any point on the water plane in world space
 * @param {THREE.Vector3} planeNormal Unit normal pointing into the visible reflected half-space (+Y for floor pond)
 * @param {number} [clipBias=0.0] Small offset in meters (-0.01..0.02) to prevent seam cracks
 */
export function applyObliqueNearPlaneClip(projMat, camMatrixWorldInverse, planePoint, planeNormal, clipBias = 0.008) {
  // Transform plane point & normal from world space into reflected camera view space
  const ptView = planePoint.clone().applyMatrix4(camMatrixWorldInverse);
  _invTranspose.copy(camMatrixWorldInverse).invert().transpose();
  _normalMatrix.setFromMatrix4(_invTranspose);
  const nView = planeNormal.clone().applyMatrix3(_normalMatrix).normalize();

  // Only apply when camera looks onto the reflecting side; otherwise keep standard near plane
  const d = -ptView.dot(nView) + clipBias;
  _clipCamSpace.set(nView.x, nView.y, nView.z, d);

  const e = projMat.elements;
  // Sign-matched opposite frustum corner in clip space -> view space via standard projection terms
  const cx = (_sgn(_clipCamSpace.x) + e[8]) / e[0];
  const cy = (_sgn(_clipCamSpace.y) + e[9]) / e[5];
  const cz = -1.0;
  const cw = (1.0 + e[10]) / e[14];
  _qVec.set(cx, cy, cz, cw);

  const dot = _clipCamSpace.dot(_qVec);
  if (Math.abs(dot) < 1e-6) return false;

  const scale = 2.0 / dot;
  // Replace 3rd row of projection matrix (elements 2, 6, 10, 14 in column-major THREE.Matrix4)
  e[2] = _clipCamSpace.x * scale;
  e[6] = _clipCamSpace.y * scale;
  e[10] = _clipCamSpace.z * scale + 1.0;
  e[14] = _clipCamSpace.w * scale;
  return true;
}

/**
 * Pure mirror transform matrix across horizontal plane `y = wy`.
 */
export function buildHorizontalReflectionMatrix(wy, out = new THREE.Matrix4()) {
  return out.set(
    1, 0, 0, 0,
    0, -1, 0, 2 * wy,
    0, 0, 1, 0,
    0, 0, 0, 1,
  );
}

/**
 * Coordinates real-time Planar Reflection + Oblique Near-Plane Clipping + Depth & Scene Color
 * blitting for underwater refraction & shorelines without WebGL2 framebuffer feedback loops.
 */
export class PlanarReflectionSystem {
  constructor(pipeline) {
    this.pipe = pipeline;
    this.preset = WATER_QUALITY_PRESETS.high;
    this.enabled = true;
    this.refractionEnabled = true;
    this.obliqueClip = true;
    this.frameCounter = 0;
    this.lastRenderMs = 0;
    this.lastReflTris = 0;
    this.lastReflCalls = 0;

    const rtOpts = {
      type: pipeline.rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    };
    this.reflectionRT = pipeline.reflectionRT ?? new THREE.WebGLRenderTarget(1, 1, rtOpts);
    this.depthCopyRT = pipeline.depthCopyRT ?? new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    this.colorCopyRT = new THREE.WebGLRenderTarget(1, 1, {
      type: pipeline.rtType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    });

    this.reflCam = pipeline.reflCam ?? new THREE.PerspectiveCamera();
    this.reflCam.layers.set(0);
    this.reflCam.layers.enable(LAYER_WATER_REFL);

    this._reflFwd = new THREE.Vector3();
    this._reflTarget = new THREE.Vector3();
    this._planePt = new THREE.Vector3();
    this._planeNrm = new THREE.Vector3(0, 1, 0);
    this._reflBias = new THREE.Matrix4().set(
      0.5, 0, 0, 0.5,
      0, 0.5, 0, 0.5,
      0, 0, 0.5, 0.5,
      0, 0, 0, 1,
    );
    this._clipTagged = new WeakSet();
    this._grassRef = undefined;
    this._cachedSkipped = [];
  }

  setQuality(mode) {
    // Support legacy 'high' | 'low' | 'off' and full 4-tier 'low' | 'medium' | 'high' | 'ultra'
    this.preset = resolveWaterPreset(mode);
    return this.preset;
  }

  resize(W, H) {
    const scale = Math.max(0.25, this.preset.reflScale || 0.5);
    const rw = Math.max(1, Math.round(W * scale));
    const rh = Math.max(1, Math.round(H * scale));
    if (this.preset.planarReflection && (this.reflectionRT.width !== rw || this.reflectionRT.height !== rh)) {
      this.reflectionRT.setSize(rw, rh);
    }
    if (this.depthCopyRT.width !== W || this.depthCopyRT.height !== H) {
      this.depthCopyRT.setSize(W, H);
    }
    if (this.colorCopyRT.width !== W || this.colorCopyRT.height !== H) {
      this.colorCopyRT.setSize(W, H);
    }
  }

  _tagClipMat(mat) {
    if (!mat || !mat.fragmentShader || this._clipTagged.has(mat)) return;
    this._clipTagged.add(mat);
    if (mat.fragmentShader.includes('USE_CLIP_PLANE') && mat.defines?.USE_CLIP_PLANE === undefined) {
      mat.defines = { ...(mat.defines ?? {}), USE_CLIP_PLANE: 1 };
      mat.needsUpdate = true;
    }
  }

  _enableClipOnObject(obj) {
    if (!obj) return;
    const m = obj.material;
    if (m) {
      if (Array.isArray(m)) {
        for (let i = 0; i < m.length; i++) this._tagClipMat(m[i]);
      } else {
        this._tagClipMat(m);
      }
    }
    const ch = obj.children;
    if (ch) {
      for (let i = 0; i < ch.length; i++) this._enableClipOnObject(ch[i]);
    }
  }

  renderReflection(wy) {
    const P = this.pipe;
    const wr = P.uWaterRefl;
    if (
      !this.enabled
      || wy === null
      || !this.preset.planarReflection
      || P.reflectionQuality === 'off'
      || P.armoryMode
    ) {
      wr.uReflOn.value = 0;
      return false;
    }

    this.frameCounter++;
    const interval = this.preset.reflInterval || 1;
    if (interval > 1 && (this.frameCounter % interval) !== 1 && wr.uReflOn.value > 0.5) {
      return true;
    }

    this._enableClipOnObject(P.scene);
    this.resize(Math.max(1, P.width | 0), Math.max(1, P.height | 0));

    const r = P.renderer;
    const scene = P.scene;
    const cam = P.camera;
    const rcam = this.reflCam;
    const U = P.U;

    const e = cam.matrixWorld.elements;
    const fwd = this._reflFwd.set(-e[8], -e[9], -e[10]).normalize();
    const tgt = this._reflTarget.set(
      cam.position.x + fwd.x * 12,
      2 * wy - (cam.position.y + fwd.y * 12),
      cam.position.z + fwd.z * 12,
    );
    rcam.position.set(cam.position.x, 2 * wy - cam.position.y, cam.position.z);
    rcam.up.set(e[4], -e[5], e[6]).normalize();
    rcam.fov = cam.fov;
    rcam.aspect = cam.aspect;
    rcam.near = cam.near;
    rcam.far = cam.far;
    rcam.layers.set(0);
    if (this.preset.reflIncludeParticles) rcam.layers.enable(LAYER_WATER_REFL);
    // Explicitly NEVER enable LAYER_WATER (3) on rcam to prevent recursive mirror feedback
    rcam.layers.disable(LAYER_WATER);
    rcam.lookAt(tgt);
    rcam.updateMatrixWorld(true);
    rcam.matrixWorldInverse.copy(rcam.matrixWorld).invert();
    rcam.projectionMatrix.copy(cam.projectionMatrix);

    // Texture projective coordinates MUST match un-obliqued reflected view-projection!
    wr.uReflMatrix.value
      .copy(this._reflBias)
      .multiply(rcam.projectionMatrix)
      .multiply(rcam.matrixWorldInverse);
    wr.uInvViewProj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    wr.uNear.value = cam.near;
    wr.uFar.value = cam.far;
    wr.uRes.value.set(P.width, P.height);

    // Apply Eric Lengyel Oblique Near-Plane Clipping directly into rcam projectionMatrix
    if (this.obliqueClip && cam.position.y > wy + 0.02) {
      this._planePt.set(0, wy, 0);
      this._planeNrm.set(0, 1, 0);
      applyObliqueNearPlaneClip(rcam.projectionMatrix, rcam.matrixWorldInverse, this._planePt, this._planeNrm, 0.008);
    }
    rcam.projectionMatrixInverse.copy(rcam.projectionMatrix).invert();

    if (this._grassRef === undefined) this._grassRef = scene.getObjectByName?.('grass') ?? null;
    const gGeo = this._grassRef?.geometry;
    const savedGrassCount = gGeo?.isInstancedBufferGeometry ? gGeo.instanceCount : null;
    const savedClip = U.uClipPlane.value.clone();
    const savedCamPos = U.uCamPos.value.clone();
    const savedPS = U.uPlayerScreen.value.clone();
    const savedCull = U.uCullDist.value;
    const prevClear = r.autoClear;
    const prevTarget = r.getRenderTarget?.() ?? null;

    // Temporarily hide underwater/opt-out geometry (e.g. pond basins) during mirror pass
    const hiddenNodes = this._cachedSkipped;
    hiddenNodes.length = 0;
    scene.traverse((obj) => {
      if (obj !== scene && obj.visible && obj.userData?.skipReflection) {
        obj.visible = false;
        hiddenNodes.push(obj);
      }
    });

    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    try {
      U.uClipPlane.value.set(0, 1, 0, -wy + 0.015);
      U.uCamPos.value.copy(rcam.position);
      U.uPlayerScreen.value.z = -1e9;
      U.uCullDist.value = Math.min(savedCull, this.preset.reflCullDist || 44);
      if (savedGrassCount !== null && Number.isFinite(savedGrassCount)) {
        const ratio = this.preset.reflGrassRatio ?? 0.28;
        gGeo.instanceCount = Math.max(0, Math.round(savedGrassCount * ratio));
      }
      r.autoClear = true;
      r.setRenderTarget(this.reflectionRT);
      r.setClearColor(U.uFogColor.value, 0);
      r.clear();
      const prevCalls = r.info?.render?.calls ?? 0;
      const prevTris = r.info?.render?.triangles ?? 0;
      r.render(scene, rcam);
      if (r.info?.render) {
        this.lastReflCalls = Math.max(0, r.info.render.calls - prevCalls);
        this.lastReflTris = Math.max(0, r.info.render.triangles - prevTris);
      }
      wr.uReflOn.value = 1;
      return true;
    } catch (err) {
      wr.uReflOn.value = 0;
      console.warn('[PlanarReflectionSystem] skipped frame', err);
      return false;
    } finally {
      if (t0) this.lastRenderMs = performance.now() - t0;
      for (let i = 0; i < hiddenNodes.length; i++) hiddenNodes[i].visible = true;
      hiddenNodes.length = 0;
      U.uClipPlane.value.copy(savedClip);
      U.uCamPos.value.copy(savedCamPos);
      U.uPlayerScreen.value.copy(savedPS);
      U.uCullDist.value = savedCull;
      if (savedGrassCount !== null && gGeo) gGeo.instanceCount = savedGrassCount;
      r.autoClear = prevClear;
      if (prevTarget !== undefined) r.setRenderTarget(prevTarget);
    }
  }

  /**
   * Blit both opaque scene depth AND opaque scene color into separate read-only targets
   * before drawing `LAYER_WATER` into `sceneRT`. Prevents WebGL2 self-feedback loops.
   */
  copySceneDepthAndColor() {
    const P = this.pipe;
    const r = P.renderer;
    const wr = P.uWaterRefl;
    const gl = typeof r.getContext === 'function' ? r.getContext() : null;
    const props = r.properties;
    if (!gl || typeof gl.blitFramebuffer !== 'function' || !props || !r.state?.bindFramebuffer) {
      wr.uDepthReady.value = 0;
      if (wr.uRefractReady) wr.uRefractReady.value = 0;
      return;
    }
    try {
      const dstDepthFb = props.get(this.depthCopyRT).__webglFramebuffer;
      if (!dstDepthFb) {
        r.setRenderTarget(this.depthCopyRT);
        r.clearDepth?.();
      }
      if (this.refractionEnabled && this.preset.refraction) {
        const dstColFb = props.get(this.colorCopyRT).__webglFramebuffer;
        if (!dstColFb) {
          r.setRenderTarget(this.colorCopyRT);
          r.clearColor?.();
        }
      }
      const src = props.get(P.sceneRT).__webglFramebuffer;
      const dstDepth = props.get(this.depthCopyRT).__webglFramebuffer;
      const dstCol = props.get(this.colorCopyRT).__webglFramebuffer;
      if (!src || !dstDepth) {
        wr.uDepthReady.value = 0;
        if (wr.uRefractReady) wr.uRefractReady.value = 0;
        r.setRenderTarget(P.sceneRT);
        return;
      }

      const st = r.state;
      st.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
      st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dstDepth);
      gl.blitFramebuffer(0, 0, P.width, P.height, 0, 0, P.width, P.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      wr.uDepthReady.value = 1;

      if (this.refractionEnabled && this.preset.refraction && dstCol) {
        st.bindFramebuffer(gl.READ_FRAMEBUFFER, src);
        st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, dstCol);
        gl.blitFramebuffer(0, 0, P.width, P.height, 0, 0, P.width, P.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        if (wr.uRefractReady) wr.uRefractReady.value = 1;
      } else if (wr.uRefractReady) {
        wr.uRefractReady.value = 0;
      }

      st.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
      r.setRenderTarget(P.sceneRT);
    } catch {
      wr.uDepthReady.value = 0;
      if (wr.uRefractReady) wr.uRefractReady.value = 0;
      r.setRenderTarget(P.sceneRT);
    }
  }

  dispose() {
    this.reflectionRT?.dispose?.();
    this.depthCopyRT?.dispose?.();
    this.colorCopyRT?.dispose?.();
  }
}
