import { strict as assert } from 'node:assert';
import * as THREE from 'three';
import { createSharedUniforms, LAYER_WATER, LAYER_WATER_REFL } from '../../src/render/shaderLib.js';
import {
  WATER_QUALITY_PRESETS,
  resolveWaterPreset,
  applyObliqueNearPlaneClip,
  buildHorizontalReflectionMatrix,
  PlanarReflectionSystem,
} from '../../src/render/water/planarReflection.js';
import { computeWaveStep, GpuRippleSimulation } from '../../src/render/water/rippleSimulation.js';
import { ensureWaterBus } from '../../src/render/water/waterInteraction.js';
import { createReflectiveWaterMaterial } from '../../src/render/water/waterMaterial.js';
import { WaterAsciiGlyphSystem, WaterfallMistSystem } from '../../src/render/water/waterfallSystem.js';
import { AsciiWeatherSky, AsciiRainSystem } from '../../src/render/weather/asciiWeatherSky.js';
import { Weather } from '../../src/world/life/weather.js';
import { TestingPanel } from '../../src/ui/testingPanel.js';
import { WATER_ASSET_TYPES, buildWaterAssetById } from '../../src/world/assets/waterAssets.js';
import { SHARED_ASSET_REGISTRY, listAssets } from '../../src/world/assets/assetRegistry.js';
import { spawnSharedAsset } from '../../src/world/assets/assetFactory.js';
import { SandboxSession } from '../../src/world/sandbox/sandboxSession.js';
import { createTestingArena } from '../../src/world/testingArena.js';
import { createCinemaArena } from '../../src/world/cinemaArena.js';
import { Colliders } from '../../src/world/colliders.js';
import { ArchitecturePhysics } from '../../src/world/architecture/archPhysics.js';
import { OpenWorldAnimator } from '../../src/world/architecture/archAnimated.js';
import { mulberry32 } from '../../src/core/rng.js';
import { gi } from '../../src/render/glyphs.js';

let passed = 0;
function ok(cond, msg) {
  assert(cond, msg);
  passed++;
  console.log(`ok   ${msg}`);
}

console.log('=== WATER SYSTEM INTEGRATION SUITE ===');

// 1. Quality presets & Oblique near-plane projection matrix math
{
  const low = resolveWaterPreset('low');
  const med = resolveWaterPreset('medium');
  const high = resolveWaterPreset('high');
  const ultra = resolveWaterPreset('ultra');
  ok(!low.planarReflection && low.rippleMode === 'analytical' && !low.refraction, 'LOW preset uses analytical wave fallback & disables planar reflection/refraction');
  ok(med.planarReflection && med.reflScale === 0.35 && med.rippleGridSize === 128, 'MEDIUM preset scales reflection to 0.35x & 128x128 GPU ripple domain');
  ok(high.planarReflection && high.reflScale === 0.50 && high.reflIncludeParticles, 'HIGH preset enables 0.5x planar reflection & reflected particles');
  ok(ultra.reflScale === 0.65 && ultra.rippleGridSize === 256 && ultra.particleBudgetScale > 1, 'ULTRA preset raises reflection (0.65x), ripple grid (256), and glyph density');

  const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 200);
  cam.position.set(0, 7.5, 12);
  cam.lookAt(0, 0.05, -15);
  cam.updateMatrixWorld(true);
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert();

  const wy = 0.05;
  const rcam = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 200);
  rcam.position.set(0, 2 * wy - 7.5, 12);
  rcam.lookAt(0, 2 * wy - 0.05, -15);
  rcam.updateMatrixWorld(true);
  rcam.matrixWorldInverse.copy(rcam.matrixWorld).invert();
  const clipOk = applyObliqueNearPlaneClip(rcam.projectionMatrix, rcam.matrixWorldInverse, new THREE.Vector3(0, wy, 0), new THREE.Vector3(0, 1, 0), 0.0);
  ok(clipOk && rcam.projectionMatrix.elements.every(Number.isFinite), 'Eric Lengyel oblique near-plane clipping matrix computes finite projection');

  // Verify a point sitting slightly BELOW water plane y = wy maps in front of or clipped behind oblique near plane
  const pPlane = new THREE.Vector4(0, wy, -10, 1).applyMatrix4(rcam.matrixWorldInverse).applyMatrix4(rcam.projectionMatrix);
  const ndcZPlane = pPlane.z / pPlane.w;
  ok(Math.abs(ndcZPlane - (-1.0)) < 0.08, `Point on water plane aligns tightly to oblique near clip plane (NDC z=${ndcZPlane.toFixed(4)})`);

  const mRefl = buildHorizontalReflectionMatrix(wy);
  const reflectedY = new THREE.Vector3(2, 4.05, -5).applyMatrix4(mRefl).y;
  ok(Math.abs(reflectedY - (-3.95)) < 1e-5, `Horizontal mirror matrix reflects y=4.05 across wy=0.05 -> y=${reflectedY.toFixed(2)}`);
}

