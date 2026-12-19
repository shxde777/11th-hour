import * as THREE from 'three';
import { createSurfaceGlyphMaterial, FLAG } from '../../../render/materials.js';
import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import { markCaster } from '../../../render/pipeline.js';
import { batchRigid } from '../../../render/rigidBatch.js';
import {
  boxGeometry, kiteGeometry, ring, spike, place, limb, shellGeometry, gridGeometry,
  mergeGeometries, sub as cleanPart, tatterStrip,
} from '../../player/heroGeo.js';

// Original sculpted 3D ASCII Skeleton Rig (`STYLE.md` house art path FLAG.ART).
// Distinct skeletal anatomy (skull with hollow dark eye sockets & jawbone, exposed spinal vertebrae,
// open arched ribcage, flared pelvis, paired lower limb bones,
// grave-cloth tatters, and notched rusted bone-cleaver + optional cracked iron buckler) — never reusing
// boss outfits or coats.

export const SKELETON_SCALE = 1.08;

export const SKEL_DIM = Object.freeze({
  pelvisY: 0.94,
  spineH: 0.24,
  chestH: 0.25,
  neckH: 0.08,
  shoulderY: 0.21,
  shoulderX: 0.165,
  hipX: 0.095,
  upperArm: 0.30,
  foreArm: 0.29,
  thigh: 0.43,
  shin: 0.43,
});

// Keep indexed glyph geometry intact through merging and rigid batching.
function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (geo && !geo.attributes.aPart) cleanPart(geo, 0);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function createSkeletonMaterials(U) {
  const make = (name, opts) => {
    const m = createSurfaceGlyphMaterial(U, {
      flag: FLAG.ART,
      wyrm: { key: [-0.5, 0.9, 1.0], envSat: 0.22, ...opts.wyrm },
      seed: opts.seed,
      glowMask: 1,
      inkGlow: opts.inkGlow ?? 0,
      ink: opts.ink,
      emissive: opts.emissive ?? [1.0, 0.28, 0.06],
      side: opts.side ?? THREE.FrontSide,
    });
    m.name = `skeleton:${name}`;
    return m;
  };

  return {
    bone: make('bone', {
      seed: 13.7,
      ink: [0.64, 0.60, 0.50],
      wyrm: { light: [1.05, 0.85, 0.48, 0.04], strokes: 'axis', strokeEdge: 0.34 },
    }),
    boneShade: make('boneShade', {
      seed: 21.1,
      ink: [0.37, 0.34, 0.29],
      wyrm: { light: [0.95, 0.78, 0.44, 0.03], strokes: 'axis', strokeEdge: 0.3 },
    }),
    cavity: make('cavity', {
      seed: 31.3,
      ink: [0.024, 0.024, 0.028],
      wyrm: { light: [0.18, 0.14, 0.12, 0.01], strokes: 'none' },
    }),
    eye: make('eye', {
      seed: 43.9,
      ink: [0.38, 1.55, 0.72],
      inkGlow: 0.88,
      emissive: [0.38, 1.55, 0.72],
      wyrm: { light: [0.38, 0.2, 0.2, 0.12], glow: [0, 0.88], strokes: 'none' },
    }),
    tatter: make('tatter', {
      seed: 57.5,
      side: THREE.DoubleSide,
      ink: [0.30, 0.105, 0.095],
      wyrm: { light: [1.0, 0.75, 0.35, 0.02], strokes: 'axis', strokeEdge: 0.38 },
    }),
    rust: make('rust', {
      seed: 71.7,
      ink: [0.34, 0.30, 0.30],
      emissive: [1.25, 0.25, 0.08],
      wyrm: { light: [1.05, 0.9, 1.25, 0.03], strokes: 'axis', strokeEdge: 0.28 },
    }),
    rustEdge: make('rustEdge', {
      seed: 83.3,
      ink: [0.70, 0.68, 0.72],
      inkGlow: 0.2,
      emissive: [1.45, 0.32, 0.12],
      wyrm: { light: [1.05, 0.95, 1.4, 0.04], glow: [0, 0.22], strokes: 'axis', strokeEdge: 0.22 },
    }),
  };
}

