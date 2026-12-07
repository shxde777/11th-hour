/**
 * Build-time feature & release mode flags (`src/core/build.js`).
 *
 * STORE_BUILD: true for `--store` / `GCD_STORE=1` distribution builds (strips Lab dev tools & console globals).
 * ORIGINAL_BUILD: true for `--original` / `GCD_ORIGINAL=1` / `?original=1` builds (replaces any homage
 * level/boss display names with 100% original 11th Hour lore titles via `src/core/originality.js`).
 */
/* global __GCD_STORE__, __GCD_ORIGINAL__ */
export const STORE_BUILD = typeof __GCD_STORE__ !== 'undefined' && __GCD_STORE__ === true;
export const ORIGINAL_BUILD = typeof __GCD_ORIGINAL__ !== 'undefined' && __GCD_ORIGINAL__ === true;

export function isOriginalMode() {
  if (ORIGINAL_BUILD) return true;
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? '').get('original');
    if (q === '1' || q === 'true') return true;
    if (q === '0' || q === 'false') return false;
  } catch {}
  return false;
}