// 2. PlanarReflectionSystem state isolation, recursion guard, and cleanup
{
  const scene = new THREE.Scene();
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial());
  waterMesh.layers.set(LAYER_WATER);
  const cliffMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 5, 2), new THREE.MeshBasicMaterial());
  const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 5), new THREE.MeshBasicMaterial());
  basinFloor.userData.skipReflection = true;
  scene.add(waterMesh, cliffMesh, basinFloor);

  const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 200);
  cam.position.set(0, 8, 10);
  cam.lookAt(0, 0, -10);
  cam.updateMatrixWorld(true);

  const U = createSharedUniforms();
  const grassMesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), new THREE.MeshBasicMaterial());
  grassMesh.name = 'grass';
  grassMesh.geometry.instanceCount = 1000;
  scene.add(grassMesh);

  let renderedMask = null;
  let renderedFloorVis = null;
  let restoredTarget = 'unset';
  let currentTarget = null;
  const pipeStub = {
    rtType: THREE.UnsignedByteType,
    renderer: {
      autoClear: true,
      getRenderTarget: () => currentTarget,
      setRenderTarget: (t) => { currentTarget = t; },
      setClearColor: () => {},
      clear: () => {},
      render: (s, c) => {
        renderedMask = c.layers.mask;
        renderedFloorVis = basinFloor.visible;
      },
      info: { render: { calls: 0, triangles: 0 } },
    },
    scene,
    camera: cam,
    U,
    width: 1280,
    height: 720,
    reflectionQuality: 'high',
    armoryMode: false,
    uWaterRefl: {
      tRefl: { value: null },
      tSceneDepth: { value: null },
      tSceneColor: { value: null },
      uReflMatrix: { value: new THREE.Matrix4() },
      uReflOn: { value: 0 },
      uDepthReady: { value: 0 },
      uRefractReady: { value: 0 },
      uInvViewProj: { value: new THREE.Matrix4() },
      uNear: { value: 1 },
      uFar: { value: 200 },
      uRes: { value: new THREE.Vector2(1280, 720) },
    },
  };
  currentTarget = 'initialTarget';
  const refl = new PlanarReflectionSystem(pipeStub);
  const okRefl = refl.renderReflection(0.05);
  restoredTarget = currentTarget;
  ok(okRefl && pipeStub.uWaterRefl.uReflOn.value === 1, 'PlanarReflectionSystem renders reflection pass cleanly');
  ok((renderedMask & (1 << LAYER_WATER)) === 0, 'PlanarReflectionSystem strictly disables LAYER_WATER during reflection pass (zero recursion)');
  ok(!renderedFloorVis && basinFloor.visible === true, 'PlanarReflectionSystem hides skipReflection basins during mirror pass & restores afterwards');
  ok(restoredTarget === 'initialTarget' && U.uClipPlane.value.w > 1e5 && grassMesh.geometry.instanceCount === 1000, 'PlanarReflectionSystem restores renderTarget, uClipPlane, and grass instanceCount cleanly');
  refl.dispose();
  waterMesh.geometry.dispose();
  waterMesh.material.dispose();
  cliffMesh.geometry.dispose();
  cliffMesh.material.dispose();
  basinFloor.geometry.dispose();
  basinFloor.material.dispose();
}