// The radius/ulna and tibia/fibula diverge in the middle. Flare the
// ends of the long bones instead of capping every joint with a ball.
function boneSegment(length, radius, side = 0) {
  const parts = [];
  for (const outer of side ? [false, true] : [false]) {
    const r = radius * (outer ? 0.48 : side ? 0.84 : 1);
    const g = limb({ length, r0: r * 1.46, r1: r * 1.21, bulge: -r * 0.56, radial: 6, rings: 3, capSegs: 1 });
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = THREE.MathUtils.clamp(-p.getY(i) / length, 0, 1);
      const bow = Math.sin(t * Math.PI);
      p.setX(i, p.getX(i) + side * radius * (outer ? 0.74 + bow : -0.48 * bow));
      p.setZ(i, p.getZ(i) + r * bow * (outer ? -0.68 : 0.51));
    }
    g.computeVertexNormals();
    parts.push(cleanPart(g, outer));
  }
  return mergeGeometries(parts);
}

function oval(x, y, z, rx, ry, rz, tilt = 0) {
  return ellipsoidGeometry(rx, ry, rz, { widthSegs: 6, heightSegs: 4 })
    .rotateZ(tilt).translate(x, y, z);
}

function buildSkull(head, M, variant) {
  // Set the orbits under the brow. The eyes sit just proud of the dark
  // backing so the old solid socket no longer hides them.
  const skull = [shellGeometry([
    { y: 0.085, rx: 0.039, rz: 0.04, cz: -0.019 },
    { y: 0.137, rx: 0.084, rz: 0.078, cz: -0.023 },
    { y: 0.18, rx: 0.096, rz: 0.10, cz: -0.01 },
    { y: 0.218, rx: 0.087, rz: 0.09, cz: -0.012 },
    { y: 0.25, rx: 0.052, rz: 0.057, cz: -0.019 },
    { y: 0.261, rx: 0.001, rz: 0.001, cz: -0.02 },
  ], { arc: [0, Math.PI * 2], cols: 12, sub: 1 }),
  oval(0, 0.105, 0.063, 0.049, 0.023, 0.039),
  oval(0, 0.145, 0.079, 0.014, 0.04, 0.021)];
  const dark = [place(kiteGeometry(0.013, 0.019, 0.01), 0, 0.124, 0.099)];
  const eyes = [];
  const mandible = [oval(0, 0.051, 0.07, 0.046, 0.014, 0.025)];
  for (const s of [-1, 1]) {
    skull.push(cleanPart(oval(s * 0.042, 0.185, 0.066, 0.048, 0.016, 0.036, s * 0.24), 1),
      oval(s * 0.068, 0.126, 0.055, 0.022, 0.018, 0.034, s * 0.45));
    dark.push(oval(s * 0.043, 0.151, 0.065, 0.035, 0.031, 0.023, s * 0.21));
    eyes.push(oval(s * 0.041, 0.15, 0.09, 0.01, 0.008, 0.008));
    mandible.push(oval(0, 0, 0, 0.012, 0.014, 0.05).rotateX(0.46).translate(s * 0.047, 0.067, 0.037));
  }
  for (let i = -2; i <= 2; i++) {
    const z = 0.094 - i * i * 0.002;
    skull.push(boxGeometry(0.011, 0.014, 0.012, i * 0.014, 0.086, z));
    if (i !== 1) mandible.push(boxGeometry(0.01, 0.013, 0.012, i * 0.014, 0.066, z - 0.007));
  }
  addMesh(head, mergeGeometries(skull), M.bone);
  addMesh(head, mergeGeometries(dark), M.cavity);
  addMesh(head, mergeGeometries(eyes), M.eye);
  const jaw = addMesh(head, mergeGeometries(mandible).translate(0, -0.09, 0), M.boneShade, 0, 0.09);
  const neck = [];
  for (let i = 0; i < 4; i++) neck.push(ring(0.032, 0.031, 0.019, 5).translate(0, i * 0.026, -0.016));
  addMesh(head, mergeGeometries(neck), M.boneShade);
  if (variant === 'champion') {
    // Horned Grave-Crown & heavy steel brow rim for Skeleton Champion
    const crown = [
      cleanPart(ring(0.09, 0.095, 0.022, 12).translate(0, 0.185, -0.008), 0),
      cleanPart(spike(0.18, 0.022, [-0.08, 0.19, 0.01], [-0.45, 0.85, 0.12], [0, 1, 0], 0.35, 5), 1),
      cleanPart(spike(0.18, 0.022, [0.08, 0.19, 0.01], [0.45, 0.85, 0.12], [0, 1, 0], 0.35, 5), 1),
    ];
    addMesh(head, mergeGeometries(crown), M.rustEdge);
  } else if (variant === 'caster') {
    // Spectral Bone Mage diadem with floating arcane soul crest
    const diadem = [
      cleanPart(ring(0.088, 0.09, 0.014, 14).translate(0, 0.175, 0.005), 0),
      cleanPart(place(kiteGeometry(0.024, 0.055, 0.016, { zNeg: 0.4 }), 0, 0.225, 0.075), 1),
    ];
    addMesh(head, mergeGeometries(diadem), M.eye);
  }

  return jaw;
}

