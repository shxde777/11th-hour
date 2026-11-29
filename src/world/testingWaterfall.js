import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { gi } from '../render/glyphs.js';
import { COMMON_GLSL } from '../render/shaderLib.js';
import { FLAG } from '../render/materials.js';
import { GlyphParticles } from '../render/particles.js';
import { range } from '../core/rng.js';
import { prep, carve, mul, STONE, buildBoulder, buildFlagstone } from './forest.js';

/**
 * North Sanctuary Cliff Waterfall + Moonlit Reflective Pond for `Testing Grounds` ONLY.
 * Never imported or spawned by any of the 9 campaign boss worlds.
 */
export const WATERFALL_SPOT = Object.freeze({
  cliffX: 0,
  cliffZ: -20.6,
  lipY: 7.2,
  fallWidth: 3.1,
  spillZ: -18.3,
  pondX: 0,
  pondZ: -15.6,
  pondRx: 5.8,
  pondRz: 3.8,
  waterY: 0.048,
});

// Local deterministic cosmetic PRNG so animated mist/droplets never disturb AI replay Math.random
let wSeed = 0x51a7f39b;
const wrnd = () => (wSeed = (Math.imul(wSeed, 1664525) + 1013904223) >>> 0) / 4294967296;

function packGlyphIds(str) {
  return [...str].map((c) => gi(c));
}

