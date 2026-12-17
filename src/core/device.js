/**
 * Platform / Device Preference & Haptics Controller (`src/core/device.js`).
 * Manages explicit PC (Keyboard & Mouse), Controller (Gamepad), and Mobile (Touch Controls + 60fps cap + Haptics)
 * selection from the startup prompt or URL query (`?device=pc|controller|mobile`), persisting in localStorage.
 */

export const DEVICE_KEY = '11th-hour.deviceChoice.v1';

const HAPTIC_PATTERNS = Object.freeze({
  hit: [10],
  heavy: [24, 14, 28],
  parry: [18],
  dodge: [12],
  hurt: [36],
  break: [45, 20, 55],
  interact: [14],
});

export function normalizeDeviceChoice(mode) {
  const v = String(mode ?? '').trim().toLowerCase();
  if (v === 'mobile' || v === 'phone' || v === 'touch') return 'mobile';
  if (v === 'controller' || v === 'gamepad' || v === 'pad' || v === 'console' || v === 'deck') return 'controller';
  return 'pc';
}

export function urlDeviceChoice(search = globalThis.location?.search ?? '') {
  try {
    const q = new URLSearchParams(String(search));
    if (q.has('device')) {
      const v = (q.get('device') || '').toLowerCase();
      if (v === 'mobile' || v === 'phone' || v === 'touch') return 'mobile';
      if (v === 'controller' || v === 'gamepad' || v === 'pad' || v === 'console' || v === 'deck') return 'controller';
      if (v === 'pc' || v === 'desktop' || v === 'kb') return 'pc';
    }
    if (q.has('touch')) {
      const v = (q.get('touch') || '').toLowerCase();
      return (v === '0' || v === 'false' || v === 'off') ? 'pc' : 'mobile';
    }
  } catch {
    /* ignore */
  }
  return null;
}

export function hasSavedDeviceChoice(storage = globalThis.localStorage ?? null) {
  try {
    const v = storage?.getItem?.(DEVICE_KEY);
    return v === 'pc' || v === 'mobile' || v === 'controller';
  } catch {
    return false;
  }
}

export function getDeviceChoice(storage = globalThis.localStorage ?? null, search = globalThis.location?.search ?? '') {
  const fromUrl = urlDeviceChoice(search);
  if (fromUrl) return fromUrl;
  try {
    const v = storage?.getItem?.(DEVICE_KEY);
    if (v === 'pc' || v === 'mobile' || v === 'controller') return v;
  } catch {
    /* private mode */
  }
  return null;
}

export function saveDeviceChoice(mode, storage = globalThis.localStorage ?? null) {
  const norm = normalizeDeviceChoice(mode);
  try {
    storage?.setItem?.(DEVICE_KEY, norm);
  } catch {
    /* ignore */
  }
  return norm;
}

export function applyDeviceMode(game, mode, { persist = true, storage = globalThis.localStorage ?? null } = {}) {
  const norm = normalizeDeviceChoice(mode);
  if (persist) saveDeviceChoice(norm, storage);
  if (game) game.deviceMode = norm;
  if (globalThis.document?.documentElement?.dataset) {
    globalThis.document.documentElement.dataset.device = norm;
  }
  if (game?.touch?.setActive) {
    game.touch.setActive(norm === 'mobile');
  }
  if (game?.gamepad?.setPreferred) {
    game.gamepad.setPreferred(norm === 'controller');
  } else {
    globalThis.document?.documentElement?.classList?.toggle?.('gcd-pad-pref', norm === 'controller');
  }
  if (game?.settings) {
    game.settings.fpsCap = norm === 'mobile';
  }
  game?.events?.emit?.('device:changed', { mode: norm });
  return norm;
}

export function triggerHaptic(game, kind = 'hit') {
  if (game?.prefs?.haptics === false) return false;
  if (game?.deviceMode === 'controller' || game?.gamepad?.active) {
    const padAct = game?.gamepad?.pad?.vibrationActuator;
    if (padAct && typeof padAct.playEffect === 'function') {
      const strong = kind === 'break' || kind === 'hurt' ? 0.65 : kind === 'heavy' ? 0.45 : 0.25;
      const dur = kind === 'break' ? 140 : kind === 'hurt' ? 95 : 55;
      try {
        padAct.playEffect('dual-rumble', { startDelay: 0, duration: dur, strongMagnitude: strong, weakMagnitude: strong * 0.6 })?.catch?.(() => {});
        return true;
      } catch { /* ignore unsupported */ }
    }
  }
  if (!game?.touch?.active && game?.deviceMode !== 'mobile') return false;
  const vib = globalThis.navigator?.vibrate;
  if (typeof vib !== 'function') return false;
  const pat = HAPTIC_PATTERNS[kind] ?? HAPTIC_PATTERNS.hit;
  try {
    vib.call(globalThis.navigator, pat);
    return true;
  } catch {
    return false;
  }
}

export function wireDeviceHaptics(game) {
  const ev = game?.events;
  if (!ev) return;
  ev.on('player:parry', () => triggerHaptic(game, 'parry'));
  ev.on('player:perfectDodge', () => triggerHaptic(game, 'dodge'));
  ev.on('player:hitDragon', (d) => triggerHaptic(game, d?.heavy ? 'heavy' : 'hit'));
  ev.on('player:hurt', () => triggerHaptic(game, 'hurt'));
  ev.on('dragon:break', () => triggerHaptic(game, 'break'));
}
