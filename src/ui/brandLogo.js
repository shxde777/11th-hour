import { el } from './dom.js';
import { GCD_LOGO } from './gcdLogo.js';

/**
 * 1:1 Brand Identity & Lockups for 11th Hour — The Conqueror's Awakening.
 * Matches `assets/home page`, `assets/loading screen`, and `assets/logo/11th Hour_ Emberclock Ruins`.
 */

export const GAME_SUBTITLE = "THE CONQUEROR'S AWAKENING";
export const GAME_TAGLINE = 'Death was only the beginning.';
export const GAME_TAGLINE_2 = 'A fallen warrior. A second life. A world to conquer.';

/** Crisp 64x64 vector favicon for browser tabs & PWA/web icon links. */
export const WEB_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g" cx="50%" cy="46%" r="54%"><stop offset="0%" stop-color="#ff8a3d" stop-opacity=".42"/><stop offset="65%" stop-color="#18120e"/><stop offset="100%" stop-color="#05070c"/></radialGradient></defs><rect width="64" height="64" rx="10" fill="#05070c"/><circle cx="32" cy="32" r="27" fill="url(#g)" stroke="#68523f" stroke-width="2"/><circle cx="32" cy="32" r="22" fill="none" stroke="#cf985e" stroke-width="1" stroke-dasharray="3 3"/><line x1="32" y1="32" x2="21" y2="16" stroke="#ff7a2f" stroke-width="2.6" stroke-linecap="round"/><line x1="32" y1="32" x2="32" y2="11" stroke="#f0d9b5" stroke-width="2" stroke-linecap="round"/><path d="M32 39 L32 54 M25 43 L39 43" stroke="#ff8a3d" stroke-width="2.2" stroke-linecap="round"/><text x="16" y="21" fill="#ff9852" font-family="Cinzel,serif" font-size="11" font-weight="700">XI</text></svg>`;

/** Menu icon SVGs matching the Home Page reference artwork. */
export const HOME_ICONS = Object.freeze({
  start: '<polygon points="6,4 19,12 6,20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><polygon points="9,8.2 15,12 9,15.8" fill="none" stroke="currentColor" stroke-width="1.1"/>',
  load: '<path d="M3 6.5h6l2 2h10v10.5H3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><line x1="3" y1="10.5" x2="21" y2="10.5" stroke="currentColor" stroke-width="1.2"/>',
  testing: '<path d="M9 3h6M10 3v5.2L5.2 17.6A1.8 1.8 0 0 0 6.8 20h10.4a1.8 1.8 0 0 0 1.6-2.4L14 8.2V3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><line x1="7.4" y1="14.8" x2="16.6" y2="14.8" stroke="currentColor" stroke-width="1.2"/>',
  lab: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M7.5 12h9M12 8v8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="12" cy="12" r="2.6" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  settings: '<circle cx="12" cy="12" r="3.4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  about: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="12" y1="10.8" x2="12" y2="16.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.0" fill="currentColor"/>',
  exit: '<path d="M7.6 6.4a7.5 7.5 0 1 0 8.8 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><line x1="12" y1="3.5" x2="12" y2="11.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
});

/**
 * Official `"11th hour"` + Roman XII Clock Dial + "THE CONQUEROR'S AWAKENING" lockup
 * (`assets/ui/title_lockup.webp` derived 1:1 from `assets/home page`).
 */
export function buildEmberClockHeader(parent, opts = {}) {
  const wrap = el('div', 'gm-brand-lockup', null, parent);
  const img = el('img', 'gm-lockup-img', null, wrap);
  img.src = './assets/ui/title_lockup.webp';
  img.alt = "11th hour — The Conqueror's Awakening";
  img.decoding = 'async';

  // Hidden <pre class="ab-logo gm-logo"> preserved strictly for TitleScreen._shimmerInit RNG parity (ADR-195)
  const logoEl = el('pre', `ab-logo gm-logo gm-sr-logo${opts.cls ? ` ${opts.cls}` : ''}`, GCD_LOGO.join('\n'), wrap);

  return { wrap, logoEl };
}

/**
 * Official Emberclock Ruins Web & Store Emblem (using crisp WebP asset + styled frame).
 */
export function buildStoreLogoCrest(parent) {
  const wrap = el('div', 'gm-store-crest', null, parent);
  const img = el('img', 'gm-crest-img', null, wrap);
  img.src = './assets/ui/emberclock_crest.webp';
  img.alt = "11th Hour — The Conqueror's Awakening Official Crest";
  return wrap;
}