function buildWaterfallCurtainGeometry(width, height, cols = 14, rows = 20) {
  const geo = new THREE.BufferGeometry();
  const pos = [];
  const nrm = [];
  const uv = [];
  const idx = [];
  const zLip = WATERFALL_SPOT.cliffZ + 0.55;
  const zBase = WATERFALL_SPOT.spillZ;
  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = bottom plunge, 1 = upper overhang lip
    const archZ = zLip + (zBase - zLip) * Math.pow(1 - v, 0.72);
    const y = 0.02 + v * height;
    const ny = 0.25 + 0.45 * v;
    const nz = 0.92;
    const nl = Math.hypot(ny, nz);
    const w = width * (0.88 + 0.12 * Math.sin(v * Math.PI));
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const x = WATERFALL_SPOT.cliffX + (u - 0.5) * w;
      const waveZ = Math.sin(u * Math.PI * 3.0) * 0.14 * (1 - 0.4 * v);
      pos.push(x, y, archZ + waveZ);
      nrm.push(0, ny / nl, nz / nl);
      uv.push(u, v);
    }
  }
  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = a + stride;
      const e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function buildPondSurfaceGeometry(rx, rz, segs = 36) {
  const geo = new THREE.BufferGeometry();
  const pos = [WATERFALL_SPOT.pondX, WATERFALL_SPOT.waterY, WATERFALL_SPOT.pondZ];
  const nrm = [0, 1, 0];
  const uv = [0.5, 0.5];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const wob = 1 + 0.08 * Math.sin(a * 3 + 0.6) + 0.05 * Math.cos(a * 5 - 0.4);
    const px = WATERFALL_SPOT.pondX + Math.cos(a) * rx * wob;
    const pz = WATERFALL_SPOT.pondZ + Math.sin(a) * rz * wob;
    pos.push(px, WATERFALL_SPOT.waterY, pz);
    nrm.push(0, 1, 0);
    uv.push(0.5 + (px - WATERFALL_SPOT.pondX) / (rx * 2.2), 0.5 + (pz - WATERFALL_SPOT.pondZ) / (rz * 2.2));
  }
  for (let i = 1; i <= segs; i++) idx.push(0, i + 1, i);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function createWaterfallMaterial(U) {
  const fallGlyphs = packGlyphIds(' .:!|Il*°o@#');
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
        // Subtle organic curtain flutter in the cascade
        float sway = sin(uTime * 3.8 + uv.y * 9.0 + uv.x * 7.0) * 0.055 * (1.0 - uv.y * 0.5);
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
        vec2 cellCoord = vec2(vUv.x * 18.0, vUv.y * 34.0 + uTime * 7.2);
        vec2 cell = floor(cellCoord);
        vec2 f = fract(cellCoord);
        vec2 dx = dFdx(cellCoord);
        vec2 dy = dFdy(cellCoord);

        // Multi-stream vertical ribbons with churning lip & base foam
        float lane = noise1(vec2(cell.x * 0.45, cell.y * 0.14 + uTime * 0.6));
        float streak = noise1(vec2(cell.x * 0.9, cell.y * 0.25));
        float sideFade = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        float lipFoam = smoothstep(0.84, 0.99, vUv.y) * sideFade;
        float baseFoam = smoothstep(0.24, 0.0, vUv.y) * smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float lum = clamp((0.34 + 0.56 * lane + 0.32 * streak) * sideFade + lipFoam * 0.48 + baseFoam * 0.62, 0.0, 1.0);

        float gi_idx = uFallG[int(clamp(floor(lum * 11.99), 0.0, 11.0))];
        // Foam at bottom/lip pops bubbles & sparkles, mid-curtain prints falling vertical strokes
        if (baseFoam + lipFoam > 0.35 && hash12(cell * 0.7 + floor(uTime * 10.0) * 0.1) > 0.45) {
          gi_idx = uFallG[7 + int(hash12(cell) * 4.99)];
        }
        float mask = smoothstep(0.12, 0.48, glyphGrad(gi_idx, f, dx, dy));
        if (sideFade < 0.14 && mask < 0.12) discard;

        vec3 deep = vec3(0.07, 0.22, 0.36);
        vec3 mid = vec3(0.26, 0.62, 0.86) + uMoonColor * 0.35;
        vec3 foam = vec3(0.86, 0.96, 1.05);
        vec3 waterCol = mix(deep, mid, clamp(lum * 1.15, 0.0, 1.0));
        waterCol = mix(waterCol, foam, smoothstep(0.62, 0.98, lum));
        vec3 finalCol = mix(vec3(0.015, 0.035, 0.065) * sideFade, waterCol, mask);
        finalCol = applyFog(finalCol, vW);
        gl_FragColor = vec4(finalCol, ${FLAG.NONE.toFixed(1)});
      }
    `,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
  });
}

function createMoonPondMaterial(U) {
  const waterGlyphs = packGlyphIds(' .,~-_=+*o0O@');
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uWaterG: { value: waterGlyphs },
      uPondCenter: { value: new THREE.Vector3(WATERFALL_SPOT.pondX, WATERFALL_SPOT.waterY, WATERFALL_SPOT.pondZ) },
      uSpillSpot: { value: new THREE.Vector2(WATERFALL_SPOT.cliffX, WATERFALL_SPOT.spillZ) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}
      uniform float uWaterG[12];
      uniform vec3 uPondCenter;
      uniform vec2 uSpillSpot;
      varying vec2 vUv;
      varying vec3 vW;

      void main() {
        vec2 cellPos = vec2(vW.x / 0.24, vW.z / 0.30);
        vec2 cell = floor(cellPos);
        vec2 wc = (cell + 0.5) * vec2(0.24, 0.30);
        vec2 local = fract(cellPos);
        vec2 dx = dFdx(cellPos);
        vec2 dy = dFdy(cellPos);

        // Radial ripples from waterfall impact point + slow ambient pond swell
        float dSpill = length(wc - uSpillSpot);
        float w1 = sin(dSpill * 4.8 - uTime * 5.2);
        float w2 = sin(wc.x * 2.1 + uTime * 1.4) * cos(wc.y * 2.6 - uTime * 1.1);
        float spillRing = exp(-dSpill * 0.42) * (0.5 + 0.5 * w1);

        vec3 rNorm = normalize(vec3(
          cos(dSpill * 4.8 - uTime * 5.2) * 0.14 + w2 * 0.08,
          1.0,
          sin(dSpill * 4.8 - uTime * 5.2) * 0.14 + cos(wc.x * 1.9 + uTime) * 0.07
        ));
        vec3 viewV = normalize(vW - uCamPos);
        vec3 refl = reflect(viewV, rNorm);

        // Physical mirror alignment with sky moon + serene scenic lunar reflection disc near pond heart
        float physSpec = pow(max(dot(refl, normalize(uMoonDir)), 0.0), 14.0);
        vec2 toHeart = vec2((wc.x - (uPondCenter.x + 0.35)) / 1.45, (wc.y - (uPondCenter.z + 1.05)) / 1.95);
        float rippleWob = w2 * 0.22 + w1 * exp(-dSpill * 0.35) * 0.16;
        float sliceWave = sin(wc.y * 5.2 - uTime * 2.8) * (0.14 + 0.22 * spillRing);
        float moonDist = length(vec2(toHeart.x + rippleWob * 0.42 + sliceWave * 0.24, toHeart.y * 0.80));
        float mare = 0.80 + 0.20 * sin(toHeart.x * 3.8 + 0.8) * cos(toHeart.y * 3.2 - 0.4);
        float moonDisc = smoothstep(0.98, 0.26, moonDist) * mare;
        float moonHalo = smoothstep(1.28, 0.72, moonDist) * 0.32;
        float moonTrail = smoothstep(1.38, 0.0, abs(wc.x - (uPondCenter.x + 0.35 + rippleWob)))
                        * smoothstep(3.4, 0.2, abs(wc.y - (uPondCenter.z + 1.1)))
                        * (0.45 + 0.55 * sin(wc.y * 6.0 - uTime * 2.4));

        float splashFoam = smoothstep(1.9, 0.25, dSpill) * (0.55 + 0.45 * hash12(cell + floor(uTime * 8.0)));
        float shore = smoothstep(0.49, 0.40, length(vUv - 0.5));
        float shoreRim = (1.0 - smoothstep(0.40, 0.48, length(vUv - 0.5))) * 0.32;

        float lunar = clamp(moonDisc * 0.96 + moonHalo + moonTrail * 0.54 + physSpec * 0.75, 0.0, 1.15);
        float energy = clamp(0.14 + spillRing * 0.46 + splashFoam * 0.85 + shoreRim + lunar * 0.82, 0.0, 1.0);

        // Choose ASCII glyph from dark water ripples -> sparkling crescent moon core
        float gIdx = uWaterG[int(clamp(floor(energy * 11.99), 0.0, 11.0))];
        if (lunar > 0.68 && (0.4 + 0.6 * hash12(cell * 1.1 + floor(uTime * 3.0) * 0.2)) > 0.32) {
          gIdx = uWaterG[8 + int(clamp((lunar - 0.68) * 9.5, 0.0, 3.0))];
        } else if (spillRing > 0.28 && lunar < 0.4) {
          gIdx = uWaterG[2 + int(clamp(spillRing * 6.0, 0.0, 4.0))];
        }
        float gm = smoothstep(0.10, 0.46, glyphGrad(gIdx, local, dx, dy));

        vec3 abyssWater = vec3(0.014, 0.030, 0.058);
        vec3 rippleTint = vec3(0.09, 0.26, 0.42);
        vec3 foamCol = vec3(0.56, 0.84, 1.0);
        vec3 moonGlow = mix(vec3(0.84, 0.90, 1.02), uMoonColor * 2.3 + vec3(0.45, 0.50, 0.62), 0.55);

        vec3 baseCol = mix(abyssWater, rippleTint, smoothstep(0.08, 0.55, spillRing + shoreRim));
        baseCol = mix(baseCol, foamCol, clamp(splashFoam * 0.85, 0.0, 1.0));
        vec3 glyphCol = mix(baseCol * 1.25, moonGlow, smoothstep(0.28, 0.88, lunar));
        vec3 col = mix(abyssWater * (0.65 + 0.35 * shore), glyphCol, gm);
        col += moonGlow * moonDisc * 0.14 * (0.4 + 0.6 * gm);
        col = applyFog(col, vW);
        gl_FragColor = vec4(col, ${FLAG.NONE.toFixed(1)});
      }
    `,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
  });
}

