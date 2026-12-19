import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  shellGeometry, bandGeometry, boxGeometry, kiteGeometry, starGeometry,
  ring, spike, place, mergeGeometries, sub, foldLines, limb, gripFist, tatterStrip, ribbonCrease,
} from '../heroGeo.js';
import { hangSheet, panelSkirt } from './sheet.js';
import { buildFreeHand } from './hands.js';
import { buildHoodHair } from './shroud.js';

// Grand Collection — 42 Distinct Sculpted Costumes (`grand.*`) across 6 Dark-Fantasy Orders:
//   knights  (7): Sovereign & Fallen Knights
//   abyss    (7): Obsidian & Abyssal Orders
//   mystic   (7): Scholars, Star-Casters & Mystic Robes
//   eastern  (7): Eastern Blademasters, Ronin & Shinobi
//   hunters  (7): Highlanders, Hunters, Assassins & Nomads
//   divine   (7): Divine, Draconic & Cosmic Avatars
// Every outfit constructs bespoke geometry across all 7 armor slots with modular components so
// silhouettes, headgears, shoulder profiles, chests, gauntlets, skirts, greaves, and capes
// remain distinct and legible in both 3D lighting and Phase 3 Cinema Grove material-aware ASCII.

const GRAND_HAIR = {
  fringe: [
    [-0.036, 0.215, 0.08, -0.35, -1, 0.4, 0.072, 0.012, 0.22],
    [0.036, 0.215, 0.08, 0.35, -1, 0.4, 0.072, 0.012, 0.22],
  ],
  sides: [[0.074, 0.175, 0.052, 0.18, -1, 0.12, 0.16, 0.015, 0.18]],
};

const mkFaceShadow = (head, M, mesh, hidesHair = false) => {
  mesh(head, ellipsoidGeometry(0.084, 0.098, 0.086, { widthSegs: 10, heightSegs: 6 }).translate(0, 0.162, 0.018), M.shirt);
  return hidesHair ? { shadowsFace: true, hidesHair: true } : { shadowsFace: true };
};