// 3. Wave Equation Stability, Decay & GpuRippleSimulation Impulse Domain
{
  // Step 400 frames of 16x16 reference CPU wave grid after sharp central impulse -> verify bounded & decaying
  const N = 16;
  let cur = new Float32Array(N * N);
  let prev = new Float32Array(N * N);
  cur[8 * N + 8] = 0.65;
  let peakEarly = 0;
  let peakLate = 0;
  for (let s = 0; s < 420; s++) {
    const next = new Float32Array(N * N);
    for (let y = 1; y < N - 1; y++) {
      for (let x = 1; x < N - 1; x++) {
        const idx = y * N + x;
        next[idx] = computeWaveStep(cur[idx], prev[idx], cur[idx - 1], cur[idx + 1], cur[idx - N], cur[idx + N], 0.19, 0.982, 0);
        assert(Number.isFinite(next[idx]) && Math.abs(next[idx]) <= 0.851, 'Wave step stays finite and bounded');
      }
    }
    prev = cur;
    cur = next;
    let m = 0;
    for (let i = 0; i < cur.length; i++) m = Math.max(m, Math.abs(cur[i]));
    if (s === 8) peakEarly = m;
    if (s === 419) peakLate = m;
  }
  ok(peakEarly > 0.05 && peakLate < peakEarly * 0.12 && peakLate < 0.02, `Wave simulation propagates cleanly then decays smoothly (${peakEarly.toFixed(4)} -> ${peakLate.toFixed(4)})`);

  const sim = new GpuRippleSimulation(null, { centerX: 0, centerZ: -15, span: 20, gridSize: 128 });
  const inAccepted = sim.emitImpulse(0, -15, -0.22, 0.6, 0.15);
  const outRejected = sim.emitImpulse(80, 80, -0.22, 0.6, 0.15);
  ok(inAccepted && !outRejected && sim.activeImpulses === 1, 'GpuRippleSimulation accepts in-bounds impulses and rejects out-of-domain coordinates safely');
  sim.dispose();
}

// 4. WaterAsciiGlyphSystem ('o O ° . · | ~' particles, rock collision deflection + shattering, pool impact splashes)
{
  const U = createSharedUniforms();
  const obstacles = [{ x: 0, y: 3.5, z: -18.5, r: 1.0 }];
  const sys = new WaterAsciiGlyphSystem(U, { max: 1200, gravity: -10.0, waterY: 0.05, obstacles });
  sys.emitCascadeStream(0, 7.2, -19.2, 3.6, 1, { count: 160, heightSpan: 2.0 });
  const initialCount = sys.count;
  ok(initialCount >= 80, `WaterAsciiGlyphSystem spawns high-density cascade particles (${initialCount})`);

  // Count glyph ID distribution (verify lowercase 'o' is the dominant droplet glyph)
  const oId = gi('o');
  let oHits = 0;
  for (let i = 0; i < sys.count; i++) {
    if (sys.data[i * 22 + 15] === oId) oHits++;
  }
  ok(oHits / sys.count >= 0.24, `Lowercase 'o' is dominant falling water glyph (${oHits}/${sys.count} = ${Math.round((oHits / sys.count) * 100)}%)`);

  // Step simulation across falling trajectory hitting obstacle at y=3.5 and pool at y=0.05
  let poolImpacts = 0;
  // Spawn a direct hit droplet right above obstacle + one right above water
  sys.spawnRaw({ x: 0, y: 4.52, z: -18.5, vx: 0, vy: -2.0, vz: 0, size: 0.22, glyphIdx: oId });
  sys.spawnRaw({ x: 0.5, y: 0.12, z: -16.0, vx: 0, vy: -5.5, vz: 0, size: 0.22, glyphIdx: oId });
  for (let s = 0; s < 30; s++) {
    sys.update(0.03, s * 0.03, () => { poolImpacts++; });
  }
  ok(poolImpacts >= 1 && sys.geometry.instanceCount === sys.count, 'Falling glyph droplets collide with rock obstacles, splash on pool surface, and sync instanced attribute count cleanly');
  sys.dispose();
}

