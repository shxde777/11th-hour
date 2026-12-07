import * as THREE from 'three';
import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  boxGeometry, kiteGeometry, starGeometry, ring, spike, place,
  mergeGeometries, sub, tatterStrip, foldLines, ribbonCrease,
} from '../heroGeo.js';
import { SWORD_DIMS, swordHilt } from './wanderer.js';
import { bladeGeometry } from './moonblade.js';

// Grand Arsenal — 52 Distinct Sculpted Weapons (`grand.*`) across 8 Archetype Families:
//   mage       (10): Pyromancy Wands, Blackflame Staves, Glintstone Scepters, Gravity Staves, Frenzied & Dragon Seals
//   greatsword  (6): Blasphemous, Dark Moon, Maliketh Black Blade, Starscourge, Godslayer, Bloodhound Fang
//   katana      (6): Rivers of Blood, Hand of Malenia, Serpentbone, Dragonscale Ice, Meteoric Ore, Celestial Dadao
//   dual        (6): Eleonora Poleblade, Godskin Peeler, Euporia Twinblade, Raptor Claws, Cipher Pata, Ornamental Pair
//   polearm     (6): Bolt of Gransax, Vyke War Spear, Mohgwyn Trident, Winged Scythe, Grave Scythe, Loretta Sickle
//   heavyblunt  (6): Godfrey Greataxe, Marika Hammer, Giant-Crusher, Bastard's Stars Flail, Morning Star, Devourer Scepter
//   exotic      (6): Hoslow Petal Whip, Urumi Ribbon-Whip, Eclipse Shotel, Radiant Chakram, Mantis Blade, Freezing Needle
//   bow         (6): Lion Greatbow, Erdtree Sunbow, Serpent Bow, Pulley Repeater Crossbow, Full Moon Arbalest, Harp Bow

const dimsWith = (o) => Object.freeze({ ...SWORD_DIMS, ...o });

function mkPalette(accent, edge, flameCool, flameHot) {
  const f = (c) => [c[0] * 0.34, c[1] * 0.34, c[2] * 0.34];
  return Object.freeze({
    bladeFill: f(accent),
    bladeInk: accent,
    tipFill: f(edge),
    tipInk: edge,
    rimInk: [edge[0], edge[1], edge[2], 1.75],
    emissive: accent,
    gemFill: f(flameHot),
    gemInk: flameHot,
    gemEmissive: flameHot,
    flamePal: { cool: flameCool, body: accent, hot: flameHot, alpha: [0.62, 0.94] },
    trailPal: { core: flameHot, veil: accent, end: flameCool },
  });
}

function buildGrip(sword, M, mesh, z0, z1, r = 0.016, bands = 7) {
  const len = Math.max(0.06, z1 - z0) / Math.max(1, bands);
  const parts = [];
  for (let i = 0; i < bands; i++) {
    parts.push(sub(limbGeometry({ length: len, r0: r, r1: r + 0.001, radial: 6, rings: 1 }).translate(0, 0, z0 + i * len), i & 1));
  }
  mesh(sword, mergeGeometries(parts), M.leather);
}

// ---------------- Bespoke 3D Silhouette Builders per Archetype ----------------
function buildCatalyst({ sword, arms, M, mesh, joint }, dims, spec) {
  const isStaff = spec.shape === 'staff' || spec.shape === 'trident' || spec.shape === 'briar';
  const isSeal = spec.shape === 'seal' || spec.shape === 'clawSeal';
  if (isSeal) {
    buildGrip(sword, M, mesh, -0.06, 0.06, 0.014, 4);
    const sigil = [
      sub(ring(0.11, 0.11, 0.012, 14).translate(0, 0, 0.24), 0),
      sub(ring(0.068, 0.068, 0.010, 12).rotateY(Math.PI / 2).translate(0, 0, 0.24), 1),
      sub(starGeometry(0.036, 0.072, 0.014, 0.022, 0.008).translate(0, 0, 0.24), 0),
    ];
    if (spec.shape === 'clawSeal') {
      for (let i = -1; i <= 1; i++) {
        sigil.push(sub(spike(0.24, 0.014, [i * 0.04, 0, 0.08], [i * 0.07, 0.04, 0.34], [0, 1, 0], 0.15, 4), i & 1));
      }
    }
    mesh(sword, mergeGeometries(sigil), M.trim);
    mesh(sword, sub(ellipsoidGeometry(0.022, 0.022, 0.022, { widthSegs: 8, heightSegs: 6 }).translate(0, 0, 0.24), 0), M.gem);
    if (arms?.L?.wrist) {
      mesh(arms.L.wrist, sub(ring(0.08, 0.08, 0.008, 12).translate(0, -0.05, 0.08), 0), M.trim);
      mesh(arms.L.wrist, starGeometry(0.018, 0.032, 0.008, 0.016, 0.006), M.gem, 0, -0.05, 0.08);
    }
    return { gem: joint(sword, 0, 0, 0.24) };
  }

  const len = isStaff ? 1.72 : 0.78;
  const startZ = isStaff ? -0.62 : -0.14;
  const headZ = startZ + len;
  buildGrip(sword, M, mesh, -0.12, 0.12, 0.015, 7);
  mesh(sword, mergeGeometries([
    sub(limbGeometry({ length: len, r0: isStaff ? 0.017 : 0.013, r1: isStaff ? 0.019 : 0.011, radial: 8, rings: 3 }).translate(0, 0, startZ), 0),
    sub(kiteGeometry(0.022, 0.022, 0.05, { zNeg: 1.4 }).translate(0, 0, startZ), 1),
  ]), M.armor);

  const head = [];
  if (spec.shape === 'flameWand' || spec.shape === 'frostWand') {
    head.push(sub(ring(0.068, 0.068, 0.012, 14).translate(0, 0, headZ + 0.06), 0));
    head.push(sub(spike(0.18, 0.015, [-0.03, 0, headZ - 0.02], [-0.07, 0.05, headZ + 0.16], [0, 1, 0], 0.24, 4), 1));
    head.push(sub(spike(0.18, 0.015, [0.03, 0, headZ - 0.02], [0.07, -0.05, headZ + 0.16], [0, 1, 0], 0.24, 4), 0));
  } else if (spec.shape === 'meteorStaff') {
    head.push(sub(ring(0.10, 0.10, 0.012, 16).rotateX(Math.PI / 2 - 0.35).translate(0, 0, headZ + 0.06), 0));
    head.push(sub(ring(0.075, 0.075, 0.010, 14).rotateY(Math.PI / 2).translate(0, 0, headZ + 0.06), 1));
    head.push(sub(starGeometry(0.024, 0.044, 0.012, 0.024, 0.008).translate(0, 0, headZ + 0.06), 0));
  } else {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      head.push(sub(spike(0.22, 0.014, [Math.cos(a) * 0.024, Math.sin(a) * 0.024, headZ - 0.02], [Math.cos(a) * 0.085, Math.sin(a) * 0.085, headZ + 0.18], [0, 0, 1], 0.18, 4), k & 1));
    }
    head.push(sub(ring(0.062, 0.062, 0.010, 14).translate(0, 0, headZ + 0.09), 0));
  }
  mesh(sword, mergeGeometries(head), M.trim);
  mesh(sword, sub(kiteGeometry(0.030, 0.030, 0.07, { zNeg: 1.0 }).translate(0, 0, headZ + 0.08), 0), M.gem);
  mesh(sword, starGeometry(0.024, 0.042, 0.012, 0.022, 0.006).translate(0, 0, dims.gem), M.bladeTip);
  return { gem: joint(sword, 0, 0, dims.gem) };
}

function buildBladeWeapon({ sword, arms, M, mesh, joint, cinemaFidelity }, dims, spec) {
  const tip = dims.drawnTip;
  const gZ = dims.guard;
  const width = spec.w ?? 0.048;
  const B = bladeGeometry({
    profile: spec.profile ?? [[0.11, width * 0.72], [0.16, width * 1.15], [tip * 0.78, width * 0.85], [tip * 0.92, width * 0.45], [tip, 0]],
    notches: spec.notches ?? [[tip * 0.34, -1], [tip * 0.56, 1]],
    notch: { depth: width * 0.24, lead: 0.007, len: 0.024 },
    ridge: spec.ridge ?? 0.013,
    core: spec.core ?? 0.60,
  }, dims);

  // Curved swords gently warp vertex Y along +Z
  if (spec.curve) {
    for (const geo of [B.forte, B.core, B.edge]) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = Math.max(0, (p.getZ(i) - gZ) / Math.max(0.1, tip - gZ));
        p.setY(i, p.getY(i) + Math.pow(t, 1.65) * spec.curve);
      }
      geo.computeVertexNormals();
    }
  }
  mesh(sword, B.forte, M.armor);
  mesh(sword, B.core, M.blade);
  mesh(sword, B.edge, M.bladeTip);

  const H = swordHilt(dims, { swept: spec.swept !== false, gem: dims.gem, rim: true, ring: !!spec.ring });
  if (spec.helix) {
    for (let s of [-1, 1]) {
      H.trim.push(spike(tip * 0.58, 0.011, [s * 0.036, 0, 0.16], [0, s * 0.02, tip * 0.72], [0, 0, 1], 0.38, 6));
    }
  }
  if (cinemaFidelity) {
    H.trim.push(sub(ring(0.052, 0.052, 0.012, 12).translate(0, 0, gZ), 0));
  }
  mesh(sword, mergeGeometries(H.armor), M.armor);
  mesh(sword, mergeGeometries(H.trim), M.trim);
  buildGrip(sword, M, mesh, -dims.gripBack, gZ - 0.016, spec.gripR ?? 0.016, 7);
  mesh(sword, starGeometry(0.022, 0.036, 0.010, 0.022, 0.006).translate(0, 0, dims.gem), M.gem);

  if (spec.dual && arms?.L?.wrist) {
    const w = arms.L.wrist;
    const offLen = spec.dualLen ?? tip * 0.85;
    const oB = bladeGeometry({
      profile: [[0.08, width * 0.65], [offLen * 0.75, width * 0.58], [offLen, 0]],
      notches: [[offLen * 0.45, 1]],
      notch: { depth: 0.007, lead: 0.005, len: 0.018 },
      ridge: 0.010,
      core: 0.58,
    }, { forte: 0.10, drawnTip: offLen });
    mesh(w, place(oB.core, 0, -0.04, 0.04, -0.18, 0, 0), M.blade);
    mesh(w, place(oB.edge, 0, -0.04, 0.04, -0.18, 0, 0), M.bladeTip);
    mesh(w, place(boxGeometry(0.11, 0.016, 0.022), 0, -0.045, 0.05, -0.18, 0, 0), M.trim);
  }
  return { gem: joint(sword, 0, 0, dims.gem) };
}