// ---------------------------------------------------------------- Reusable Slot Sculpt Builders
function buildHeadByArch(ctx, cfg) {
  const { head, M, mesh, cinemaFidelity } = ctx;
  const arch = cfg.hArch;
  const H = 0.16;

  // Exposed or semi-exposed hair/face styles
  if (arch === 'haloCrown' || arch === 'lionCirclet' || arch === 'lotusCrown' || arch === 'topknot' || arch === 'voidHalo') {
    buildHoodHair(head, M, mesh, GRAND_HAIR);
    const crownParts = [sub(ring(0.092, 0.092, 0.016, 16).translate(0, 0.235, 0), 0)];
    if (arch === 'haloCrown') {
      crownParts.push(sub(ring(0.19, 0.19, 0.014, 18).rotateX(0.18).translate(0, 0.27, -0.05), 1));
      for (let i = -3; i <= 3; i++) {
        crownParts.push(sub(spike(0.11, 0.016, [i * 0.04, 0.28, -0.06], [i * 0.14, 0.44 - Math.abs(i) * 0.03, -0.10], [0, 0, 1], 0.08, 4), 1));
      }
      mesh(head, mergeGeometries(crownParts), M.trim);
    } else if (arch === 'lionCirclet') {
      for (let i = 0; i < 6; i++) {
        const a = ((i - 2.5) / 3) * 0.9;
        crownParts.push(sub(spike(0.08, 0.014, [Math.sin(a) * 0.09, 0.24, Math.cos(a) * 0.09], [Math.sin(a) * 0.12, 0.34, Math.cos(a) * 0.09], [0, 1, 0], 0.05, 4), i & 1));
      }
      mesh(head, mergeGeometries(crownParts), M.trim);
      // Wild white-silver lion mane down neck
      return {
        streamers: [
          hangSheet(ctx, head, { at: [0, 0.14, -0.095], ry: Math.PI, w: [0.16, 0.19, 0.22], len: [0.16, 0.18], out: 0.25, wrap: 0.12, lag: 0.9, max: 1.8, hemFrom: 0.6, seed: cfg.seed + 1 }, { face: M.hair, back: M.coat, hem: M.hem }),
        ],
      };
    } else if (arch === 'lotusCrown') {
      crownParts.push(sub(ellipsoidGeometry(0.038, 0.036, 0.042, { widthSegs: 8, heightSegs: 6 }).translate(0, 0.27, -0.02), 1));
      crownParts.push(sub(boxGeometry(0.16, 0.010, 0.010, 0, 0.275, -0.02), 0));
      mesh(head, mergeGeometries(crownParts), M.trim);
      mesh(head, sub(ellipsoidGeometry(0.014, 0.016, 0.014, { widthSegs: 6, heightSegs: 4 }).translate(0, 0.25, 0.095), 0), M.gem);
    } else if (arch === 'topknot') {
      mesh(head, mergeGeometries([
        sub(ellipsoidGeometry(0.04, 0.04, 0.044, { widthSegs: 8, heightSegs: 6 }).translate(0, 0.268, -0.03), 0),
      ]), M.hair);
      mesh(head, mergeGeometries([
        sub(place(boxGeometry(0.16, 0.02, 0.012), 0, 0.275, -0.02, 0, 0, 0.18), 0),
        sub(place(boxGeometry(0.14, 0.018, 0.012), 0, 0.275, -0.02, 0, 0, -0.18), 1),
      ]), M.trim);
    } else {
      // voidHalo: floating polyhedron rings & circuit prism
      mesh(head, mergeGeometries([
        sub(ring(0.14, 0.14, 0.012, 6).rotateX(Math.PI / 2 - 0.18).translate(0, 0.30, -0.02), 0),
        sub(ring(0.17, 0.17, 0.009, 6).rotateZ(0.35).translate(0, 0.30, -0.02), 1),
      ]), M.trim);
      mesh(head, sub(starGeometry(0.022, 0.036, 0.012, 0.02, 0.008).translate(0, 0.33, 0.02), 0), M.gem);
    }
    return {};
  }

  // Face-shadowing helms, hats, hoods & masks
  const baseRet = mkFaceShadow(head, M, mesh, true);
  const helmDome = (rx = 0.098, ry = 0.112, rz = 0.104) => sub(ellipsoidGeometry(rx, ry, rz, { widthSegs: 12, heightSegs: 8 }).translate(0, H + 0.02, -0.005), 0);

  if (arch === 'valkyrie') {
    mesh(head, mergeGeometries([
      helmDome(0.098, 0.114, 0.104),
      sub(place(boxGeometry(0.11, 0.08, 0.11), 0, H - 0.02, 0.03, 0.14, 0, 0), 1),
    ]), M.armor);
    mesh(head, mergeGeometries([
      sub(spike(0.24, 0.026, [-0.08, H + 0.04, 0.01], [-0.26, H + 0.24, -0.12], [0, 1, 0], 0.22, 5), 0),
      sub(spike(0.24, 0.026, [0.08, H + 0.04, 0.01], [0.26, H + 0.24, -0.12], [0, 1, 0], 0.22, 5), 1),
      sub(spike(0.16, 0.022, [-0.09, H + 0.01, -0.01], [-0.22, H + 0.12, -0.14], [0, 1, 0], 0.18, 4), 0),
      sub(spike(0.16, 0.022, [0.09, H + 0.01, -0.01], [0.22, H + 0.12, -0.14], [0, 1, 0], 0.18, 4), 1),
    ]), M.trim);
    return {
      ...baseRet,
      streamers: [
        hangSheet(ctx, head, { at: [0, H + 0.08, -0.09], ry: Math.PI, w: [0.08, 0.11, 0.14], len: [0.22, 0.24], out: 0.4, wrap: 0.10, lag: 0.78, max: 2.0, hemFrom: 0.7, seed: cfg.seed + 2 }, { face: M.facing, back: M.coat, hem: M.hem }),
      ],
    };
  }

  if (arch === 'sallet' || arch === 'frogmouth' || arch === 'kettle') {
    const parts = [helmDome(0.10, 0.112, 0.11)];
    if (arch === 'sallet') {
      parts.push(sub(place(kiteGeometry(0.08, 0.14, 0.06, { zNeg: 0.5 }), 0, H - 0.02, -0.12, 0.95, 0, 0), 1));
      parts.push(sub(place(boxGeometry(0.12, 0.055, 0.10), 0, H - 0.01, 0.05, 0.18, 0, 0), 1));
    } else if (arch === 'frogmouth') {
      parts.push(sub(place(kiteGeometry(0.075, 0.14, 0.12, { zNeg: 0.7 }), 0, H - 0.01, 0.06, 0.42, 0, 0), 1));
      parts.push(sub(place(boxGeometry(0.09, 0.06, 0.12), 0, H + 0.04, 0.03, 0.08, 0, 0), 0));
    } else {
      // Kettle wide brim + mail skirt
      parts.push(sub(ring(0.165, 0.165, 0.024, 16).rotateX(-0.08).translate(0, H + 0.01, 0), 1));
      parts.push(sub(bandGeometry(0.105, 0.105, 0.08, 16).translate(0, H - 0.06, -0.01), 0));
    }
    mesh(head, mergeGeometries(parts), M.armor);
    mesh(head, sub(boxGeometry(0.022, 0.09, 0.18, 0, H + 0.095, -0.02, -0.18, 0, 0), 0), M.trim);
    if (arch === 'sallet' && cfg.plume) {
      return {
        ...baseRet,
        streamers: [
          hangSheet(ctx, head, { at: [0, H + 0.10, -0.06], ry: Math.PI, w: [0.06, 0.08, 0.10], len: [0.20, 0.22], out: 0.35, wrap: 0.08, lag: 0.8, max: 2.0, hemFrom: 0.65, seed: cfg.seed + 3 }, { face: M.facing, back: M.coat, hem: M.hem }),
        ],
      };
    }
    return baseRet;
  }

  if (arch === 'hornedBarbute' || arch === 'hornedBeak' || arch === 'cleanrot' || arch === 'dragonSkull') {
    const arm = [helmDome(0.102, 0.114, 0.112)];
    if (arch === 'hornedBeak') {
      arm.push(sub(place(kiteGeometry(0.062, 0.15, 0.12, { zNeg: 0.75 }), 0, H - 0.02, 0.08, 1.15, 0, 0), 1));
    } else if (arch === 'dragonSkull') {
      arm.push(sub(place(boxGeometry(0.04, 0.09, 0.13), 0, H + 0.09, -0.03, -0.25, 0, 0), 1));
      arm.push(sub(place(kiteGeometry(0.075, 0.11, 0.08, { zNeg: 0.5 }), 0, H - 0.02, 0.06, 0.2, 0, 0), 1));
    } else {
      arm.push(sub(place(boxGeometry(0.115, 0.10, 0.08), 0, H - 0.02, 0.045, 0.08, 0, 0), 1));
    }
    mesh(head, mergeGeometries(arm), M.armor);
    const horns = [];
    if (arch === 'cleanrot') {
      horns.push(sub(ring(0.13, 0.13, 0.012, 16).rotateY(Math.PI / 2).translate(0, H + 0.11, 0), 0));
      horns.push(sub(spike(0.22, 0.018, [-0.07, H + 0.08, 0.01], [-0.16, H + 0.28, -0.05], [0, 0, 1], 0.18, 4), 1));
      horns.push(sub(spike(0.22, 0.018, [0.07, H + 0.08, 0.01], [0.16, H + 0.28, -0.05], [0, 0, 1], 0.18, 4), 1));
    } else {
      for (const s of [-1, 1]) {
        const upY = arch === 'hornedBarbute' ? 0.26 : arch === 'dragonSkull' ? 0.30 : 0.22;
        horns.push(sub(spike(0.22, 0.024, [s * 0.08, H + 0.07, 0.01], [s * 0.20, H + upY, arch === 'hornedBeak' ? 0.06 : -0.10], [0, 1, 0], 0.32, 5), s > 0 ? 1 : 0));
      }
    }
    if (cinemaFidelity) {
      horns.push(sub(ring(0.106, 0.106, 0.010, 14).translate(0, H + 0.03, 0), 0));
    }
    mesh(head, mergeGeometries(horns), M.trim);
    return baseRet;
  }

  if (arch === 'crystalCrown' || arch === 'brazierCrown') {
    mesh(head, helmDome(0.098, 0.112, 0.102), M.coat);
    const gems = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      gems.push(sub(spike(0.14 + (i % 2) * 0.05, 0.028, [Math.sin(a) * 0.08, H + 0.07, Math.cos(a) * 0.08], [Math.sin(a) * 0.15, H + 0.22 + (i % 2) * 0.04, Math.cos(a) * 0.15], [0, 1, 0], 0.06, 4), i & 1));
    }
    mesh(head, mergeGeometries(gems), M.gem);
    mesh(head, sub(ring(0.104, 0.104, 0.018, 16).translate(0, H + 0.05, 0), 0), M.trim);
    return baseRet;
  }

  if (arch === 'witchHat' || arch === 'cavalierHat' || arch === 'kasa' || arch === 'tricorn') {
    const brimR = arch === 'kasa' ? 0.30 : arch === 'witchHat' ? 0.26 : arch === 'cavalierHat' ? 0.20 : 0.17;
    const coneH = arch === 'kasa' ? 0.11 : arch === 'witchHat' ? 0.26 : arch === 'cavalierHat' ? 0.16 : 0.12;
    const hatGeo = shellGeometry([
      { y: H + 0.045, rx: brimR, rz: brimR, cz: 0, gap: 0 },
      { y: H + 0.062, rx: brimR * 0.45, rz: brimR * 0.45, cz: 0, gap: 0 },
      { y: H + 0.062 + coneH, rx: arch === 'witchHat' ? 0.018 : 0.05, rz: arch === 'witchHat' ? 0.018 : 0.05, cz: arch === 'witchHat' ? -0.06 : -0.01, gap: 0 },
    ], { sub: 2, cols: arch === 'tricorn' ? 6 : 20 });
    mesh(head, sub(hatGeo, 0), arch === 'kasa' ? M.trim : M.coat);
    mesh(head, sub(ring(0.112, 0.112, 0.016, 16).translate(0, H + 0.065, 0), 0), M.trim);
    if (arch === 'cavalierHat' || arch === 'tricorn') {
      mesh(head, sub(spike(0.18, 0.02, [-0.11, H + 0.07, -0.02], [-0.22, H + 0.20, -0.18], [0, 1, 0], 0.28, 4), 1), M.facing);
    }
    return {
      ...baseRet,
      streamers: arch === 'kasa' ? [] : [
        hangSheet(ctx, head, { at: [0, H + 0.02, -0.10], ry: Math.PI, w: [0.10, 0.13, 0.16], len: [0.18, 0.18], out: 0.28, wrap: 0.12, lag: 0.85, max: 1.8, hemFrom: 0.7, seed: cfg.seed + 5 }, { face: M.facing, back: M.coat, hem: M.hem }),
      ],
    };
  }

  if (arch === 'kabuto' || arch === 'hannya' || arch === 'porcelain' || arch === 'godskin') {
    const base = arch === 'godskin'
      ? shellGeometry([
          { y: H - 0.04, rx: 0.105, rz: 0.105, gap: 0 },
          { y: H + 0.08, rx: 0.095, rz: 0.095, gap: 0 },
          { y: H + 0.24, rx: 0.068, rz: 0.078, cz: -0.02, gap: 0 },
        ], { sub: 2, cols: 14 })
      : helmDome(0.10, 0.116, 0.105);
    mesh(head, sub(base, 0), arch === 'porcelain' || arch === 'hannya' ? M.bevel : M.armor);
    if (arch === 'kabuto') {
      // Kabuto neck shikoro flap + golden crescent kuwagata horns
      mesh(head, sub(place(boxGeometry(0.24, 0.08, 0.12), 0, H - 0.03, -0.08, 0.35, 0, 0), 0), M.armor);
      mesh(head, mergeGeometries([
        sub(spike(0.20, 0.022, [-0.02, H + 0.09, 0.09], [-0.18, H + 0.26, 0.08], [0, 0, 1], 0.25, 4), 0),
        sub(spike(0.20, 0.022, [0.02, H + 0.09, 0.09], [0.18, H + 0.26, 0.08], [0, 0, 1], 0.25, 4), 1),
      ]), M.trim);
    } else if (arch === 'hannya') {
      mesh(head, mergeGeometries([
        sub(spike(0.12, 0.018, [-0.05, H + 0.08, 0.07], [-0.09, H + 0.21, 0.09], [0, 1, 0], 0.15, 4), 0),
        sub(spike(0.12, 0.018, [0.05, H + 0.08, 0.07], [0.09, H + 0.21, 0.09], [0, 1, 0], 0.15, 4), 1),
      ]), M.trim);
    } else if (arch === 'porcelain') {
      mesh(head, sub(ellipsoidGeometry(0.072, 0.096, 0.032, { widthSegs: 10, heightSegs: 6 }).translate(0, H + 0.01, 0.078), 0), M.bevel);
      mesh(head, sub(ring(0.11, 0.11, 0.014, 14).rotateX(0.12).translate(0, H + 0.07, 0), 1), M.trim);
    }
    return baseRet;
  }

  // Deep Hood / Veil / Cowl default (`veil`, `hoodedMask`, `jackal`, etc.)
  mesh(head, sub(shellGeometry([
    { y: 0.06, rx: 0.135, rz: 0.135, gap: 0.55 },
    { y: 0.17, rx: 0.115, rz: 0.122, gap: 0.58 },
    { y: 0.275, rx: 0.086, rz: 0.098, cz: -0.015, gap: 0.2 },
    { y: 0.305, rx: 0.028, rz: 0.044, cz: -0.055, gap: 0 },
  ], { sub: 2, cols: 16 }), 0), arch === 'jackal' ? M.armor : M.coat);
  if (arch === 'jackal') {
    mesh(head, mergeGeometries([
      sub(spike(0.18, 0.024, [-0.05, 0.22, -0.02], [-0.10, 0.40, -0.08], [0, 1, 0], 0.08, 4), 0),
      sub(spike(0.18, 0.024, [0.05, 0.22, -0.02], [0.10, 0.40, -0.08], [0, 1, 0], 0.08, 4), 1),
    ]), M.trim);
  } else {
    mesh(head, sub(ring(0.096, 0.096, 0.014, 14).translate(0, H + 0.04, 0), 0), M.trim);
  }
  return baseRet;
}

