/**
 * Dedicated Japanese Village / Courtyard Testing Layout (`src/world/japaneseTestSet.js`).
 * Spawns and tears down a cohesive 20-module Japanese architectural compound inside
 * Testing Sandbox (`?level=testing`) via `SandboxSession`, keeping Campaign modes 100% untouched.
 */

export const JAPANESE_COURTYARD_LAYOUT = Object.freeze([
  { assetId: 'jp_torii_gate', x: 0, z: 16.5, yaw: 0, scale: 1.0 },
  { assetId: 'jp_stone_pathway', x: 0, z: 11.2, yaw: 0, scale: 1.0 },
  { assetId: 'jp_courtyard', x: 0, z: 1.5, yaw: 0, scale: 1.0 },
  { assetId: 'jp_samurai_dojo', x: 0, z: -13.5, yaw: 0, scale: 0.95 },
  { assetId: 'jp_temple', x: -16.5, z: -4.5, yaw: Math.PI * 0.48, scale: 0.92 },
  { assetId: 'jp_house', x: 16.5, z: 2.5, yaw: -Math.PI * 0.5, scale: 1.0 },
  { assetId: 'jp_pagoda', x: 16.5, z: -14.5, yaw: -0.22, scale: 0.92 },
  { assetId: 'jp_shrine', x: -16.5, z: 11.5, yaw: Math.PI * 0.35, scale: 0.95 },
  { assetId: 'jp_garden_pavilion', x: 15.5, z: 15.5, yaw: -Math.PI * 0.72, scale: 1.0 },
  { assetId: 'jp_watchtower', x: -17.5, z: -18.5, yaw: Math.PI * 0.25, scale: 0.9 },
  { assetId: 'jp_tiled_gate', x: -8.5, z: 16.5, yaw: 0.15, scale: 0.85 },
  { assetId: 'jp_timber_pavilion', x: 8.5, z: 15.5, yaw: -0.18, scale: 0.92 },
  { assetId: 'jp_wooden_lantern', x: -2.8, z: 13.8, yaw: 0, scale: 1.0 },
  { assetId: 'jp_wooden_lantern', x: 2.8, z: 13.8, yaw: 0, scale: 1.0 },
  { assetId: 'jp_stone_lantern', x: -3.2, z: -4.2, yaw: 0, scale: 1.0 },
  { assetId: 'jp_stone_lantern', x: 3.2, z: -4.2, yaw: 0, scale: 1.0 },
  { assetId: 'jp_wooden_fence', x: -12.0, z: 4.5, yaw: Math.PI * 0.5, scale: 1.0 },
  { assetId: 'jp_wooden_fence', x: 12.0, z: 10.5, yaw: Math.PI * 0.5, scale: 1.0 },
]);

export function toggleJapaneseCourtyardEnv(director, enable) {
  const sbx = director?.getOrCreateSandbox?.();
  if (!sbx) return false;
  sbx.ensureMounted?.();

  // Remove any previously placed Japanese environment batch cleanly
  if (Array.isArray(director._jpEnvInstanceIds) && director._jpEnvInstanceIds.length) {
    for (const id of director._jpEnvInstanceIds) {
      try { sbx.removeAsset?.(id); } catch {}
    }
    director._jpEnvInstanceIds = [];
  }

  const want = enable === undefined ? !director.jpEnvActive : !!enable;
  director.jpEnvActive = want;
  if (!want) return false;

  const ids = [];
  for (let i = 0; i < JAPANESE_COURTYARD_LAYOUT.length; i++) {
    const spec = JAPANESE_COURTYARD_LAYOUT[i];
    try {
      const h = sbx.spawnAsset?.({
        assetId: spec.assetId,
        x: spec.x,
        z: spec.z,
        yaw: spec.yaw,
        scale: spec.scale,
        regionId: 'fox',
      });
      if (h?.instanceId) ids.push(h.instanceId);
    } catch {}
  }
  director._jpEnvInstanceIds = ids;
  return true;
}