function buildTwinbladeWeapon({ sword, M, mesh, joint }, dims, spec) {
  const half = 0.72;
  mesh(sword, sub(limbGeometry({ length: 0.56, r0: 0.015, r1: 0.015, radial: 8, rings: 2 }).translate(0, 0, -0.28), 0), M.armor);
  buildGrip(sword, M, mesh, -0.20, 0.20, 0.017, 9);
  for (const dir of [1, -1]) {
    const segs = 6;
    const blade = [];
    for (let i = 0; i < segs; i++) {
      const f0 = i / segs;
      const z = dir * (0.28 + f0 * half);
      const w = 0.036 * (1 - 0.55 * f0);
      blade.push(sub(place(kiteGeometry(w, 0.010, half / segs + 0.03, { zNeg: dir > 0 ? 0.3 : 1.7 }), 0, dir * Math.sin(f0 * Math.PI) * 0.025, z), i & 1));
    }
    mesh(sword, mergeGeometries(blade), M.blade);
    mesh(sword, sub(spike(half, 0.014, [0, 0, dir * 0.28], [0, 0, dir * (0.28 + half + 0.10)], [0, 1, 0], dir * 0.14, 4), 0), M.bladeTip);
  }
  mesh(sword, mergeGeometries([
    sub(ring(0.045, 0.045, 0.012, 12).translate(0, 0, 0.26), 0),
    sub(ring(0.045, 0.045, 0.012, 12).translate(0, 0, -0.26), 1),
  ]), M.trim);
  mesh(sword, starGeometry(0.024, 0.038, 0.010, 0.022, 0.006), M.gem);
  return { gem: joint(sword, 0, 0, 0.0) };
}

function buildClawFistWeapon({ sword, arms, M, mesh, joint }, dims, spec) {
  for (const host of [sword, arms?.L?.wrist].filter(Boolean)) {
    const isLeft = host !== sword;
    const yOff = isLeft ? -0.05 : 0;
    mesh(host, sub(boxGeometry(0.068, 0.042, 0.14, 0, yOff, 0.04), 0), M.armor);
    mesh(host, sub(ring(0.042, 0.042, 0.014, 12).rotateX(Math.PI / 2).translate(0, yOff, 0.06), 1), M.trim);
    const talons = [];
    for (const s of [-0.024, 0, 0.024]) {
      const len = spec.unblockable ? 0.42 : 0.34;
      talons.push(sub(spike(len, 0.012, [s, yOff + 0.01, 0.10], [s * 1.15, yOff - 0.02, 0.10 + len], [0, 1, 0], 0.16, 4), 1));
    }
    mesh(host, mergeGeometries(talons), spec.unblockable ? M.gem : M.bladeTip);
  }
  return { gem: joint(sword, 0, 0, 0.16) };
}

function buildHeavyWeapon({ sword, M, mesh, joint }, dims, spec) {
  const headZ = dims.drawnTip - 0.16;
  mesh(sword, sub(limbGeometry({ length: 1.56, r0: 0.018, r1: 0.021, radial: 8, rings: 3 }).translate(0, 0, -0.36), 0), M.armor);
  buildGrip(sword, M, mesh, -0.20, 0.22, 0.020, 9);

  if (spec.kind === 'greataxe' || spec.kind === 'sickle') {
    const plates = [
      sub(place(kiteGeometry(0.26, 0.024, 0.32, { zNeg: 0.45 }), 0.11, 0, headZ, 0, 0, 0.12), 0),
      sub(place(kiteGeometry(0.22, 0.022, 0.28, { zNeg: 0.45 }), -0.09, 0, headZ - 0.02, 0, Math.PI, -0.12), 1),
    ];
    mesh(sword, mergeGeometries(plates), M.bladeTip);
    mesh(sword, mergeGeometries([
      sub(boxGeometry(0.18, 0.056, 0.09, 0, 0, headZ), 0),
      sub(spike(0.24, 0.02, [0, 0, headZ + 0.04], [0, 0, headZ + 0.28], [0, 1, 0], 0, 4), 1),
    ]), M.trim);
  } else if (spec.kind === 'flail') {
    const chain = [];
    for (let i = 0; i < 4; i++) {
      chain.push(sub(ring(0.022, 0.022, 0.008, 8).rotateY(i & 1 ? 0 : Math.PI / 2).translate(0, -0.04 * i, headZ + 0.06 + i * 0.06), i & 1));
    }
    mesh(sword, mergeGeometries(chain), M.trim);
    // Floating nebula star spheres
    const stars = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      stars.push(sub(ellipsoidGeometry(0.042, 0.042, 0.042, { widthSegs: 8, heightSegs: 6 }).translate(Math.cos(a) * 0.065, -0.18 + Math.sin(a) * 0.055, headZ + 0.30), k & 1));
    }
    mesh(sword, mergeGeometries(stars), M.gem);
  } else {
    // Hammer / Greatmace / Devourer Scepter
    mesh(sword, mergeGeometries([
      sub(boxGeometry(0.32, 0.16, 0.18, 0, 0, headZ), 0),
      sub(kiteGeometry(0.16, 0.16, 0.12, { zNeg: 0.4 }).rotateZ(Math.PI / 2).translate(0.18, 0, headZ), 1),
      sub(kiteGeometry(0.16, 0.16, 0.12, { zNeg: 0.4 }).rotateZ(-Math.PI / 2).translate(-0.18, 0, headZ), 1),
    ]), spec.kind === 'hammer' ? M.trim : M.armor);
    mesh(sword, sub(starGeometry(0.036, 0.058, 0.018, 0.032, 0.010).translate(0, 0, headZ + 0.12), 0), M.gem);
  }
  return { gem: joint(sword, 0, 0, headZ) };
}

function buildPolearmScytheWeapon({ sword, M, mesh, joint }, dims, spec) {
  const tipZ = dims.drawnTip - 0.12;
  mesh(sword, sub(limbGeometry({ length: 1.94, r0: 0.016, r1: 0.018, radial: 8, rings: 3 }).translate(0, 0, -0.58), 0), M.armor);
  buildGrip(sword, M, mesh, -0.18, 0.24, 0.019, 9);

  if (spec.kind === 'scythe') {
    const scytheBlade = mergeGeometries([
      sub(spike(0.62, 0.036, [0, 0, tipZ], [0.44, 0.14, tipZ - 0.18], [0, 1, 0], 0.42, 6), 0),
      sub(spike(0.32, 0.024, [0, 0, tipZ + 0.02], [-0.14, 0, tipZ + 0.16], [0, 1, 0], 0.18, 4), 1),
    ]);
    mesh(sword, scytheBlade, M.bladeTip);
  } else if (spec.kind === 'trident') {
    const prongs = [
      sub(spike(0.46, 0.018, [0, 0, tipZ - 0.04], [0, 0, tipZ + 0.44], [0, 1, 0], 0, 4), 0),
      sub(spike(0.38, 0.015, [-0.07, 0, tipZ - 0.02], [-0.10, 0, tipZ + 0.34], [0, 1, 0], 0.20, 4), 1),
      sub(spike(0.38, 0.015, [0.07, 0, tipZ - 0.02], [0.10, 0, tipZ + 0.34], [0, 1, 0], 0.20, 4), 1),
    ];
    mesh(sword, mergeGeometries(prongs), M.bladeTip);
  } else {
    mesh(sword, mergeGeometries([
      sub(spike(0.56, 0.030, [0, 0, tipZ - 0.06], [0, 0, tipZ + 0.48], [0, 1, 0], 0.10, 5), 0),
      sub(boxGeometry(0.14, 0.024, 0.05, 0, 0, tipZ - 0.04), 1),
    ]), M.bladeTip);
  }
  mesh(sword, sub(ring(0.048, 0.048, 0.014, 12).translate(0, 0, tipZ - 0.04), 0), M.trim);
  mesh(sword, starGeometry(0.024, 0.038, 0.010, 0.024, 0.006).translate(0, 0, tipZ), M.gem);
  return { gem: joint(sword, 0, 0, tipZ) };
}

