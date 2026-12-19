import * as THREE from 'three';
import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import {
  boxGeometry, kiteGeometry, mergeGeometries, sub, foldLines, tatterStrip, ribbonCrease,
  ring, place, limb,
} from '../heroGeo.js';

// Playable Relic Weapons (`arsenal.ashJian`, `arsenal.bloodSaber`, `arsenal.moonKatana`, `arsenal.sacredSeal`):
// Uses player rig materials (`M.armor`, `M.bevel`, `M.trim`, `M.shirt`, `M.facing`, `M.flask`, `M.gem`)
// so equipping them on the Hero NEVER invokes boss `toDragonLook` material overrides.

function slab(w0, w1, th, z0, len) {
  const g = boxGeometry(w0, th, len, 0, 0, z0 + len / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getZ(i) - z0) / len;
    p.setX(i, p.getX(i) * (1 + (w1 / w0 - 1) * t));
  }
  g.computeVertexNormals();
  return g;
}

function buildCordGrip(z0, z1, r = 0.0155, n = 7) {
  const len = Math.max(0.08, z1 - z0);
  const bands = [];
  for (let k = 0; k < n; k++) {
    bands.push(sub(limbGeometry({
      length: len / n + 0.002, r0: r, r1: r + 0.0005, radial: 6, rings: 1,
    }).translate(0, 0, z0 + (k * len) / n), k & 1));
  }
  return mergeGeometries(bands);
}

/** Playable Ashen Jian: slender honed double-edge jian, bronze swallow wings, corded grip, flowing tassel. */
function buildRelicJian({ sword, M, mesh, joint }) {
  const D = { gripBack: 0.12, guard: 0.07, base: 0.085, tip: 1.24, width: 0.036, tipW: 0.58 };
  const L = D.tip - D.base, body = L * 0.91, w = D.width;
  const blade = mergeGeometries([
    sub(slab(w, w * D.tipW, 0.011, D.base, body), 0),
    sub(slab(w * D.tipW, 0.002, 0.009, D.base + body, L - body), 1),
  ]);
  mesh(sword, blade, M.armor);

  // Bright honed edges + fuller spine rib + inlaid forte bands
  const bevels = [boxGeometry(0.006, 0.015, body * 0.96, 0, 0, D.base + body * 0.48)];
  for (const s of [-1, 1]) {
    const e = slab(0.005, 0.004, 0.012, D.base + 0.02, body - 0.02);
    const p = e.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getZ(i) - D.base) / body;
      p.setX(i, p.getX(i) + s * (w / 2) * (1 + (D.tipW - 1) * t));
    }
    bevels.push(e);
  }
  mesh(sword, mergeGeometries(bevels), M.bevel);
  mesh(sword, buildCordGrip(-D.gripBack, D.guard - 0.015, 0.0155, 7), M.shirt);

  // Swallow-wing bronze guard + collar + ring pommel
  const gz = D.guard;
  const bronze = [
    ellipsoidGeometry(0.03, 0.02, 0.022, { widthSegs: 10, heightSegs: 6 }).translate(0, 0, gz),
    ring(0.018, 0.018, 0.007, 8).rotateX(Math.PI / 2).translate(0, 0, gz - 0.014),
    ring(0.03, 0.03, 0.008, 12).rotateY(Math.PI / 2).translate(0, 0, -D.gripBack - 0.03),
  ];
  for (const s of [-1, 1]) {
    bronze.push(boxGeometry(0.075, 0.018, 0.022, s * 0.05, 0, gz + 0.012, 0, -s * 0.38, 0));
    bronze.push(boxGeometry(0.03, 0.02, 0.02, s * 0.088, 0, gz + 0.036, 0, -s * 0.9, 0));
  }
  mesh(sword, mergeGeometries(bronze), M.trim);

  const gem = joint(sword, 0, 0, gz + 0.012);
  mesh(gem, sub(ellipsoidGeometry(0.012, 0.012, 0.012, { widthSegs: 6, heightSegs: 4 }), 0), M.gem);

  // Flowing pommel tassel on spring
  const base = joint(sword, 0, 0, -D.gripBack - 0.056);
  const s0 = joint(base);
  mesh(s0, sub(limb({ length: 0.10, r0: 0.004, r1: 0.004, radial: 4, rings: 1, capSegs: 1 }), 1), M.facing);
  const s1 = joint(s0, 0, -0.10, 0);
  mesh(s1, foldLines(tatterStrip(0.32, 0.042, { fork: true, curl: 0.1, seed: 419 }), ribbonCrease(0.042, 0.3)), M.facing);
  return { gem, streamers: [{ segs: [s0, s1], len: [0.10, 0.32], out: 0.05, lag: 0.9, max: 2.6 }] };
}

