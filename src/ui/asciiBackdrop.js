import { el } from './dom.js';

/**
 * Full-bleed atmospheric backdrop for 11th Hour Home Page & Loading Screen,
 * presenting the official cleaned artwork plate (`assets/ui/conqueror_bg.webp`)
 * extracted from the reference art while keeping interactive crisp UI chrome layered over the left gutter.
 */
export function buildAsciiDiorama(parent, { variant = 'home' } = {}) {
  const wrap = el('div', `gm-diorama gm-diorama-${variant}`, null, parent);
  const img = el('img', 'gm-diorama-img', null, wrap);
  img.src = './assets/ui/conqueror_bg.webp';
  img.alt = '';
  img.decoding = 'async';
  el('div', 'gm-diorama-vignette', '', wrap);
  return wrap;
}