function buildExoticWeapon({ sword, M, mesh, joint }, dims, spec) {
  buildGrip(sword, M, mesh, -0.14, 0.08, 0.015, 7);
  if (spec.kind === 'whip') {
    const segs = [];
    for (let i = 0; i < 10; i++) {
      const f = i / 10;
      const sx = Math.sin(f * Math.PI * 2.2) * 0.06;
      const sy = Math.cos(f * Math.PI * 1.4) * 0.04;
      segs.push(sub(place(boxGeometry(0.024 * (1 - f * 0.5), 0.012, 0.14), sx, sy, 0.14 + i * 0.125, sy * 2, sx * 2, 0), i & 1));
    }
    mesh(sword, mergeGeometries(segs), M.trim);
    mesh(sword, sub(spike(0.22, 0.018, [0, 0, 1.36], [0.04, 0, 1.56], [0, 1, 0], 0.15, 4), 0), M.bladeTip);
    return { gem: joint(sword, 0, 0, 0.14) };
  }
  if (spec.kind === 'chakram') {
    const disc = mergeGeometries([
      sub(ring(0.24, 0.24, 0.014, 22).translate(0, 0, 0.34), 0),
      sub(ring(0.16, 0.16, 0.012, 18).translate(0, 0, 0.34), 1),
      sub(boxGeometry(0.036, 0.014, 0.24, 0, 0, 0.14), 0),
    ]);
    mesh(sword, disc, M.bladeTip);
    mesh(sword, starGeometry(0.03, 0.048, 0.012, 0.024, 0.006).translate(0, 0, 0.34), M.gem);
    return { gem: joint(sword, 0, 0, 0.34) };
  }
  if (spec.kind === 'shotel') {
    const segs = [];
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      segs.push(sub(place(boxGeometry(0.038 * (1 - t * 0.45), 0.012, 0.14), Math.pow(t, 1.8) * 0.22, 0, 0.14 + t * 0.84, 0, -t * 0.9, 0), i & 1));
    }
    mesh(sword, mergeGeometries(segs), M.bladeTip);
    mesh(sword, sub(ring(0.056, 0.056, 0.012, 14).translate(0, 0, 0.08), 0), M.trim);
    return { gem: joint(sword, 0, 0, 0.16) };
  }
  // Rapier needle or Mantis hookblade
  return buildBladeWeapon({ sword, M, mesh, joint }, dims, spec);
}

function buildBowCrossbow({ sword, arms, M, mesh, joint }, dims, spec) {
  const host = arms?.L?.wrist ?? sword;
  const isXbow = spec.kind === 'crossbow';
  if (isXbow) {
    const body = mergeGeometries([
      sub(place(boxGeometry(0.044, 0.042, 0.56), 0, -0.02, 0.22), 0),
      sub(place(boxGeometry(0.46, 0.018, 0.036), 0, -0.02, 0.44), 1),
    ]);
    mesh(sword, body, M.armor);
    mesh(sword, sub(ring(0.06, 0.06, 0.012, 12).translate(0, 0, 0.44), 0), M.trim);
    mesh(sword, sub(spike(0.32, 0.014, [0, 0.02, 0.12], [0, 0.02, 0.54], [0, 1, 0], 0, 4), 0), M.gem);
    return { gem: joint(sword, 0, 0, 0.44) };
  }
  const limps = mergeGeometries([
    sub(place(boxGeometry(0.042, 0.042, 0.26), 0, 0, 0.02), 0),
    sub(spike(0.76, 0.022, [0, 0.04, 0.04], [0, 0.72, -0.22], [0, 0, 1], 0.40, 6), 0),
    sub(spike(0.76, 0.022, [0, -0.04, 0.04], [0, -0.72, -0.22], [0, 0, 1], 0.40, 6), 1),
  ]);
  mesh(host, limps, M.trim);
  mesh(host, sub(boxGeometry(0.008, 1.24, 0.008, 0, 0, -0.18), 0), M.gem);
  mesh(sword, sub(spike(0.72, 0.012, [0, 0, -0.06], [0, 0, 0.68], [0, 1, 0], 0, 4), 0), M.gem);
  return { gem: joint(sword, 0, 0, 0.36) };
}