/** Playable Blade of Red Light: ribbed emitter hilt, plasma core, crimson light blade & side quillons. */
function buildRelicBloodSaber({ sword, M, mesh, joint }) {
  const S = { gripBack: 0.14, guard: 0.14, tip: 1.22, quillon: 0.16, r: 0.017 };
  mesh(sword, buildCordGrip(-S.gripBack + 0.025, S.guard - 0.05, 0.0165, 6), M.shirt);

  const hiltParts = [
    sub(limbGeometry({ length: 0.032, r0: 0.021, r1: 0.02, radial: 8, rings: 1 }).translate(0, 0, -S.gripBack), 0),
    sub(limbGeometry({ length: 0.04, r0: 0.022, r1: 0.022, radial: 8, rings: 1 }).translate(0, 0, S.guard - 0.05), 0),
    sub(limbGeometry({ length: 0.014, r0: 0.027, r1: 0.025, radial: 8, rings: 1 }).translate(0, 0, S.guard - 0.014), 1),
    place(boxGeometry(0.014, 0.032, 0.052), 0, 0.022, S.guard - 0.06),
  ];
  for (const s of [-1, 1]) {
    hiltParts.push(place(boxGeometry(0.042, 0.024, 0.034), s * 0.024, 0, S.guard + 0.008));
  }
  mesh(sword, mergeGeometries(hiltParts), M.trim);

  const bladeLen = S.tip - S.guard;
  const mainPlasma = limbGeometry({ length: bladeLen, r0: S.r * 1.15, r1: S.r * 0.55, radial: 6, rings: 8 }).translate(0, 0, S.guard);
  const qL = limbGeometry({ length: S.quillon, r0: S.r * 0.9, r1: S.r * 0.45, radial: 5, rings: 3 }).rotateY(-Math.PI / 2).translate(-0.022, 0, S.guard + 0.01);
  const qR = limbGeometry({ length: S.quillon, r0: S.r * 0.9, r1: S.r * 0.45, radial: 5, rings: 3 }).rotateY(Math.PI / 2).translate(0.022, 0, S.guard + 0.01);
  mesh(sword, mergeGeometries([sub(mainPlasma, 0), sub(qL, 1), sub(qR, 1)]), M.flask);

  // Hot white plasma core spine down the beam
  const core = boxGeometry(0.007, 0.007, bladeLen * 0.94, 0, 0, S.guard + bladeLen * 0.48);
  mesh(sword, sub(core, 0), M.bevel);

  const gem = joint(sword, 0, 0, S.guard + 0.012);
  mesh(gem, sub(ellipsoidGeometry(0.014, 0.014, 0.014, { widthSegs: 8, heightSegs: 4 }), 0), M.gem);
  return { gem };
}

/** Playable Sleeping Blade: moonlit iai katana with etched tsuba, fuller groove, and pale hilt wrap. */
function buildRelicMoonKatana({ sword, M, mesh, joint }) {
  const guardZ = 0.055, tipZ = 1.18, len = tipZ - guardZ;
  const body = [];
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const z0 = guardZ + t0 * len, dz = len / segs;
    const w = 0.036 * (1 - 0.52 * Math.pow(t1, 1.35));
    const yOff = Math.pow(t0, 1.65) * 0.044;
    body.push(place(boxGeometry(w, 0.009, dz + 0.004), 0, yOff, z0 + dz * 0.5, -0.04 * t0, 0, 0));
  }
  const tip = kiteGeometry(0.018, 0.007, 0.14, { zNeg: 0.25 });
  tip.rotateY(Math.PI / 2);
  body.push(place(tip, 0, 0.044, tipZ - 0.04, -0.05, 0, 0));
  mesh(sword, mergeGeometries(body.map((g, i) => sub(g, i & 1))), M.armor);

  // Moonlit honed cutting edge & fuller line
  mesh(sword, sub(boxGeometry(0.006, 0.011, len * 0.88, 0.015, 0.016, guardZ + len * 0.46, -0.035, 0, 0), 0), M.bevel);

  // Lacquered tsuba disc + collar + pommel cap
  const trim = mergeGeometries([
    sub(ellipsoidGeometry(0.042, 0.042, 0.009, { widthSegs: 14, heightSegs: 4 }).translate(0, 0, guardZ), 0),
    sub(ring(0.022, 0.022, 0.012, 10).rotateX(Math.PI / 2).translate(0, 0, guardZ - 0.015), 1),
    sub(ellipsoidGeometry(0.02, 0.02, 0.014, { widthSegs: 8, heightSegs: 4 }).translate(0, 0, -0.155), 1),
  ]);
  mesh(sword, trim, M.trim);
  mesh(sword, buildCordGrip(-0.145, guardZ - 0.016, 0.015, 8), M.shirt);

  const gem = joint(sword, 0, 0, guardZ + 0.008);
  mesh(gem, sub(ellipsoidGeometry(0.012, 0.012, 0.012, { widthSegs: 6, heightSegs: 4 }), 0), M.gem);
  return { gem };
}