// Sweep a flattened rib from the spine around the flank. The lower pairs
// float clear of the sternum, with a broken end on one side.
function rib(side, row, y) {
  const width = [0.118, 0.142, 0.153, 0.144, 0.116][row];
  const reach = row === 0 && side < 0 ? 0.55 : row < 2 ? 0.77 + row * 0.09 : 1;
  return gridGeometry(5, 7, (u, v, out) => {
    const a = v * reach * Math.PI;
    const b = u * Math.PI * 2;
    const r = (0.014 - 0.005 * v) * (reach < 1 && v > 0.95 ? 0.18 : 1);
    const x = Math.sin(a), z = -Math.cos(a);
    out[0] = side * (0.012 + x * (width - 0.012 + r * Math.cos(b)));
    out[1] = y - 0.034 * x - 0.014 * v + r * Math.sin(b);
    out[2] = 0.013 + z * (0.098 + r * Math.cos(b));
    out[3] = b * 0.012;
    out[4] = a * 0.12;
  }, side < 0);
}

function buildRibcageAndSpine(pelvis, spine, chest, M) {
  const hips = [oval(0, 0.027, -0.024, 0.072, 0.054, 0.046)];
  for (const s of [-1, 1]) {
    hips.push(oval(0.084 * s, 0.035, 0, 0.045, 0.082, 0.047, -s * 0.51));
  }
  addMesh(pelvis, mergeGeometries(hips), M.bone);
  const cloth = addMesh(pelvis, mergeGeometries([
    tatterStrip(0.32, 0.118, { curl: 0.28, fork: true, seed: 3 }).translate(0, 0.02, 0.069),
    cleanPart(tatterStrip(0.41, 0.134, { curl: -0.32, seed: 9 }).translate(-0.045, 0.01, -0.064), 1),
    place(tatterStrip(0.23, 0.083, { curl: -0.4, seed: 13 }), 0.112, 0.038, -0.014, 0, -0.84, 0.17),
  ]), M.tatter);

  const lumbar = [limb({ length: SKEL_DIM.spineH, r0: 0.017, r1: 0.021, radial: 6, rings: 1, capSegs: 1 })
    .rotateX(-0.22).translate(0, SKEL_DIM.spineH, -0.082)];
  for (let i = 0; i < 5; i++) {
    const y = 0.015 + i * 0.052;
    lumbar.push(ring(0.035, 0.032, 0.018, 5).translate(0, y, -0.029 - y * 0.22));
  }
  addMesh(spine, mergeGeometries(lumbar), M.boneShade);
  const ribs = [oval(0, 0.137, 0.106, 0.019, 0.085, 0.014)];
  const vertebrae = [];
  for (let i = 0; i < 5; i++) {
    const y = 0.026 + i * 0.044;
    vertebrae.push(ring(0.034, 0.032, 0.026, 5).translate(0, y, -0.085));
    for (const s of [-1, 1]) ribs.push(cleanPart(rib(s, i, y), i & 1));
  }
  for (const s of [-1, 1]) {
    ribs.push(oval(0, 0, 0, 0.102, 0.014, 0.016).rotateY(s * 0.43).translate(s * 0.085, 0.206, 0.05),
      cleanPart(place(kiteGeometry(0.064, 0.09, 0.022), s * 0.097, 0.15, -0.055, 0.1, -s * 0.34, -s * 0.22), 1));
  }
  addMesh(chest, mergeGeometries(ribs), M.bone);
  addMesh(chest, mergeGeometries(vertebrae), M.boneShade);
  // A scrap left over one shoulder widens the silhouette without filling the chest.
  addMesh(chest, place(tatterStrip(0.29, 0.115, { fork: true, curl: -0.25, seed: 19 }),
    -0.128, 0.218, -0.039, 0.12, 0.27, -0.21), M.tatter);
  return cloth;
}