// ---------------------------------------------------------------- 52 Weapon Definitions
const ENTRIES = [
  // ---- Family 1: MAGE WANDS, STAVES & ELDEN SEALS (10) ----
  {
    key: 'pyroWand', name: 'Cinderheart Pyromancy Wand', category: 'mage',
    summary: 'Casts Flame Sling · Catch Flame · Giantsflame Take Thee',
    dims: dimsWith({ drawnTip: 0.74, steelTip: 0.86, bladeTip: 1.32, gem: 0.62 }),
    pal: mkPalette([1.45, 0.55, 0.16], [2.15, 1.05, 0.32], [0.65, 0.14, 0.04], [2.45, 1.45, 0.48]),
    w: { speedMult: 1.18, dmgMult: 0.90, poiseMult: 1.05, spiritMult: 1.25, caster: { kind: 'wand', defaultSpell: 'fireball', speed: 18, range: 22, boltDmg: 28, boltPoise: 18, heavyDmg: 72, heavyPoise: 48, cleaveDmg: [74, 124], splash: 1.65, piercing: false, spiritBonus: 5, glyphs: '*#@~', color: [2.4, 0.95, 0.25], colorEnd: [0.85, 0.18, 0.05] } },
    shape: 'flameWand', builder: 'catalyst',
  },
  {
    key: 'blackflameStaff', name: 'Godskin Blackflame Staff', category: 'mage',
    summary: 'Casts Black Flame · Scouring Fan · Blackflame Ritual',
    dims: dimsWith({ drawnTip: 1.24, steelTip: 1.34, bladeTip: 1.82, gem: 0.96 }),
    pal: mkPalette([0.92, 0.88, 1.08], [1.45, 1.35, 1.65], [0.24, 0.14, 0.34], [1.85, 1.65, 2.25]),
    w: { speedMult: 0.98, dmgMult: 1.04, poiseMult: 1.16, spiritMult: 1.35, caster: { kind: 'staff', defaultSpell: 'blackflame', speed: 19, range: 24, boltDmg: 30, boltPoise: 20, heavyDmg: 78, heavyPoise: 50, cleaveDmg: [80, 134], splash: 1.55, piercing: false, spiritBonus: 6, glyphs: '#*@~', color: [1.95, 1.85, 2.35], colorEnd: [0.32, 0.18, 0.48] } },
    shape: 'staff', builder: 'catalyst',
  },
  {
    key: 'carianScepter', name: 'Carian Regal Scepter', category: 'mage',
    summary: "Carian Slicer · Carian Piercer · Ranni's Full Moon",
    dims: dimsWith({ drawnTip: 1.28, steelTip: 1.38, bladeTip: 1.86, gem: 1.00 }),
    pal: mkPalette([0.45, 0.95, 1.95], [0.85, 1.45, 2.45], [0.16, 0.38, 1.15], [1.25, 1.95, 2.85]),
    w: { speedMult: 1.02, dmgMult: 1.05, poiseMult: 1.14, spiritMult: 1.40, caster: { kind: 'staff', defaultSpell: 'carianSlicer', speed: 22, range: 24, boltDmg: 28, boltPoise: 18, heavyDmg: 82, heavyPoise: 52, cleaveDmg: [88, 146], splash: 1.55, piercing: true, spiritBonus: 6, glyphs: 'O*@+', color: [0.65, 1.45, 2.85], colorEnd: [0.18, 0.42, 1.35] } },
    shape: 'staff', builder: 'catalyst',
  },
  {
    key: 'azurStaff', name: 'Azur Glintstone Greatstaff', category: 'mage',
    summary: 'Glintstone Comet · Stars of Ruin · Comet Azur Beam',
    dims: dimsWith({ drawnTip: 1.32, steelTip: 1.42, bladeTip: 1.90, gem: 1.04 }),
    pal: mkPalette([0.28, 1.35, 1.65], [0.68, 1.95, 2.25], [0.12, 0.55, 0.82], [1.15, 2.45, 2.65]),
    w: { speedMult: 0.96, dmgMult: 1.06, poiseMult: 1.12, spiritMult: 1.45, caster: { kind: 'staff', defaultSpell: 'cometAzur', speed: 28, range: 26, boltDmg: 26, boltPoise: 16, heavyDmg: 84, heavyPoise: 46, cleaveDmg: [90, 152], splash: 1.10, piercing: true, spiritBonus: 6, glyphs: '=>*O', color: [0.45, 2.15, 2.55], colorEnd: [0.12, 0.65, 1.05] } },
    shape: 'staff', builder: 'catalyst',
  },
  {
    key: 'meteorStaff', name: 'Astel Gravity Meteor Staff', category: 'mage',
    summary: 'Rock Sling Boulders · Gravity Well · Meteorite of Astel',
    dims: dimsWith({ drawnTip: 1.26, steelTip: 1.36, bladeTip: 1.84, gem: 0.98 }),
    pal: mkPalette([0.82, 0.45, 1.65], [1.35, 0.78, 2.25], [0.35, 0.14, 0.75], [1.85, 1.15, 2.65]),
    w: { speedMult: 0.94, dmgMult: 1.08, poiseMult: 1.35, spiritMult: 1.32, caster: { kind: 'staff', defaultSpell: 'rockSling', speed: 18, range: 24, boltDmg: 30, boltPoise: 28, heavyDmg: 86, heavyPoise: 62, cleaveDmg: [86, 148], splash: 1.45, piercing: false, spiritBonus: 5, glyphs: '@#O*', color: [1.35, 0.68, 2.55], colorEnd: [0.42, 0.16, 1.15] } },
    shape: 'meteorStaff', builder: 'catalyst',
  },
  {
    key: 'frostWand', name: 'Snow Witch Rime Wand', category: 'mage',
    summary: "Icecrag Shard · Adula's Moonblade · Ranni's Dark Moon",
    dims: dimsWith({ drawnTip: 0.72, steelTip: 0.84, bladeTip: 1.30, gem: 0.58 }),
    pal: mkPalette([0.55, 1.25, 1.85], [0.95, 1.75, 2.35], [0.22, 0.58, 0.95], [1.45, 2.15, 2.75]),
    w: { speedMult: 1.22, dmgMult: 0.92, poiseMult: 1.04, spiritMult: 1.30, caster: { kind: 'wand', defaultSpell: 'ranniDarkMoon', speed: 19, range: 23, boltDmg: 26, boltPoise: 16, heavyDmg: 74, heavyPoise: 46, cleaveDmg: [78, 132], splash: 1.60, piercing: true, spiritBonus: 5, glyphs: '*°·O', color: [0.78, 1.75, 2.65], colorEnd: [0.24, 0.68, 1.35] } },
    shape: 'frostWand', builder: 'catalyst',
  },
  {
    key: 'deathPrinceStaff', name: 'Prince of Death Caduceus', category: 'mage',
    summary: 'Ancient Death Rancor · Explosive Ghostflame · Tibia Call',
    dims: dimsWith({ drawnTip: 1.28, steelTip: 1.38, bladeTip: 1.84, gem: 1.00 }),
    pal: mkPalette([0.45, 0.88, 0.96], [0.85, 1.35, 1.45], [0.16, 0.34, 0.42], [1.25, 1.85, 2.05]),
    w: { speedMult: 1.00, dmgMult: 1.02, poiseMult: 1.14, spiritMult: 1.36, caster: { kind: 'staff', defaultSpell: 'starsOfRuin', speed: 20, range: 24, boltDmg: 27, boltPoise: 18, heavyDmg: 76, heavyPoise: 48, cleaveDmg: [80, 136], splash: 1.25, piercing: false, spiritBonus: 6, glyphs: '~*o+', color: [0.75, 1.45, 1.65], colorEnd: [0.22, 0.48, 0.62] } },
    shape: 'briar', builder: 'catalyst',
  },
  {
    key: 'bloodThornStaff', name: 'Briar Rose Thorn Staff', category: 'mage',
    summary: 'Briars of Sin · Bloodboon Rain · Swarm of Flies',
    dims: dimsWith({ drawnTip: 1.16, steelTip: 1.26, bladeTip: 1.72, gem: 0.90 }),
    pal: mkPalette([1.35, 0.16, 0.20], [1.95, 0.34, 0.32], [0.55, 0.04, 0.06], [2.35, 0.55, 0.42]),
    w: { speedMult: 1.05, dmgMult: 0.98, poiseMult: 1.10, spiritMult: 1.28, lifesteal: { ratio: 0.14, min: 3, max: 18, killBonus: 6 }, caster: { kind: 'staff', defaultSpell: 'bloodboon', speed: 20, range: 22, boltDmg: 26, boltPoise: 18, heavyDmg: 72, heavyPoise: 44, cleaveDmg: [76, 128], splash: 1.40, piercing: false, spiritBonus: 5, glyphs: "+*.'", color: [2.15, 0.32, 0.28], colorEnd: [0.65, 0.04, 0.08] } },
    shape: 'briar', builder: 'catalyst',
  },
  {
    key: 'frenziedSeal', name: 'Three Fingers Frenzied Seal', category: 'faith',
    summary: 'Frenzied Burst Snipe · Flame of Frenzy · Unendurable Chaos',
    dims: dimsWith({ drawnTip: 0.64, steelTip: 0.74, bladeTip: 1.20, gem: 0.24 }),
    pal: mkPalette([1.55, 0.85, 0.16], [2.25, 1.35, 0.35], [0.68, 0.28, 0.04], [2.65, 1.75, 0.52]),
    w: { speedMult: 1.14, dmgMult: 1.00, poiseMult: 1.18, spiritMult: 1.30, faithScaling: true, caster: { kind: 'seal', defaultSpell: 'ancientLightning', speed: 28, range: 25, boltDmg: 26, boltPoise: 20, heavyDmg: 74, heavyPoise: 52, cleaveDmg: [80, 134], splash: 1.20, piercing: true, spiritBonus: 5, glyphs: '!+*~', color: [2.35, 1.45, 0.32], colorEnd: [0.95, 0.35, 0.06] } },
    shape: 'seal', builder: 'catalyst',
  },
  {
    key: 'dragonCommunionSeal', name: 'Dragonfire Communion Seal', category: 'faith',
    summary: 'Dragonfire Sweep · Dragonclaw Slam · Dragonmaw Bite',
    dims: dimsWith({ drawnTip: 0.70, steelTip: 0.80, bladeTip: 1.26, gem: 0.24 }),
    pal: mkPalette([1.55, 0.32, 0.18], [2.25, 0.68, 0.32], [0.62, 0.08, 0.04], [2.55, 1.15, 0.42]),
    w: { speedMult: 1.04, dmgMult: 1.06, poiseMult: 1.24, spiritMult: 1.28, faithScaling: true, caster: { kind: 'seal', defaultSpell: 'dragonfire', speed: 20, range: 20, boltDmg: 30, boltPoise: 24, heavyDmg: 80, heavyPoise: 56, cleaveDmg: [84, 140], splash: 1.65, piercing: false, spiritBonus: 5, glyphs: '^#@*', color: [2.35, 0.72, 0.22], colorEnd: [0.85, 0.14, 0.06] } },
    shape: 'clawSeal', builder: 'catalyst',
  },

  // ---- Family 2: COLOSSAL & CURVED GREATSWORD LEGENDS (6) ----
  {
    key: 'blasphemous', name: "Blasphemous Taker's Blade", category: 'greatsword',
    summary: 'Heals on Hit · Taker Flame Fissure · Lava Ground Burn',
    dims: dimsWith({ forte: 0.22, drawnTip: 1.22, steelTip: 1.34, bladeTip: 1.84, gem: 0.18 }),
    pal: mkPalette([1.35, 0.24, 0.14], [1.95, 0.56, 0.24], [0.55, 0.08, 0.04], [2.45, 1.05, 0.32]),
    w: { speedMult: 0.84, dmgMult: 1.30, poiseMult: 1.48, lifesteal: { ratio: 0.16, min: 4, max: 24, killBonus: 12 }, wave: { damage: 38, poise: 34, speed: 19, range: 15, color: [2.25, 0.62, 0.18], glyph: '^', splash: 0.95 } },
    shape: { w: 0.064, notches: [[0.28, -1], [0.44, 1], [0.62, -1], [0.82, 1]], helix: true }, builder: 'blade',
  },
  {
    key: 'darkMoonGS', name: 'Dark Moon Greatsword', category: 'greatsword',
    summary: 'Frost Crystal Lattice · Moonlight Frost Wave · High Posture',
    dims: dimsWith({ forte: 0.22, drawnTip: 1.20, steelTip: 1.32, bladeTip: 1.80, gem: 0.18 }),
    pal: mkPalette([0.48, 1.15, 1.85], [0.85, 1.65, 2.35], [0.16, 0.48, 0.95], [1.45, 2.15, 2.75]),
    w: { speedMult: 0.86, dmgMult: 1.28, poiseMult: 1.44, wave: { damage: 40, poise: 36, speed: 21, range: 16, color: [0.65, 1.65, 2.65], glyph: ')', splash: 1.05 } },
    shape: { w: 0.062, ring: true, notches: [[0.34, -1], [0.54, 1], [0.76, -1]] }, builder: 'blade',
  },
  {
    key: 'malikethBlade', name: 'Destined Death Black Blade', category: 'greatsword',
    summary: 'Massive Black-Gold Slab · Spinning Death Rune Vortex',
    dims: dimsWith({ forte: 0.24, drawnTip: 1.28, steelTip: 1.40, bladeTip: 1.92, gem: 0.20 }),
    pal: mkPalette([0.38, 0.30, 0.38], [1.65, 0.44, 0.34], [0.35, 0.04, 0.06], [2.15, 0.88, 0.42]),
    w: { speedMult: 0.78, dmgMult: 1.36, poiseMult: 1.56, slamAoE: { radius: 3.4, damage: 48, poise: 42, kind: 'destinedDeath', color: [2.05, 0.35, 0.28] } },
    shape: { w: 0.072, helix: true, notches: [[0.40, -1], [0.72, 1]] }, builder: 'blade',
  },
  {
    key: 'starscourgeGS', name: 'Starscourge Gravity Blades', category: 'greatsword',
    summary: 'Dual Colossal Cleaves · Starcaller Gravity Cry Pull',
    dims: dimsWith({ forte: 0.22, drawnTip: 1.24, steelTip: 1.36, bladeTip: 1.86, gem: 0.18 }),
    pal: mkPalette([0.64, 0.56, 0.88], [1.35, 0.92, 1.75], [0.28, 0.12, 0.58], [1.85, 1.25, 2.45]),
    w: { speedMult: 0.80, dmgMult: 1.32, poiseMult: 1.52, offhandStrike: true, slamAoE: { radius: 3.8, damage: 44, poise: 44, kind: 'gravity', color: [1.45, 0.72, 2.45] } },
    shape: { w: 0.068, dual: true, dualLen: 1.05, curve: 0.04 }, builder: 'blade',
  },
  {
    key: 'godslayerGS', name: 'Godslayer Helix Greatsword', category: 'greatsword',
    summary: "Spiral Coiled Blade · Queen's Black Flame Sweep",
    dims: dimsWith({ forte: 0.22, drawnTip: 1.26, steelTip: 1.38, bladeTip: 1.88, gem: 0.18 }),
    pal: mkPalette([0.92, 0.88, 0.96], [1.45, 1.38, 1.55], [0.28, 0.22, 0.36], [1.95, 1.85, 2.15]),
    w: { speedMult: 0.88, dmgMult: 1.26, poiseMult: 1.42, wave: { damage: 36, poise: 32, speed: 20, range: 15, color: [1.85, 1.75, 2.15], glyph: '^', splash: 0.90 } },
    shape: { w: 0.056, helix: true }, builder: 'blade',
  },
  {
    key: 'bloodhoundFang', name: 'Bloodhound Curved Fang', category: 'greatsword',
    summary: "Serrated Curved Greatblade · Bloodhound's Finesse Leap",
    dims: dimsWith({ forte: 0.18, drawnTip: 1.12, steelTip: 1.24, bladeTip: 1.72, gem: 0.16 }),
    pal: mkPalette([0.82, 0.86, 0.94], [1.35, 0.42, 0.42], [0.45, 0.06, 0.08], [1.95, 0.65, 0.55]),
    w: { speedMult: 0.96, dmgMult: 1.20, poiseMult: 1.28, critMultBonus: 0.16, wave: { damage: 32, poise: 28, speed: 22, range: 14, color: [1.85, 0.38, 0.38], glyph: ')', splash: 0.82 } },
    shape: { w: 0.054, curve: 0.085, notches: [[0.30, -1], [0.46, -1], [0.64, -1]] }, builder: 'blade',
  },

  // ---- Family 3: KATANAS, TACHI & EASTERN BLADES (6) ----
  {
    key: 'riversOfBlood', name: 'Rivers of Blood Katana', category: 'katana',
    summary: 'Crimson Steel · Corpse Piler Rapid Bloodflame Waves',
    dims: dimsWith({ drawnTip: 1.06, steelTip: 1.16, bladeTip: 1.62 }),
    pal: mkPalette([1.35, 0.18, 0.22], [2.05, 0.36, 0.34], [0.58, 0.04, 0.06], [2.45, 0.62, 0.46]),
    w: { speedMult: 1.16, dmgMult: 1.02, poiseMult: 1.04, lifesteal: { ratio: 0.14, min: 3, max: 16, killBonus: 6 }, wave: { damage: 30, poise: 22, speed: 24, range: 14, color: [2.25, 0.26, 0.28], glyph: '/', splash: 0.72, lifesteal: 0.14 } },
    shape: { w: 0.036, curve: 0.055 }, builder: 'blade',
  },
  {
    key: 'handOfMalenia', name: 'Hand of Malenia Katana', category: 'katana',
    summary: 'Ultra-Long Valkyrie Blade · Waterfowl Whirlwind Flurry',
    dims: dimsWith({ drawnTip: 1.22, steelTip: 1.32, bladeTip: 1.82 }),
    pal: mkPalette([1.05, 0.88, 0.56], [1.45, 1.32, 0.96], [0.48, 0.32, 0.12], [2.15, 1.75, 0.88]),
    w: { speedMult: 1.18, dmgMult: 1.06, poiseMult: 1.08, wave: { damage: 28, poise: 24, speed: 25, range: 13, color: [2.05, 1.72, 0.85], glyph: '*', splash: 0.70 } },
    shape: { w: 0.034, curve: 0.048, ring: true }, builder: 'blade',
  },
  {
    key: 'serpentbone', name: 'Serpentbone Jade Katana', category: 'katana',
    summary: 'Venom Double-Slash Strikes · 4-Stack Deadly Poison',
    dims: dimsWith({ drawnTip: 1.04, steelTip: 1.14, bladeTip: 1.60 }),
    pal: mkPalette([0.36, 1.15, 0.44], [0.68, 1.65, 0.65], [0.08, 0.45, 0.14], [0.95, 2.15, 0.82]),
    w: { speedMult: 1.14, dmgMult: 0.98, poiseMult: 1.00, poison: { stacksPerHit: 2, maxStacks: 4, dur: 6.0, tickRate: 0.45, baseTick: 7, perStack: 4 } },
    shape: { w: 0.036, curve: 0.052, notches: [[0.36, -1], [0.58, 1]] }, builder: 'blade',
  },
  {
    key: 'dragonscaleBlade', name: 'Dragonscale Ice-Lightning Katana', category: 'katana',
    summary: 'Draconic Frost-Steel · Calls Blue Ice Lightning Strikes',
    dims: dimsWith({ drawnTip: 1.06, steelTip: 1.16, bladeTip: 1.62 }),
    pal: mkPalette([0.55, 1.15, 1.75], [0.95, 1.75, 2.35], [0.20, 0.48, 0.92], [1.45, 2.25, 2.75]),
    w: { speedMult: 1.10, dmgMult: 1.08, poiseMult: 1.12, wave: { damage: 32, poise: 26, speed: 24, range: 15, color: [0.75, 1.85, 2.65], glyph: '!', splash: 0.80 } },
    shape: { w: 0.038, curve: 0.045, ring: true }, builder: 'blade',
  },
  {
    key: 'meteoOre', name: 'Meteoric Ore Ichimonji', category: 'katana',
    summary: 'Heavy Iron Katana · Gravitas Pull-Down Shockwave',
    dims: dimsWith({ drawnTip: 1.08, steelTip: 1.18, bladeTip: 1.64 }),
    pal: mkPalette([0.56, 0.48, 0.78], [1.15, 0.82, 1.55], [0.24, 0.12, 0.48], [1.65, 1.15, 2.25]),
    w: { speedMult: 0.98, dmgMult: 1.16, poiseMult: 1.32, slamAoE: { radius: 3.1, damage: 40, poise: 38, kind: 'gravity', color: [1.35, 0.65, 2.35] } },
    shape: { w: 0.044, curve: 0.025 }, builder: 'blade',
  },
  {
    key: 'celestialDao', name: 'Celestial Sabre Dadao', category: 'katana',
    summary: 'Broad Ringed Eastern Dadao · Gale Whirlwind Arc',
    dims: dimsWith({ drawnTip: 1.04, steelTip: 1.15, bladeTip: 1.62 }),
    pal: mkPalette([0.92, 0.96, 1.06], [1.35, 1.25, 0.72], [0.35, 0.30, 0.14], [2.05, 1.75, 0.85]),
    w: { speedMult: 1.04, dmgMult: 1.14, poiseMult: 1.22, wave: { damage: 34, poise: 28, speed: 20, range: 14, color: [1.75, 1.55, 0.75], glyph: ')', splash: 0.82 } },
    shape: { w: 0.056, curve: 0.06, ring: true }, builder: 'blade',
  },

  // ---- Family 4: TWINBLADES, CLAWS & DUAL ARMS (6) ----
  {
    key: 'eleonoraPoleblade', name: "Eleonora's Crimson Twinblade", category: 'dual',
    summary: 'Corkscrew Double Poleblade · Bloodblade Vortex Dance',
    dims: dimsWith({ drawnTip: 1.06, steelTip: 1.16, bladeTip: 1.62 }),
    pal: mkPalette([1.35, 0.22, 0.24], [1.95, 0.46, 0.40], [0.52, 0.06, 0.08], [2.35, 0.72, 0.52]),
    w: { speedMult: 1.20, dmgMult: 0.96, poiseMult: 1.06, lifesteal: { ratio: 0.15, min: 3, max: 18, killBonus: 6 }, slamAoE: { radius: 2.8, damage: 34, poise: 28, kind: 'gravity', color: [2.15, 0.32, 0.34] } },
    builder: 'twinblade',
  },
  {
    key: 'godskinPeeler', name: 'Godskin Blackflame Peeler', category: 'dual',
    summary: 'Helical Double Spearblade · Spinning Black Flame Tornado',
    dims: dimsWith({ drawnTip: 1.08, steelTip: 1.18, bladeTip: 1.66 }),
    pal: mkPalette([0.96, 0.92, 1.04], [1.45, 1.38, 1.55], [0.28, 0.20, 0.36], [1.95, 1.85, 2.25]),
    w: { speedMult: 1.16, dmgMult: 1.00, poiseMult: 1.12, slamAoE: { radius: 3.1, damage: 40, poise: 34, kind: 'gravity', color: [1.85, 1.75, 2.25] } },
    builder: 'twinblade',
  },
  {
    key: 'euporiaTwin', name: 'Euporia Dawn Twinblade', category: 'dual',
    summary: 'Gilded Dual-Helix Lance · Radiant Holy Vortex Wave',
    dims: dimsWith({ drawnTip: 1.08, steelTip: 1.18, bladeTip: 1.66 }),
    pal: mkPalette([1.25, 0.98, 0.42], [1.75, 1.45, 0.65], [0.55, 0.38, 0.08], [2.45, 1.95, 0.85]),
    w: { speedMult: 1.15, dmgMult: 1.02, poiseMult: 1.12, wave: { damage: 34, poise: 28, speed: 22, range: 15, color: [2.25, 1.85, 0.65], glyph: '*', splash: 0.88 } },
    builder: 'twinblade',
  },
  {
    key: 'raptorTalons', name: 'Raptor Obsidian Claws', category: 'dagger',
    summary: '1.34x Speed · Twin Wrist Talons · +28% Critical Damage',
    dims: dimsWith({ forte: 0.14, drawnTip: 0.56, steelTip: 0.68, bladeTip: 1.14 }),
    pal: mkPalette([0.55, 0.52, 0.66], [1.15, 0.98, 1.35], [0.22, 0.14, 0.38], [1.65, 1.35, 2.05]),
    w: { speedMult: 1.34, dmgMult: 0.82, poiseMult: 0.92, offhandStrike: true, critMultBonus: 0.28, spiritMult: 1.25 },
    shape: { unblockable: false }, builder: 'clawFist',
  },
  {
    key: 'cypherPata', name: 'Cipher Pata Unblockable Fist', category: 'dagger',
    summary: 'Pure Golden Script Blades · Ignores Guard + Holy Explosion',
    dims: dimsWith({ forte: 0.14, drawnTip: 0.60, steelTip: 0.72, bladeTip: 1.18 }),
    pal: mkPalette([1.45, 1.12, 0.32], [2.25, 1.78, 0.52], [0.65, 0.42, 0.08], [2.65, 2.15, 0.78]),
    w: { speedMult: 1.28, dmgMult: 0.88, poiseMult: 1.08, offhandStrike: true, guardCrushBonus: 40, slamAoE: { radius: 2.6, damage: 34, poise: 32, kind: 'wrath', color: [2.25, 1.75, 0.45] } },
    shape: { unblockable: true }, builder: 'clawFist',
  },
  {
    key: 'ornamentalPair', name: 'Golden Ornamental Twin Blades', category: 'dual',
    summary: 'Paired Royal Knightswords · Holy Thrust Flurry & Wave',
    dims: dimsWith({ drawnTip: 0.92, steelTip: 1.02, bladeTip: 1.48 }),
    pal: mkPalette([1.15, 0.95, 0.48], [1.65, 1.38, 0.72], [0.45, 0.32, 0.08], [2.25, 1.85, 0.82]),
    w: { speedMult: 1.16, dmgMult: 0.96, poiseMult: 1.08, offhandStrike: true, wave: { damage: 28, poise: 24, speed: 23, range: 14, color: [2.15, 1.75, 0.58], glyph: '+', splash: 0.72 } },
    shape: { w: 0.036, dual: true, dualLen: 0.86 }, builder: 'blade',
  },

  // ---- Family 5: POLEARMS, GREATSPEARS & SCYTHES (6) ----
  {
    key: 'boltOfGransax', name: 'Bolt of Gransax Red-Lightning', category: 'spear',
    summary: 'Dragon-Gold Bolt Spire · Hurls Ancient Red Lightning Spear',
    dims: dimsWith({ forte: 0.88, gem: 0.86, drawnTip: 1.34, steelTip: 1.46, bladeTip: 2.02 }),
    pal: mkPalette([1.65, 0.36, 0.24], [2.35, 0.68, 0.36], [0.65, 0.08, 0.04], [2.65, 1.05, 0.45]),
    w: { speedMult: 0.96, dmgMult: 1.14, poiseMult: 1.24, thrustMult: 1.22, wave: { damage: 44, poise: 34, speed: 30, range: 20, color: [2.45, 0.42, 0.28], glyph: '!', splash: 0.88 } },
    shape: { kind: 'spear' }, builder: 'polearm',
  },
  {
    key: 'vykeWarSpear', name: "Vyke's Frenzied War Spear", category: 'spear',
    summary: 'Scorched War Pike · Frenzied Flame Plunge Explosion',
    dims: dimsWith({ forte: 0.86, gem: 0.84, drawnTip: 1.28, steelTip: 1.40, bladeTip: 1.94 }),
    pal: mkPalette([1.45, 0.72, 0.18], [2.15, 1.18, 0.32], [0.58, 0.22, 0.04], [2.55, 1.55, 0.48]),
    w: { speedMult: 0.95, dmgMult: 1.12, poiseMult: 1.22, slamAoE: { radius: 3.3, damage: 42, poise: 38, kind: 'earthshatter', color: [2.25, 1.15, 0.28] } },
    shape: { kind: 'spear' }, builder: 'polearm',
  },
  {
    key: 'mohgTrident', name: "Mohgwyn's Sacred Blood Trident", category: 'polearm',
    summary: 'Sacred Three-Pronged Fork · Bloodboon Ritual Vortex & Drain',
    dims: dimsWith({ forte: 0.88, gem: 0.88, drawnTip: 1.32, steelTip: 1.44, bladeTip: 1.98 }),
    pal: mkPalette([1.35, 0.16, 0.22], [1.95, 0.34, 0.36], [0.52, 0.04, 0.08], [2.45, 0.55, 0.45]),
    w: { speedMult: 0.90, dmgMult: 1.18, poiseMult: 1.30, lifesteal: { ratio: 0.16, min: 4, max: 22, killBonus: 8 }, slamAoE: { radius: 3.5, damage: 44, poise: 36, kind: 'gravity', color: [2.25, 0.24, 0.28] } },
    shape: { kind: 'trident' }, builder: 'polearm',
  },
  {
    key: 'wingedScythe', name: 'Silver Angel Winged Scythe', category: 'polearm',
    summary: "Feathered White Reaper · Angel's Wings Soaring Holy Cleave",
    dims: dimsWith({ forte: 0.84, gem: 0.84, drawnTip: 1.24, steelTip: 1.36, bladeTip: 1.90 }),
    pal: mkPalette([0.92, 0.94, 0.98], [1.45, 1.32, 0.88], [0.42, 0.34, 0.14], [2.15, 1.85, 0.95]),
    w: { speedMult: 0.98, dmgMult: 1.16, poiseMult: 1.18, critMultBonus: 0.20, wave: { damage: 34, poise: 28, speed: 21, range: 14, color: [2.15, 1.85, 0.88], glyph: ')', splash: 0.82 } },
    shape: { kind: 'scythe' }, builder: 'polearm',
  },
  {
    key: 'graveScythe', name: 'Phantom Halo Grave Scythe', category: 'polearm',
    summary: 'Heavy Iron Harvester · Spinning Phantom Slash Waves',
    dims: dimsWith({ forte: 0.86, gem: 0.86, drawnTip: 1.26, steelTip: 1.38, bladeTip: 1.92 }),
    pal: mkPalette([0.48, 0.62, 0.82], [0.85, 1.15, 1.55], [0.16, 0.28, 0.52], [1.35, 1.75, 2.25]),
    w: { speedMult: 0.94, dmgMult: 1.20, poiseMult: 1.24, wave: { damage: 36, poise: 30, speed: 20, range: 15, color: [0.85, 1.35, 2.05], glyph: '/', splash: 0.86 } },
    shape: { kind: 'scythe' }, builder: 'polearm',
  },
  {
    key: 'lorettaWarSickle', name: "Loretta's Royal Silver Sickle", category: 'polearm',
    summary: "Glintstone Halberd-Sickle · Loretta's Azure Arc Wave",
    dims: dimsWith({ forte: 0.88, gem: 0.88, drawnTip: 1.28, steelTip: 1.40, bladeTip: 1.96 }),
    pal: mkPalette([0.46, 0.98, 1.75], [0.85, 1.48, 2.25], [0.16, 0.38, 0.92], [1.35, 1.95, 2.65]),
    w: { speedMult: 0.96, dmgMult: 1.15, poiseMult: 1.22, wave: { damage: 35, poise: 28, speed: 22, range: 15, color: [0.68, 1.55, 2.45], glyph: ')', splash: 0.88 } },
    shape: { kind: 'greataxe' }, builder: 'heavy',
  },

  // ---- Family 6: COLOSSAL AXES, WARHAMMERS & FLAILS (6) ----
  {
    key: 'godfreyAxe', name: "Godfrey's Crowned Greataxe", category: 'greatsword',
    summary: 'Massive Lion War-Axe · Hoarah Loux Earthshaker Stomp',
    dims: dimsWith({ forte: 0.24, drawnTip: 1.24, steelTip: 1.36, bladeTip: 1.90 }),
    pal: mkPalette([0.85, 0.72, 0.44], [1.35, 1.12, 0.64], [0.45, 0.28, 0.08], [2.15, 1.65, 0.72]),
    w: { speedMult: 0.76, dmgMult: 1.42, poiseMult: 1.68, guardCrushBonus: 26, slamAoE: { radius: 4.0, damage: 52, poise: 50, kind: 'earthshatter', color: [2.05, 1.45, 0.45] } },
    shape: { kind: 'greataxe' }, builder: 'heavy',
  },
  {
    key: 'marikaHammer', name: "Marika's Golden Shatter Hammer", category: 'greatsword',
    summary: 'Fractured Gold Stone Maul · Gold Breaker Radiant Nova',
    dims: dimsWith({ forte: 0.24, drawnTip: 1.16, steelTip: 1.28, bladeTip: 1.80 }),
    pal: mkPalette([1.25, 0.96, 0.34], [1.95, 1.55, 0.55], [0.58, 0.36, 0.06], [2.55, 2.05, 0.75]),
    w: { speedMult: 0.82, dmgMult: 1.34, poiseMult: 1.58, guardCrushBonus: 28, slamAoE: { radius: 3.7, damage: 50, poise: 46, kind: 'wrath', color: [2.35, 1.85, 0.52] } },
    shape: { kind: 'hammer' }, builder: 'heavy',
  },
  {
    key: 'giantCrusher', name: 'Obsidian Giant-Crusher Maul', category: 'greatsword',
    summary: 'Monolithic Anvil Hammer · +75% Posture Guard Crush',
    dims: dimsWith({ forte: 0.26, drawnTip: 1.18, steelTip: 1.30, bladeTip: 1.84 }),
    pal: mkPalette([0.48, 0.46, 0.52], [0.95, 0.88, 0.86], [0.24, 0.18, 0.22], [1.65, 1.35, 1.25]),
    w: { speedMult: 0.72, dmgMult: 1.46, poiseMult: 1.75, guardCrushBonus: 36, slamAoE: { radius: 3.8, damage: 54, poise: 56, kind: 'earthshatter', color: [1.55, 1.35, 1.20] } },
    shape: { kind: 'hammer' }, builder: 'heavy',
  },
  {
    key: 'bastardStars', name: "Bastard's Nebula Star Flail", category: 'sword',
    summary: 'Orbiting Cosmic Planets · Nebula Detonation Cluster Wave',
    dims: dimsWith({ drawnTip: 1.04, steelTip: 1.16, bladeTip: 1.66 }),
    pal: mkPalette([0.85, 0.48, 1.75], [1.45, 0.85, 2.35], [0.32, 0.12, 0.72], [1.95, 1.25, 2.65]),
    w: { speedMult: 0.96, dmgMult: 1.10, poiseMult: 1.26, slamAoE: { radius: 3.3, damage: 42, poise: 36, kind: 'gravity', color: [1.55, 0.82, 2.55] } },
    shape: { kind: 'flail' }, builder: 'heavy',
  },
  {
    key: 'morningStar', name: 'Crimson Spiked Greatmace', category: 'greatsword',
    summary: 'Flanged Spiked Greatmace · Wild Strikes + Blood Drain',
    dims: dimsWith({ forte: 0.22, drawnTip: 1.10, steelTip: 1.22, bladeTip: 1.74 }),
    pal: mkPalette([1.15, 0.22, 0.22], [1.75, 0.48, 0.38], [0.48, 0.06, 0.08], [2.25, 0.75, 0.52]),
    w: { speedMult: 0.88, dmgMult: 1.26, poiseMult: 1.46, lifesteal: { ratio: 0.14, min: 3, max: 18, killBonus: 6 }, slamAoE: { radius: 3.0, damage: 40, poise: 38, kind: 'earthshatter', color: [1.95, 0.35, 0.32] } },
    shape: { kind: 'mace' }, builder: 'heavy',
  },
  {
    key: 'devourerScepter', name: 'Devourer Flame Scepter', category: 'greatsword',
    summary: 'Serpent-Maw Heavy Mace · Devourer Flame Lifesteal Nova',
    dims: dimsWith({ forte: 0.22, drawnTip: 1.16, steelTip: 1.28, bladeTip: 1.80 }),
    pal: mkPalette([1.35, 0.56, 0.18], [1.95, 0.96, 0.34], [0.52, 0.14, 0.04], [2.45, 1.35, 0.45]),
    w: { speedMult: 0.85, dmgMult: 1.28, poiseMult: 1.44, lifesteal: { ratio: 0.18, min: 4, max: 24, killBonus: 10 }, slamAoE: { radius: 3.4, damage: 46, poise: 40, kind: 'earthshatter', color: [2.25, 0.85, 0.25] } },
    shape: { kind: 'mace' }, builder: 'heavy',
  },

  // ---- Family 7: WHIPS, SHOTELS, CHAKRAMS & EXOTIC ARMS (6) ----
  {
    key: 'hoslowWhip', name: 'Hoslow Rose Petal Whip', category: 'sword',
    summary: 'Thorny Articulated Chain · Wide Sweeping Crimson Drain',
    dims: dimsWith({ drawnTip: 1.42, steelTip: 1.54, bladeTip: 2.08 }),
    pal: mkPalette([1.25, 0.20, 0.28], [1.85, 0.44, 0.48], [0.48, 0.05, 0.12], [2.25, 0.65, 0.65]),
    w: { speedMult: 1.06, dmgMult: 0.96, poiseMult: 1.02, reachAdd: 0.45, lifesteal: { ratio: 0.14, min: 3, max: 16, killBonus: 5 }, wave: { damage: 28, poise: 22, speed: 24, range: 15, color: [2.05, 0.32, 0.42], glyph: '~', splash: 0.72 } },
    shape: { kind: 'whip' }, builder: 'exotic',
  },
  {
    key: 'urumiWhip', name: 'Urumi Silver Ribbon-Whip', category: 'sword',
    summary: 'Flexible Razor Ribbon · Charged Snap Tempest Crack',
    dims: dimsWith({ drawnTip: 1.46, steelTip: 1.58, bladeTip: 2.12 }),
    pal: mkPalette([0.85, 1.15, 1.55], [1.25, 1.65, 2.05], [0.28, 0.48, 0.85], [1.75, 2.15, 2.55]),
    w: { speedMult: 1.14, dmgMult: 0.94, poiseMult: 1.00, reachAdd: 0.48, wave: { damage: 30, poise: 24, speed: 26, range: 16, color: [1.35, 1.85, 2.45], glyph: '-', splash: 0.68 } },
    shape: { kind: 'whip' }, builder: 'exotic',
  },
  {
    key: 'eclipseShotel', name: 'Eclipse Deathflame Shotel', category: 'sword',
    summary: 'Hooked Solar Sickle · Guard Bypass & Deathflame Wave',
    dims: dimsWith({ drawnTip: 0.96, steelTip: 1.08, bladeTip: 1.54 }),
    pal: mkPalette([1.25, 0.96, 0.36], [1.85, 1.45, 0.56], [0.42, 0.28, 0.08], [2.35, 1.85, 0.72]),
    w: { speedMult: 1.12, dmgMult: 1.02, poiseMult: 1.06, guardCrushBonus: 24, wave: { damage: 32, poise: 26, speed: 21, range: 14, color: [2.15, 1.65, 0.55], glyph: 'C', splash: 0.78 } },
    shape: { kind: 'shotel' }, builder: 'exotic',
  },
  {
    key: 'cipherChakram', name: 'Radiant Moon-Ring Chakram', category: 'dual',
    summary: 'Thrown Halo Disc · Spinning Returning Orbit Slice',
    dims: dimsWith({ drawnTip: 0.78, steelTip: 0.90, bladeTip: 1.38 }),
    pal: mkPalette([1.35, 1.15, 0.48], [1.95, 1.68, 0.72], [0.48, 0.36, 0.10], [2.45, 2.15, 0.92]),
    w: { speedMult: 1.22, dmgMult: 0.92, poiseMult: 0.98, wave: { damage: 30, poise: 22, speed: 24, range: 17, color: [2.25, 1.85, 0.62], glyph: 'O', splash: 0.85 } },
    shape: { kind: 'chakram' }, builder: 'exotic',
  },
  {
    key: 'mantisBlade', name: 'Extending Mantis Hookblade', category: 'sword',
    summary: 'Hinged Heavy Curved Blade · Snap Lunging Hook Rend',
    dims: dimsWith({ drawnTip: 1.00, steelTip: 1.12, bladeTip: 1.58 }),
    pal: mkPalette([0.52, 0.88, 0.64], [0.88, 1.35, 0.96], [0.16, 0.38, 0.22], [1.25, 1.85, 1.35]),
    w: { speedMult: 1.12, dmgMult: 1.04, poiseMult: 1.12, critMultBonus: 0.20, wave: { damage: 28, poise: 24, speed: 22, range: 14, color: [0.85, 1.65, 1.15], glyph: '/', splash: 0.70 } },
    shape: { w: 0.046, curve: 0.09, notches: [[0.36, -1], [0.62, -1]] }, builder: 'blade',
  },
  {
    key: 'cipherRapier', name: 'Frozen Needle Ice Rapier', category: 'spear',
    summary: 'Slender Frost Estoc · Rapid Piercing Frost Needle Barrage',
    dims: dimsWith({ forte: 0.16, drawnTip: 1.08, steelTip: 1.20, bladeTip: 1.70 }),
    pal: mkPalette([0.65, 1.35, 1.95], [1.05, 1.85, 2.45], [0.24, 0.58, 1.05], [1.55, 2.25, 2.85]),
    w: { speedMult: 1.24, dmgMult: 0.94, poiseMult: 1.04, thrustMult: 1.24, wave: { damage: 30, poise: 22, speed: 27, range: 16, color: [0.95, 1.95, 2.75], glyph: '-', splash: 0.62 } },
    shape: { w: 0.022, ring: true, swept: false }, builder: 'blade',
  },

  // ---- Family 8: BOWS, GREATBOWS & CROSSBOWS (6) ----
  {
    key: 'lionGreatbow', name: 'Radahn Lion Gravity Greatbow', category: 'bow',
    summary: "Radahn's Rain · Falling Gravity Arrow Storm from Sky",
    dims: dimsWith({ drawnTip: 0.88, steelTip: 0.98, bladeTip: 1.48 }),
    pal: mkPalette([1.15, 0.68, 1.65], [1.75, 1.05, 2.25], [0.42, 0.16, 0.72], [2.25, 1.45, 2.65]),
    w: { speedMult: 0.88, dmgMult: 1.18, poiseMult: 1.32, spiritMult: 1.28, caster: { kind: 'bow', defaultSpell: 'lorettaBow', boltDmg: 36, boltPoise: 28, heavyDmg: 58, heavyPoise: 46, cleaveDmg: [62, 118], speed: 34, range: 32, splash: 1.05, piercing: true, spiritBonus: 5, glyphs: '=>*O', color: [1.55, 0.95, 2.55], colorEnd: [0.42, 0.18, 1.15] } },
    shape: { kind: 'bow' }, builder: 'ranged',
  },
  {
    key: 'erdtreeBow', name: 'Erdtree Golden Sunbow', category: 'bow',
    summary: 'Radiant Gold Greatarrows · Piercing Holy Sunbeam Shot',
    dims: dimsWith({ drawnTip: 0.84, steelTip: 0.94, bladeTip: 1.44 }),
    pal: mkPalette([1.35, 1.08, 0.36], [2.05, 1.65, 0.58], [0.55, 0.38, 0.08], [2.55, 2.15, 0.82]),
    w: { speedMult: 1.08, dmgMult: 1.02, poiseMult: 1.06, faithScaling: true, spiritMult: 1.30, caster: { kind: 'bow', defaultSpell: 'lightningSpear', boltDmg: 28, boltPoise: 22, heavyDmg: 46, heavyPoise: 34, cleaveDmg: [48, 96], speed: 34, range: 30, splash: 0.75, piercing: true, spiritBonus: 4, glyphs: '>-+*', color: [2.25, 1.85, 0.55], colorEnd: [0.95, 0.55, 0.12] } },
    shape: { kind: 'bow' }, builder: 'ranged',
  },
  {
    key: 'serpentBow', name: 'Viper Fanged Serpent Bow', category: 'bow',
    summary: 'Rapid Venom-Tipped Arrows · Applies 3-Stack Toxic DoT',
    dims: dimsWith({ drawnTip: 0.82, steelTip: 0.92, bladeTip: 1.42 }),
    pal: mkPalette([0.36, 1.35, 0.48], [0.75, 1.85, 0.72], [0.10, 0.48, 0.14], [1.15, 2.35, 0.88]),
    w: { speedMult: 1.18, dmgMult: 0.92, poiseMult: 0.96, poison: { stacksPerHit: 1, maxStacks: 3, dur: 5.5, tickRate: 0.5, baseTick: 6, perStack: 4 }, caster: { kind: 'bow', boltDmg: 22, boltPoise: 14, heavyDmg: 38, heavyPoise: 26, cleaveDmg: [40, 82], speed: 32, range: 28, splash: 0.55, piercing: false, spiritBonus: 4, glyphs: '>~*+', color: [0.55, 2.05, 0.65], colorEnd: [0.12, 0.65, 0.18] } },
    shape: { kind: 'bow' }, builder: 'ranged',
  },
  {
    key: 'pulleyCrossbow', name: 'Mechanized Repeating Crossbow', category: 'bow',
    summary: 'Rapid 3-Bolt Repeater Fan · Supersonic Brass Quarrels',
    dims: dimsWith({ drawnTip: 0.68, steelTip: 0.78, bladeTip: 1.28 }),
    pal: mkPalette([0.98, 0.78, 0.42], [1.45, 1.18, 0.68], [0.38, 0.24, 0.08], [2.15, 1.65, 0.82]),
    w: { speedMult: 1.20, dmgMult: 0.90, poiseMult: 1.00, caster: { kind: 'bow', boltDmg: 20, boltPoise: 14, heavyDmg: 38, heavyPoise: 28, cleaveDmg: [42, 86], speed: 36, range: 26, splash: 0.45, piercing: true, spiritBonus: 4, glyphs: '-=>*', color: [1.95, 1.55, 0.65], colorEnd: [0.75, 0.45, 0.16] } },
    shape: { kind: 'crossbow' }, builder: 'ranged',
  },
  {
    key: 'fullMoonCrossbow', name: 'Lunar Glintstone Crossbow', category: 'bow',
    summary: 'Carian Arbalest · Explosive Sapphire Meteor Quarrels',
    dims: dimsWith({ drawnTip: 0.70, steelTip: 0.80, bladeTip: 1.30 }),
    pal: mkPalette([0.48, 1.15, 1.95], [0.88, 1.65, 2.45], [0.18, 0.48, 1.05], [1.35, 2.05, 2.75]),
    w: { speedMult: 1.08, dmgMult: 1.02, poiseMult: 1.14, caster: { kind: 'bow', defaultSpell: 'glintstoneComet', boltDmg: 26, boltPoise: 20, heavyDmg: 48, heavyPoise: 36, cleaveDmg: [50, 98], speed: 32, range: 28, splash: 1.10, piercing: true, spiritBonus: 5, glyphs: 'o*=>', color: [0.68, 1.65, 2.65], colorEnd: [0.20, 0.55, 1.35] } },
    shape: { kind: 'crossbow' }, builder: 'ranged',
  },
  {
    key: 'harpBow', name: 'Singing Bardic Sonic Bow', category: 'bow',
    summary: 'Harmonic Lyre Strings · Piercing Sonic Shockwave Notes',
    dims: dimsWith({ drawnTip: 0.80, steelTip: 0.90, bladeTip: 1.40 }),
    pal: mkPalette([0.92, 1.45, 1.25], [1.35, 1.95, 1.75], [0.28, 0.65, 0.55], [1.85, 2.45, 2.15]),
    w: { speedMult: 1.16, dmgMult: 0.95, poiseMult: 1.02, spiritMult: 1.40, caster: { kind: 'bow', boltDmg: 24, boltPoise: 18, heavyDmg: 42, heavyPoise: 32, cleaveDmg: [44, 88], speed: 30, range: 28, splash: 0.95, piercing: true, spiritBonus: 6, glyphs: '~o*+', color: [1.15, 2.15, 1.75], colorEnd: [0.32, 0.85, 0.65] } },
    shape: { kind: 'bow' }, builder: 'ranged',
  },
];

