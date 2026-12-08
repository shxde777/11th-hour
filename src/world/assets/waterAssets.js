import * as THREE from 'three';
import { gi } from '../../render/glyphs.js';
import { COMMON_GLSL, LAYER_WATER } from '../../render/shaderLib.js';
import { FLAG } from '../../render/materials.js';
import { TAU } from '../../core/math.js';
import { prep, carve, paint, mul, STONE, buildBoulder, buildFlagstone } from '../forest.js';
import {
  buildCurvedWaterfallGeometry,
  buildOrganicWaterSurfaceGeo,
  createWaterfallFlowMaterial,
  WaterAsciiGlyphSystem,
  WaterfallMistSystem,
} from '../../render/water/waterfallSystem.js';
import { createReflectiveWaterMaterial } from '../../render/water/waterMaterial.js';
import { AsciiRainSystem } from '../../render/weather/asciiWeatherSky.js';

/**
 * 26 Reusable Reference-Accurate Water & Weather Assets (`src/world/assets/waterAssets.js`).
 * Registered cleanly into `SHARED_ASSET_REGISTRY` so Testing Sandbox Studio &
 * Open World Creator can place, transform, customize, serialize (parameters only),
 * simulate, and dispose any water or ASCII weather piece without GPU resource leaks.
 */
