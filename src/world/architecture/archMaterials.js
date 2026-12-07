import { fbm2, hash2 } from '../../core/rng.js';
import { FLAG } from '../../render/materials.js';
import { carve, paint, mul } from '../forest.js';

/**
 * Architectural Material-Specific ASCII Surface Encoders (`src/world/architecture/archMaterials.js`).
 * Produces distinct structural ASCII glyph modulation across stone masonry courses, mossy weathered
 * ruins, flaking plaster, directional wood planks, shingled roofs, gleaming iron/gold metalwork,
 * pleated banner fabrics, and stained-glass / crystal luminaires via `carve()` and `paint()`.
 */

const facet = (nx, ny, nz) => 0.78 + 0.24 * (Math.abs(nx) * 0.85 + Math.max(-0.2, ny) * 1.1 + Math.abs(nz) * 0.72);
const edgeRim = (_px, py, _pz, nx, ny, nz) => {
  // Highlight chamfers, cornices, crenels & angled gothic arch intrados so silhouettes read crisp in ASCII
  if (Math.abs(ny) > 0.32 && Math.abs(ny) < 0.94) return 1;
  if (Math.abs(nx) > 0.28 && Math.abs(nz) > 0.28) return 0.72;
  return py > 0.12 && py < 0.24 ? 0.55 : 0;
};