/**
 * Build the North Cliff Waterfall & Moonlit Pond meshes + shore stones + particles inside Testing Grounds.
 */
export function buildTestingWaterfall(rng, U, colliders, { stoneGeos, slabGeos, bare }) {
  const S = WATERFALL_SPOT;
  const g = new THREE.Group();
  g.name = 'testingWaterfall';

  // Flanking crag cliff formations + top overhang rock shelf framing the waterfall plunge
  const cliffBoulders = [
    { x: -3.2, y: 0.0, z: -20.8, s: 2.35, sy: 1.55, col: true },
    { x: 3.2, y: 0.0, z: -20.8, s: 2.35, sy: 1.55, col: true },
    { x: -2.9, y: 3.4, z: -21.2, s: 2.25, sy: 1.65, col: false },
    { x: 2.9, y: 3.4, z: -21.2, s: 2.25, sy: 1.65, col: false },
    { x: -1.4, y: 5.5, z: -21.4, s: 2.4, sy: 1.4, col: false },
    { x: 1.4, y: 5.5, z: -21.4, s: 2.4, sy: 1.4, col: false },
    { x: 0.0, y: 7.35, z: -21.3, s: 2.55, sy: 0.65, col: false },
    { x: -5.4, y: 0.0, z: -18.8, s: 1.75, sy: 1.25, col: true },
    { x: 5.4, y: 0.0, z: -18.8, s: 1.75, sy: 1.25, col: true },
  ];
  for (const c of cliffBoulders) {
    const b = buildBoulder(rng, 0, 0, c.s);
    b.scale(1, c.sy, 1.1);
    b.translate(c.x, c.y, c.z);
    stoneGeos.push(b);
    if (c.col) colliders.add(c.x, c.z, c.s * 0.78, 'stone');
  }
  // Core cliff wall colliders so hero stands cleanly on pond rim without walking into waterfall cavern
  for (const cx of [-2.0, 0.0, 2.0]) colliders.add(cx, -19.8, 1.35, 'stone');

  // Dark carved pond basin bed beneath the reflective surface
  const bed = prep(new THREE.CylinderGeometry(S.pondRx * 1.02, S.pondRx * 1.06, 0.10, 28));
  bed.scale(1, 1, S.pondRz / S.pondRx);
  bed.translate(S.pondX, -0.04, S.pondZ);
  carve(bed, { col: mul(STONE, 0.35), ao: 0.4, moss: 0.25 });
  slabGeos.push(bed);

  // Mossy stepping flagstones around front/side pond shore
  for (let i = 0; i < 14; i++) {
    const a = 0.22 + (i / 13) * (Math.PI - 0.44);
    const px = S.pondX + Math.cos(a) * (S.pondRx + 0.32);
    const pz = S.pondZ + Math.sin(a) * (S.pondRz + 0.28);
    const slab = buildFlagstone(rng, px, pz, range(rng, 1.05, 1.55), range(rng, 0.85, 1.2), a + Math.PI * 0.5);
    slabGeos.push(slab.geo);
  }
  bare.push({ x: S.pondX, z: S.pondZ, r: S.pondRx + 0.95 });

  const waterfallMat = createWaterfallMaterial(U);
  const pondMat = createMoonPondMaterial(U);

  const fallMesh = new THREE.Mesh(buildWaterfallCurtainGeometry(S.fallWidth, S.lipY), waterfallMat);
  fallMesh.name = 'waterfallCurtain';
  fallMesh.frustumCulled = false;

  const pondMesh = new THREE.Mesh(buildPondSurfaceGeometry(S.pondRx, S.pondRz), pondMat);
  pondMesh.name = 'moonlitPond';
  pondMesh.frustumCulled = false;

  g.add(fallMesh, pondMesh);

  // Animated splash mist, waterfall droplets, and lunar surface shimmer particles
  let waterSys = null;
  let mistAcc = 0;
  let fallAcc = 0;

  const controller = {
    group: g,
    waterfallMat,
    pondMat,
    spot: S,
    setup(game) {
      waterSys = new GlyphParticles(game.U, { max: 120, additive: true });
      game.pipeline?.registerParticles?.(waterSys);
      game.lights?.add?.({
        x: S.pondX,
        y: 1.5,
        z: S.spillZ + 0.9,
        color: [0.42, 0.78, 1.05],
        intensity: 1.9,
        radius: 11,
        flicker: 0.08,
      });
    },
    setVisible(on) {
      g.visible = !!on;
      if (waterSys?.mesh) waterSys.mesh.visible = !!on;
    },
    update(dt, game) {
      waterSys?.update(dt, game.time);
      if (!waterSys || g.visible === false) return;

      mistAcc += dt * 16;
      while (mistAcc >= 1) {
        mistAcc -= 1;
        const a = wrnd() * Math.PI * 2;
        const rad = wrnd() * 1.6;
        waterSys.spawn({
          x: S.cliffX + Math.cos(a) * rad,
          y: 0.18 + wrnd() * 0.35,
          z: S.spillZ + Math.sin(a) * 0.65,
          vx: Math.cos(a) * (0.45 + wrnd() * 0.7),
          vy: 0.8 + wrnd() * 1.15,
          vz: 0.25 + wrnd() * 0.65,
          life: 0.65 + wrnd() * 0.45,
          size: 0.24 + wrnd() * 0.14,
          sizeEnd: 0.46,
          glyph: 'o°*·~',
          color: [0.68, 0.92, 1.18],
          colorEnd: [0.16, 0.38, 0.62],
          alpha: 0.58,
          alphaEnd: 0,
          drag: 2.0,
        });
      }

      fallAcc += dt * 22;
      while (fallAcc >= 1) {
        fallAcc -= 1;
        const hFrac = 0.25 + wrnd() * 0.75;
        const fy = 0.3 + hFrac * (S.lipY - 0.5);
        const fz = S.cliffZ + 0.55 + (S.spillZ - (S.cliffZ + 0.55)) * Math.pow(1 - hFrac, 0.72);
        waterSys.spawn({
          x: S.cliffX + (wrnd() - 0.5) * (S.fallWidth * 0.86),
          y: fy,
          z: fz + 0.12,
          vx: (wrnd() - 0.5) * 0.2,
          vy: -4.2 - wrnd() * 2.4,
          vz: 0.35,
          life: 0.35 + wrnd() * 0.22,
          size: 0.18,
          sizeEnd: 0.10,
          glyph: '|!:·',
          color: [0.62, 0.90, 1.15],
          colorEnd: [0.22, 0.52, 0.78],
          alpha: 0.62,
          alphaEnd: 0,
          drag: 0.6,
        });
      }
    },
    dispose() {
      waterfallMat.dispose();
      pondMat.dispose();
      fallMesh.geometry.dispose();
      pondMesh.geometry.dispose();
      waterSys?.clear?.();
      waterSys?.geometry?.dispose?.();
      waterSys?.material?.dispose?.();
    },
  };

  return controller;
}