function buildShouldersByArch(ctx, cfg) {
  const { chest, arms, M, DIM, mesh, cinemaFidelity } = ctx;
  const arch = cfg.sArch;
  const sidePos = (s) => (s < 0 ? arms.R.upper : arms.L.upper);
  const partsBySide = [];

  for (const s of [-1, 1]) {
    if (arch === 'singleWing' && s > 0) continue; // Valkyrie single-wing asymmetry
    const up = sidePos(s);
    const list = [];
    if (arch === 'seraphWing' || arch === 'singleWing' || arch === 'haloRim') {
      list.push(sub(ellipsoidGeometry(0.105, 0.082, 0.11, { widthSegs: 10, heightSegs: 6 }).translate(s * 0.03, -0.01, 0), 0));
      list.push(sub(place(kiteGeometry(0.09, 0.24, 0.04, { zNeg: 0.65 }), s * 0.09, 0.05, -0.02, -0.15, 0, -s * 0.55), 1));
      if (arch === 'haloRim') list.push(sub(ring(0.11, 0.11, 0.012, 14).rotateY(Math.PI / 2).translate(s * 0.08, 0.01, 0), 1));
    } else if (arch === 'sode') {
      // Towering rectangular samurai o-sode layered shoulder plates
      for (let k = 0; k < 3; k++) {
        list.push(sub(place(boxGeometry(0.032, 0.085, 0.19 - k * 0.015), s * (0.09 + k * 0.008), 0.01 - k * 0.065, 0, 0, 0, -s * 0.14), k & 1));
      }
    } else if (arch === 'lionHuge' || arch === 'hornedPlate' || arch === 'draconicSpine') {
      list.push(sub(ellipsoidGeometry(0.13, 0.11, 0.135, { widthSegs: 12, heightSegs: 8 }).translate(s * 0.04, 0.01, 0), 0));
      list.push(sub(ellipsoidGeometry(0.115, 0.078, 0.115, { widthSegs: 10, heightSegs: 6 }).translate(s * 0.04, -0.09, 0), 1));
      if (arch === 'hornedPlate') {
        list.push(sub(spike(0.16, 0.022, [s * 0.08, 0.04, 0], [s * 0.18, 0.19, -0.04], [0, 1, 0], 0.18, 4), 1));
      } else if (arch === 'draconicSpine') {
        list.push(sub(spike(0.15, 0.024, [s * 0.06, 0.05, 0.04], [s * 0.15, 0.17, -0.08], [0, 1, 0], 0.20, 4), 1));
      }
    } else if (arch === 'furPelt' || arch === 'featherMantle') {
      list.push(sub(ellipsoidGeometry(0.118, 0.085, 0.125, { widthSegs: 10, heightSegs: 6 }).translate(s * 0.035, 0.0, 0), 0));
      list.push(sub(foldLines(tatterStrip(0.24, 0.15, { fork: true, curl: 0.22, seed: cfg.seed + s * 17 }), ribbonCrease(0.15, 0.5)).rotateZ(-s * 0.38).translate(s * 0.08, -0.04, 0), 1));
    } else if (arch === 'crystalShawl' || arch === 'ringOrbit') {
      list.push(sub(ellipsoidGeometry(0.10, 0.072, 0.108, { widthSegs: 10, heightSegs: 6 }).translate(s * 0.025, -0.01, 0), 0));
      list.push(sub(ring(0.085, 0.085, 0.012, 12).rotateX(Math.PI / 2 - 0.3).translate(s * 0.06, 0.02, 0), 1));
    } else {
      // Standard tiered knight pauldrons
      list.push(sub(ellipsoidGeometry(0.108, 0.084, 0.115, { widthSegs: 10, heightSegs: 6 }).translate(s * 0.03, -0.01, 0), 0));
      list.push(sub(ellipsoidGeometry(0.094, 0.058, 0.10, { widthSegs: 8, heightSegs: 5 }).translate(s * 0.03, -0.09, 0), 1));
    }
    const mat = arch === 'furPelt' || arch === 'featherMantle' ? M.coat : arch === 'seraphWing' ? M.trim : M.armor;
    mesh(up, mergeGeometries(list), mat);
    if (cinemaFidelity) {
      mesh(up, sub(ring(0.098, 0.098, 0.010, 12).rotateZ(-s * 0.4).translate(s * 0.03, -0.05, 0), 0), M.trim);
    }
    partsBySide.push(list.length);
  }

  // Broad collar mantle across chest/clavicles
  if (arch === 'furPelt' || arch === 'featherMantle' || arch === 'crystalShawl') {
    mesh(chest, sub(bandGeometry(0.175, 0.152, 0.075, 22).translate(0, 0.085, -0.01), 0), arch === 'furPelt' ? M.facing : M.collar);
  }
  return {};
}

function buildChestByArch(ctx, cfg) {
  const { spine, chest, M, BODY, REST, mesh, cinemaFidelity } = ctx;
  const ySp = (h) => h - REST.spine;
  const yCh = (h) => h - REST.chest;
  const SHELL = BODY.shell;
  const top = SHELL[SHELL.length - 1];
  const arch = cfg.cArch;
  const rings = [...SHELL, { y: top.y + 0.02, rx: 0.064, rz: 0.062 }].map((r) => ({
    ...r, rx: r.rx + 0.011, rz: r.rz + 0.011, gap: 0, y: ySp(r.y),
  }));

  const isPlate = arch === 'flutedPlate' || arch === 'lamellar' || arch === 'skeletal' || arch === 'royalMail';
  mesh(spine, foldLines(shellGeometry(rings, { sub: 3, cols: 26 }), (x, y) => 0.5 + 0.45 * Math.sin((y - ySp(1.18)) * 40)), isPlate ? M.shirt : M.coat);

  if (arch === 'bareLion') {
    // Bare scarred warlord torso + crossed diagonal leather-gold shoulder harness
    mesh(spine, sub(shellGeometry(SHELL.map((r) => ({ ...r, rx: r.rx + 0.002, rz: r.rz + 0.002, gap: 0, y: ySp(r.y) })), { sub: 2, cols: 20 }), 0), M.skin);
    mesh(chest, mergeGeometries([
      sub(place(boxGeometry(0.055, 0.34, 0.16), 0.0, yCh(1.36), 0.01, 0, 0, 0.52), 0),
      sub(place(boxGeometry(0.055, 0.34, 0.16), 0.0, yCh(1.36), 0.01, 0, 0, -0.52), 1),
    ]), M.leather);
  } else if (arch === 'lamellar') {
    const rows = [];
    for (let i = 0; i < 4; i++) {
      rows.push(sub(bandGeometry(0.175 - i * 0.005, 0.135 - i * 0.004, 0.052, 20).translate(0, yCh(1.42 - i * 0.065), 0.01), i & 1));
    }
    mesh(chest, mergeGeometries(rows), M.armor);
  } else if (arch === 'skeletal' || arch === 'draconicVein') {
    const ribs = [sub(place(boxGeometry(0.22, 0.20, 0.15), 0, yCh(1.36), 0.02, -0.06, 0, 0), 0)];
    for (let r = 0; r < 4; r++) {
      ribs.push(sub(bandGeometry(0.165, 0.14, 0.018, 16).translate(0, yCh(1.44 - r * 0.055), 0.01), 1));
    }
    mesh(chest, mergeGeometries(ribs), M.armor);
    mesh(chest, mergeGeometries([
      sub(place(boxGeometry(0.024, 0.24, 0.028), 0, yCh(1.35), 0.115), 0),
      sub(ring(0.045, 0.045, 0.01, 10).translate(0, yCh(1.37), 0.118), 1),
    ]), arch === 'draconicVein' ? M.trim : M.bevel);
  } else if (isPlate || arch === 'brigandine') {
    const plate = [
      sub(place(boxGeometry(0.24, 0.22, 0.155), 0, yCh(1.36), 0.032, -0.08, 0, 0), 0),
      sub(place(boxGeometry(0.20, 0.19, 0.13), 0, yCh(1.37), -0.042, 0.08, 0, 0), 1),
    ];
    if (arch === 'flutedPlate' || arch === 'brigandine') {
      plate.push(sub(place(kiteGeometry(0.13, 0.18, 0.04, { zNeg: 0.65 }), 0, yCh(1.36), 0.118, -0.06, 0, 0), 1));
    }
    mesh(chest, mergeGeometries(plate), arch === 'brigandine' ? M.leather : M.armor);
  } else {
    // Kimono / Mage / Coat lapel collar & embroidered chest seal
    mesh(chest, sub(bandGeometry(0.118, 0.104, 0.046, 20).translate(0, yCh(1.48), 0.008), 0), M.facing);
    if (arch === 'kimono' || arch === 'taoist') {
      mesh(chest, sub(place(boxGeometry(0.14, 0.20, 0.028), 0, yCh(1.37), 0.105, -0.08, 0, 0.36), 1), M.lining);
    }
  }

  // Chest crest & waist sash belt
  const W = SHELL[1];
  mesh(chest, sub(ring(0.032, 0.032, 0.010, 12).translate(0, yCh(1.38), 0.125), 0), M.trim);
  mesh(spine, bandGeometry(W.rx + 0.028, W.rz + 0.028, arch === 'kimono' ? 0.115 : 0.075, 26), isPlate ? M.leather : M.facing, 0, ySp(1.19), W.cz ?? 0);
  mesh(spine, sub(ring(0.026, 0.026, 0.008, 12).rotateX(Math.PI / 2).translate(0, ySp(1.19), W.rz + 0.035), 0), M.trim);
  if (cinemaFidelity) {
    mesh(chest, sub(place(boxGeometry(0.24, 0.018, 0.16), 0, yCh(1.44), 0.01), 0), M.trim);
  }
  return {};
}

