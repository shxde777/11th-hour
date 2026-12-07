import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gis } from '../render/glyphs.js';
import { COMMON_GLSL, LAYER_WATER, WATER_RIPPLE_SLOTS } from '../render/shaderLib.js';
import { FLAG } from '../render/materials.js';
import { GlyphParticles } from '../render/particles.js';
import { range } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { prep, carve, paint, mul, STONE, buildBoulder, buildFlagstone } from './forest.js';

/**
 * Moonlit Sanctuary Lake + Cliffside Cascading Waterfall for `?level=cinema` (CINEMA V2).
 * Completely isolated from campaign worlds and Testing Grounds (`testingWaterfall.js` stays untouched).
 */
export const CINEMA_LAKE = Object.freeze({
  x: 1.8,
  z: -10.8,
  rx: 11.4,
  rz: 7.8,
  waterY: 0.14,
});

export const CINEMA_FALL = Object.freeze({
  cliffX: -6.0,
  cliffZ: -19.6,
  lipY: 6.8,
  fallWidth: 3.3,
  spillZ: -17.1,
});

// Deterministic cosmetic PRNG for mist/splash particles (never touches Math.random gameplay determinism)
let cwSeed = 0x73b2194f;
const cwrnd = () => (cwSeed = (Math.imul(cwSeed, 1664525) + 1013904223) >>> 0) / 4294967296;

/** Multi-harmonic organic shoreline radius factor at angle `ang`. */
export function lakeRadiusFactor(ang) {
  return 1.0 + 0.13 * Math.sin(ang * 2 + 0.45) - 0.085 * Math.cos(ang * 3 - 0.55) + 0.05 * Math.sin(ang * 5 + 0.8);
}

/** Normalized radial distance (< 1 = inside lake, 1 = shoreline, > 1 = dry land). */
export function lakeNormRadius(x, z) {
  const dx = (x - CINEMA_LAKE.x) / CINEMA_LAKE.rx;
  const dz = (z - CINEMA_LAKE.z) / CINEMA_LAKE.rz;
  const ang = Math.atan2(dz, dx);
  const f = lakeRadiusFactor(ang);
  return Math.hypot(dx, dz) / f;
}

export function inCinemaLake(x, z, margin = 1.0) {
  return lakeNormRadius(x, z) <= margin;
}

function buildLakeSurfaceGeometry(segs = 64, rings = 10) {
  const S = CINEMA_LAKE;
  const geo = new THREE.BufferGeometry();
  const pos = [S.x, S.waterY, S.z];
  const nrm = [0, 1, 0];
  const shore = [0]; // 0 = deep heart, 1 = shoreline rim
  const idx = [];

  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      const wob = lakeRadiusFactor(a);
      const px = S.x + Math.cos(a) * S.rx * wob * t;
      const pz = S.z + Math.sin(a) * S.rz * wob * t;
      pos.push(px, S.waterY, pz);
      nrm.push(0, 1, 0);
      shore.push(t);
    }
  }

  // Center fan
  for (let i = 1; i <= segs; i++) idx.push(0, i + 1, i);
  // Concentric rings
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
  geo.setIndex(idx);
  return geo;
}

function buildCinemaWaterfallGeometry(width, height, cols = 14, rows = 20) {
  const F = CINEMA_FALL;
  const geo = new THREE.BufferGeometry();
  const pos = [];
  const nrm = [];
  const uv = [];
  const idx = [];
  const zLip = F.cliffZ + 0.52;
  const zBase = F.spillZ;
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const archZ = zLip + (zBase - zLip) * Math.pow(1 - v, 0.72);
    const y = CINEMA_LAKE.waterY - 0.02 + v * (height - CINEMA_LAKE.waterY + 0.02);
    const ny = 0.25 + 0.45 * v;
    const nz = 0.92;
    const nl = Math.hypot(ny, nz);
    const w = width * (0.88 + 0.12 * Math.sin(v * Math.PI));
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const x = F.cliffX + (u - 0.5) * w;
      const waveZ = Math.sin(u * Math.PI * 3.0) * 0.14 * (1 - 0.4 * v);
      pos.push(x, y, archZ + waveZ);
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
  return geo;
}

