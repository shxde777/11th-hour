/**
 * Experimental Visual Profile architecture (Phase 1A).
 *
 * Isolates rendering style experiments behind three selectable profiles so
 * existing campaign worlds, Boss Rush, saves, and Testing Grounds remain on
 * `hybrid_classic` unless explicitly overridden or loaded inside the separate
 * Phase 1A Cinema Grove showcase world (`?level=cinema`).
 */

export const PROFILE_IDS = Object.freeze(['hybrid_classic', 'monolith_studio', 'cinema_world_ascii']);
export const CHAR_STYLE_IDS = Object.freeze(['ink']);
export const CAMERA_PRESET_IDS = Object.freeze(['tactical', 'cinema', 'exploration']);
export const REFLECTION_QUALITY_IDS = Object.freeze(['low', 'medium', 'high', 'ultra', 'off']);

export const CHAR_STYLE_CODE = Object.freeze({
  ink: 0,
});

export const CAMERA_PRESETS = Object.freeze({
  tactical: Object.freeze({ id: 'tactical', label: 'Tactical (36m · 58°)', distance: 36, pitchDeg: 58, minDistance: 24, maxDistance: 54 }),
  cinema: Object.freeze({ id: 'cinema', label: 'Cinema Overhead (28m · 54°)', distance: 28, pitchDeg: 54, minDistance: 17, maxDistance: 46 }),
  exploration: Object.freeze({ id: 'exploration', label: 'Exploration Close (23m · 49°)', distance: 23, pitchDeg: 49, minDistance: 14, maxDistance: 40 }),
});

/**
 * Natural dark-fantasy reference palette & shader parameters per Visual Profile.
 * `hybrid_classic` keeps every original parameter at null/default so existing worlds run identically.
 */
export const VISUAL_PROFILES = Object.freeze({
  hybrid_classic: Object.freeze({
    id: 'hybrid_classic',
    label: 'Hybrid Classic (Original)',
    charStyle: 'ink',
    cameraPreset: 'tactical',
    reflectionQuality: 'off',
    surfaceHero: 0,
    cinemaHero: 0,
    cinemaPhysics: 0,
    cinemaVfx: 0,
    cinemaMat: 0,
    suppressGroundGrass: false,
    forceStandingGrass: false,
    cinemaGrass: false,
    bloomThreshold: null,
    bloomStrength: null,
    exposure: null,
    cinemaGrade: 0,
    heightFog: null,
    lighting: null,
  }),
  monolith_studio: Object.freeze({
    id: 'monolith_studio',
    label: 'Monolith Studio (Original Ink)',
    charStyle: 'ink',
    cameraPreset: 'cinema',
    reflectionQuality: 'high',
    surfaceHero: 0,
    cinemaHero: 0,
    cinemaPhysics: 0,
    cinemaVfx: 0,
    cinemaMat: 0,
    suppressGroundGrass: false,
    forceStandingGrass: false,
    cinemaGrass: false,
    bloomThreshold: 0.80,
    bloomStrength: 0.50,
    exposure: 1.62,
    cinemaGrade: 0.45,
    heightFog: null,
    lighting: null,
  }),
  cinema_world_ascii: Object.freeze({
    id: 'cinema_world_ascii',
    label: 'Cinema World ASCII (Phase 1E)',
    charStyle: 'ink',
    cameraPreset: 'cinema',
    reflectionQuality: 'high',
    surfaceHero: 0,
    cinemaHero: 1,
    cinemaPhysics: 1,
    cinemaVfx: 1,
    cinemaMat: 1,
    suppressGroundGrass: true,
    forceStandingGrass: true,
    cinemaGrass: true,
    bloomThreshold: 0.87,
    bloomStrength: 0.34,
    exposure: 1.66,
    cinemaGrade: 1,
    heightFog: null,
    // Calibrated linear dark-fantasy night/moon/moss atmosphere without crushing characters to black
    lighting: Object.freeze({
      moonColor: [0.51, 0.59, 0.72], // silver-teal moonlight
      ambient: [0.058, 0.074, 0.090], // lifted moss/slate shadows so trunks & armor read clearly
      fogColor: [0.008, 0.013, 0.019],
      fogNear: 52,
      fogFar: 112,
    }),
  }),
});