function buildArmsByArch(ctx, cfg) {
  const { arms, sword, M, DIM, BODY, mesh } = ctx;
  const [ua0, ua1] = BODY.upperArm;
  const [fa0, fa1] = BODY.foreArm;
  const HK = BODY.hand;
  const F = gripFist(HK);
  const arch = cfg.aArch;
  const plateMat = arch === 'silkSleeves' || arch === 'taoistSleeves' ? M.coat : arch === 'leatherWraps' ? M.leather : M.armor;
  mesh(sword, mergeGeometries([F.fingers, F.thumb, F.ridge]), arch === 'bareCestus' ? M.skin : plateMat);

  for (const s of [-1, 1]) {
    const { upper, fore } = arms[s < 0 ? 'R' : 'L'];
    const wideSleeve = arch === 'silkSleeves' || arch === 'taoistSleeves';
    mesh(upper, sub(limb({ length: DIM.upperArm, r0: ua0 + (wideSleeve ? 0.012 : 0.005), r1: ua1 + (wideSleeve ? 0.030 : 0.006), radial: 10 }), 0), M.coat);
    mesh(fore, mergeGeometries([
      sub(limb({ length: DIM.foreArm - 0.03, r0: fa0 + (wideSleeve ? 0.022 : 0.011), r1: fa1 + 0.011, radial: 10 }), 1),
      bandGeometry(fa1 + 0.015, fa1 + 0.015, 0.024, 12).translate(0, -DIM.foreArm + 0.055, 0),
    ]), plateMat);
    mesh(fore, ring(fa1 + 0.017, fa1 + 0.017, 0.006, 12).translate(0, -DIM.foreArm + 0.055, 0), M.trim);
    if (arch === 'clawed') {
      mesh(fore, mergeGeometries([
        sub(spike(0.08, 0.009, [-0.018, -DIM.foreArm, 0.01], [-0.022, -DIM.foreArm - 0.07, 0.03], [0, 0, 1], 0.05, 4), 0),
        sub(spike(0.08, 0.009, [0.018, -DIM.foreArm, 0.01], [0.022, -DIM.foreArm - 0.07, 0.03], [0, 0, 1], 0.05, 4), 1),
      ]), M.bevel);
    }
  }
  const off = buildFreeHand(ctx);
  return { ...off };
}

function buildWaistByArch(ctx, cfg) {
  const { pelvis, M, mesh } = ctx;
  const arch = cfg.wArch;
  const s = cfg.seed;
  const mkPanel = (az, wBase, lenTotal, mat = 'coat', strips = [0.09, 0.07]) => ({
    az,
    out: 0.024,
    w: [wBase * 0.82, wBase, wBase * 1.18],
    len: [lenTotal * 0.44, lenTotal * 0.56],
    flare: 0.14,
    idleFlare: 0.14,
    hemFrom: 0.74,
    jag: 0.007,
    strips,
    fork: strips.map((_, i) => i % 2 === 1),
    mat,
  });

  if (arch === 'kusazuri') {
    const tassets = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      tassets.push(sub(place(boxGeometry(0.14, 0.24, 0.03), Math.sin(a) * 0.19, -0.08, Math.cos(a) * 0.16, Math.cos(a) * 0.20, a, -Math.sin(a) * 0.20), i & 1));
    }
    mesh(pelvis, mergeGeometries(tassets), M.armor);
    return panelSkirt(ctx, [
      mkPanel(2.35, 0.20, 0.38, 'facing', [0.08]),
      mkPanel(-2.35, 0.20, 0.38, 'facing', [0.08]),
    ], { seed: s + 1 });
  }
  if (arch === 'hakama' || arch === 'fullGown') {
    const len = arch === 'fullGown' ? 0.66 : 0.56;
    return panelSkirt(ctx, [
      mkPanel(0.55, 0.20, len, 'coat', [0.09, 0.07]),
      mkPanel(-0.55, 0.20, len, 'coat', [0.09, 0.07]),
      mkPanel(1.57, 0.22, len + 0.04, 'facing', [0.10]),
      mkPanel(-1.57, 0.22, len + 0.04, 'facing', [0.10]),
      mkPanel(2.55, 0.22, len + 0.06, 'coat', [0.08, 0.10]),
      mkPanel(-2.55, 0.22, len + 0.06, 'coat', [0.08, 0.10]),
    ], { seed: s + 11 });
  }
  if (arch === 'tattered' || arch === 'splitSash') {
    return panelSkirt(ctx, [
      mkPanel(0.88, 0.18, 0.44, 'facing', [0.11, 0.09]),
      mkPanel(-0.88, 0.18, 0.44, 'facing', [0.11, 0.09]),
      mkPanel(2.35, 0.21, 0.54, 'coat', [0.12, 0.08]),
      mkPanel(-2.35, 0.21, 0.54, 'coat', [0.12, 0.08]),
    ], { seed: s + 21 });
  }
  // Knight surcoat / kilt default
  return panelSkirt(ctx, [
    mkPanel(0.72, 0.17, 0.36, 'coat', [0.07]),
    mkPanel(-0.72, 0.17, 0.36, 'coat', [0.07]),
    mkPanel(2.25, 0.21, 0.44, 'coat', [0.09, 0.08]),
    mkPanel(-2.25, 0.21, 0.44, 'coat', [0.09, 0.08]),
  ], { seed: s + 31 });
}

function buildLegsByArch(ctx, cfg) {
  const { pelvis, legs, M, DIM, BODY, mesh } = ctx;
  mesh(pelvis, ellipsoidGeometry(...BODY.hips.r, { widthSegs: 12, heightSegs: 8 }).translate(...BODY.hips.c), M.pants);
  const [tr0, tr1] = BODY.thigh;
  const [sr0, sr1] = BODY.shin;
  const arch = cfg.lArch;
  const gMat = arch === 'tabi' || arch === 'slipper' || arch === 'leatherBoots' ? M.leather : M.armor;

  for (const s of ['R', 'L']) {
    const { thigh, shin, foot } = legs[s];
    mesh(thigh, sub(limb({ length: DIM.thigh, r0: tr0 + 0.005, r1: tr1 + 0.005, bulge: BODY.thigh[2], radial: 10 }), 1), arch === 'heavyPlate' ? M.armor : M.pants);
    const shinGeo = [sub(limb({ length: DIM.shin, r0: sr0 + 0.008, r1: sr1 + 0.008, bulge: BODY.shin[2], radial: 10 }), 0)];
    if (arch === 'heavyPlate' || arch === 'spurred') {
      shinGeo.push(place(boxGeometry(0.056, 0.072, 0.044), 0, -0.02, 0.048));
    }
    mesh(shin, mergeGeometries(shinGeo), gMat);
    mesh(shin, ring(sr0 + 0.011, sr0 + 0.011, 0.008, 12).translate(0, -0.04, 0), M.trim);
    mesh(foot, ellipsoidGeometry(...BODY.foot.r, { widthSegs: 10, heightSegs: 6 }).translate(...BODY.foot.c), gMat);
    if (arch === 'spurred') {
      mesh(foot, sub(spike(0.075, 0.012, [0, 0.02, -0.05], [0, 0.04, -0.12], [0, 1, 0], 0.08, 4), 0), M.trim);
    }
  }
  return {};
}

