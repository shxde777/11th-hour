// Pure data definitions for Armory armor material / glyph-finish coatings (`Armor Metals`).
// Uses tintHero material overrides on player armor channels (`armor`, `spike`, `bevel`, `welt`,
// `trim`) so each rig keeps its own per-instance shader state while shared U.* and bosses stay
// untouched. Every `sigil` character is present in `src/render/glyphs.js` CHAR_SOURCE.

export const DEFAULT_METAL = 'as-forged';
export const ARMOR_PARTS = Object.freeze(['armor', 'spike', 'bevel', 'welt', 'trim']);

export const ARMOR_METALS = Object.freeze({
  'as-forged': Object.freeze({ id: 'as-forged', name: 'As Forged', sigil: '', tint: null }),
  iron: Object.freeze({
    id: 'iron',
    name: 'Iron',
    sigil: '#%:',
    tint: Object.freeze({
      armor: { fill: [0.15, 0.15, 0.17], spec: [0.65, 14] },
      spike: { fill: [0.18, 0.18, 0.21], spec: [0.65, 14] },
      bevel: { fill: [0.24, 0.24, 0.27] },
      welt: { fill: [0.2, 0.2, 0.22] },
      trim: { fill: [0.22, 0.22, 0.25], spec: [0.6, 14] },
    }),
  }),
  steel: Object.freeze({
    id: 'steel',
    name: 'Steel',
    sigil: '@%.',
    tint: Object.freeze({
      armor: { fill: [0.24, 0.27, 0.33], spec: [1.35, 22] },
      spike: { fill: [0.29, 0.32, 0.4], spec: [1.35, 22] },
      bevel: { fill: [0.42, 0.46, 0.54] },
      welt: { fill: [0.34, 0.37, 0.44] },
      trim: { fill: [0.38, 0.42, 0.5], spec: [1.2, 22] },
    }),
  }),
  bronze: Object.freeze({
    id: 'bronze',
    name: 'Bronze',
    sigil: '&o,',
    tint: Object.freeze({
      armor: { fill: [0.32, 0.2, 0.1], spec: [1.05, 16] },
      spike: { fill: [0.38, 0.24, 0.12], spec: [1.1, 16] },
      bevel: { fill: [0.48, 0.33, 0.17] },
      welt: { fill: [0.36, 0.24, 0.13] },
      trim: { fill: [0.45, 0.3, 0.15], spec: [1.0, 16] },
    }),
  }),
  silver: Object.freeze({
    id: 'silver',
    name: 'Silver',
    sigil: '$s.',
    tint: Object.freeze({
      armor: { fill: [0.42, 0.45, 0.52], spec: [1.55, 24] },
      spike: { fill: [0.48, 0.52, 0.6], spec: [1.6, 24] },
      bevel: { fill: [0.62, 0.66, 0.76] },
      welt: { fill: [0.5, 0.54, 0.62] },
      trim: { fill: [0.58, 0.62, 0.72], spec: [1.5, 24] },
    }),
  }),
  gold: Object.freeze({
    id: 'gold',
    name: 'Gold',
    sigil: '0o.',
    tint: Object.freeze({
      armor: { fill: [0.48, 0.34, 0.08], spec: [1.5, 20], ink: [1.0, 0.78, 0.24], inkGlow: 0.14, glowK: 0.25 },
      spike: { fill: [0.56, 0.4, 0.1], spec: [1.6, 20], ink: [1.05, 0.84, 0.28], inkGlow: 0.16, glowK: 0.25 },
      bevel: { fill: [0.7, 0.52, 0.16] },
      welt: { fill: [0.5, 0.36, 0.1] },
      trim: { fill: [0.66, 0.48, 0.14], spec: [1.5, 20] },
    }),
  }),
  moonsteel: Object.freeze({
    id: 'moonsteel',
    name: 'Moonsteel',
    sigil: 'O°.',
    tint: Object.freeze({
      armor: { fill: [0.22, 0.34, 0.52], spec: [1.45, 24], ink: [0.55, 0.82, 1.15], inkGlow: 0.22, glowK: 0.45 },
      spike: { fill: [0.28, 0.42, 0.64], spec: [1.5, 24], ink: [0.62, 0.88, 1.2], inkGlow: 0.26, glowK: 0.5 },
      bevel: { fill: [0.5, 0.68, 0.92], ink: [0.7, 0.92, 1.2], inkGlow: 0.22, glowK: 0.45 },
      welt: { fill: [0.36, 0.5, 0.7] },
      trim: { fill: [0.46, 0.62, 0.86], spec: [1.4, 24] },
    }),
  }),
  nightglass: Object.freeze({
    id: 'nightglass',
    name: 'Nightglass',
    sigil: "N/'",
    tint: Object.freeze({
      armor: { fill: [0.06, 0.035, 0.12], spec: [1.9, 28], ink: [0.46, 0.24, 0.88], inkGlow: 0.24, glowK: 0.45 },
      spike: { fill: [0.09, 0.05, 0.18], spec: [2.0, 28], ink: [0.55, 0.3, 0.95], inkGlow: 0.28, glowK: 0.5 },
      bevel: { fill: [0.3, 0.18, 0.56] },
      welt: { fill: [0.16, 0.1, 0.3] },
      trim: { fill: [0.28, 0.16, 0.52], spec: [1.8, 26] },
    }),
  }),
  bloodiron: Object.freeze({
    id: 'bloodiron',
    name: 'Bloodiron',
    sigil: 'B8:',
    tint: Object.freeze({
      armor: { fill: [0.28, 0.045, 0.055], spec: [1.15, 18], ink: [0.95, 0.18, 0.14], inkGlow: 0.24, glowK: 0.48 },
      spike: { fill: [0.36, 0.06, 0.07], spec: [1.25, 18], ink: [1.05, 0.22, 0.18], inkGlow: 0.28, glowK: 0.55 },
      bevel: { fill: [0.52, 0.14, 0.14] },
      welt: { fill: [0.32, 0.08, 0.08] },
      trim: { fill: [0.46, 0.12, 0.12], spec: [1.1, 18] },
    }),
  }),
  ossite: Object.freeze({
    id: 'ossite',
    name: 'Ossite',
    sigil: '=-.',
    tint: Object.freeze({
      armor: { fill: [0.4, 0.37, 0.3], spec: [0.55, 10] },
      spike: { fill: [0.48, 0.44, 0.36], spec: [0.65, 12] },
      bevel: { fill: [0.56, 0.52, 0.44] },
      welt: { fill: [0.42, 0.39, 0.32] },
      trim: { fill: [0.52, 0.48, 0.4], spec: [0.5, 10] },
    }),
  }),
  emberstone: Object.freeze({
    id: 'emberstone',
    name: 'Emberstone',
    sigil: '*+.',
    tint: Object.freeze({
      armor: { fill: [0.22, 0.08, 0.035], spec: [1.2, 16], ink: [1.15, 0.42, 0.1], inkGlow: 0.34, glowK: 0.62 },
      spike: { fill: [0.3, 0.11, 0.045], spec: [1.3, 18], ink: [1.25, 0.5, 0.12], inkGlow: 0.4, glowK: 0.7 },
      bevel: { fill: [0.68, 0.3, 0.12], ink: [1.2, 0.48, 0.12], inkGlow: 0.3, glowK: 0.5 },
      welt: { fill: [0.42, 0.18, 0.08] },
      trim: { fill: [0.58, 0.24, 0.1], spec: [1.2, 16] },
    }),
  }),
  dragonscale: Object.freeze({
    id: 'dragonscale',
    name: 'Dragonscale',
    sigil: 'V^>',
    tint: Object.freeze({
      armor: { fill: [0.34, 0.09, 0.06], spec: [1.35, 18], ink: [1.1, 0.36, 0.12], inkGlow: 0.3, glowK: 0.55 },
      spike: { fill: [0.44, 0.13, 0.08], spec: [1.45, 20], ink: [1.2, 0.44, 0.14], inkGlow: 0.34, glowK: 0.6 },
      bevel: { fill: [0.64, 0.42, 0.16] },
      welt: { fill: [0.4, 0.16, 0.1] },
      trim: { fill: [0.58, 0.34, 0.14], spec: [1.3, 18] },
    }),
  }),
});

export const METAL_IDS = Object.freeze(Object.keys(ARMOR_METALS));

/** Returns the armor metal finish registered under `id`, or null. */
export const getMetal = (id) => (typeof id === 'string' && Object.hasOwn(ARMOR_METALS, id) ? ARMOR_METALS[id] : null);