export const WATER_ASSET_TYPES = Object.freeze([
  {
    id: 'water_cliff_waterfall',
    name: 'Water 01 · Cliff Waterfall Basin',
    subCategory: 'Waterfalls & Basins',
    characteristics: 'Stepped rocky cliff chute with multi-stream flow & GPU-instanced falling ASCII o/O/° droplets.',
    footprint: { w: 7.5, d: 6.5, h: 7.4 },
    regions: ['all'],
    defaults: { width: 4.0, height: 6.8, waterY: 0.06, flowSpeed: 1.0, particleDensity: 1.0 },
  },
  {
    id: 'water_multi_tier_cascade',
    name: 'Water 02 · Multi-Tier Cascade Fall',
    subCategory: 'Waterfalls & Basins',
    characteristics: 'Two-step rocky cascade breaking water over mossy granite shelves with diverging jets.',
    footprint: { w: 6.4, d: 6.2, h: 6.2 },
    regions: ['all'],
    defaults: { width: 3.4, height: 5.8, waterY: 0.06, flowSpeed: 1.1 },
  },
  {
    id: 'water_reflective_pond',
    name: 'Water 03 · Reflective Sanctuary Pond',
    subCategory: 'Reflective Ponds & Pools',
    characteristics: 'Organic stone-rimmed reflective water basin with Fresnel mirror, depth absorption & refraction.',
    footprint: { w: 9.0, d: 7.0, h: 0.5 },
    regions: ['all'],
    defaults: { rx: 4.2, rz: 3.2, waterY: 0.05 },
  },
  {
    id: 'water_shallow_creek_stream',
    name: 'Water 04 · Shallow Creek Stream',
    subCategory: 'Streams & Channels',
    characteristics: 'Directional scrolling creek segment lined with wet gravel banks and cobblestone pebbles.',
    footprint: { w: 3.6, d: 8.5, h: 0.45 },
    regions: ['all'],
    defaults: { width: 2.8, length: 8.2, waterY: 0.05, flowSpeed: 1.25 },
  },
  {
    id: 'water_wet_cliff_rock_cluster',
    name: 'Water 05 · Wet Mossy Cliff Cluster',
    subCategory: 'Wet Rocks & Shorelines',
    characteristics: 'Darkened specular wet granite formation capped with emerald ASCII moss.',
    footprint: { w: 5.2, d: 4.4, h: 4.2 },
    regions: ['all'],
    defaults: { wetness: 0.85 },
  },
  {
    id: 'water_submerged_stone_set',
    name: 'Water 06 · Submerged Pool Stones',
    subCategory: 'Wet Rocks & Shorelines',
    characteristics: 'Cluster of shallow submerged boulders tuned to trigger waterline foam & refraction lens bends.',
    footprint: { w: 4.5, d: 4.5, h: 1.1 },
    regions: ['all'],
    defaults: { waterY: 0.05 },
  },
  {
    id: 'water_foam_patch_emitter',
    name: 'Water 07 · Foam & Plunge Churn Patch',
    subCategory: 'Splashes & Foam',
    characteristics: 'Animated churning surface foam collar with dynamic froth glyphs around waterfall impacts.',
    footprint: { w: 3.6, d: 3.6, h: 0.25 },
    regions: ['all'],
    defaults: { radius: 1.65, flowSpeed: 1.0 },
  },
  {
    id: 'water_mist_cloud_emitter',
    name: 'Water 08 · Cliff-Base Mist Cloud Emitter',
    subCategory: 'Splashes & Foam',
    characteristics: 'Depth-softened low-lying horizontal mist plume drifting smoothly across wet rock and water.',
    footprint: { w: 4.8, d: 4.2, h: 1.8 },
    regions: ['all'],
    defaults: { mistDensity: 1.0 },
  },
  {
    id: 'water_ascii_glyph_emitter',
    name: 'Water 09 · ASCII o-Glyph Waterfall Emitter',
    subCategory: 'Splashes & Foam',
    characteristics: 'Configurable GPU-instanced falling lowercase o / O / ° / . / · / | / ~ water droplet curtain.',
    footprint: { w: 4.0, d: 2.2, h: 6.0 },
    regions: ['all'],
    defaults: { width: 3.6, height: 5.8, particleDensity: 1.25 },
  },
  {
    id: 'water_shoreline_rock_ring',
    name: 'Water 10 · Shoreline Flagstone & Boulder Ring',
    subCategory: 'Wet Rocks & Shorelines',
    characteristics: 'Walkable perimeter stones & wet boulders enclosing custom Sanctuary basins.',
    footprint: { w: 8.6, d: 8.6, h: 1.2 },
    regions: ['all'],
    defaults: { rx: 3.8, rz: 3.4 },
  },
  {
    id: 'water_rock_obstacle_divider',
    name: 'Water 11 · Mid-Stream Divider Boulder',
    subCategory: 'Wet Rocks & Shorelines',
    characteristics: 'Dark wet deflector boulder that splits falling cascades and scatters tiny droplets radially.',
    footprint: { w: 2.2, d: 2.0, h: 1.8 },
    regions: ['all'],
    defaults: { radius: 0.95 },
  },
  {
    id: 'water_ripple_pool_zone',
    name: 'Water 12 · Dynamic Ripple Sanctuary Pool',
    subCategory: 'Reflective Ponds & Pools',
    characteristics: 'Shallow mirrored courtyard basin responsive to player footsteps, mounted horse hooves & slams.',
    footprint: { w: 7.2, d: 7.2, h: 0.35 },
    regions: ['all'],
    defaults: { rx: 3.4, rz: 3.4, waterY: 0.05 },
  },
  {
    id: 'water_ambient_rain_zone',
    name: 'Water 13 · Raindrop Puddle Water Pad',
    subCategory: 'Reflective Ponds & Pools',
    characteristics: 'Shallow stone depression reflective sheet with continuous ambient raindrop ring disturbances.',
    footprint: { w: 4.8, d: 4.8, h: 0.2 },
    regions: ['all'],
    defaults: { rx: 2.2, rz: 2.1, waterY: 0.04 },
  },
  {
    id: 'water_waterfall_lip_cap',
    name: 'Water 14 · Overhanging Waterfall Spout Lip',
    subCategory: 'Waterfalls & Basins',
    characteristics: 'Elevated mossy ledge & swift upper feeder stream launching water smoothly outward.',
    footprint: { w: 5.4, d: 4.0, h: 4.8 },
    regions: ['all'],
    defaults: { width: 3.2, height: 4.4 },
  },
  {
    id: 'water_stone_channel_curb',
    name: 'Water 15 · Ashlar Stone Water Channel',
    subCategory: 'Streams & Channels',
    characteristics: 'Carved Gothic stone canal curb containing a fast dark-fantasy flowing conduit.',
    footprint: { w: 3.8, d: 8.0, h: 1.1 },
    regions: ['all'],
    defaults: { width: 2.2, length: 7.8, flowSpeed: 1.4 },
  },
  {
    id: 'water_lily_moss_float',
    name: 'Water 16 · Floating Sanctuary Moss Cluster',
    subCategory: 'Wet Rocks & Shorelines',
    characteristics: 'Swaying surface moss mats and water reeds anchored gently along quiet pond margins.',
    footprint: { w: 3.4, d: 3.4, h: 0.85 },
    regions: ['all'],
    defaults: {},
  },
  {
    id: 'water_misty_plunge_basin',
    name: 'Water 17 · Deep Plunge Bowl & Foam Rim',
    subCategory: 'Reflective Ponds & Pools',
    characteristics: 'Deep carved rock cauldron catching high-velocity waterfalls with dense aerated mist.',
    footprint: { w: 8.2, d: 7.4, h: 0.7 },
    regions: ['all'],
    defaults: { rx: 3.8, rz: 3.2, waterY: 0.06 },
  },
  {
    id: 'water_gorge_backdrop_prefab',
    name: 'Water 18 · Full Waterfall Sanctuary Prefab',
    subCategory: 'Waterfalls & Basins',
    characteristics: 'Complete drop-in Moonlit Gorge + Dual-Layer Cascade + Reflective Basin + Mist + ASCII o-Particles.',
    footprint: { w: 12.0, d: 11.5, h: 7.8 },
    regions: ['all'],
    defaults: { width: 4.0, height: 7.0, rx: 5.4, rz: 4.2, waterY: 0.06 },
  },
  {
    id: 'water_small_ascii_waterfall',
    name: 'Water 19 · Small ASCII Cascade',
    subCategory: 'Waterfalls & Basins',
    characteristics: 'Compact hillside ASCII o/O/° waterfall spout for creeks and rocky steps.',
    footprint: { w: 4.2, d: 3.8, h: 3.8 },
    regions: ['all'],
    defaults: { width: 2.1, height: 3.4, rx: 2.2, rz: 1.9, waterY: 0.05 },
  },
  {
    id: 'water_medium_ascii_waterfall',
    name: 'Water 20 · Medium ASCII Gorge Fall',
    subCategory: 'Waterfalls & Basins',
    characteristics: 'Mid-scale gorge waterfall with protruding stone divider & circular plunge spray.',
    footprint: { w: 6.2, d: 5.6, h: 5.6 },
    regions: ['all'],
    defaults: { width: 3.0, height: 5.2, rx: 3.4, rz: 2.8, waterY: 0.05 },
  },
  {
    id: 'water_river_bend',
    name: 'Water 21 · Curved ASCII River Bend',
    subCategory: 'Streams & Channels',
    characteristics: 'Sweeping 90-degree dark river bend with clustered circular o/°/~ surface flow glyphs.',
    footprint: { w: 9.0, d: 9.0, h: 0.5 },
    regions: ['all'],
    defaults: { width: 2.9, radius: 5.2, waterY: 0.05, flowSpeed: 1.3 },
  },
  {
    id: 'water_lake_segment',
    name: 'Water 22 · Deep Moonlit Reflective Lake',
    subCategory: 'Reflective Ponds & Pools',
    characteristics: 'Wide deep mirror-surface basin tuned for cratered Moon & sky cloud reflections.',
    footprint: { w: 14.0, d: 11.5, h: 0.5 },
    regions: ['all'],
    defaults: { rx: 6.4, rz: 5.0, waterY: 0.05 },
  },
  {
    id: 'water_impact_emitter',
    name: 'Water 23 · Waterfall Plunge Impact Cauldron',
    subCategory: 'Splashes & Foam',
    characteristics: 'Dense upwelling cauldron of circular o O ° * · ASCII splash droplets bursting over dark water.',
    footprint: { w: 4.0, d: 4.0, h: 2.8 },
    regions: ['all'],
    defaults: { radius: 1.8, particleDensity: 1.25 },
  },
  {
    id: 'water_ripple_source',
    name: 'Water 24 · Active Stone Ripple Pulse',
    subCategory: 'Splashes & Foam',
    characteristics: 'Mossy spring rock continuously emitting periodic outward wave rings onto nearby water.',
    footprint: { w: 3.2, d: 3.2, h: 0.9 },
    regions: ['all'],
    defaults: { radius: 0.72, waterY: 0.05 },
  },
  {
    id: 'water_rain_emitter',
    name: 'Water 25 · ASCII Diagonal Rain Zone',
    subCategory: 'Weather & Sky',
    characteristics: 'World-space wind-slanted / | \' ASCII rain shower with ground and pool droplet splashes.',
    footprint: { w: 14.0, d: 14.0, h: 10.0 },
    regions: ['all'],
    defaults: { rainIntensity: 0.72, width: 14.0 },
  },
  {
    id: 'water_cloud_system',
    name: 'Water 26 · ASCII Storm Cloud Deck',
    subCategory: 'Weather & Sky',
    characteristics: 'Overhead drifting ASCII cloud canopy (0 8 o ° : .) that darkens ambient sky and mirrors in ponds.',
    footprint: { w: 18.0, d: 18.0, h: 4.0 },
    regions: ['all'],
    defaults: { cloudDensity: 0.72, cloudSpeed: 1.0 },
  },
]);

