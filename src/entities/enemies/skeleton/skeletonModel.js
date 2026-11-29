import * as THREE from 'three';
import { createSurfaceGlyphMaterial, FLAG } from '../../../render/materials.js';
import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import { markCaster } from '../../../render/pipeline.js';
import { batchRigid } from '../../../render/rigidBatch.js';
import {
  boxGeometry, kiteGeometry, ring, spike, place,
  mergeGeometries, sub, tatterStrip,
} from '../../player/heroGeo.js';

// Original sculpted 3D ASCII Skeleton Rig (`STYLE.md` house art path FLAG.ART).
// Distinct skeletal anatomy (skull with hollow dark eye sockets & jawbone, exposed spinal vertebrae,
// open arched ribcage around a recessed core cavity, flared pelvis, long-bone limbs with knobby condyles,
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

function ensurePart(geo, p = 0) {
  if (!geo) return geo;
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.aGUV) {
    const n = g.attributes.position?.count ?? 0;
    g.setAttribute('aGUV', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  if (!g.attributes.aPart) {
    const n = g.attributes.position?.count ?? 0;
    g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(p), 1));
  }
  return g;
}

const cleanPart = (geo, p = 0) => ensurePart(sub(geo, p), p);

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(ensurePart(geo), mat);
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
      ink: [0.15, 0.14, 0.18],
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

/** Build a sculpted bone segment: slender fluted shaft with bulbous condyle ends along -Y. */
function boneSegment(length, rShaft = 0.018, rJoint = 0.028) {
  const shaft = limbGeometry({ length: Math.max(0.05, length - 0.02), r0: rShaft * 1.05, r1: rShaft * 0.92, radial: 7, rings: 2, capSegs: 1 });
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, -0.01, 0);
  const topKnob = ellipsoidGeometry(rJoint, rJoint * 0.78, rJoint * 0.88, { widthSegs: 8, heightSegs: 5 });
  const botKnob = ellipsoidGeometry(rJoint * 0.88, rJoint * 0.7, rJoint * 0.82, { widthSegs: 8, heightSegs: 5 }).translate(0, -length, 0);
  return mergeGeometries([cleanPart(shaft, 0), cleanPart(topKnob, 1), cleanPart(botKnob, 1)]);
}

function buildSkull(head, M, variant = 'skirmisher') {
  // Angular cranium + heavy brow ridge + sculpted zygomatic arches + mandible + hollow sockets
  const cranium = cleanPart(ellipsoidGeometry(0.084, 0.092, 0.095, { widthSegs: 12, heightSegs: 8 }).translate(0, 0.155, -0.008), 0);
  const brow = cleanPart(place(boxGeometry(0.142, 0.026, 0.044), 0, 0.168, 0.068, -0.14, 0, 0), 1);
  const cheekL = cleanPart(place(boxGeometry(0.032, 0.04, 0.055), 0.054, 0.125, 0.052, 0.12, -0.25, 0), 1);
  const cheekR = cleanPart(place(boxGeometry(0.032, 0.04, 0.055), -0.054, 0.125, 0.052, 0.12, 0.25, 0), 1);
  const maxilla = cleanPart(place(boxGeometry(0.068, 0.036, 0.052), 0, 0.108, 0.062, 0.08, 0, 0), 1);
  const jaw = cleanPart(place(boxGeometry(0.072, 0.032, 0.082), 0, 0.068, 0.034, 0.16, 0, 0), 0);
  addMesh(head, mergeGeometries([cranium, brow, cheekL, cheekR, maxilla, jaw]), M.bone);

  // Dark hollow sockets (orbits + inverted nose triangle + open jaw cavity)
  const cavities = [
    cleanPart(place(ellipsoidGeometry(0.026, 0.022, 0.028, { widthSegs: 8, heightSegs: 6 }), -0.034, 0.148, 0.072), 0),
    cleanPart(place(ellipsoidGeometry(0.026, 0.022, 0.028, { widthSegs: 8, heightSegs: 6 }), 0.034, 0.148, 0.072), 0),
    cleanPart(place(kiteGeometry(0.016, 0.024, 0.026, { zNeg: 0.4 }), 0, 0.126, 0.082, 0.2, 0, 0), 0),
    cleanPart(place(boxGeometry(0.058, 0.02, 0.045), 0, 0.088, 0.058, 0.1, 0, 0), 0),
  ];
  addMesh(head, mergeGeometries(cavities), M.cavity);

  // Tooth slats & 3 cervical spine vertebrae
  const teeth = [];
  for (let i = -2; i <= 2; i++) teeth.push(cleanPart(place(boxGeometry(0.01, 0.016, 0.01), i * 0.013, 0.089, 0.085), 0));
  const neck = [];
  for (let i = 0; i < 3; i++) neck.push(cleanPart(ring(0.034 - i * 0.002, 0.032 - i * 0.002, 0.018, 8).translate(0, 0.012 + i * 0.024, -0.015), 1));
  addMesh(head, mergeGeometries([...teeth, ...neck]), M.boneShade);

  const skullRing = cleanPart(ring(0.036, 0.038, 0.018, 10).translate(0, 0.165, -0.01), 1);
  addMesh(head, skullRing, M.boneShade);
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

  // Eerie soul-fire pinpoints inside the recessed dark eye sockets
  const eyes = mergeGeometries([
    cleanPart(place(ellipsoidGeometry(0.011, 0.009, 0.011, { widthSegs: 6, heightSegs: 4 }), -0.034, 0.148, 0.083), 0),
    cleanPart(place(ellipsoidGeometry(0.011, 0.009, 0.011, { widthSegs: 6, heightSegs: 4 }), 0.034, 0.148, 0.083), 0),
  ]);
  addMesh(head, eyes, M.eye);
}