export const MAT_FN = {
  /** Dressed ashlar blocks with staggered horizontal courses, vertical joints & chamfer highlights. */
  stoneAshlar(col, { k = 1, moss = 0, crack = 0.08, H = 8 } = {}) {
    return (geo) => {
      carve(geo, {
        col: (px, py, pz, nx, ny, nz) => {
          const row = Math.floor(py / 0.44);
          const along = (px * 0.78 + pz * 0.62) / 0.86 + (row % 2) * 0.5;
          const blk = Math.floor(along);
          const ry = (py / 0.44) - row;
          const rx = along - blk;
          const seam = (ry < 0.09 || rx < 0.07) ? 0.72 : 1.0;
          const rnd = 0.80 + 0.30 * hash2(blk * 1.7 + row * 5.3, row * 2.1);
          const crackNoise = crack > 0 ? Math.abs(fbm2(px * 0.9, py * 0.6 + pz * 0.7, 2)) : 0;
          const fracture = crackNoise > 0.78 ? 0.64 : 1.0;
          const weather = 0.78 + 0.28 * fbm2(px * 0.42, py * 0.36 + pz * 0.42, 2);
          return mul(col, k * seam * rnd * fracture * weather * facet(nx, ny, nz));
        },
        moss: (px, py, pz) => moss > 0 && py < 2.8 ? moss * Math.max(0, 1 - py / 2.8) * (0.55 + 0.45 * fbm2(px * 0.8, pz * 0.8, 2)) : moss * 0.22,
        ink: 1.05,
        edge: edgeRim,
        ao: (_px, py) => 0.50 + 0.50 * Math.min(1, Math.max(0, py) / Math.max(1, H)),
      });
      return geo;
    };
  },

  /** Heavy moss-draped weathered stone for ruined chapels, bridges, watchtowers & crypts. */
  stoneRuined(col, { k = 1, moss = 0.42, H = 7 } = {}) {
    return MAT_FN.stoneAshlar(col, { k, moss, crack: 0.26, H });
  },

  /** Flaking medieval lime plaster over fieldstone infill. */
  plasterCracked(col, stoneCol, { k = 1, H = 5 } = {}) {
    return (geo) => {
      carve(geo, {
        col: (px, py, pz, nx, ny, nz) => {
          const patch = fbm2(px * 0.85 + 3.1, py * 0.75 + pz * 0.85, 3);
          const c = patch < 0.36 ? mul(stoneCol, 0.92) : mul(col, k);
          const streak = 0.82 + 0.24 * Math.sin(px * 8.2 + pz * 6.7);
          return mul(c, streak * facet(nx, ny, nz));
        },
        ink: 0.96,
        edge: (_px, _py, _pz, nx, ny) => (ny > 0.38 && ny < 0.92 ? 0.6 : 0),
        ao: (_px, py) => 0.54 + 0.46 * Math.min(1, Math.max(0, py) / H),
      });
      return geo;
    };
  },

  /** Directional timber plank & oak beam wood grain. */
  woodPlank(col, { k = 1, rotGrain = false } = {}) {
    return (geo) => {
      carve(geo, {
        col: (px, py, pz, nx, ny, nz) => {
          const u = rotGrain ? py * 4.6 : (px * 0.72 + pz * 0.68) * 4.4;
          const board = Math.floor(u);
          const seam = (u - board) < 0.11 ? 0.68 : 1.0;
          const tone = 0.84 + 0.26 * hash2(board * 2.1, Math.floor(py * 1.4));
          const grain = 0.88 + 0.16 * Math.sin((rotGrain ? px + pz : py) * 14.0 + board);
          return mul(col, k * seam * tone * grain * facet(nx, ny, nz));
        },
        ink: 0.92,
        edge: (_px, _py, _pz, nx, ny) => (Math.abs(ny) > 0.25 && Math.abs(ny) < 0.92 ? 0.65 : 0),
        ao: () => 0.82,
      });
      return geo;
    };
  },

  /** Overlapping roof slate / terracotta shingle courses. */
  roofTile(col, { k = 1, moss = 0.15 } = {}) {
    return (geo) => {
      carve(geo, {
        col: (px, py, pz, nx, ny, nz) => {
          const row = Math.floor(py / 0.24);
          const colIdx = Math.floor((px * 0.7 + pz * 0.7) / 0.32 + (row % 2) * 0.5);
          const ridge = (py / 0.24) - row < 0.16 ? 0.72 : 1.08;
          const tileVar = 0.78 + 0.34 * hash2(colIdx * 1.9, row * 3.1);
          return mul(col, k * ridge * tileVar * facet(nx, ny, nz));
        },
        moss: (px, py, pz) => moss * (0.4 + 0.6 * fbm2(px * 0.9, pz * 0.9 + py * 0.5, 2)),
        ink: 1.0,
        edge: edgeRim,
        ao: () => 0.86,
      });
      return geo;
    };
  },

  /** Wrought iron, hammered bronze, or brushed gold metal trim with rivet highlights. */
  metalTrim(col, { k = 1 } = {}) {
    return (geo) => {
      carve(geo, {
        col: (px, py, pz, nx, ny, nz) => {
          const sheen = 0.85 + 0.32 * Math.abs(Math.sin((px + py + pz) * 5.2));
          return mul(col, k * sheen * (0.9 + 0.28 * Math.max(0, ny)));
        },
        ink: 1.32,
        edge: () => 0.92,
        ao: () => 0.94,
      });
      return geo;
    };
  },

  /** Pleated vertical fabric banners & awnings. */
  fabricBanner(col, { k = 1 } = {}) {
    return (geo) => {
      carve(geo, {
        col: (px, py, pz, _nx, _ny, _nz) => {
          const fold = 0.76 + 0.34 * Math.sin((px + pz) * 9.5 + py * 0.6);
          const hem = Math.abs(fbm2(px * 4.0, py * 1.2, 2)) > 0.65 ? 0.78 : 1.0;
          return mul(col, k * fold * hem);
        },
        ink: 1.05,
        edge: (_px, py) => (py < 0.3 ? 0.5 : 0),
        ao: () => 0.88,
      });
      return geo;
    };
  },

  /** Controlled glowing stained glass, crystals, forge embers, brass celestial rings & lanterns. */
  crystalGlass(col, { k = 1 } = {}) {
    return (geo) => {
      paint(geo, {
        col: (px, py, pz) => mul(col, k * (0.86 + 0.24 * fbm2(px * 1.8, py * 1.8 + pz * 1.8, 2))),
        flag: FLAG.ART_PROP,
        ao: () => 0.98,
      });
      return geo;
    };
  },

  /** Shimmering water basin, aqueduct stream & canal surface encoding. */
  waterSurface(col = [0.28, 0.62, 0.88], { k = 1.0 } = {}) {
    return (geo) => {
      paint(geo, {
        col: (px, py, pz) => {
          const wave = 0.82 + 0.26 * Math.sin(px * 3.1 + pz * 2.4 + py * 1.2);
          return mul(col, k * wave);
        },
        flag: FLAG.ART_PROP,
        ao: () => 0.94,
      });
      return geo;
    };
  },

  /** Glowing carved runes, magma veins, emerald necromancy flames & clock dials. */
  emberRunes(col = [1.05, 0.56, 0.14], { k = 1.25 } = {}) {
    return (geo) => {
      paint(geo, {
        col: (px, py, pz) => mul(col, k * (0.9 + 0.2 * Math.sin(px * 6 + py * 5 + pz * 6))),
        flag: FLAG.ART_PROP,
        ao: () => 1.0,
      });
      return geo;
    };
  },
};