function buildLimbsAndWeapon(arms, legs, weapon, M, variant) {
  const D = SKEL_DIM;
  for (const side of [-1, 1]) {
    const a = arms[side < 0 ? 'R' : 'L'];
    const lg = legs[side < 0 ? 'R' : 'L'];
    addMesh(a.upper, boneSegment(D.upperArm, 0.022), M.bone);
    addMesh(a.fore, boneSegment(D.foreArm, 0.02, side), M.bone);

    const handBones = [oval(0, -0.019, 0.01, 0.032, 0.03, 0.02)];
    const footBones = [oval(0, -0.012, -0.012, 0.033, 0.026, 0.049)];
    for (let f = -1.5; f <= 1.5; f++) {
      handBones.push(place(limb({ length: 0.05, r0: 0.008, r1: 0.005, radial: 5, rings: 1, capSegs: 1 }),
        f * 0.014, -0.031, 0.017, side < 0 ? 0.83 : -0.32, 0, f * 0.09));
      footBones.push(kiteGeometry(0.011, 0.015, 0.066 - side * f * 0.005).translate(f * 0.016, -0.021, 0.064));
    }
    addMesh(a.wrist, mergeGeometries(handBones), M.boneShade);
    addMesh(lg.thigh, boneSegment(D.thigh, 0.027), M.bone);
    addMesh(lg.shin, boneSegment(D.shin, 0.023, side), M.bone);
    addMesh(lg.shin, oval(0, 0, 0.028, 0.023, 0.03, 0.018), M.boneShade);
    addMesh(lg.foot, mergeGeometries(footBones), M.boneShade);

    if (variant === 'champion') {
      // Jagged graveyard iron pauldrons + ragged shoulder grave-mantle on Skeleton Champion
      addMesh(a.upper, mergeGeometries([
        cleanPart(place(boxGeometry(0.115, 0.08, 0.11), side * 0.03, -0.02, 0, 0, 0, side * 0.32), 0),
        cleanPart(spike(0.12, 0.018, [side * 0.06, 0.02, 0], [side * 0.65, 0.72, 0], [0, 0, 1], 0.28, 5), 1),
      ]), M.rust);
      addMesh(a.upper, cleanPart(tatterStrip(0.30, 0.085, { curl: -0.29, fork: true, seed: 83 + side }).translate(side * 0.02, -0.02, -0.05), 0), M.tatter);
    } else if (variant === 'caster') {
      addMesh(a.upper, cleanPart(tatterStrip(0.24, 0.065, { curl: -0.29, fork: true, seed: 44 + side }), 0), M.tatter);
      // Orbiting necromantic shoulder sigil halo + emerald soul shard
      addMesh(a.upper, mergeGeometries([
        cleanPart(ring(0.065, 0.065, 0.010, 10).rotateX(Math.PI / 2).translate(side * 0.08, 0.06, -0.02), 0),
        cleanPart(place(kiteGeometry(0.018, 0.048, 0.018, { zNeg: 0.5 }), side * 0.08, 0.10, -0.02), 1),
      ]), M.eye);
    }
  }

  if (variant === 'caster') {
    // Necromancer Skull-Staff along +Z of weapon joint
    const pole = mergeGeometries([
      cleanPart(limbGeometry({ length: 1.48, r0: 0.015, r1: 0.012, radial: 7, rings: 2, capSegs: 1 }).translate(0, 0, -0.42), 0),
      cleanPart(place(kiteGeometry(0.018, 0.018, 0.06, { zNeg: 1.3 }), 0, 0, -0.46), 1),
    ]);
    const headOrb = [
      cleanPart(ring(0.052, 0.052, 0.012, 12).rotateX(Math.PI / 2).translate(0, 0, 1.08), 0),
      cleanPart(spike(0.13, 0.012, [0.035, 0, 1.04], [0.28, 0, 1], [0, 1, 0], 0.22, 4), 1),
      cleanPart(spike(0.13, 0.012, [-0.035, 0, 1.04], [-0.28, 0, 1], [0, 1, 0], 0.22, 4), 1),
    ];
    addMesh(weapon, pole, M.boneShade);
    addMesh(weapon, mergeGeometries(headOrb), M.rust);
    addMesh(weapon, cleanPart(ellipsoidGeometry(0.038, 0.038, 0.048, { widthSegs: 8, heightSegs: 6 }).translate(0, 0, 1.14), 0), M.eye);
    return null;
  }

  // Right-hand Rusted Notched Bone-Cleaver (Champion carries massive greatsword)
  const bLen = variant === 'champion' ? 1.02 : 0.62;
  const bWid = variant === 'champion' ? 0.042 : 0.024;
  const hilt = mergeGeometries([
    cleanPart(limbGeometry({ length: 0.22, r0: 0.015, r1: 0.014, radial: 6, rings: 1, capSegs: 1 }).translate(0, 0, -0.10), 0),
    cleanPart(place(boxGeometry(variant === 'champion' ? 0.22 : 0.16, 0.02, 0.024), 0, 0, 0.11, 0, 0, 0.08), 1),
    cleanPart(place(kiteGeometry(0.024, 0.018, 0.046, { zNeg: 1.4 }), 0, 0, -0.12, 0, 0, 0), 1),
  ]);
  const bladeCore = mergeGeometries([
    cleanPart(place(boxGeometry(bWid, 0.014, bLen), 0, 0, 0.13 + bLen * 0.5), 0),
    cleanPart(place(kiteGeometry(bWid * 1.15, 0.012, 0.20, { zNeg: 0.4 }), 0, 0, 0.14 + bLen + 0.06), 1),
  ]);
  const bladeTeeth = [
    cleanPart(place(boxGeometry(bWid * 0.9, 0.008, bLen * 1.02), bWid * 0.56, 0, 0.14 + bLen * 0.5), 0),
    cleanPart(spike(0.042, 0.014, [bWid * 0.9, 0, 0.36], [1, 0, 0.4], [0, 1, 0], 0.1, 4), 1),
    cleanPart(spike(0.042, 0.014, [bWid * 0.9, 0, 0.62], [1, 0, 0.4], [0, 1, 0], 0.1, 4), 1),
  ];
  addMesh(weapon, hilt, M.boneShade);
  addMesh(weapon, bladeCore, M.rust);
  addMesh(weapon, mergeGeometries(bladeTeeth), M.rustEdge);

  // Optional cracked graveyard iron buckler on left forearm for Shieldbearer variant
  let shield = null;
  if (variant === 'warrior') {
    shield = new THREE.Group();
    shield.name = 'skeletonShield';
    arms.L.fore.add(shield);
    shield.position.set(0.055, -D.foreArm * 0.55, 0.02);
    shield.rotation.set(0.1, -0.25, -0.2);
    addMesh(shield, mergeGeometries([
      cleanPart(place(boxGeometry(0.026, 0.34, 0.32), 0, 0, 0), 0),
      cleanPart(place(ring(0.17, 0.16, 0.024, 8).rotateY(Math.PI / 2), 0.012, 0, 0), 1),
    ]), M.rust);
    addMesh(shield, cleanPart(place(ellipsoidGeometry(0.04, 0.065, 0.065, { widthSegs: 8, heightSegs: 6 }), 0.02, 0, 0), 0), M.rustEdge);
  }
  return shield;
}