const PROFILE_ALIASES = Object.freeze({
  classic: 'hybrid_classic',
  hybrid: 'hybrid_classic',
  monolith: 'monolith_studio',
  studio: 'monolith_studio',
  cinema: 'cinema_world_ascii',
  v2: 'cinema_world_ascii',
  phase1a: 'cinema_world_ascii',
});

export function normalizeProfileId(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  const k = raw.trim().toLowerCase();
  if (VISUAL_PROFILES[k]) return k;
  return PROFILE_ALIASES[k] ?? null;
}

/**
 * Resolve active Visual Profile, character style override, and camera framing preset
 * from URL parameters and level metadata. Unified `cinema_world_ascii` is permanent
 * across all 11 worlds unless `?profile=classic` or `?profile=monolith` is requested.
 */
export function resolveVisualProfile(search = '', level = null) {
  let q = null;
  try {
    q = new URLSearchParams(search ?? '');
  } catch {
    q = null;
  }
  const urlProfile = normalizeProfileId(q?.get('profile'));
  const defaultId = level?.defaultProfile && VISUAL_PROFILES[level.defaultProfile] ? level.defaultProfile : 'cinema_world_ascii';
  const id = urlProfile ?? defaultId;
  const base = VISUAL_PROFILES[id] ?? VISUAL_PROFILES.cinema_world_ascii;

  const charStyle = 'ink';

  const rawCam = q?.get('camPreset')?.trim?.().toLowerCase?.();
  const cameraPreset = CAMERA_PRESET_IDS.includes(rawCam) ? rawCam : base.cameraPreset;

  const grassSwitch = q?.get('cinemaGrass')?.toLowerCase?.();
  const standingGrass = grassSwitch === '0' || grassSwitch === 'off'
    ? false
    : grassSwitch === '1' || grassSwitch === 'on'
      ? true
      : base.forceStandingGrass;

  const suppressGroundGrass = grassSwitch === '0' || grassSwitch === 'off'
    ? false
    : standingGrass ? base.suppressGroundGrass : false;

  const matSwitch = q?.get('cinemaMat')?.toLowerCase?.();
  const cinemaMat = matSwitch === '0' || matSwitch === 'off'
    ? 0
    : matSwitch === '1' || matSwitch === 'on'
      ? 1
      : base.cinemaMat;

  const physSwitch = q?.get('cinemaPhysics')?.toLowerCase?.();
  const cinemaPhysics = physSwitch === '0' || physSwitch === 'off'
    ? 0
    : physSwitch === '1' || physSwitch === 'on'
      ? 1
      : base.cinemaPhysics;

  const vfxSwitch = q?.get('cinemaVfx')?.toLowerCase?.();
  const cinemaVfx = vfxSwitch === '0' || vfxSwitch === 'off'
    ? 0
    : vfxSwitch === '1' || vfxSwitch === 'on'
      ? 1
      : base.cinemaVfx;

  const rawRefl = q?.get('refl')?.trim?.().toLowerCase?.();
  const reflectionQuality = REFLECTION_QUALITY_IDS.includes(rawRefl) ? rawRefl : (base.reflectionQuality ?? 'high');

  return Object.freeze({
    ...base,
    id,
    charStyle,
    cameraPreset,
    reflectionQuality,
    forceStandingGrass: standingGrass,
    suppressGroundGrass,
    cinemaGrass: standingGrass && base.cinemaGrass,
    cinemaMat,
    cinemaPhysics,
    cinemaVfx,
    isExperimental: id !== 'hybrid_classic',
  });
}

/** Build a reload URL switching visual profile while keeping unrelated parameters cleanly. */
export function profileUrl(profileId, href = globalThis.location?.href ?? 'http://localhost/', extra = {}) {
  const u = new URL(href);
  const id = normalizeProfileId(profileId) ?? 'cinema_world_ascii';
  u.searchParams.set('profile', id);
  for (const [k, v] of Object.entries(extra)) {
    if (v === null || v === undefined || v === '') u.searchParams.delete(k);
    else u.searchParams.set(k, String(v));
  }
  return u.toString();
}