function buildEntryMesh(ctx, e) {
  if (e.builder === 'catalyst') return buildCatalyst(ctx, e.dims, e);
  if (e.builder === 'twinblade') return buildTwinbladeWeapon(ctx, e.dims, e);
  if (e.builder === 'clawFist') return buildClawFistWeapon(ctx, e.dims, e.shape);
  if (e.builder === 'heavy') return buildHeavyWeapon(ctx, e.dims, e.shape);
  if (e.builder === 'polearm') return buildPolearmScytheWeapon(ctx, e.dims, e.shape);
  if (e.builder === 'exotic') return buildExoticWeapon(ctx, e.dims, e.shape);
  if (e.builder === 'ranged') return buildBowCrossbow(ctx, e.dims, e.shape);
  return buildBladeWeapon(ctx, e.dims, e.shape ?? {});
}

export const GRAND_WEAPONS = Object.freeze(
  Object.fromEntries(
    ENTRIES.map((e) => [
      e.key,
      Object.freeze({
        ...e.w,
        category: e.category,
        style: e.key, // every single weapon maps to its own unique WEAPON_MOVESETS[key] entry!
        summary: e.summary,
        trailColor: e.pal.trailPal.core,
        trailPal: e.pal.trailPal,
        palette: e.pal,
      }),
    ]),
  ),
);

export const GRAND_WEAPON_ITEMS = Object.freeze(
  ENTRIES.map((e) => ({
    id: `grand.${e.key}`,
    slot: 'weapon',
    name: e.name,
    set: 'Grand Arsenal',
    summary: e.summary,
    unlockHint: '',
    dims: e.dims,
    weapon: GRAND_WEAPONS[e.key],
    build: (ctx) => buildEntryMesh(ctx, e),
  })),
);

export const GRAND_WEAPON_PARAM = Object.freeze(
  Object.fromEntries(ENTRIES.map((e) => [e.key.toLowerCase(), `grand.${e.key}`])),
);