function buildBackByArch(ctx, cfg) {
  const { chest, M, mesh } = ctx;
  const arch = cfg.bArch;
  const s = cfg.seed;
  const mats = { face: M.coat, back: M.lining, hem: M.hem };
  const sMats = { face: M.facing, back: M.coat, hem: M.hem };

  if (arch === 'seraphSixWings') {
    mesh(chest, sub(bandGeometry(0.14, 0.12, 0.032, 16).translate(0, 0.14, 0.01), 0), M.trim);
    return {
      streamers: [
        hangSheet(ctx, chest, { at: [-0.14, 0.16, -0.13], ry: Math.PI - 0.32, w: [0.14, 0.19, 0.24], len: [0.34, 0.36], out: 0.65, wrap: 0.12, lag: 0.72, max: 2.2, inMax: [-0.04, 0.14], hemFrom: 0.65, seed: s + 41 }, sMats),
        hangSheet(ctx, chest, { at: [0.14, 0.16, -0.13], ry: Math.PI + 0.32, w: [0.14, 0.19, 0.24], len: [0.34, 0.36], out: 0.65, wrap: 0.12, lag: 0.72, max: 2.2, inMax: [-0.04, 0.14], hemFrom: 0.65, seed: s + 42 }, sMats),
        hangSheet(ctx, chest, { at: [0, 0.15, -0.15], ry: Math.PI, w: [0.24, 0.30, 0.36], len: [0.44, 0.44], out: 0.24, wrap: 0.24, lag: 0.85, max: 2.0, inMax: [-0.04, 0.14], hemFrom: 0.65, seed: s + 43 }, mats),
      ],
    };
  }
  if (arch === 'dualRibbons' || arch === 'silkVeils') {
    return {
      streamers: [
        hangSheet(ctx, chest, { at: [-0.12, 0.15, -0.12], ry: Math.PI - 0.18, w: [0.08, 0.10, 0.12], len: [0.42, 0.44], out: 0.45, wrap: 0.18, lag: 0.80, max: 2.2, inMax: [-0.04, 0.14], hemFrom: 0.65, seed: s + 51 }, sMats),
        hangSheet(ctx, chest, { at: [0.12, 0.15, -0.12], ry: Math.PI + 0.18, w: [0.08, 0.10, 0.12], len: [0.42, 0.44], out: 0.45, wrap: 0.18, lag: 0.80, max: 2.2, inMax: [-0.04, 0.14], hemFrom: 0.65, seed: s + 52 }, sMats),
      ],
    };
  }
  if (arch === 'scarfTail') {
    mesh(chest, sub(bandGeometry(0.14, 0.12, 0.04, 16).translate(0, 0.14, 0.01), 0), M.facing);
    return {
      streamers: [
        hangSheet(ctx, chest, { at: [-0.06, 0.15, -0.13], ry: Math.PI - 0.12, w: [0.10, 0.12, 0.14], len: [0.34, 0.36], out: 0.32, wrap: 0.18, lag: 0.78, max: 2.1, inMax: [-0.04, 0.12], hemFrom: 0.65, seed: s + 61 }, sMats),
      ],
    };
  }
  // Royal long cape or asymmetrical half-cape
  const wide = arch === 'halfCape' ? [0.20, 0.24, 0.28] : [0.24, 0.30, 0.36];
  const offX = arch === 'halfCape' ? -0.07 : 0;
  mesh(chest, mergeGeometries([
    sub(ring(0.030, 0.030, 0.010, 12).translate(-0.10, 0.14, 0.10), 0),
    sub(ring(0.030, 0.030, 0.010, 12).translate(0.10, 0.14, 0.10), 1),
  ]), M.trim);
  return {
    streamers: [
      hangSheet(ctx, chest, {
        at: [offX, 0.15, -0.15], ry: Math.PI, w: wide, len: arch === 'tornShroud' ? [0.44, 0.44] : [0.40, 0.42],
        out: 0.24, wrap: 0.26, lag: 0.84, max: 2.1, inMax: [-0.04, 0.14], hemFrom: 0.62, seed: s + 71,
      }, mats),
    ],
  };
}

// ---------------------------------------------------------------- Palette Helper & 42 Costume Definitions
function pal({ coat, armor, bevel, trim, facing, hem, lining, leather, shirt, pants, hair, glow }) {
  const fillOf = (c) => [c[0] * 0.42, c[1] * 0.42, c[2] * 0.42];
  return Object.freeze({
    armor: Object.freeze({ fill: fillOf(armor), spec: [1.45, 22], ink: armor }),
    bevel: Object.freeze({ fill: fillOf(bevel), spec: [1.55, 26], ink: bevel }),
    trim: Object.freeze({ fill: fillOf(trim), spec: [1.45, 24], ink: trim, ...(glow ? { inkGlow: glow } : {}) }),
    coat: Object.freeze({ fill: fillOf(coat), ink: coat, farFill: 0.92 }),
    collar: Object.freeze({ fill: fillOf(coat), ink: facing }),
    facing: Object.freeze({ fill: fillOf(facing), ink: facing, ...(glow ? { inkGlow: glow * 0.8 } : {}) }),
    hem: Object.freeze({ fill: fillOf(hem), ink: hem }),
    lining: Object.freeze({ fill: fillOf(lining), ink: lining }),
    leather: Object.freeze({ fill: fillOf(leather ?? [0.36, 0.24, 0.16]), ink: leather ?? [0.62, 0.44, 0.30] }),
    shirt: Object.freeze({ fill: shirt ?? [0.06, 0.06, 0.08] }),
    pants: Object.freeze({ fill: pants ?? [0.08, 0.08, 0.10] }),
    hair: Object.freeze({ fill: fillOf(hair ?? [0.85, 0.78, 0.62]), ink: hair ?? [1.05, 0.95, 0.76] }),
  });
}