function buildRibcageAndSpine(pelvis, spine, chest, M) {
  // Pelvis: flared iliac bone wings + sacrum + tattered grave loincloth
  const pelvisBones = [
    cleanPart(place(boxGeometry(0.11, 0.085, 0.075), 0, 0.015, 0.0, 0.08, 0, 0), 0),
    cleanPart(place(kiteGeometry(0.065, 0.09, 0.04, { zNeg: 0.6 }), -0.09, 0.055, 0.01, 0, -0.4, -0.35), 1),
    cleanPart(place(kiteGeometry(0.065, 0.09, 0.04, { zNeg: 0.6 }), 0.09, 0.055, 0.01, 0, 0.4, 0.35), 1),
  ];
  addMesh(pelvis, mergeGeometries(pelvisBones), M.bone);
  addMesh(pelvis, mergeGeometries([
    cleanPart(tatterStrip(0.085, 0.26, 2, { curve: 0.06, flare: 0.04, slant: 0.04, seed: 3 }).translate(0, 0.01, 0.06), 0),
    cleanPart(tatterStrip(0.075, 0.24, 2, { curve: -0.05, flare: 0.04, slant: -0.04, seed: 9 }).translate(0, 0.01, -0.065), 1),
  ]), M.tatter);

  // Lumbar spine vertebrae along spine joint (sharper spinous fin processes)
  const spineVerts = [];
  for (let i = 0; i < 4; i++) {
    spineVerts.push(cleanPart(ring(0.036, 0.034, 0.026, 8).translate(0, 0.035 + i * 0.052, -0.028), 0));
    spineVerts.push(cleanPart(place(boxGeometry(0.014, 0.030, 0.040), 0, 0.035 + i * 0.052, -0.064, -0.18, 0, 0), 1));
    for (const s of [-1, 1]) {
      spineVerts.push(cleanPart(place(boxGeometry(0.032, 0.012, 0.012), s * 0.032, 0.035 + i * 0.052, -0.038), 1));
    }
  }
  addMesh(spine, mergeGeometries(spineVerts), M.boneShade);

  // Thorax: dorsal spine + open arched ribs (5 pairs) + narrow sternum + clavicles + scapulae + recessed core cavity
  const ribs = [];
  const thorVerts = [];
  for (let i = 0; i < 5; i++) {
    const y = 0.02 + i * 0.042;
    const w = 0.112 + Math.sin((i / 4) * Math.PI) * 0.032;
    const zSpan = 0.095 + Math.sin((i / 4) * Math.PI) * 0.025;
    thorVerts.push(cleanPart(ring(0.034, 0.032, 0.022, 8).translate(0, y, -0.055), i & 1));
    thorVerts.push(cleanPart(place(boxGeometry(0.012, 0.024, 0.034), 0, y + 0.005, -0.078, -0.22, 0, 0), 1));
    for (const s of [-1, 1]) {
      ribs.push(cleanPart(place(boxGeometry(0.022, 0.018, zSpan * 0.72), s * w * 0.72, y + 0.008, -0.02, 0.18, s * 0.42, 0), 0));
      ribs.push(cleanPart(place(boxGeometry(w * 0.72, 0.017, 0.022), s * w * 0.46, y - 0.004, zSpan * 0.48, 0.16, -s * 0.25, s * 0.12), 1));
    }
  }
  // Sternum & collarbones (clavicles) + sculpted shoulder blades (scapulae)
  ribs.push(cleanPart(place(boxGeometry(0.042, 0.155, 0.024), 0, 0.115, 0.072, -0.1, 0, 0), 0));
  for (const s of [-1, 1]) {
    ribs.push(cleanPart(place(boxGeometry(0.165, 0.022, 0.024), s * 0.09, 0.205, 0.032, 0.15, -s * 0.22, s * 0.12), 0));
    ribs.push(cleanPart(place(kiteGeometry(0.065, 0.115, 0.022), s * 0.095, 0.15, -0.068, 0.15, s * 0.25, -s * 0.18), 1));
  }
  addMesh(chest, mergeGeometries(ribs), M.bone);
  addMesh(chest, mergeGeometries(thorVerts), M.boneShade);
  addMesh(chest, cleanPart(ellipsoidGeometry(0.085, 0.095, 0.062, { widthSegs: 10, heightSegs: 6 }).translate(0, 0.115, -0.005), 0), M.cavity);
}