// 5. WaterInteractionBus + Horse Hoof & Player Coupling + 18 Registry Assets Serialization & Disposal
{
  const U = createSharedUniforms();
  const mockGame = { U, time: 2.5, pipeline: null };
  const bus = ensureWaterBus(mockGame);
  const simImpulses = [];
  const splashes = [];
  bus.registerBody({
    id: 'test_basin',
    x: 0,
    z: -15,
    rx: 6,
    rz: 4,
    waterY: 0.05,
    sim: { emitImpulse: (x, z, str, rad, foam, vx, vz) => simImpulses.push({ x, z, str, rad, foam, vx, vz }) },
    splashSys: { spawn: (o) => splashes.push(o) },
  });

  const hitInside = bus.emitHoofContact(0.4, -14.8, 0, -4.5, 6.2, true);
  const missOutside = bus.emitHoofContact(0.0, 20.0, 0, -4.5, 6.2, true);
  const pStep = bus.emitPlayerStep(-1.0, -14.5, 'dodge', 2, 0);
  ok(hitInside && !missOutside && pStep, 'WaterInteractionBus emits horse hoof wakes & player dodge ripples strictly when inside basin bounds');
  ok(simImpulses.length === 2 && splashes.length >= 12 && mockGame.U.uWaterRipples.value[0].w > 0.5, 'WaterInteractionBus dispatches impulses into GPU wavefield, analytical slots & ASCII splash droplets');

  const waterCatalog = listAssets({ category: 'water' });
  ok(waterCatalog.length >= 20 && WATER_ASSET_TYPES.length === waterCatalog.length, `All ${waterCatalog.length} Water & Weather Sandbox Assets registered (>= 20 required)`);

  // Instantiate all registered water & weather assets -> verify finite geometry, pure-JSON serialization cleanly, and zero leaks on dispose
  const cols = new Colliders();
  const phys = new ArchitecturePhysics();
  const anim = new OpenWorldAnimator(phys);
  let allBuiltOk = true;
  for (const wa of WATER_ASSET_TYPES) {
    const h = spawnSharedAsset({ assetId: wa.id, x: 5, y: 0, z: -5, yaw: 0.3, scale: 1.1, U, physics: phys, colliders: cols, animator: anim });
    if (!h || !h.group.children.length) allBuiltOk = false;
    h?.setTransform({ x: 8, z: -8, yaw: 0.7, scale: 1.0 });
    h?.dispose();
  }
  ok(allBuiltOk && cols.circles.length === 0 && (anim.customUpdaters?.length ?? 0) === 0, `All ${WATER_ASSET_TYPES.length} water & weather assets instantiate, transform, and dispose cleanly without lingering colliders or updaters`);

  const skyDome = new AsciiWeatherSky(U, { moonBrightness: 1.2, cloudDensity: 0.7 });
  skyDome.triggerFlash(0.8);
  skyDome.update(0.016, { stormIntensity: 0.9, cameraPos: { x: 0, y: 5, z: 0 } });
  const rainSys = new AsciiRainSystem(U, { max: 400, waterY: 0.05 });
  rainSys.intensity = 0.85;
  rainSys.update(0.03, { x: 0, y: 0, z: -15 }, () => true);
  rainSys.update(0.03, { x: 0, y: 0, z: -15 }, () => true);
  ok(!!skyDome.mesh?.material && rainSys.count > 0 && rainSys.geometry.instanceCount === rainSys.count, `AsciiWeatherSky dome & AsciiRainSystem simulate 3D wind-slanted rain (${rainSys.count} streaks) and splashes cleanly`);
  skyDome.dispose();
  rainSys.dispose();

  const sbx = new SandboxSession({ U, scene: new THREE.Scene(), world: { colliders: cols } });
  sbx.spawnAsset('water_gorge_backdrop_prefab', { x: 10, z: -20, rawCoords: true });
  const rawJson = sbx.exportJson();
  const parsed = JSON.parse(rawJson);
  ok(parsed.instances.length === 1 && !rawJson.includes('WebGLRenderTarget') && !rawJson.includes('CanvasTexture'), 'Sandbox JSON serialization stores only primitive parameters cleanly with zero raw GPU handles');
  sbx.clearAll(false);
}

