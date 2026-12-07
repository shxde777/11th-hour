import { OPEN_REGIONS, OPEN_WORLD_BOUNDS, resolveOpenWater } from '../openWorldLayout.js';

/**
 * Open World Creator Validation Engine (`src/world/creator/worldValidator.js`).
 * Audits player spawn clearance, Protected Canonical Boss Arena boundaries & entrances,
 * spline road continuity, and asset bounds before export or playtest promotion.
 */

export const PROTECTED_ARENAS = Object.freeze(
  OPEN_REGIONS.filter((r) => r.kind === 'boss').map((r) => ({
    id: r.id,
    bossId: r.bossId,
    bossName: r.bossName,
    name: r.name,
    x: r.x,
    z: r.z,
    r: r.r,
    entrance: { x: r.x, z: r.z + r.r + 6 },
    bonfire: r.bonfire ? { ...r.bonfire } : null,
  }))
);

export function findViolatedProtectedArena(x, z, pad = 2.0) {
  for (let i = 0; i < PROTECTED_ARENAS.length; i++) {
    const a = PROTECTED_ARENAS[i];
    if (Math.hypot(x - a.x, z - a.z) < a.r + pad) return a;
    if (Math.hypot(x - a.entrance.x, z - a.entrance.z) < 7.5 + pad * 0.5) return a;
  }
  return null;
}

export function validateCreatorWorld(project) {
  const errors = [];
  const warnings = [];
  if (!project) {
    return { valid: false, errors: ['Missing project payload'], warnings, summary: 'Invalid project' };
  }

  const sp = project.playerSpawn ?? { x: 0, z: 42 };
  if (Math.abs(sp.x) > OPEN_WORLD_BOUNDS.halfX - 20 || Math.abs(sp.z) > OPEN_WORLD_BOUNDS.halfZ - 20) {
    errors.push(`Player spawn (${sp.x}, ${sp.z}) lies outside playable continent bounds`);
  }
  if (resolveOpenWater({ x: sp.x, y: 0, z: sp.z }, 0.45)) {
    errors.push(`Player spawn (${sp.x}, ${sp.z}) sits inside deep water or lava`);
  }
  const spProt = findViolatedProtectedArena(sp.x, sp.z, 0);
  if (spProt) {
    errors.push(`Player spawn (${sp.x}, ${sp.z}) cannot start inside Protected Boss Arena ${spProt.name}`);
  }

  const chestIds = new Set();
  const assets = project.placedAssets ?? [];
  for (const a of assets) {
    if (!Number.isFinite(a.x + a.z)) {
      errors.push(`Asset ${a.assetId} has non-finite coordinates`);
      continue;
    }
    if (Math.abs(a.x) > OPEN_WORLD_BOUNDS.halfX || Math.abs(a.z) > OPEN_WORLD_BOUNDS.halfZ) {
      warnings.push(`Asset ${a.assetId} near outer world horizon edge (${Math.round(a.x)}, ${Math.round(a.z)})`);
    }
    const arena = findViolatedProtectedArena(a.x, a.z, 2.0);
    if (arena && !a.protectedSystem) {
      errors.push(`Asset ${a.assetId} at (${Math.round(a.x)}, ${Math.round(a.z)}) violates Protected Boss Arena '${arena.name}'`);
    }
    if (Math.hypot(a.x - sp.x, a.z - sp.z) < 2.2) {
      warnings.push(`Asset ${a.assetId} stands close to Player Spawn`);
    }
    if (a.interactId) {
      if (chestIds.has(a.interactId)) errors.push(`Duplicate interactable ID '${a.interactId}'`);
      chestIds.add(a.interactId);
    }
  }

  for (const r of project.roads ?? []) {
    if (!r.pts || r.pts.length < 2) {
      warnings.push(`Spline road '${r.name || r.id}' has fewer than 2 control points`);
      continue;
    }
    for (const pt of r.pts) {
      const hit = findViolatedProtectedArena(pt[0], pt[1], -1.0);
      if (hit) errors.push(`Road '${r.name}' passes directly inside Protected Boss Arena '${hit.name}'`);
    }
  }

  if ((project.encounters?.length ?? 0) === 0 && (project.templateId === 'original_grass')) {
    warnings.push('No wilderness enemy patrols configured yet — add skeleton/monster spawns or camps before publishing.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    protectedArenasCount: PROTECTED_ARENAS.length,
    summary: errors.length === 0
      ? `VALID (${assets.length} placed assets, ${(project.roads ?? []).length} roads, ${PROTECTED_ARENAS.length} protected Boss Arenas intact)`
      : `${errors.length} ERROR(S), ${warnings.length} WARNING(S)`,
  };
}