/** Playable Golden Order Seal: concentric golden sigil halo on fist + orbiting Faith chime in offhand. */
function buildRelicSacredSeal({ sword, arms, M, mesh, joint }) {
  // Wrist talisman cradle & braided gold grip
  mesh(sword, buildCordGrip(-0.08, 0.06, 0.014, 5), M.shirt);
  const cradle = mergeGeometries([
    sub(ring(0.032, 0.032, 0.012, 12).rotateX(Math.PI / 2).translate(0, 0, 0.06), 0),
    sub(place(boxGeometry(0.024, 0.014, 0.24), 0, 0, 0.16), 1),
  ]);
  mesh(sword, cradle, M.trim);

  // Floating Golden Order concentric seal lattice ahead of fist
  const haloParts = [
    sub(ring(0.14, 0.14, 0.012, 18).translate(0, 0, 0.34), 0),
    sub(ring(0.092, 0.092, 0.01, 14).rotateX(0.35).translate(0, 0, 0.34), 1),
    sub(place(boxGeometry(0.014, 0.28, 0.012), 0, 0, 0.34), 0),
    sub(place(boxGeometry(0.28, 0.014, 0.012), 0, 0, 0.34), 1),
  ];
  mesh(sword, mergeGeometries(haloParts), M.bevel);

  const gem = joint(sword, 0, 0, 0.34);
  mesh(gem, mergeGeometries([
    sub(ellipsoidGeometry(0.036, 0.036, 0.036, { widthSegs: 10, heightSegs: 6 }), 0),
    sub(ring(0.056, 0.056, 0.008, 12), 1),
  ]), M.flask);

  // Orbiting offhand Faith Prayer Ring above left forearm
  if (arms?.L?.wrist) {
    const chime = joint(arms.L.wrist, 0.08, -0.02, 0.12);
    mesh(chime, sub(ring(0.062, 0.062, 0.01, 12), 0), M.trim);
    mesh(chime, sub(ellipsoidGeometry(0.024, 0.034, 0.024, { widthSegs: 8, heightSegs: 5 }), 1), M.gem);
  }
  return { gem };
}