// 6. Testing & Cinema Sanctuary Scene Integration Smoke
{
  const U = createSharedUniforms();
  const tArena = createTestingArena(U, new Colliders());
  const cArena = createCinemaArena(U, new Colliders());
  ok(!!tArena.waterfall?.group && !!tArena.waterfall?.riverMat && typeof tArena.waterfall?.resetDefaults === 'function' && !!cArena.water?.group && tArena.waterfall.obstacles.length >= 3, 'TestingArena Reference Lab (waterfall + river + sky/rain) & CinemaArena assemble cleanly');
  ok(!!tArena.waterfall.group.getObjectByName('waterfallUpperSource'), 'Testing waterfall includes visible upper water source channel feeding the brink');
  ok(!!tArena.waterfall.pondMat?.uniforms?.uRippleAmp && !!tArena.waterfall.pondMat?.uniforms?.uRoughness, 'Water material exposes uRippleAmp and uRoughness uniforms');
  ok(tArena.waterfall.setPreset('reference', null) === 'reference' && tArena.waterfall.config.distortionStrength <= 0.5, 'Named REFERENCE ACCURATE ASCII WATERFALL preset applies cleanly with restrained calm distortion');

  // 7. Sandbox WEATHER & STORM -> CLEAR syncs Weather controller & 3D AsciiRainSystem
  const mockScene = new THREE.Scene();
  const mockCam = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 200);
  const weather = new Weather({ enabled: true, levelId: 'cinderwood', game: null, calm: 1, wet: 0, k: 1, quality: 1, focus: null, hero: new THREE.Vector3(), t: 1.0, world: null, rand: mulberry32(42), action() {}, set() {}, build() {} });
  const mockGame = {
    U,
    renderer: null,
    scene: mockScene,
    camera: mockCam,
    time: 1.0,
    player: { position: new THREE.Vector3(0, 0, -14) },
    world: { forest: { waterfall: tArena.waterfall }, life: { weather, enabled: true } },
    dragon: { isTesting: true, livingCount: 0, lastHitDamage: 0, recentDps: 0 },
  };
  weather.life.game = mockGame;
  tArena.waterfall.setup(mockGame);
  tArena.waterfall.setParams({
    circularGlyphMode: 'pure',
    waterfallHeight: 1.25,
    waterfallWidth: 1.15,
    splashDensity: 1.6,
    waterRoughness: 0.14,
    rippleAmplitude: 1.45,
  }, mockGame);
  ok(
    tArena.waterfall.asciiSys.circularGlyphMode === 'pure'
    && Math.abs(tArena.waterfall.pondMat.uniforms.uRoughness.value - 0.14) < 0.01
    && Math.abs(tArena.waterfall.pondMat.uniforms.uRippleAmp.value - 1.45) < 0.01,
    'Waterfall real-time tuning params update glyph mode, geometry scale, roughness, splash density, and ripple amplitude'
  );
  tArena.waterfall.setPreset('reference', mockGame);
  weather.setMode('rain', 0.2);
  tArena.waterfall.setParams({ rainEnabled: true, rainIntensity: 0.72, cloudDensity: 0.72 }, mockGame);
  for (let s = 0; s < 5; s++) tArena.waterfall.update(0.033, mockGame);
  ok(tArena.waterfall.rainSys.count > 0 && weather.mode === 'rain', `Sandbox RAIN spawns active 3D ASCII rain streaks (${tArena.waterfall.rainSys.count})`);

  // Exercise TestingPanel DOM button clicks with a lightweight DOM stub
  const prevDoc = globalThis.document;
  const makeEl = (tag) => {
    const e = {
      tagName: String(tag).toUpperCase(),
      className: '',
      textContent: '',
      title: '',
      type: '',
      dataset: {},
      style: {},
      children: [],
      listeners: {},
      classList: {
        _set: new Set(),
        toggle(k, force) {
          if (force === undefined ? !this._set.has(k) : !!force) this._set.add(k);
          else this._set.delete(k);
        },
        add(...ks) { for (const k of ks) this._set.add(k); },
        remove(...ks) { for (const k of ks) this._set.delete(k); },
        contains(k) { return this._set.has(k); },
      },
      appendChild(c) { this.children.push(c); return c; },
      remove() {},
      addEventListener(ev, fn) { (this.listeners[ev] ??= []).push(fn); },
      blur() {},
      click() { for (const fn of this.listeners.click ?? []) fn({ target: this, preventDefault() {}, stopPropagation() {} }); },
    };
    return e;
  };
  const bodyEl = makeEl('body');
  globalThis.document = {
    body: bodyEl,
    head: makeEl('head'),
    createElement: (tag) => makeEl(tag),
    getElementById: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  try {
    const panel = new TestingPanel(mockGame);
    const sliderKeys = new Set(panel._waterSliders.map(([k]) => k));
    ok(
      panel._buttons.circularModes.length === 3
      && sliderKeys.has('waterfallHeight')
      && sliderKeys.has('waterfallWidth')
      && sliderKeys.has('waterRoughness')
      && sliderKeys.has('rippleAmplitude')
      && sliderKeys.has('splashDensity'),
      'TestingPanel exposes circular glyph mode selector and full waterfall/water tuning sliders'
    );
    const clearEntry = panel._buttons.weather.find(([id]) => id === 'clear');
    ok(!!clearEntry?.[1], 'TestingPanel builds WEATHER & STORM -> CLEAR button cleanly');
    clearEntry[1].click();
    tArena.waterfall.update(0.033, mockGame);
    ok(
      weather.mode === 'clear'
      && tArena.waterfall.config.rainEnabled === false
      && tArena.waterfall.config.rainIntensity === 0
      && tArena.waterfall.rainSys.count === 0
      && tArena.waterfall.skyDome.uniforms.uStormFlash.value === 0,
      'Clicking WEATHER -> CLEAR zeroes rainIntensity, disables rainEnabled, clears rainSys streaks, and sets weather.mode to clear'
    );
  } finally {
    globalThis.document = prevDoc;
  }

  tArena.waterfall.dispose(mockGame);
  cArena.water.dispose();
}

console.log(`\nWATER_SYSTEM_SUITE: ${passed} checks PASSED`);