/** Build a standalone, rigid-batched 3D ASCII Skeleton rig. Zero dependencies on boss outfits. */
export function buildSkeletonModel(U, { variant = 'skirmisher', scale = SKELETON_SCALE } = {}) {
  const root = new THREE.Group();
  root.name = `skeleton:${variant}`;
  const body = new THREE.Group();
  root.add(body);
  body.position.set(0, SKEL_DIM.pelvisY, 0);

  const pelvis = new THREE.Group();
  const spine = new THREE.Group();
  const chest = new THREE.Group();
  const head = new THREE.Group();
  body.add(pelvis);
  pelvis.add(spine);
  spine.position.set(0, 0.06, 0);
  spine.add(chest);
  chest.position.set(0, SKEL_DIM.spineH, 0);
  chest.add(head);
  head.position.set(0, SKEL_DIM.chestH, 0);

  const mkArm = (s) => {
    const upper = new THREE.Group();
    const fore = new THREE.Group();
    const wrist = new THREE.Group();
    chest.add(upper);
    upper.position.set(s * SKEL_DIM.shoulderX, SKEL_DIM.shoulderY, 0);
    upper.add(fore);
    fore.position.set(0, -SKEL_DIM.upperArm, 0);
    fore.add(wrist);
    wrist.position.set(0, -SKEL_DIM.foreArm, 0);
    return { upper, fore, wrist };
  };
  const mkLeg = (s) => {
    const thigh = new THREE.Group();
    const shin = new THREE.Group();
    const foot = new THREE.Group();
    pelvis.add(thigh);
    thigh.position.set(s * SKEL_DIM.hipX, -0.02, 0);
    thigh.add(shin);
    shin.position.set(0, -SKEL_DIM.thigh, 0);
    shin.add(foot);
    foot.position.set(0, -SKEL_DIM.shin, 0);
    return { thigh, shin, foot };
  };

  const arms = { R: mkArm(-1), L: mkArm(1) };
  const legs = { R: mkLeg(-1), L: mkLeg(1) };
  const weapon = new THREE.Group();
  arms.R.wrist.add(weapon);
  weapon.position.set(0, -0.03, 0.02);
  // Orient blade forward +Z / slightly pitched down like a cleaver grip
  weapon.rotation.set(Math.PI * 0.44, 0, 0);

  const M = createSkeletonMaterials(U);
  const jaw = buildSkull(head, M, variant);
  const cloth = buildRibcageAndSpine(pelvis, spine, chest, M);
  const shield = buildLimbsAndWeapon(arms, legs, weapon, M, variant);

  root.scale.setScalar(scale);
  markCaster(root);
  const batch = U ? batchRigid(U, root) : null;
  const mats = Object.values(M);

  const dispose = () => {
    batch?.dispose?.();
    root.traverse((o) => {
      if (o.isMesh) o.geometry?.dispose?.();
    });
    for (const m of mats) m.dispose?.();
  };

  return {
    root, body, pelvis, spine, chest, head, jaw, cloth, arms, legs, weapon, shield,
    M, mats, batch, variant, scale, dispose,
  };
}