// 42 Complete Costumes (7 × 6 Orders)
const SETS = [
  // ---- Order 1: Sovereign & Fallen Knights (7) ----
  {
    id: 'gilded-valkyrie', name: 'Gilded Valkyrie', order: 'Knights',
    hArch: 'valkyrie', sArch: 'singleWing', cArch: 'flutedPlate', aArch: 'clawed', wArch: 'knight', lArch: 'heavyPlate', bArch: 'halfCape',
    t: { coat: [0.58, 0.10, 0.12], armor: [0.95, 0.76, 0.38], bevel: [1.18, 0.98, 0.56], trim: [1.22, 0.92, 0.42], facing: [0.84, 0.18, 0.18], hem: [1.08, 0.82, 0.40], lining: [0.36, 0.06, 0.08] },
  },
  {
    id: 'haligtree-paladin', name: 'Ivory Sanctuary Paladin', order: 'Knights',
    hArch: 'sallet', plume: true, sArch: 'knight', cArch: 'royalMail', aArch: 'plate', wArch: 'knight', lArch: 'heavyPlate', bArch: 'cape',
    t: { coat: [0.82, 0.80, 0.72], armor: [0.88, 0.86, 0.80], bevel: [1.10, 1.06, 0.94], trim: [1.18, 0.94, 0.44], facing: [0.98, 0.84, 0.42], hem: [1.12, 0.96, 0.52], lining: [0.52, 0.46, 0.36] },
  },
  {
    id: 'banished-drake', name: 'Exiled Wyrm Knight', order: 'Knights',
    hArch: 'hornedBarbute', sArch: 'furPelt', cArch: 'flutedPlate', aArch: 'plate', wArch: 'knight', lArch: 'heavyPlate', bArch: 'tornShroud',
    t: { coat: [0.64, 0.14, 0.14], armor: [0.68, 0.72, 0.78], bevel: [0.92, 0.96, 1.04], trim: [0.96, 0.82, 0.48], facing: [0.76, 0.68, 0.60], hem: [0.88, 0.34, 0.26], lining: [0.28, 0.08, 0.08] },
  },
  {
    id: 'cuckoo-lancer', name: 'Sapphire Pennant Lancer', order: 'Knights',
    hArch: 'frogmouth', sArch: 'knight', cArch: 'brigandine', aArch: 'plate', wArch: 'knight', lArch: 'spurred', bArch: 'cape',
    t: { coat: [0.16, 0.34, 0.76], armor: [0.82, 0.88, 0.96], bevel: [1.05, 1.12, 1.24], trim: [1.05, 0.92, 0.56], facing: [0.36, 0.62, 1.05], hem: [0.92, 0.96, 1.12], lining: [0.12, 0.22, 0.46] },
  },
  {
    id: 'cleanrot-marshal', name: 'Canker-Gilt Marshal', order: 'Knights',
    hArch: 'cleanrot', sArch: 'haloRim', cArch: 'lamellar', aArch: 'plate', wArch: 'tattered', lArch: 'heavyPlate', bArch: 'dualRibbons',
    t: { coat: [0.68, 0.24, 0.10], armor: [0.86, 0.62, 0.28], bevel: [1.08, 0.82, 0.40], trim: [1.22, 0.88, 0.34], facing: [0.96, 0.46, 0.18], hem: [1.14, 0.78, 0.32], lining: [0.42, 0.14, 0.08] },
  },
  {
    id: 'crucible-ordovis', name: 'Basalt-Horn Bastion', order: 'Knights',
    hArch: 'hornedBarbute', sArch: 'hornedPlate', cArch: 'flutedPlate', aArch: 'plate', wArch: 'kusazuri', lArch: 'heavyPlate', bArch: 'cape',
    t: { coat: [0.48, 0.14, 0.10], armor: [0.84, 0.48, 0.24], bevel: [1.08, 0.72, 0.38], trim: [1.16, 0.72, 0.32], facing: [0.78, 0.28, 0.18], hem: [1.06, 0.64, 0.30], lining: [0.32, 0.10, 0.08] },
  },
  {
    id: 'blackguard-iron', name: 'Siege Blackguard', order: 'Knights',
    hArch: 'kettle', sArch: 'furPelt', cArch: 'brigandine', aArch: 'leatherWraps', wArch: 'knight', lArch: 'leatherBoots', bArch: 'halfCape',
    t: { coat: [0.36, 0.32, 0.28], armor: [0.58, 0.60, 0.64], bevel: [0.82, 0.84, 0.88], trim: [0.78, 0.70, 0.56], facing: [0.54, 0.46, 0.36], hem: [0.72, 0.68, 0.62], lining: [0.22, 0.20, 0.18] },
  },

  // ---- Order 2: Obsidian & Abyssal Orders (7) ----
  {
    id: 'night-cavalry', name: 'Midnight Outrider', order: 'Abyss',
    hArch: 'hornedBeak', sArch: 'hornedPlate', cArch: 'lamellar', aArch: 'clawed', wArch: 'tattered', lArch: 'spurred', bArch: 'tornShroud',
    t: { coat: [0.22, 0.22, 0.26], armor: [0.34, 0.35, 0.42], bevel: [0.58, 0.60, 0.70], trim: [0.68, 0.64, 0.74], facing: [0.32, 0.34, 0.40], hem: [0.52, 0.54, 0.62], lining: [0.14, 0.14, 0.18] },
  },
  {
    id: 'maliketh-destined', name: 'Ebon Hound Reaver', order: 'Abyss',
    hArch: 'jackal', sArch: 'draconicSpine', cArch: 'skeletal', aArch: 'clawed', wArch: 'kusazuri', lArch: 'spurred', bArch: 'cape',
    t: { coat: [0.20, 0.18, 0.24], armor: [0.32, 0.30, 0.38], bevel: [1.12, 0.92, 0.46], trim: [1.22, 0.96, 0.42], facing: [0.92, 0.32, 0.28], hem: [1.14, 0.88, 0.38], lining: [0.16, 0.12, 0.18], glow: 0.24 },
  },
  {
    id: 'mohg-luminary', name: 'Crimson Synod Prelate', order: 'Abyss',
    hArch: 'hornedBarbute', sArch: 'featherMantle', cArch: 'coat', aArch: 'silkSleeves', wArch: 'fullGown', lArch: 'leatherBoots', bArch: 'cape',
    t: { coat: [0.52, 0.08, 0.12], armor: [0.46, 0.42, 0.38], bevel: [0.98, 0.82, 0.44], trim: [1.18, 0.88, 0.36], facing: [0.94, 0.20, 0.22], hem: [1.12, 0.78, 0.32], lining: [0.32, 0.04, 0.08] },
  },
  {
    id: 'abyss-watcher', name: 'Cinderbound Duelist', order: 'Abyss',
    hArch: 'tricorn', sArch: 'halfCape', cArch: 'brigandine', aArch: 'leatherWraps', wArch: 'tattered', lArch: 'spurred', bArch: 'halfCape',
    t: { coat: [0.34, 0.34, 0.38], armor: [0.62, 0.64, 0.70], bevel: [0.88, 0.90, 0.96], trim: [0.92, 0.56, 0.34], facing: [0.74, 0.28, 0.24], hem: [0.76, 0.72, 0.68], lining: [0.22, 0.20, 0.22] },
  },
  {
    id: 'darkwraith-husk', name: 'Marrow-Hollow Wraith', order: 'Abyss',
    hArch: 'dragonSkull', sArch: 'draconicSpine', cArch: 'skeletal', aArch: 'clawed', wArch: 'tattered', lArch: 'heavyPlate', bArch: 'tornShroud',
    t: { coat: [0.24, 0.24, 0.28], armor: [0.46, 0.46, 0.52], bevel: [0.84, 0.82, 0.80], trim: [0.88, 0.34, 0.34], facing: [0.66, 0.22, 0.24], hem: [0.68, 0.66, 0.62], lining: [0.16, 0.14, 0.18] },
  },
  {
    id: 'gloom-eyed-reaper', name: 'Dusk-Eyed Harvester', order: 'Abyss',
    hArch: 'haloCrown', sArch: 'featherMantle', cArch: 'coat', aArch: 'silkSleeves', wArch: 'splitSash', lArch: 'slipper', bArch: 'dualRibbons',
    t: { coat: [0.26, 0.22, 0.38], armor: [0.56, 0.52, 0.68], bevel: [0.92, 0.84, 1.12], trim: [0.98, 0.72, 1.24], facing: [0.72, 0.46, 1.06], hem: [0.88, 0.68, 1.16], lining: [0.16, 0.12, 0.26], glow: 0.22 },
  },
  {
    id: 'eclipse-templar', name: 'Eclipse Templar', order: 'Abyss',
    hArch: 'cleanrot', sArch: 'haloRim', cArch: 'royalMail', aArch: 'plate', wArch: 'knight', lArch: 'heavyPlate', bArch: 'cape',
    t: { coat: [0.24, 0.24, 0.30], armor: [0.44, 0.46, 0.54], bevel: [0.88, 0.86, 0.96], trim: [1.18, 0.86, 0.34], facing: [0.84, 0.56, 0.26], hem: [1.08, 0.78, 0.30], lining: [0.16, 0.16, 0.20], glow: 0.20 },
  },

  // ---- Order 3: Scholars, Star-Casters & Mystic Robes (7) ----
  {
    id: 'lusat-azur', name: 'Primeval Prism Magus', order: 'Mystic',
    hArch: 'crystalCrown', sArch: 'crystalShawl', cArch: 'coat', aArch: 'silkSleeves', wArch: 'fullGown', lArch: 'slipper', bArch: 'dualRibbons',
    t: { coat: [0.16, 0.28, 0.66], armor: [0.44, 0.72, 1.06], bevel: [0.78, 1.05, 1.25], trim: [0.96, 0.84, 0.46], facing: [0.36, 0.78, 1.22], hem: [0.78, 0.96, 1.24], lining: [0.10, 0.18, 0.44], glow: 0.28 },
  },
  {
    id: 'ranni-witch', name: 'Rime-Veil Witch', order: 'Mystic',
    hArch: 'witchHat', sArch: 'furPelt', cArch: 'coat', aArch: 'silkSleeves', wArch: 'fullGown', lArch: 'slipper', bArch: 'cape',
    t: { coat: [0.82, 0.88, 0.96], armor: [0.74, 0.84, 0.98], bevel: [0.96, 1.04, 1.18], trim: [0.76, 0.92, 1.16], facing: [0.62, 0.82, 1.08], hem: [0.92, 0.98, 1.16], lining: [0.54, 0.68, 0.88] },
  },
  {
    id: 'spellblade-rogier', name: 'Runeblade Cavalier', order: 'Mystic',
    hArch: 'cavalierHat', sArch: 'knight', cArch: 'coat', aArch: 'plate', wArch: 'splitSash', lArch: 'spurred', bArch: 'halfCape',
    t: { coat: [0.22, 0.34, 0.68], armor: [0.68, 0.74, 0.86], bevel: [0.96, 1.00, 1.12], trim: [1.08, 0.88, 0.46], facing: [0.56, 0.32, 0.66], hem: [0.98, 0.84, 0.48], lining: [0.14, 0.20, 0.44] },
  },
  {
    id: 'preceptor-masked', name: 'Porcelain Proctor', order: 'Mystic',
    hArch: 'porcelain', sArch: 'haloRim', cArch: 'coat', aArch: 'silkSleeves', wArch: 'fullGown', lArch: 'slipper', bArch: 'cape',
    t: { coat: [0.18, 0.22, 0.48], armor: [0.54, 0.58, 0.74], bevel: [0.98, 0.98, 1.04], trim: [1.14, 0.90, 0.44], facing: [0.38, 0.48, 0.88], hem: [0.96, 0.84, 0.48], lining: [0.12, 0.14, 0.32] },
  },
  {
    id: 'pyromancer-flame', name: 'Cinder Pyromancer', order: 'Mystic',
    hArch: 'brazierCrown', sArch: 'ringOrbit', cArch: 'draconicVein', aArch: 'leatherWraps', wArch: 'splitSash', lArch: 'leatherBoots', bArch: 'scarfTail',
    t: { coat: [0.44, 0.14, 0.10], armor: [0.66, 0.32, 0.18], bevel: [1.08, 0.56, 0.24], trim: [1.26, 0.74, 0.26], facing: [1.08, 0.42, 0.16], hem: [1.18, 0.62, 0.22], lining: [0.28, 0.08, 0.06], glow: 0.32 },
  },
  {
    id: 'deathbed-apostle', name: 'Shroud-Bearer Mourner', order: 'Mystic',
    hArch: 'veil', sArch: 'featherMantle', cArch: 'coat', aArch: 'silkSleeves', wArch: 'fullGown', lArch: 'slipper', bArch: 'silkVeils',
    t: { coat: [0.24, 0.24, 0.28], armor: [0.64, 0.66, 0.72], bevel: [0.92, 0.92, 0.98], trim: [0.88, 0.86, 0.92], facing: [0.72, 0.70, 0.76], hem: [0.88, 0.86, 0.92], lining: [0.14, 0.14, 0.18] },
  },
  {
    id: 'godskin-apostle', name: 'Pale-Linen Heretic', order: 'Mystic',
    hArch: 'godskin', sArch: 'crystalShawl', cArch: 'coat', aArch: 'silkSleeves', wArch: 'fullGown', lArch: 'leatherBoots', bArch: 'cape',
    t: { coat: [0.84, 0.76, 0.66], armor: [0.62, 0.58, 0.54], bevel: [0.96, 0.88, 0.76], trim: [1.14, 0.88, 0.42], facing: [0.42, 0.36, 0.38], hem: [0.46, 0.40, 0.44], lining: [0.44, 0.38, 0.34] },
  },

  // ---- Order 4: Eastern Blademasters, Ronin & Shinobi (7) ----
  {
    id: 'shogun-kuro', name: 'Kuro Shogun', order: 'Eastern',
    hArch: 'kabuto', sArch: 'sode', cArch: 'lamellar', aArch: 'plate', wArch: 'kusazuri', lArch: 'heavyPlate', bArch: 'cape',
    t: { coat: [0.58, 0.12, 0.14], armor: [0.34, 0.36, 0.42], bevel: [0.76, 0.78, 0.86], trim: [1.18, 0.90, 0.38], facing: [0.88, 0.22, 0.20], hem: [1.06, 0.80, 0.36], lining: [0.32, 0.08, 0.08] },
  },
  {
    id: 'white-reed', name: 'White Reed Master', order: 'Eastern',
    hArch: 'kasa', sArch: 'lamellar', cArch: 'kimono', aArch: 'silkSleeves', wArch: 'hakama', lArch: 'tabi', bArch: 'scarfTail',
    t: { coat: [0.88, 0.88, 0.90], armor: [0.74, 0.74, 0.78], bevel: [1.02, 1.02, 1.06], trim: [0.92, 0.28, 0.26], facing: [0.84, 0.24, 0.24], hem: [0.98, 0.36, 0.32], lining: [0.56, 0.56, 0.60] },
  },
  {
    id: 'okina-demon', name: 'Scarlet Hannya Blademaster', order: 'Eastern',
    hArch: 'hannya', sArch: 'sode', cArch: 'kimono', aArch: 'leatherWraps', wArch: 'hakama', lArch: 'tabi', bArch: 'dualRibbons',
    t: { coat: [0.54, 0.10, 0.12], armor: [0.84, 0.80, 0.74], bevel: [1.04, 0.96, 0.88], trim: [1.08, 0.32, 0.26], facing: [0.78, 0.22, 0.20], hem: [0.92, 0.28, 0.24], lining: [0.34, 0.08, 0.10] },
  },
  {
    id: 'nightjar-shinobi', name: 'Nightjar Shinobi', order: 'Eastern',
    hArch: 'veil', sArch: 'featherMantle', cArch: 'brigandine', aArch: 'clawed', wArch: 'hakama', lArch: 'tabi', bArch: 'scarfTail',
    t: { coat: [0.22, 0.24, 0.30], armor: [0.40, 0.44, 0.52], bevel: [0.72, 0.76, 0.86], trim: [0.78, 0.70, 0.52], facing: [0.46, 0.52, 0.64], hem: [0.64, 0.68, 0.78], lining: [0.14, 0.16, 0.20] },
  },
  {
    id: 'drifting-kensei', name: 'Drifting Kensei', order: 'Eastern',
    hArch: 'kasa', sArch: 'furPelt', cArch: 'kimono', aArch: 'leatherWraps', wArch: 'hakama', lArch: 'tabi', bArch: 'halfCape',
    t: { coat: [0.24, 0.38, 0.56], armor: [0.58, 0.52, 0.42], bevel: [0.86, 0.78, 0.62], trim: [0.96, 0.84, 0.54], facing: [0.68, 0.60, 0.44], hem: [0.84, 0.76, 0.58], lining: [0.16, 0.24, 0.38] },
  },
  {
    id: 'scarlet-geisha-blade', name: 'Scarlet Blossom Blade', order: 'Eastern',
    hArch: 'topknot', sArch: 'silkSleeves', cArch: 'kimono', aArch: 'taoistSleeves', wArch: 'fullGown', lArch: 'slipper', bArch: 'dualRibbons',
    t: { coat: [0.78, 0.16, 0.24], armor: [0.48, 0.24, 0.28], bevel: [1.08, 0.88, 0.44], trim: [1.18, 0.94, 0.42], facing: [0.98, 0.44, 0.54], hem: [1.12, 0.84, 0.46], lining: [0.48, 0.10, 0.16] },
  },
  {
    id: 'celestial-taoist', name: 'Celestial Taoist', order: 'Eastern',
    hArch: 'lotusCrown', sArch: 'crystalShawl', cArch: 'taoist', aArch: 'taoistSleeves', wArch: 'hakama', lArch: 'slipper', bArch: 'dualRibbons',
    t: { coat: [0.26, 0.66, 0.72], armor: [0.56, 0.84, 0.88], bevel: [0.92, 1.08, 1.10], trim: [0.96, 0.88, 0.50], facing: [0.46, 0.88, 0.92], hem: [0.88, 0.98, 1.02], lining: [0.16, 0.42, 0.48] },
  },

  // ---- Order 5: Highlanders, Hunters, Assassins & Nomads (7) ----
  {
    id: 'bloodhound-hound', name: 'Iron-Mask Tracker', order: 'Hunters',
    hArch: 'hornedBeak', sArch: 'knight', cArch: 'royalMail', aArch: 'clawed', wArch: 'splitSash', lArch: 'spurred', bArch: 'tornShroud',
    t: { coat: [0.44, 0.46, 0.50], armor: [0.64, 0.68, 0.74], bevel: [0.88, 0.92, 0.98], trim: [0.84, 0.78, 0.68], facing: [0.58, 0.60, 0.66], hem: [0.74, 0.76, 0.82], lining: [0.26, 0.28, 0.32] },
  },
  {
    id: 'yharnam-hunter', name: 'Clocktower Night-Hunter', order: 'Hunters',
    hArch: 'tricorn', sArch: 'halfCape', cArch: 'coat', aArch: 'leatherWraps', wArch: 'splitSash', lArch: 'spurred', bArch: 'halfCape',
    t: { coat: [0.28, 0.24, 0.22], armor: [0.52, 0.48, 0.46], bevel: [0.80, 0.76, 0.72], trim: [0.86, 0.72, 0.52], facing: [0.58, 0.24, 0.20], hem: [0.70, 0.56, 0.44], lining: [0.18, 0.14, 0.14] },
  },
  {
    id: 'cainhurst-vile', name: 'Silver-Manor Noble', order: 'Hunters',
    hArch: 'frogmouth', sArch: 'featherMantle', cArch: 'flutedPlate', aArch: 'plate', wArch: 'tattered', lArch: 'spurred', bArch: 'halfCape',
    t: { coat: [0.62, 0.12, 0.18], armor: [0.86, 0.88, 0.94], bevel: [1.10, 1.12, 1.20], trim: [1.06, 0.96, 0.88], facing: [0.88, 0.24, 0.30], hem: [1.02, 0.76, 0.76], lining: [0.36, 0.08, 0.12] },
  },
  {
    id: 'blaidd-frostwolf', name: 'Frostfang Sentinel', order: 'Hunters',
    hArch: 'jackal', sArch: 'furPelt', cArch: 'flutedPlate', aArch: 'clawed', wArch: 'knight', lArch: 'heavyPlate', bArch: 'cape',
    t: { coat: [0.28, 0.38, 0.56], armor: [0.68, 0.74, 0.82], bevel: [0.94, 0.98, 1.06], trim: [0.88, 0.88, 0.94], facing: [0.64, 0.72, 0.84], hem: [0.84, 0.90, 0.98], lining: [0.18, 0.24, 0.36] },
  },
  {
    id: 'kaiden-northern', name: 'Northern Crag Sellsword', order: 'Hunters',
    hArch: 'hornedBarbute', sArch: 'furPelt', cArch: 'brigandine', aArch: 'leatherWraps', wArch: 'kusazuri', lArch: 'leatherBoots', bArch: 'cape',
    t: { coat: [0.46, 0.36, 0.26], armor: [0.60, 0.62, 0.66], bevel: [0.84, 0.84, 0.86], trim: [0.82, 0.68, 0.44], facing: [0.66, 0.54, 0.40], hem: [0.78, 0.68, 0.54], lining: [0.28, 0.22, 0.16] },
  },
  {
    id: 'black-knife-screech', name: 'Silken Dusk Assassin', order: 'Hunters',
    hArch: 'veil', sArch: 'seraphWing', cArch: 'royalMail', aArch: 'clawed', wArch: 'splitSash', lArch: 'spurred', bArch: 'silkVeils',
    t: { coat: [0.42, 0.52, 0.66], armor: [0.58, 0.68, 0.82], bevel: [0.86, 0.96, 1.12], trim: [0.92, 1.02, 1.16], facing: [0.68, 0.82, 1.00], hem: [0.86, 0.96, 1.12], lining: [0.24, 0.32, 0.44], glow: 0.22 },
  },
  {
    id: 'crimson-dancer', name: 'Vermilion Veil Dancer', order: 'Hunters',
    hArch: 'veil', sArch: 'crystalShawl', cArch: 'kimono', aArch: 'silkSleeves', wArch: 'tattered', lArch: 'slipper', bArch: 'silkVeils',
    t: { coat: [0.84, 0.18, 0.24], armor: [0.68, 0.52, 0.28], bevel: [1.06, 0.88, 0.44], trim: [1.18, 0.94, 0.42], facing: [0.96, 0.34, 0.36], hem: [1.12, 0.82, 0.42], lining: [0.48, 0.10, 0.14] },
  },

  // ---- Order 6: Divine, Draconic & Cosmic Avatars (7) ----
  {
    id: 'radahn-starscourge', name: 'Red-Mane Gravity Warlord', order: 'Divine',
    hArch: 'lionCirclet', sArch: 'lionHuge', cArch: 'flutedPlate', aArch: 'plate', wArch: 'kusazuri', lArch: 'heavyPlate', bArch: 'cape',
    t: { coat: [0.68, 0.14, 0.14], armor: [0.78, 0.62, 0.34], bevel: [1.06, 0.86, 0.48], trim: [1.20, 0.92, 0.40], facing: [0.88, 0.24, 0.20], hem: [1.08, 0.80, 0.36], lining: [0.42, 0.08, 0.08], hair: [1.02, 0.24, 0.18] },
  },
  {
    id: 'godfrey-first', name: 'First Sovereign Chieftain', order: 'Divine',
    hArch: 'lionCirclet', sArch: 'furPelt', cArch: 'bareLion', aArch: 'bareCestus', wArch: 'tattered', lArch: 'heavyPlate', bArch: 'cape',
    t: { coat: [0.22, 0.44, 0.78], armor: [0.84, 0.72, 0.42], bevel: [1.08, 0.94, 0.54], trim: [1.20, 0.96, 0.46], facing: [0.46, 0.68, 1.02], hem: [1.08, 0.92, 0.54], lining: [0.14, 0.28, 0.52], hair: [0.96, 0.96, 1.00] },
  },
  {
    id: 'dragonscale-vyke', name: 'Cinder-Scarred Paladin', order: 'Divine',
    hArch: 'sallet', sArch: 'knight', cArch: 'draconicVein', aArch: 'plate', wArch: 'tattered', lArch: 'heavyPlate', bArch: 'tornShroud',
    t: { coat: [0.24, 0.30, 0.42], armor: [0.58, 0.62, 0.68], bevel: [0.86, 0.88, 0.92], trim: [1.22, 0.74, 0.24], facing: [0.98, 0.56, 0.20], hem: [1.14, 0.68, 0.24], lining: [0.16, 0.20, 0.28], glow: 0.26 },
  },
  {
    id: 'celestial-seraph', name: 'Six-Winged Seraph', order: 'Divine',
    hArch: 'haloCrown', sArch: 'seraphWing', cArch: 'royalMail', aArch: 'plate', wArch: 'fullGown', lArch: 'heavyPlate', bArch: 'seraphSixWings',
    t: { coat: [0.90, 0.90, 0.92], armor: [0.92, 0.90, 0.84], bevel: [1.14, 1.10, 0.98], trim: [1.26, 0.98, 0.44], facing: [1.04, 0.88, 0.46], hem: [1.18, 1.02, 0.54], lining: [0.64, 0.62, 0.58], glow: 0.24 },
  },
  {
    id: 'malformed-dragon', name: 'Malformed Dragon', order: 'Divine',
    hArch: 'dragonSkull', sArch: 'draconicSpine', cArch: 'draconicVein', aArch: 'clawed', wArch: 'kusazuri', lArch: 'spurred', bArch: 'tornShroud',
    t: { coat: [0.28, 0.20, 0.18], armor: [0.44, 0.36, 0.32], bevel: [0.88, 0.52, 0.24], trim: [1.26, 0.62, 0.20], facing: [1.06, 0.42, 0.16], hem: [1.16, 0.54, 0.20], lining: [0.18, 0.12, 0.10], glow: 0.30 },
  },
  {
    id: 'solar-monarch', name: 'Radiant Solar Monarch', order: 'Divine',
    hArch: 'haloCrown', sArch: 'haloRim', cArch: 'flutedPlate', aArch: 'plate', wArch: 'knight', lArch: 'heavyPlate', bArch: 'cape',
    t: { coat: [0.76, 0.16, 0.14], armor: [0.96, 0.82, 0.38], bevel: [1.20, 1.04, 0.54], trim: [1.28, 1.00, 0.40], facing: [0.96, 0.36, 0.20], hem: [1.16, 0.88, 0.38], lining: [0.48, 0.10, 0.10], glow: 0.24 },
  },
  {
    id: 'void-architect', name: 'Void Architect', order: 'Divine',
    hArch: 'voidHalo', sArch: 'ringOrbit', cArch: 'draconicVein', aArch: 'silkSleeves', wArch: 'splitSash', lArch: 'leatherBoots', bArch: 'dualRibbons',
    t: { coat: [0.14, 0.20, 0.34], armor: [0.24, 0.42, 0.62], bevel: [0.46, 0.92, 1.08], trim: [0.42, 1.18, 1.24], facing: [0.34, 0.84, 1.04], hem: [0.44, 1.08, 1.22], lining: [0.08, 0.12, 0.22], glow: 0.34 },
  },
];