function buildShorelineReeds(rng) {
  const parts = [];
  const S = CINEMA_LAKE;
  // Sheltered eastern, western & south-west shoreline bays (clear of stone causeway at z~0..4, x~0.5)
  const bands = [
    [0.10, 0.42, 42], // SE curve
    [0.64, 1.05, 48], // SW curve clear of stone walkway
    [1.82, 2.28, 34], // far W cove
    [-0.45, -0.05, 36], // E cove
  ];
  for (const [a0, a1, n] of bands) {
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * (a1 - a0) + range(rng, -0.03, 0.03);
      const rad = lakeRadiusFactor(a) * range(rng, 0.90, 1.03);
      const rx = S.x + Math.cos(a) * S.rx * rad;
      const rz = S.z + Math.sin(a) * S.rz * rad;
      if (Math.abs(rx - 0.5) < 2.3 && rz > -5.5 && rz < 2.0) continue; // preserve causeway entry
      const clump = 2 + Math.floor(rng() * 3);
      for (let b = 0; b < clump; b++) {
        const h = range(rng, 0.76, 1.44);
        const stalk = prep(new THREE.BoxGeometry(0.055, h, 0.032, 1, 4, 1));
        stalk.translate(0, h * 0.5, 0);
        stalk.rotateZ(range(rng, -0.18, 0.18));
        stalk.rotateY(rng() * TAU);
        stalk.translate(rx + range(rng, -0.22, 0.22), 0.0, rz + range(rng, -0.22, 0.22));
        paint(stalk, {
          col: (_x, py) => {
            const t = Math.min(1, py / Math.max(h, 0.1));
            return [0.035 + 0.055 * t, 0.085 + 0.155 * t, 0.042 + 0.045 * t];
          },
          flag: FLAG.LEAF,
          sway: (_x, py) => Math.pow(Math.max(0, Math.min(1.15, py / Math.max(h, 0.1))), 1.35) * 0.94,
          ao: (_x, py) => 0.42 + 0.58 * Math.min(1, py / Math.max(h, 0.1)),
        });
        parts.push(stalk);
      }
    }
  }
  return parts;
}

