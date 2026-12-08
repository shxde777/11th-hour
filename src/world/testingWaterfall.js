import { createWaterfallSanctuaryController } from '../render/water/waterfallSystem.js';

/**
 * North Sanctuary Cliff Waterfall + Reflective Moonlit Pond for `Testing Grounds` (`?level=testing`).
 * Next-gen reconstruction featuring multi-layer rock-diverting cascades, thousands of GPU-instanced
 * falling ASCII `'o O ° . · | ~'` droplets, oblique-clipped planar reflection, GPU ping-pong wave
 * heightfield ripples, underwater refraction, wet moss rocks, and expanding cliff-base mist.
 */
export const WATERFALL_SPOT = Object.freeze({
  cliffX: 0,
  cliffZ: -21.8,
  lipY: 11.4,
  fallWidth: 7.4,
  spillZ: -17.4,
  pondX: 0,
  pondZ: -14.0,
  pondRx: 9.2,
  pondRz: 6.6,
  waterY: 0.055,
});

/**
 * Build the upgraded Testing Grounds North Cliff Waterfall & Reflective Basin.
 */
export function buildTestingWaterfall(rng, U, colliders, { stoneGeos, slabGeos, bare }) {
  const S = WATERFALL_SPOT;
  const wf = createWaterfallSanctuaryController(rng, U, colliders, {
    ...S,
    stoneGeos,
    slabGeos,
    bare,
    preset: 'high',
    includeRiver: true,
    includeSkyWeather: true,
  });

  // Preserve exact canonical scene object names asserted by integration tests & inspection scripts
  const fallMesh = wf.group.getObjectByName('waterfallPrimaryCurtain');
  const pondMesh = wf.group.getObjectByName('nextGenWaterPond');
  if (fallMesh) fallMesh.name = 'waterfallCurtain';
  if (pondMesh) pondMesh.name = 'moonlitPond';

  return {
    group: wf.group,
    waterfallMat: wf.mainFlowMat,
    pondMat: wf.pondMat,
    riverMat: wf.riverMat,
    spot: wf.spot,
    obstacles: wf.obstacles,
    get config() { return wf.config; },
    get sim() { return wf.sim; },
    get asciiSys() { return wf.asciiSys; },
    get mistSys() { return wf.mistSys; },
    get skyDome() { return wf.skyDome; },
    get rainSys() { return wf.rainSys; },
    setup: (game) => wf.setup(game),
    setPreset: (mode, game) => wf.setPreset(mode, game),
    resetDefaults: (game) => wf.resetDefaults(game),
    setParams: (patch, game) => wf.setParams(patch, game),
    getStats: () => wf.getStats(),
    setVisible: (on) => wf.setVisible(on),
    update: (dt, game) => wf.update(dt, game),
    dispose: (game) => wf.dispose(game),
  };
}