const _tints = {};
const _items = [];
const _loadouts = {};
const _looks = {};

SETS.forEach((cfg, idx) => {
  const c = { ...cfg, seed: 800 + idx * 31 };
  const prefix = `grand.${c.id}`;
  _tints[c.id] = pal(c.t);

  const headId = `${prefix}.head`;
  const shId = `${prefix}.shoulders`;
  const chId = `${prefix}.chest`;
  const armId = `${prefix}.arms`;
  const wId = `${prefix}.waist`;
  const lId = `${prefix}.legs`;
  const bId = `${prefix}.back`;

  _items.push(
    { id: headId, slot: 'head', name: `${c.name} Helm`, build: (ctx) => buildHeadByArch(ctx, c) },
    { id: shId, slot: 'shoulders', name: `${c.name} Pauldrons`, build: (ctx) => buildShouldersByArch(ctx, c) },
    { id: chId, slot: 'chest', name: `${c.name} Armor`, build: (ctx) => buildChestByArch(ctx, c) },
    { id: armId, slot: 'arms', name: `${c.name} Gauntlets`, build: (ctx) => buildArmsByArch(ctx, c) },
    { id: wId, slot: 'waist', name: `${c.name} Tassets`, build: (ctx) => buildWaistByArch(ctx, c) },
    { id: lId, slot: 'legs', name: `${c.name} Greaves`, build: (ctx) => buildLegsByArch(ctx, c) },
    { id: bId, slot: 'back', name: `${c.name} Mantle`, build: (ctx) => buildBackByArch(ctx, c) },
  );

  const lo = Object.freeze({
    head: headId,
    shoulders: shId,
    chest: chId,
    arms: armId,
    legs: lId,
    waist: wId,
    back: bId,
    weapon: 'wanderer.sword',
  });
  _loadouts[c.id] = lo;
  _looks[c.id] = Object.freeze({
    id: c.id,
    name: c.name,
    order: c.order,
    loadout: lo,
    tint: _tints[c.id],
  });
});

export const GRAND_TINTS = Object.freeze(_tints);
export const GRAND_ITEMS = Object.freeze(_items);
export const GRAND_LOADOUTS = Object.freeze(_loadouts);
export const GRAND_LOOKS = Object.freeze(_looks);
export const GRAND_LOOK_IDS = Object.freeze(Object.keys(_looks));