function createCinemaWaterfallMaterial(U) {
  const fallGlyphs = gis(' .:|!Il*/~°o@');
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uFallG: { value: fallGlyphs },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float sway = sin(uTime * 3.8 + uv.y * 9.0 + uv.x * 7.0) * 0.055 * (1.0 - uv.y * 0.45);
        wp.z += sway;
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}
      uniform float uFallG[12];
      varying vec2 vUv;
      varying vec3 vW;
      float noise1(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
          mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        if (dot(vec4(vW, 1.0), uClipPlane) < 0.0) discard;
        vec2 cellCoord = vec2(vUv.x * 20.0, vUv.y * 38.0 + uTime * 8.2);
        vec2 cell = floor(cellCoord);
        vec2 f = fract(cellCoord);
        vec2 dx = dFdx(cellCoord), dy = dFdy(cellCoord);

        float lane = noise1(vec2(cell.x * 0.52, cell.y * 0.12 + uTime * 0.62));
        float streak = noise1(vec2(cell.x * 1.15, cell.y * 0.22));
        float sideFade = smoothstep(0.02, 0.22, vUv.x) * smoothstep(0.98, 0.78, vUv.x);
        float lipFoam = smoothstep(0.84, 0.99, vUv.y) * sideFade;
        float baseFoam = smoothstep(0.28, 0.0, vUv.y) * smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float lum = clamp((0.24 + 0.54 * lane + 0.32 * streak) * sideFade + lipFoam * 0.42 + baseFoam * 0.58, 0.0, 1.0);

        float gi_idx = uFallG[int(clamp(floor(lum * 8.99), 0.0, 8.0))];
        if (baseFoam + lipFoam > 0.34 && hash12(cell * 0.7 + floor(uTime * 10.0) * 0.1) > 0.42) {
          gi_idx = uFallG[8 + int(hash12(cell) * 3.99)];
        }
        float mask = smoothstep(0.14, 0.52, glyphGrad(gi_idx, f, dx, dy));
        if (mask < 0.15 || lum * sideFade < 0.12) discard;

        vec3 deep = vec3(0.035, 0.085, 0.13);
        vec3 mid = vec3(0.16, 0.34, 0.44) + uMoonColor * 0.24;
        vec3 foam = vec3(0.62, 0.76, 0.86);
        vec3 waterCol = mix(deep, mid, clamp(lum * 1.1, 0.0, 1.0));
        waterCol = mix(waterCol, foam, smoothstep(0.58, 0.96, lum));
        vec3 finalCol = applyFog(waterCol * mask, vW);
        gl_FragColor = vec4(finalCol, ${FLAG.NONE.toFixed(1)});
      }
    `,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
  });
}

function createCinemaLakeMaterial(U) {
  // Ordered calm ripples -> bright concentric arc glyphs ('(', ')', '/', '\', '~') inspired by Reference 01
  const lakeGlyphs = gis(' .,:;~-=+*)(/\\');
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uLakeG: { value: lakeGlyphs },
      uWaterfallSpot: { value: new THREE.Vector2(CINEMA_FALL.cliffX, CINEMA_FALL.spillZ) },
      uRain: { value: 0 },
      tRefl: { value: null },
      tSceneDepth: { value: null },
      uReflMatrix: { value: new THREE.Matrix4() },
      uReflOn: { value: 0 },
      uDepthReady: { value: 0 },
      uInvViewProj: { value: new THREE.Matrix4() },
      uNear: { value: 1 },
      uFar: { value: 200 },
      uRes: { value: new THREE.Vector2(1280, 720) },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uReflMatrix;
      attribute float aShore;
      varying vec3 vW;
      varying vec4 vReflCoord;
      varying float vShore;
      varying float vViewZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vShore = aShore;
        vReflCoord = uReflMatrix * wp;
        vec4 mv = viewMatrix * wp;
        vViewZ = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}
      #define WATER_RIPPLES ${WATER_RIPPLE_SLOTS}
      uniform vec4 uWaterRipples[WATER_RIPPLES];
      uniform vec2 uWaterfallSpot;
      uniform float uLakeG[14];
      uniform float uRain;
      uniform sampler2D tRefl;
      uniform sampler2D tSceneDepth;
      uniform float uReflOn;
      uniform float uDepthReady;
      uniform float uNear;
      uniform float uFar;
      uniform vec2 uRes;
      varying vec3 vW;
      varying vec4 vReflCoord;
      varying float vShore;
      varying float vViewZ;

      float linSceneDepth(vec2 uv) {
        float z = texture2D(tSceneDepth, clamp(uv, vec2(0.001), vec2(0.999))).r * 2.0 - 1.0;
        return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 1e-4);
      }

      void main() {
        vec2 cellSize = vec2(0.22, 0.28);
        vec2 cellPos = vec2(vW.x / cellSize.x, vW.z / cellSize.y);
        vec2 cell = floor(cellPos);
        vec2 wc = (cell + 0.5) * cellSize;
        vec2 local = fract(cellPos);
        vec2 dx = dFdx(cellPos), dy = dFdy(cellPos);

        // 1. Ambient capillary water swells + waterfall plunge rings
        float dFall = length(wc - uWaterfallSpot);
        float wFall = sin(dFall * 4.6 - uTime * 5.6);
        float fallWave = exp(-dFall * 0.28) * (0.5 + 0.5 * wFall);
        float swell1 = sin(wc.x * 1.45 + uTime * 1.15) * cos(wc.y * 1.85 - uTime * 0.92);
        float swell2 = sin((wc.x + wc.y) * 2.9 - uTime * 1.75) * 0.5;
        vec2 normGrad = vec2(
          cos(dFall * 4.6 - uTime * 5.6) * exp(-dFall * 0.28) * (wc.x - uWaterfallSpot.x) / max(dFall, 0.2) * 0.22
            + (swell1 * 0.07 + swell2 * 0.04),
          cos(dFall * 4.6 - uTime * 5.6) * exp(-dFall * 0.28) * (wc.y - uWaterfallSpot.y) / max(dFall, 0.2) * 0.22
            + (cos(wc.x * 1.45 + uTime * 1.15) * 0.06 - swell2 * 0.04)
        );

        // 2. Interactive player, horse, splash, and raindrop concentric ripples
        float ringCrest = 0.0;
        vec2 ringTangent = vec2(1.0, 0.0);
        for (int i = 0; i < WATER_RIPPLES; i++) {
          vec4 R = uWaterRipples[i];
          if (R.w <= 0.001) continue;
          float age = uTime - R.z;
          if (age < 0.0 || age > 2.6) continue;
          vec2 delta = wc - R.xy;
          float d = length(delta);
          float front = age * 2.25;
          float diff = d - front;
          float env = exp(-(diff * diff) * 3.8) * exp(-age * 1.05) * R.w * exp(-d * 0.14);
          if (env > 0.02) {
            float wave = sin(diff * 8.5);
            normGrad += (delta / max(d, 0.08)) * wave * env * 0.34;
            float crest = env * (0.5 + 0.5 * wave);
            if (crest > ringCrest) {
              ringCrest = crest;
              ringTangent = delta / max(d, 0.08);
            }
          }
        }

        // 3. Depth-aware shoreline & submerged actor/rock boundary from copied depth buffer
        vec2 fragUv = clamp(gl_FragCoord.xy / max(uRes, vec2(1.0)), vec2(0.001), vec2(0.999));
        float waterThick = (1.0 - vShore) * 0.45;
        if (uDepthReady > 0.5) {
          float sceneD = linSceneDepth(fragUv);
          float dDelta = max(0.0, sceneD - vViewZ);
          waterThick = min(dDelta, max(dDelta * 0.85, (1.0 - vShore) * 0.55));
        }
        float shoreFade = smoothstep(1.0, 0.89, vShore) * smoothstep(0.005, 0.11, waterThick + 0.03 * (1.0 - vShore));
        float contactRing = smoothstep(0.18, 0.02, waterThick) * smoothstep(0.0, 0.04, waterThick) * smoothstep(0.98, 0.72, vShore);
        float splashFoam = smoothstep(2.4, 0.3, dFall) * (0.52 + 0.48 * hash12(cell + floor(uTime * 8.0)));

        // 4. Sample live planar reflection with ripple warp, actor contrast decode & scanline shimmer
        vec3 reflCol = vec3(0.0);
        float reflAlpha = 0.0;
        if (uReflOn > 0.5) {
          vec2 rUv = vReflCoord.xy / max(vReflCoord.w, 1e-4);
          float scan = sin(gl_FragCoord.y * 0.9 + uTime * 3.1) * 0.002;
          vec2 warpUv = clamp(rUv + vec2(normGrad.x * 0.036 + scan, normGrad.y * 0.048), vec2(0.003), vec2(0.997));
          vec4 rawRefl = texture2D(tRefl, warpUv);
          reflAlpha = rawRefl.a;
          float rippleBar = 0.76 + 0.24 * sin(gl_FragCoord.y * 1.35 + uTime * 2.6 + normGrad.x * 18.0);
          vec3 rc = rawRefl.rgb;
          if (reflAlpha > 0.415 && reflAlpha < 0.555) {
            // Hero / Horse / Skeleton reflection boost (raw pre-ASCII hero shading is dark charcoal)
            rc = rc * 2.2 + vec3(0.022, 0.028, 0.036) * step(0.005, luma(rc) + reflAlpha);
          } else if (reflAlpha < 0.03) {
            // Void sky / distant dark foliage stays ultra-low so obsidian contrast mirrors trees & ruins
            rc *= 0.25;
          } else {
            rc *= 0.85;
          }
          reflCol = rc * rippleBar;
        }

        // 5. Physical surface lighting: Deep Obsidian #080d12 glass + sharp lunar sparkle
        vec3 nW = normalize(vec3(-normGrad.x, 1.0, -normGrad.y));
        vec3 V = normalize(uCamPos - vW);
        float fresnel = mix(0.36, 0.90, pow(1.0 - max(dot(nW, V), 0.0), 2.2));
        vec3 Rdir = reflect(-V, nW);
        float moonSpec = pow(max(dot(Rdir, normalize(uMoonDir)), 0.0), 96.0);
        vec3 plLight = pointLights(vW, nW, 0.25) * (0.08 + 0.14 * fresnel);

        vec3 abyss = vec3(0.0025, 0.005, 0.009); // deep linear #080d12 obsidian core
        vec3 shallowBed = vec3(0.006, 0.014, 0.013);
        vec3 rippleTint = vec3(0.025, 0.068, 0.095);
        float actorBoost = (reflAlpha > 0.415 && reflAlpha < 0.555) ? 0.85 : fresnel;
        vec3 waterBase = mix(shallowBed, abyss, smoothstep(0.03, 0.24, waterThick));
        vec3 surfaceCol = mix(waterBase, reflCol, actorBoost * uReflOn * (1.0 - 0.5 * splashFoam));
        surfaceCol += rippleTint * (fallWave * 0.28 + contactRing * 0.42);
        surfaceCol += uMoonColor * moonSpec * 0.42 + plLight;
        surfaceCol = mix(surfaceCol, vec3(0.42, 0.62, 0.72), clamp(splashFoam * 0.72 + contactRing * 0.16, 0.0, 0.85));

        // 6. Subtle ASCII wave & concentric ripple arc glyph strokes (Reference 01 aesthetic)
        float calmWave = 0.5 + 0.5 * (swell1 * 0.65 + swell2 * 0.35);
        float reflLum = luma(reflCol);
        float gIdx = uLakeG[2 + int(clamp(floor(calmWave * 4.8 + reflLum * 2.2), 0.0, 5.0))];
        if (splashFoam > 0.34 || contactRing > 0.38) {
          gIdx = uLakeG[6 + int(clamp(hash12(cell + floor(uTime * 6.0)) * 3.9, 0.0, 3.0))];
        }
        if (ringCrest > 0.18) {
          float s = abs(ringTangent.x);
          if (s > 0.65) gIdx = ringTangent.x > 0.0 ? uLakeG[10] : uLakeG[11];
          else if (ringTangent.x * ringTangent.y > 0.15) gIdx = uLakeG[12];
          else if (ringTangent.x * ringTangent.y < -0.15) gIdx = uLakeG[13];
          else gIdx = uLakeG[5];
        }
        float gm = smoothstep(0.14, 0.50, glyphGrad(gIdx, local, dx, dy));
        float glyphMix = clamp(ringCrest * 0.82 + contactRing * 0.38 + splashFoam * 0.56 + (0.035 + 0.06 * calmWave + moonSpec * 0.35), 0.0, 0.88);
        vec3 arcCol = mix(uMoonColor * 0.36 + vec3(0.04, 0.09, 0.12), vec3(0.48, 0.64, 0.74), clamp(ringCrest * 1.1 + splashFoam * 0.65 + moonSpec * 0.8, 0.0, 1.0));
        vec3 col = mix(surfaceCol * (0.96 + 0.04 * gm), max(surfaceCol * 1.15, arcCol), gm * glyphMix);

        // Soft shoreline bank feathering into dark wet soil & moss
        vec3 bankSoil = vec3(0.008, 0.015, 0.013);
        col = mix(bankSoil, col, shoreFade);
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
 * Build the Moonlit Sanctuary Lake, NW Cascading Waterfall, Shore Crags, and Swaying Reeds
 * inside `Cinema Grove` (`?level=cinema`).
 */
export function buildCinemaWater(rng, U, colliders, { stoneGeos, slabGeos, bare }) {
  const S = CINEMA_LAKE;
  const F = CINEMA_FALL;
  const group = new THREE.Group();
  group.name = 'cinemaWater';

  // 1. NW Cliff Waterfall boulders & cavern wall colliders (allow wading around shallow lake!)
  const cliffCrags = [
    { x: F.cliffX - 3.1, y: 0.0, z: F.cliffZ + 0.2, s: 2.3, sy: 1.55, col: true },
    { x: F.cliffX + 3.0, y: 0.0, z: F.cliffZ + 0.2, s: 2.2, sy: 1.50, col: true },
    { x: F.cliffX - 2.8, y: 3.1, z: F.cliffZ - 0.3, s: 2.2, sy: 1.65, col: false },
    { x: F.cliffX + 2.7, y: 3.1, z: F.cliffZ - 0.3, s: 2.15, sy: 1.55, col: false },
    { x: F.cliffX - 1.3, y: 5.2, z: F.cliffZ - 0.5, s: 2.25, sy: 1.35, col: false },
    { x: F.cliffX + 1.3, y: 5.2, z: F.cliffZ - 0.5, s: 2.25, sy: 1.35, col: false },
    { x: F.cliffX, y: 6.9, z: F.cliffZ - 0.4, s: 2.45, sy: 0.62, col: false },
    { x: F.cliffX - 5.2, y: 0.0, z: F.cliffZ + 2.1, s: 1.65, sy: 1.25, col: true },
    { x: F.cliffX - 2.0, y: 0.0, z: F.spillZ + 0.35, s: 1.05, sy: 0.82, col: true },
    { x: F.cliffX + 2.0, y: 0.0, z: F.spillZ + 0.35, s: 1.02, sy: 0.80, col: true },
  ];
  for (const c of cliffCrags) {
    const b = buildBoulder(rng, 0, 0, c.s);
    b.scale(1, c.sy, 1.1);
    b.translate(c.x, c.y, c.z);
    stoneGeos.push(b);
    if (c.col) {
      colliders.add(c.x, c.z, c.s * 0.78, 'stone');
      bare.push({ x: c.x, z: c.z, r: c.s * 1.05 });
    }
  }
  for (const cx of [-2.0, 0.0, 2.0]) colliders.add(F.cliffX + cx, F.cliffZ + 1.1, 1.35, 'stone');

  // 2. Mossy shore stones & sunken shoal flagstones framing the south/west wading banks
  const shoreCount = 16;
  for (let i = 0; i < shoreCount; i++) {
    const a = 0.25 + (i / (shoreCount - 1)) * (Math.PI - 0.45);
    const rad = lakeRadiusFactor(a);
    const sx = S.x + Math.cos(a) * S.rx * rad * range(rng, 0.95, 1.03);
    const sz = S.z + Math.sin(a) * S.rz * rad * range(rng, 0.95, 1.03);
    if (Math.abs(sx - 0.5) < 1.9 && sz > -5.0) continue; // keep pier causeway cleanly joined
    if (i % 3 === 0) {
      const boulder = buildBoulder(rng, sx, sz, range(rng, 0.65, 1.05));
      stoneGeos.push(boulder);
      colliders.add(sx, sz, 0.62, 'boulder');
      bare.push({ x: sx, z: sz, r: 1.1 });
    } else {
      const slab = buildFlagstone(rng, sx, sz, range(rng, 0.95, 1.55), range(rng, 0.78, 1.22), a + Math.PI * 0.5);
      slab.geo.translate(0, 0.02, 0);
      slabGeos.push(slab.geo);
      bare.push({ x: sx, z: sz, r: 0.95 });
    }
  }

  // (Standing grass hugs the elliptical lake edge via cinemaArena.js grass.density without a circular bare cutout)

  // 3. Shoreline swaying reeds (rendered alongside trees/props so wind front & reflections include them)
  const reedGeos = buildShorelineReeds(rng);
  const reedGeo = reedGeos.length ? mergeGeometries(reedGeos) : null;

  // 4. Reflective lake mesh (LAYER_WATER) & NW cliff waterfall curtain + upper cliff feeder brook
  const fallMat = createCinemaWaterfallMaterial(U);
  const lakeMat = createCinemaLakeMaterial(U);
  const lakeMesh = new THREE.Mesh(buildLakeSurfaceGeometry(), lakeMat);
  lakeMesh.name = 'cinemaMoonLake';
  lakeMesh.frustumCulled = false;
  lakeMesh.layers.set(LAYER_WATER);

  const fallMesh = new THREE.Mesh(buildCinemaWaterfallGeometry(F.fallWidth, F.lipY), fallMat);
  fallMesh.name = 'cinemaWaterfallCurtain';
  fallMesh.frustumCulled = false;

  const streamGeo = new THREE.PlaneGeometry(F.fallWidth * 0.78, 3.2, 6, 6);
  streamGeo.rotateX(-Math.PI * 0.5);
  streamGeo.translate(F.cliffX, F.lipY - 0.04, F.cliffZ - 1.15);
  const streamMesh = new THREE.Mesh(streamGeo, fallMat);
  streamMesh.name = 'cinemaCliffStream';
  streamMesh.frustumCulled = false;
  group.add(lakeMesh, fallMesh, streamMesh);

  // Ripple ring pool & crisp cascade splash droplets controller (no hazy lake mist)
  let waterSys = null;
  let splashAcc = 0;
  let fallAcc = 0;
  let rainAcc = 0;
  let rippleSlot = 0;
  let lastPlayerX = NaN;
  let lastPlayerZ = NaN;
  let stepAccum = 0;
  let wasAirborne = false;

  const emitRipple = (x, z, time, strength = 0.85) => {
    const slots = U.uWaterRipples?.value;
    if (!slots || !slots.length) return;
    slots[rippleSlot % slots.length].set(x, z, time, strength);
    rippleSlot = (rippleSlot + 1) % slots.length;
  };

  return {
    group,
    reedGeo,
    lakeMesh,
    fallMesh,
    lakeMat,
    fallMat,
    waterY: S.waterY,
    emitRipple,
    setup(game) {
      // Wire pipeline planar reflection uniforms & water elevation cleanly
      const pipe = game.pipeline;
      if (pipe) {
        pipe.setWaterPlane?.(S.waterY);
        const wr = pipe.uWaterRefl;
        if (wr) {
          lakeMat.uniforms.tRefl = wr.tRefl;
          lakeMat.uniforms.tSceneDepth = wr.tSceneDepth;
          lakeMat.uniforms.uReflMatrix = wr.uReflMatrix;
          lakeMat.uniforms.uReflOn = wr.uReflOn;
          lakeMat.uniforms.uDepthReady = wr.uDepthReady;
          lakeMat.uniforms.uInvViewProj = wr.uInvViewProj;
          lakeMat.uniforms.uNear = wr.uNear;
          lakeMat.uniforms.uFar = wr.uFar;
          lakeMat.uniforms.uRes = wr.uRes;
        }
      }
      waterSys = new GlyphParticles(game.U, { max: 160, additive: true });
      pipe?.registerParticles?.(waterSys);
      // Cool moonlight spill at waterfall plunge (gentle radius so dark lake glass stays rich)
      game.lights?.add?.({
        x: F.cliffX,
        y: 2.2,
        z: F.spillZ + 0.4,
        color: [0.42, 0.72, 0.96],
        intensity: 1.15,
        radius: 8.5,
        flicker: 0.06,
      });
      // Seed initial gentle concentric plunge ripple so lake immediately shimmers
      emitRipple(F.cliffX, F.spillZ, game.time ?? 0, 0.75);
    },
    setVisible(on) {
      group.visible = !!on;
      if (waterSys?.mesh) waterSys.mesh.visible = !!on;
    },
    update(dt, game) {
      waterSys?.update(dt, game.time);
      if (!group.visible) return;
      const t = game.time ?? 0;

      // Crisp waterfall plunge spray droplets & falling water streaks (no smoky mist)
      if (waterSys) {
        splashAcc += dt * 14;
        while (splashAcc >= 1) {
          splashAcc -= 1;
          const a = cwrnd() * TAU;
          const rad = cwrnd() * 1.15;
          waterSys.spawn({
            x: F.cliffX + Math.cos(a) * rad,
            y: S.waterY + 0.08 + cwrnd() * 0.20,
            z: F.spillZ + Math.sin(a) * 0.55,
            vx: Math.cos(a) * (0.45 + cwrnd() * 0.55),
            vy: 0.85 + cwrnd() * 0.95,
            vz: 0.24 + cwrnd() * 0.50,
            life: 0.36 + cwrnd() * 0.22,
            size: 0.14 + cwrnd() * 0.08,
            sizeEnd: 0.06,
            glyph: "o·':",
            color: [0.72, 0.92, 1.14],
            colorEnd: [0.22, 0.44, 0.68],
            alpha: 0.65,
            alphaEnd: 0,
            drag: 2.2,
          });
        }

        fallAcc += dt * 22;
        while (fallAcc >= 1) {
          fallAcc -= 1;
          const hFrac = 0.25 + cwrnd() * 0.75;
          const fy = S.waterY + 0.25 + hFrac * (F.lipY - 0.55);
          const fz = F.cliffZ + 0.52 + (F.spillZ - (F.cliffZ + 0.52)) * Math.pow(1 - hFrac, 0.72);
          waterSys.spawn({
            x: F.cliffX + (cwrnd() - 0.5) * (F.fallWidth * 0.85),
            y: fy,
            z: fz + 0.12,
            vx: (cwrnd() - 0.5) * 0.2,
            vy: -4.2 - cwrnd() * 2.2,
            vz: 0.32,
            life: 0.35 + cwrnd() * 0.2,
            size: 0.18,
            sizeEnd: 0.1,
            glyph: '|!:·',
            color: [0.62, 0.88, 1.10],
            colorEnd: [0.22, 0.48, 0.72],
            alpha: 0.6,
            alphaEnd: 0,
            drag: 0.6,
          });
        }
      }

      // Interactive dynamic ripples from player / warhorse wading & landing
      const p = game.player?.position;
      if (p) {
        const px = p.x, py = p.y ?? 0, pz = p.z;
        const inLake = inCinemaLake(px, pz, 0.98);
        const air = py > 0.25;
        if (inLake) {
          if (wasAirborne && !air) {
            emitRipple(px, pz, t, game.player?.mounted ? 1.25 : 0.95);
          } else if (!air && Number.isFinite(lastPlayerX + lastPlayerZ)) {
            const moved = Math.hypot(px - lastPlayerX, pz - lastPlayerZ);
            stepAccum += moved;
            if (stepAccum >= (game.player?.mounted ? 1.05 : 0.85)) {
              stepAccum = 0;
              emitRipple(px, pz, t, game.player?.mounted ? 0.95 : 0.72);
              waterSys?.spawn?.({
                x: px + (cwrnd() - 0.5) * 0.35,
                y: S.waterY + 0.08,
                z: pz + (cwrnd() - 0.5) * 0.35,
                vx: (cwrnd() - 0.5) * 0.9,
                vy: 0.85 + cwrnd() * 0.6,
                vz: (cwrnd() - 0.5) * 0.9,
                life: 0.42,
                size: 0.14,
                sizeEnd: 0.22,
                glyph: '·o~',
                color: [0.75, 0.92, 1.05],
                colorEnd: [0.2, 0.4, 0.55],
                alpha: 0.62,
                alphaEnd: 0,
                drag: 3.0,
              });
            }
          }
        }
        wasAirborne = air;
        lastPlayerX = px;
        lastPlayerZ = pz;
      }

      // Ambient raindrop ripples when storm/drizzle weather wets the sanctuary
      const wet = game.world?.life?.weather?.wet ?? 0;
      lakeMat.uniforms.uRain.value = wet;
      if (wet > 0.12) {
        rainAcc += dt * (2.5 + wet * 9.0);
        while (rainAcc >= 1) {
          rainAcc -= 1;
          const a = cwrnd() * TAU;
          const rFrac = Math.sqrt(cwrnd()) * 0.92;
          const f = lakeRadiusFactor(a);
          const rx = S.x + Math.cos(a) * S.rx * f * rFrac;
          const rz = S.z + Math.sin(a) * S.rz * f * rFrac;
          emitRipple(rx, rz, t, 0.35 + wet * 0.35);
        }
      }
    },
    dispose() {
      lakeMat.dispose();
      fallMat.dispose();
      lakeMesh.geometry.dispose();
      fallMesh.geometry.dispose();
      streamMesh.geometry.dispose();
      waterSys?.clear?.();
      waterSys?.geometry?.dispose?.();
      waterSys?.material?.dispose?.();
    },
  };
}