export const WATER_ASSET_BY_ID = Object.freeze(
  Object.fromEntries(WATER_ASSET_TYPES.map((w) => [w.id, w]))
);

function createFoamPatchMaterial(U) {
  const gIds = [gi(' '), gi('.'), gi('·'), gi('°'), gi('o'), gi('O'), gi('~'), gi('*')];
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uFoamG: { value: gIds } },
    vertexShader: /* glsl */ `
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
      uniform float uFoamG[8];
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        if (r > 0.98) discard;
        float ring = smoothstep(0.98, 0.35, r);
        float churn = sin(r * 14.0 - uTime * 5.8 + sin(vUv.x * 9.0) * 1.4) * 0.5 + 0.5;
        vec2 cc = vUv * 20.0 + vec2(0.0, uTime * 2.5);
        float gm = glyphGrad(uFoamG[int(clamp(floor(churn * 7.99), 0.0, 7.0))], fract(cc), dFdx(cc), dFdy(cc));
        float a = ring * (0.28 + 0.62 * churn) * (0.45 + 0.55 * gm);
        if (a < 0.08) discard;
        vec3 col = applyFog(mix(vec3(0.45, 0.72, 0.90), vec3(0.88, 0.96, 1.04), churn), vW);
        gl_FragColor = vec4(col * a, ${FLAG.NONE.toFixed(1)});
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Construct any of the 18 modular Water Assets locally at origin `(0, 0, 0)` so
 * `spawnSharedAsset` applies transform + OBB/Collider sync cleanly.
 */
export function buildWaterAssetById(assetId, rng, U, { scale = 1, custom = {} } = {}) {
  const def = WATER_ASSET_BY_ID[assetId];
  const defs = { ...(def?.defaults ?? {}), ...(custom ?? {}) };
  const stones = [];
  const slabs = [];
  const leaves = [];
  const customMeshes = [];
  const colliders = [];
  const disposables = [];
  const waterBodies = [];
  const updaters = [];

  const waterY = defs.waterY ?? 0.055;
  const addWetBoulder = (bx, by, bz, s, sy = 1.0, wet = 0.78, colR = 0) => {
    // Quantized angular fractured slate/basalt boulder with crisp geological facets (never rounded balls)
    const b = prep(new THREE.IcosahedronGeometry(s * 0.94, 1));
    const pa = b.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const vx = pa.getX(i), vy = pa.getY(i), vz = pa.getZ(i);
      const qy = Math.round(vy * 3.8) / 3.8;
      const planeCut = Math.sin(vx * 2.3 + vz * 1.9 + qy * 2.1);
      const strata = 0.80 + 0.24 * Math.sign(planeCut) * Math.pow(Math.abs(planeCut), 0.65) + 0.12 * Math.cos(vz * 3.2 - vx * 2.6);
      pa.setXYZ(
        i,
        Math.round(vx * strata * 16) / 16,
        Math.round((vy > 0 ? vy * 0.76 : vy * 0.48) * strata * 16) / 16,
        Math.round(vz * strata * 16) / 16,
      );
    }
    if (b.index) b.toNonIndexed();
    b.computeVertexNormals();
    b.scale(1.16, sy, 1.08);
    b.rotateY(rng() * TAU);
    b.translate(bx, by, bz);
    carve(b, {
      col: mul(STONE, 0.84 - wet * 0.46),
      ao: 0.42 + (1 - wet) * 0.34,
      moss: (_px, _py, _pz, _nx, ny) => (wet > 0.40 ? (ny > 0.28 ? 0.68 : 0.18) : 0.14),
    });
    stones.push(b);
    if (colR > 0) colliders.push({ x: bx, z: bz, r: colR, kind: 'stone' });
  };

  const addWaterDisc = (rx, rz, isStream = false, spillX = 0, spillZ = -rz * 0.45) => {
    const { geo, wobAt } = buildOrganicWaterSurfaceGeo({
      x: 0, z: 0, waterY, rx, rz, segs: 40, rings: 8,
    });
    const mat = createReflectiveWaterMaterial(U, {
      waterY,
      spillX,
      spillZ,
      flowDir: [0, 1],
      flowSpeed: defs.flowSpeed ?? 1.0,
      distortionScale: isStream ? 0.52 : 0.38,
      roughness: isStream ? 0.24 : 0.18,
      isStream,
    });
    const m = new THREE.Mesh(geo, mat);
    m.name = assetId;
    m.layers.set(LAYER_WATER);
    m.frustumCulled = false;
    customMeshes.push(m);
    disposables.push(geo, mat);
    // Basin bedrock floor below water
    const bed = prep(new THREE.CylinderGeometry(rx * 1.02, rx * 1.05, 0.12, 24));
    bed.scale(1, 1, rz / rx);
    bed.translate(0, -0.22, 0);
    carve(bed, { col: [0.06, 0.10, 0.14], ao: 0.55, moss: 0.32 });
    slabs.push(bed);
    waterBodies.push({ rx, rz, waterY, wobAt, mesh: m, mat });
    return { m, mat, wobAt };
  };

  const addCascade = (cx, lipY, zLip, zBase, w, obstacles = []) => {
    const fMat = createWaterfallFlowMaterial(U, { layerBias: 0.22 });
    const fGeo = buildCurvedWaterfallGeometry({
      x: cx, zLip, zBase, yBottom: waterY - 0.02, yTop: lipY, width: w, cols: 16, rows: 18,
    });
    const fMesh = new THREE.Mesh(fGeo, fMat);
    fMesh.name = `${assetId}_cascade`;
    fMesh.frustumCulled = false;
    customMeshes.push(fMesh);
    disposables.push(fGeo, fMat);

    // Visible upper feed channel flowing into the waterfall lip
    const srcGeo = new THREE.PlaneGeometry(w * 0.86, 1.7, 6, 8);
    srcGeo.rotateX(-Math.PI * 0.5);
    srcGeo.translate(cx, lipY + 0.04, zLip - 0.85);
    const srcMesh = new THREE.Mesh(srcGeo, fMat);
    srcMesh.name = `${assetId}_upper_source`;
    srcMesh.frustumCulled = false;
    customMeshes.push(srcMesh);
    disposables.push(srcGeo);

    // Local self-contained GPU-instanced falling 'o' glyph particle stream + splash cauldron
    const pSys = new WaterAsciiGlyphSystem(U, { max: 1100, gravity: -11.4, waterY, obstacles });
    pSys.densityScale = defs.particleDensity ?? 1.25;
    pSys.mesh.position.set(0, 0, 0);
    customMeshes.push(pSys.mesh);
    disposables.push(pSys);
    let acc = 0;
    for (let s = 0; s < 5; s++) {
      pSys.emitCascadeStream(cx, lipY - 0.06, zLip + 0.16, w * 0.88, 1, { count: 24, heightSpan: (lipY - waterY) * 0.90 });
    }
    updaters.push((dt, t) => {
      acc += dt * 22 * (defs.particleDensity ?? 1.25);
      while (acc >= 1) {
        acc -= 1;
        pSys.emitCascadeStream(cx, lipY - 0.06, zLip + 0.16, w * 0.86, 1, { count: 4 });
        if ((acc * 10 | 0) % 2 === 0) {
          pSys.emitSplash(cx + (Math.random() - 0.5) * w * 0.6, waterY + 0.06, zBase + 0.12, 2);
        }
      }
      pSys.update(dt, t);
    });
  };

  switch (assetId) {
    case 'water_cliff_waterfall':
    case 'water_gorge_backdrop_prefab':
    case 'water_small_ascii_waterfall':
    case 'water_medium_ascii_waterfall': {
      const h = defs.height ?? 6.8;
      const w = defs.width ?? 4.0;
      const rx = defs.rx ?? 4.8;
      const rz = defs.rz ?? 3.8;
      addWetBoulder(-w * 0.65, 0, -2.5, 2.0 * (w / 4), 1.5, 0.65, 1.4);
      addWetBoulder(w * 0.65, 0, -2.5, 2.0 * (w / 4), 1.5, 0.65, 1.4);
      addWetBoulder(0, h * 0.45, -3.1, 2.5 * (w / 4), 1.4, 0.8, 0);
      addWetBoulder(0, h, -2.6, 2.3 * (w / 4), 0.6, 0.7, 0);
      const obs = [
        { x: -0.75 * (w / 4), y: h * 0.48, z: -1.4, r: 0.68 * (w / 4) },
        { x: 0.82 * (w / 4), y: h * 0.30, z: -1.1, r: 0.62 * (w / 4) },
      ];
      for (const o of obs) addWetBoulder(o.x, o.y - 0.35, o.z, o.r, 0.8, 0.92, 0);
      addWaterDisc(rx, rz, false, 0, -1.35);
      addCascade(0, h, -2.1, -0.95, w, obs);
      if (assetId === 'water_gorge_backdrop_prefab') {
        addWetBoulder(-rx * 0.78, 0, 0.6, 1.35, 0.95, 0.85, 0.95);
        addWetBoulder(rx * 0.78, 0, 0.6, 1.35, 0.95, 0.85, 0.95);
      }
      break;
    }
    case 'water_multi_tier_cascade': {
      const h = defs.height ?? 5.8;
      addWetBoulder(-1.9, 0, -2.2, 1.6, 1.3, 0.65, 1.1);
      addWetBoulder(1.9, 0, -2.2, 1.6, 1.3, 0.65, 1.1);
      addWetBoulder(0, h * 0.52, -1.8, 1.85, 0.55, 0.82, 0);
      addCascade(0, h, -2.1, -1.3, 2.8, []);
      addCascade(0, h * 0.55, -1.45, -0.3, 3.3, []);
      addWaterDisc(3.2, 2.6, false, 0, -0.4);
      break;
    }
    case 'water_reflective_pond':
    case 'water_lake_segment':
    case 'water_ripple_pool_zone':
    case 'water_ambient_rain_zone':
    case 'water_misty_plunge_basin': {
      const rx = defs.rx ?? 3.6;
      const rz = defs.rz ?? 3.0;
      const { mat } = addWaterDisc(rx, rz, false, 0, 0);
      if (assetId === 'water_ambient_rain_zone') mat.uniforms.uRain.value = 0.85;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.25;
        addWetBoulder(Math.cos(a) * rx * 0.96, -0.08, Math.sin(a) * rz * 0.96, 0.62, 0.62, 0.88, 0.45);
      }
      if (assetId === 'water_misty_plunge_basin') {
        const mSys = new WaterfallMistSystem(U, { max: 80, waterY });
        for (let m = 0; m < 14; m++) mSys.emitMist(0, -0.3, 2.2, 1);
        customMeshes.push(mSys.mesh);
        disposables.push(mSys);
        let mAcc = 0;
        updaters.push((dt) => {
          mAcc += dt * 7;
          while (mAcc >= 1) { mAcc -= 1; mSys.emitMist(0, -0.2, 2.2, 1); }
          mSys.update(dt);
        });
      }
      break;
    }
    case 'water_shallow_creek_stream':
    case 'water_stone_channel_curb': {
      const w = defs.width ?? 2.6;
      const len = defs.length ?? 8.0;
      const sGeo = new THREE.PlaneGeometry(w, len, 12, 24);
      sGeo.rotateX(-Math.PI * 0.5);
      sGeo.translate(0, waterY, 0);
      const count = sGeo.attributes.position.count;
      sGeo.setAttribute('aShore', new THREE.Float32BufferAttribute(new Float32Array(count).fill(0.15), 1));
      const sMat = createReflectiveWaterMaterial(U, {
        waterY, spillX: 0, spillZ: -len * 0.4, flowDir: [0, 1], flowSpeed: defs.flowSpeed ?? 1.35, isStream: true,
      });
      const sm = new THREE.Mesh(sGeo, sMat);
      sm.name = assetId;
      sm.layers.set(LAYER_WATER);
      sm.frustumCulled = false;
      customMeshes.push(sm);
      disposables.push(sGeo, sMat);
      for (let z = -len * 0.42; z <= len * 0.44; z += 1.9) {
        if (assetId === 'water_stone_channel_curb') {
          const wallL = prep(new THREE.BoxGeometry(0.45, 0.65, 1.8));
          wallL.translate(-w * 0.55, 0.25, z);
          carve(wallL, { col: mul(STONE, 0.62), ao: 0.6, moss: 0.28 });
          const wallR = wallL.clone();
          wallR.translate(w * 1.1, 0, 0);
          stones.push(wallL, wallR);
        } else {
          addWetBoulder(-w * 0.58, -0.06, z, 0.55, 0.52, 0.85, 0);
          addWetBoulder(w * 0.58, -0.06, z + 0.6, 0.52, 0.5, 0.85, 0);
        }
      }
      break;
    }
    case 'water_wet_cliff_rock_cluster': {
      addWetBoulder(-1.1, 0, -0.4, 1.65, 1.45, 0.82, 1.15);
      addWetBoulder(1.0, 0, 0.2, 1.45, 1.25, 0.88, 1.0);
      addWetBoulder(0.0, 1.15, -0.5, 1.35, 1.0, 0.78, 0);
      break;
    }
    case 'water_submerged_stone_set': {
      addWetBoulder(-0.9, -0.18, 0.4, 0.75, 0.58, 0.94, 0.5);
      addWetBoulder(0.85, -0.20, -0.3, 0.68, 0.52, 0.94, 0.45);
      addWetBoulder(0.1, -0.22, 0.8, 0.55, 0.45, 0.95, 0);
      break;
    }
    case 'water_foam_patch_emitter': {
      const r = defs.radius ?? 1.65;
      const pGeo = new THREE.PlaneGeometry(r * 2, r * 2, 1, 1);
      pGeo.rotateX(-Math.PI * 0.5);
      pGeo.translate(0, waterY + 0.025, 0);
      const pMat = createFoamPatchMaterial(U);
      const pm = new THREE.Mesh(pGeo, pMat);
      pm.name = assetId;
      pm.frustumCulled = false;
      customMeshes.push(pm);
      disposables.push(pGeo, pMat);
      break;
    }
    case 'water_mist_cloud_emitter': {
      const mSys = new WaterfallMistSystem(U, { max: 110, waterY });
      for (let i = 0; i < 16; i++) mSys.emitMist(0, 0, 2.4, 1);
      customMeshes.push(mSys.mesh);
      disposables.push(mSys);
      let mAcc = 0;
      updaters.push((dt) => {
        mAcc += dt * 8 * (defs.mistDensity ?? 1.0);
        while (mAcc >= 1) { mAcc -= 1; mSys.emitMist(0, 0, 2.4, 1); }
        mSys.update(dt);
      });
      break;
    }
    case 'water_ascii_glyph_emitter': {
      const h = defs.height ?? 5.8;
      const w = defs.width ?? 3.6;
      const gSys = new WaterAsciiGlyphSystem(U, { max: 1200, gravity: -9.8, waterY });
      gSys.densityScale = defs.particleDensity ?? 1.25;
      for (let i = 0; i < 6; i++) gSys.emitCascadeStream(0, h, 0, w, 1, { count: 28, heightSpan: h * 0.85 });
      customMeshes.push(gSys.mesh);
      disposables.push(gSys);
      let acc = 0;
      updaters.push((dt, t) => {
        acc += dt * 24 * gSys.densityScale;
        while (acc >= 1) { acc -= 1; gSys.emitCascadeStream(0, h, 0, w, 1, { count: 4 }); }
        gSys.update(dt, t);
      });
      break;
    }
    case 'water_shoreline_rock_ring': {
      const rx = defs.rx ?? 3.8;
      const rz = defs.rz ?? 3.4;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const sx = Math.cos(a) * rx;
        const sz = Math.sin(a) * rz;
        if (i % 2 === 0) addWetBoulder(sx, -0.05, sz, 0.72, 0.65, 0.72, 0.45);
        else slabs.push(buildFlagstone(rng, sx, sz, 1.15, 0.88, a + Math.PI * 0.5).geo);
      }
      break;
    }
    case 'water_rock_obstacle_divider': {
      addWetBoulder(0, 0, 0, defs.radius ?? 0.95, 0.86, 0.92, 0.75);
      break;
    }
    case 'water_waterfall_lip_cap': {
      const w = defs.width ?? 3.2;
      const h = defs.height ?? 4.4;
      addWetBoulder(-w * 0.45, h * 0.45, -1.0, 1.5, 1.35, 0.6, 0);
      addWetBoulder(w * 0.45, h * 0.45, -1.0, 1.5, 1.35, 0.6, 0);
      addWetBoulder(0, h, -1.0, w * 0.58, 0.45, 0.75, 0);
      const lipMat = createWaterfallFlowMaterial(U);
      const lipGeo = new THREE.PlaneGeometry(w * 0.85, 2.6, 6, 8);
      lipGeo.rotateX(-Math.PI * 0.5);
      lipGeo.translate(0, h + 0.14, -1.2);
      const lm = new THREE.Mesh(lipGeo, lipMat);
      lm.frustumCulled = false;
      customMeshes.push(lm);
      disposables.push(lipGeo, lipMat);
      break;
    }
    case 'water_lily_moss_float': {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        const r = 0.4 + (i % 3) * 0.45;
        const pad = prep(new THREE.CylinderGeometry(0.28, 0.25, 0.04, 8));
        pad.translate(Math.cos(a) * r, waterY + 0.02, Math.sin(a) * r);
        paint(pad, { col: [0.05, 0.16, 0.07], flag: FLAG.LEAF, ao: 0.85, sway: 0.25 });
        leaves.push(pad);
      }
      break;
    }
    case 'water_river_bend': {
      const rw = defs.width ?? 2.9;
      const rad = defs.radius ?? 5.2;
      const segs = 22;
      const rGeo = new THREE.BufferGeometry();
      const pos = [], nrm = [], shore = [], uv = [], idx = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * (Math.PI * 0.55);
        const cx = -rad * 0.5 + Math.cos(a) * rad;
        const cz = -rad * 0.5 + Math.sin(a) * rad;
        const nx = Math.cos(a), nz = Math.sin(a);
        for (const s of [-1, 0, 1]) {
          pos.push(cx + nx * s * rw * 0.5, waterY, cz + nz * s * rw * 0.5);
          nrm.push(0, 1, 0);
          shore.push(Math.abs(s) * 0.92);
          uv.push(s * 0.5 + 0.5, i / segs);
        }
        if (i % 5 === 2) {
          addWetBoulder(cx + nx * rw * 0.62, -0.05, cz + nz * rw * 0.62, 0.54, 0.52, 0.85, 0.35);
          addWetBoulder(cx - nx * rw * 0.62, -0.05, cz - nz * rw * 0.62, 0.50, 0.50, 0.85, 0.35);
        }
      }
      for (let i = 0; i < segs; i++) {
        const b0 = i * 3, b1 = (i + 1) * 3;
        idx.push(b0, b1, b0 + 1, b0 + 1, b1, b1 + 1, b0 + 1, b1 + 1, b0 + 2, b0 + 2, b1 + 1, b1 + 2);
      }
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      rGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      rGeo.setAttribute('aShore', new THREE.Float32BufferAttribute(shore, 1));
      rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      rGeo.setIndex(idx);
      const rMat = createReflectiveWaterMaterial(U, { waterY, flowDir: [0.7, 0.7], flowSpeed: defs.flowSpeed ?? 1.3, isStream: true });
      const rm = new THREE.Mesh(rGeo, rMat);
      rm.name = assetId;
      rm.layers.set(LAYER_WATER);
      rm.frustumCulled = false;
      customMeshes.push(rm);
      disposables.push(rGeo, rMat);
      break;
    }
    case 'water_impact_emitter': {
      const iSys = new WaterAsciiGlyphSystem(U, { max: 900, gravity: -9.8, waterY });
      for (let s = 0; s < 24; s++) iSys._spawnPoolSplash((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.6, 7.5);
      customMeshes.push(iSys.mesh);
      disposables.push(iSys);
      let acc = 0;
      updaters.push((dt, t) => {
        acc += dt * 18 * (defs.particleDensity ?? 1.25);
        while (acc >= 1) {
          acc -= 1;
          iSys._spawnPoolSplash((Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 1.8, 7.0);
        }
        iSys.update(dt, t);
      });
      break;
    }
    case 'water_ripple_source': {
      const r = defs.radius ?? 0.72;
      addWetBoulder(0, -0.05, 0, r, 0.7, 0.94, 0.4);
      const iSys = new WaterAsciiGlyphSystem(U, { max: 280, gravity: -6.5, waterY });
      customMeshes.push(iSys.mesh);
      disposables.push(iSys);
      let pulseAcc = 0;
      updaters.push((dt, t) => {
        pulseAcc += dt;
        if (pulseAcc >= 0.45) {
          pulseAcc = 0;
          iSys._spawnPoolSplash(0, 0, 4.5);
        }
        iSys.update(dt, t);
      });
      break;
    }
    case 'water_rain_emitter': {
      const rSys = new AsciiRainSystem(U, { max: 720, waterY, area: [defs.width ?? 14, defs.width ?? 14] });
      rSys.intensity = defs.rainIntensity ?? 0.72;
      customMeshes.push(rSys.mesh);
      disposables.push(rSys);
      updaters.push((dt) => {
        rSys.update(dt, rSys.mesh.parent?.position ?? { x: 0, y: 0, z: 0 });
      });
      break;
    }
    case 'water_cloud_system': {
      const cSys = new WaterAsciiGlyphSystem(U, { max: 220, gravity: 0, waterY: 9.0 });
      const glyphs = '0088oo°°::.'.split('').map((c) => gi(c));
      const spawnCloudGlyph = (rx, rz) => cSys.spawnRaw({
        x: rx, y: 11.2 + Math.random() * 2.4, z: rz,
        vx: 0.45 * (defs.cloudSpeed ?? 1.0), vy: 0, vz: 0.14,
        life: 9.0 + Math.random() * 5.0,
        size: 0.72 + Math.random() * 0.55,
        sizeEnd: 0.85,
        color: [0.64, 0.74, 0.88],
        alpha: 0.48 * (defs.cloudDensity ?? 0.72),
        alphaEnd: 0.0,
        glyphIdx: glyphs[Math.floor(Math.random() * glyphs.length)],
        drag: 0, gravity: 0, stretch: 0, kind: 0,
      });
      for (let i = 0; i < 110; i++) spawnCloudGlyph((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
      customMeshes.push(cSys.mesh);
      disposables.push(cSys);
      let acc = 0;
      updaters.push((dt, t) => {
        acc += dt * 14 * (defs.cloudDensity ?? 0.72);
        while (acc >= 1) {
          acc -= 1;
          spawnCloudGlyph(-8.0, (Math.random() - 0.5) * 16);
        }
        cSys.update(dt, t);
      });
      break;
    }
    default:
      addWetBoulder(0, 0, 0, 0.9, 0.8, 0.8, 0.6);
      break;
  }

  return {
    stones,
    slabs,
    leaves,
    customMeshes,
    colliders,
    waterBodies,
    updaters,
    disposables,
  };
}