export const RELIC_WEAPONS = Object.freeze({
  'arsenal.ashJian': {
    id: 'arsenal.ashJian',
    param: 'ashjian',
    slot: 'weapon',
    name: 'Ashen Jian',
    category: 'katana',
    unlockHint: 'Playable Relic · Ashen Wind Blade',
    summary: 'Graceful Jian · Wind Vacuum Slash on Heavy',
    dims: { gripBack: 0.12, guard: 0.07, bladeBase: 0.085, gem: 0.082, tip: 1.24, drawnTip: 1.24, width: 0.036 },
    weapon: {
      category: 'katana',
      style: 'jian',
      dmgMult: 1.12,
      poiseMult: 0.98,
      speedMult: 1.08,
      reachAdd: 0.20,
      critMult: 1.28,
      wave: { damage: 26, poise: 20, speed: 18, range: 13, color: [0.95, 1.05, 1.35], glyph: '/', splash: 0.55 },
      trailColor: [0.95, 1.25, 1.65],
      palette: {
        flamePal: { cool: [0.45, 0.55, 0.78], body: [0.95, 1.15, 1.55], hot: [1.75, 2.05, 2.45], alpha: [0.52, 0.85] },
        trailPal: { core: [1.75, 2.05, 2.55], veil: [0.75, 0.95, 1.45], end: [0.22, 0.34, 0.72] },
      },
    },
    build: buildRelicJian,
  },
  'arsenal.bloodSaber': {
    id: 'arsenal.bloodSaber',
    param: 'redsaber',
    slot: 'weapon',
    name: 'Blade of Red Light',
    category: 'sword',
    unlockHint: 'Playable Relic · Starless Crimson Edge',
    summary: '14% Lifesteal · Crimson Rift Wave on Heavy',
    dims: { gripBack: 0.14, guard: 0.14, bladeBase: 0.15, gem: 0.152, tip: 1.22, drawnTip: 1.22, width: 0.034 },
    weapon: {
      category: 'sword',
      style: 'bloodSaber',
      dmgMult: 1.22,
      poiseMult: 1.15,
      speedMult: 1.04,
      reachAdd: 0.25,
      critMult: 1.15,
      lifesteal: { ratio: 0.14, min: 2, max: 24, killBonus: 6 },
      wave: { damage: 30, poise: 26, speed: 19, range: 14, color: [1.75, 0.22, 0.28], glyph: '=', splash: 0.7, lifesteal: 0.14 },
      trailColor: [1.85, 0.28, 0.34],
      palette: {
        flamePal: { cool: [0.68, 0.06, 0.08], body: [1.75, 0.24, 0.22], hot: [2.45, 0.78, 0.52], alpha: [0.62, 0.94] },
        trailPal: { core: [2.35, 0.38, 0.38], veil: [1.35, 0.14, 0.18], end: [0.48, 0.04, 0.06] },
      },
    },
    build: buildRelicBloodSaber,
  },
  'arsenal.moonKatana': {
    id: 'arsenal.moonKatana',
    param: 'moonblade',
    slot: 'weapon',
    name: 'Sleeping Blade',
    category: 'katana',
    unlockHint: 'Playable Relic · Pale Crescent Sheath Blade',
    summary: 'High Crit & Poise · Transient Moon Wave on Heavy',
    dims: { gripBack: 0.14, guard: 0.055, bladeBase: 0.06, gem: 0.063, tip: 1.18, drawnTip: 1.18, width: 0.036 },
    weapon: {
      category: 'katana',
      style: 'moonKatana',
      dmgMult: 1.16,
      poiseMult: 1.18,
      speedMult: 1.08,
      reachAdd: 0.22,
      critMult: 1.32,
      wave: { damage: 32, poise: 30, speed: 20, range: 14.5, color: [0.45, 1.15, 1.85], glyph: ')', splash: 0.75 },
      trailColor: [0.55, 1.45, 2.35],
      palette: {
        flamePal: { cool: [0.18, 0.52, 1.25], body: [0.55, 1.28, 2.25], hot: [1.35, 1.95, 2.65], alpha: [0.60, 0.92] },
        trailPal: { core: [0.95, 1.85, 2.85], veil: [0.38, 0.92, 2.05], end: [0.12, 0.24, 0.85] },
      },
    },
    build: buildRelicMoonKatana,
  },
  'arsenal.sacredSeal': {
    id: 'arsenal.sacredSeal',
    param: 'seal',
    slot: 'weapon',
    name: 'Sovereign Chime Seal',
    category: 'faith',
    unlockHint: 'Faith Relic · Tempest Bolt & Radiant Burst',
    summary: 'Calls Tempest Bolts · Radiant Burst Nova on Heavy',
    dims: { gripBack: 0.08, guard: 0.06, bladeBase: 0.12, gem: 0.34, tip: 0.56, drawnTip: 0.62, width: 0.05 },
    weapon: {
      category: 'faith',
      style: 'faith',
      dmgMult: 1.06,
      poiseMult: 1.12,
      speedMult: 1.06,
      reachAdd: 0.05,
      critMult: 1.12,
      faithScaling: true,
      bolt: { speed: 25, range: 17, damage: 30, poise: 24, splash: 0.35, color: [1.95, 1.55, 0.42], glyph: '!' },
      slamAoE: { radius: 3.4, damage: 46, poise: 40, kind: 'golden-wrath', color: [2.0, 1.55, 0.38] },
      trailColor: [2.15, 1.65, 0.45],
      palette: {
        flamePal: { cool: [0.85, 0.55, 0.08], body: [1.85, 1.38, 0.32], hot: [2.55, 2.15, 0.85], alpha: [0.62, 0.94] },
        trailPal: { core: [2.35, 1.85, 0.52], veil: [1.45, 0.98, 0.22], end: [0.55, 0.32, 0.04] },
      },
    },
    build: buildRelicSacredSeal,
  },
});

export const RELIC_ITEMS = Object.freeze(Object.values(RELIC_WEAPONS));
export const RELIC_PARAM = Object.freeze(
  Object.fromEntries(RELIC_ITEMS.map((entry) => [entry.param, entry.id]))
);