function buildLimbsAndWeapon(arms, legs, weapon, M, variant) {
  const D = SKEL_DIM;
  for (const side of [-1, 1]) {
    const a = arms[side < 0 ? 'R' : 'L'];
    const lg = legs[side < 0 ? 'R' : 'L'];
    addMesh(a.upper, boneSegment(D.upperArm, 0.017, 0.028), M.bone);
    addMesh(a.fore, boneSegment(D.foreArm, 0.015, 0.024), M.bone);

    // Skeletal claws / phalanges knuckles & sculpted knee patella caps
    const handBones = [cleanPart(place(boxGeometry(0.046, 0.042, 0.024), 0, -0.02, 0.008), 0)];
    for (let f = -1.5; f <= 1.5; f += 1) {
      handBones.push(cleanPart(place(boxGeometry(0.009, 0.045, 0.01), f * 0.012, -0.058, 0.012, 0.22, 0, f * -0.08), 1));
    }
    addMesh(a.wrist, mergeGeometries(handBones), M.boneShade);

    addMesh(lg.thigh, boneSegment(D.thigh, 0.022, 0.034), M.bone);
    addMesh(lg.shin, boneSegment(D.shin, 0.018, 0.028), M.bone);
    // Kneecap patella + tibial crest ridge
    addMesh(lg.shin, mergeGeometries([
      cleanPart(place(ellipsoidGeometry(0.022, 0.026, 0.018, { widthSegs: 8, heightSegs: 5 }), 0, 0.006, 0.030), 0),
      cleanPart(place(boxGeometry(0.012, D.shin * 0.62, 0.014), 0, -D.shin * 0.36, 0.024), 1),
    ]), M.boneShade);
    addMesh(lg.foot, mergeGeometries([
      cleanPart(place(boxGeometry(0.056, 0.028, 0.14), 0, -0.015, 0.045), 0),
      cleanPart(place(boxGeometry(0.046, 0.022, 0.042), 0, -0.018, -0.028), 1),
    ]), M.boneShade);

    if (variant === 'champion') {
      // Jagged graveyard iron pauldrons + ragged shoulder grave-mantle on Skeleton Champion
      addMesh(a.upper, mergeGeometries([
        cleanPart(place(boxGeometry(0.115, 0.08, 0.11), side * 0.03, -0.02, 0, 0, 0, side * 0.32), 0),
        cleanPart(spike(0.12, 0.018, [side * 0.06, 0.02, 0], [side * 0.65, 0.72, 0], [0, 0, 1], 0.28, 5), 1),
      ]), M.rust);
      addMesh(a.upper, cleanPart(tatterStrip(0.085, 0.30, 2, { curve: side * 0.04, flare: 0.06, seed: 83 + side }).translate(side * 0.02, -0.02, -0.05), 0), M.tatter);
    } else if (variant === 'caster') {
      addMesh(a.upper, cleanPart(tatterStrip(0.065, 0.24, 2, { curve: side * 0.05, flare: 0.05, seed: 44 + side }), 0), M.tatter);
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
  buildSkull(head, M, variant);
  buildRibcageAndSpine(pelvis, spine, chest, M);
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
    root, body, pelvis, spine, chest, head, arms, legs, weapon, shield,
    M, mats, batch, variant, scale, dispose,
  };
}
