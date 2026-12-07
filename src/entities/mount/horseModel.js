import * as THREE from 'three';
import { createSurfaceGlyphMaterial, FLAG } from '../../render/materials.js';
import { ellipsoidGeometry } from '../../render/glyphGeometry.js';
import { markCaster } from '../../render/pipeline.js';
import { batchRigid } from '../../render/rigidBatch.js';
import {
  gridGeometry, ring, place,
  mergeGeometries, sub, tatterStrip, foldLines, ribbonCrease,
} from '../player/heroGeo.js';

// Majestic Silver Warhorse (`mount:warhorse`), modeled directly from the Silver Warhorse profile
// reference and flowing-hair ASCII equine motion:
// - Sculpted anatomical lofted body (withers, pectoral breast, dipped saddle back, rounded croup)
// - Arched S-curve neck with nuchal crest & sleek tapered equine skull, jaw, nostrils, almond eyes, ears
// - Z-angled hindlimbs (thigh -> stifle -> hock -> cannon -> sloped pastern -> hoof) & forelimbs
// - Gradient coat shading: luminous silver-white hide, darker charcoal-slate cannons, obsidian hooves,
//   silver fetlock feathering, minimal dark bridle/saddle, and 13 articulated wind-driven silver locks
//   (2 forelock locks, 8 individual neck mane locks, 3-joint cascading tail).

function clean(geo, p = 0) {
  if (!geo) return geo;
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.aGUV) {
    const n = g.attributes.position?.count ?? 0;
    g.setAttribute('aGUV', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  const n = g.attributes.position?.count ?? 0;
  g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(p), 1));
  return g;
}

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(clean(geo, 0), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Smoothly loft a closed cross-section tube through `{ x, y, z, rx, ry, rotX, pinchTop, cleft, flatBottom }` rings. */
function loftEquine(rings, radial = 16, flip = false) {
  const rows = rings.length - 1;
  return gridGeometry(radial, rows, (u, t, out) => {
    const f = t * rows;
    const i0 = Math.min(rows - 1, Math.floor(f));
    const i1 = i0 + 1;
    const a = f - i0;
    const s = a * a * (3 - 2 * a); // Hermite-smooth profile transition between stations
    const A = rings[i0];
    const B = rings[i1];
    const cx = (A.x ?? 0) + ((B.x ?? 0) - (A.x ?? 0)) * s;
    const cy = A.y + (B.y - A.y) * s;
    const cz = A.z + (B.z - A.z) * s;
    const rx = A.rx + (B.rx - A.rx) * s;
    const ry = A.ry + (B.ry - A.ry) * s;
    const rotX = (A.rotX ?? 0) + ((B.rotX ?? 0) - (A.rotX ?? 0)) * s;
    const pinchTop = (A.pinchTop ?? 0) + ((B.pinchTop ?? 0) - (A.pinchTop ?? 0)) * s;
    const cleft = (A.cleft ?? 0) + ((B.cleft ?? 0) - (A.cleft ?? 0)) * s;
    const flatBottom = (A.flatBottom ?? 0) + ((B.flatBottom ?? 0) - (A.flatBottom ?? 0)) * s;

    const th = u * Math.PI * 2;
    const st = Math.sin(th);
    const ct = Math.cos(th);
    // Optional dorsal crest pinch (sharpens withers & neck crest) and slight belly/pectoral cleave
    const topK = ct > 0 ? 1 - pinchTop * Math.pow(ct, 2) : 1;
    let lx = st * rx * topK;
    let ly = ct * ry;
    if (ct < 0 && flatBottom > 0) ly *= (1 - flatBottom * Math.abs(ct) * 0.25);
    if (cleft > 0 && Math.abs(st) < 0.45 && ct < 0.2) ly += cleft * (1 - Math.abs(st) / 0.45) * 0.14;

    const cr = Math.cos(rotX);
    const sr = Math.sin(rotX);
    out[0] = cx + lx;
    out[1] = cy + ly * cr;
    out[2] = cz + ly * sr;
    out[3] = Math.abs(st) * 0.45;
    out[4] = t;
  }, flip);
}

/** Tapered conical frustum along -Y (for legs) or +Z (for hoof/muzzle), closed smoothly. */
function taperLimbY(len, rTopX, rTopZ, rBotX, rBotZ, bulgeMid = 0, segs = 10, rings = 5) {
  return gridGeometry(segs, rings, (u, t, out) => {
    const th = u * Math.PI * 2;
    const b = Math.sin(t * Math.PI) * bulgeMid;
    const rx = rTopX + (rBotX - rTopX) * t + b * 0.85;
    const rz = rTopZ + (rBotZ - rTopZ) * t + b;
    out[0] = Math.sin(th) * rx;
    out[1] = -t * len;
    out[2] = Math.cos(th) * rz;
    out[3] = u * 0.4;
    out[4] = t;
  }, false);
}

function createHorseMaterials(U) {
  const mk = (name, o) => {
    const m = createSurfaceGlyphMaterial(U, {
      flag: FLAG.ART,
      wyrm: { key: [-0.42, 0.92, 0.88], envSat: 0.18, ...o.wyrm },
      seed: o.seed,
      glowMask: o.glowMask ?? 0.35,
      inkGlow: o.inkGlow ?? 0,
      ink: o.ink,
      emissive: o.emissive ?? [0.18, 0.22, 0.28],
      side: o.side ?? THREE.FrontSide,
    });
    m.name = `horse:${name}`;
    return m;
  };
  return {
    // Silver-white alabaster coat with rich contoured shadow gradient
    coat: mk('coat', {
      seed: 19.4,
      ink: [0.84, 0.86, 0.90],
      emissive: [0.12, 0.14, 0.17],
      wyrm: { light: [1.18, 1.05, 0.62, 0.08], strokes: 'axis', strokeEdge: 0.24 },
    }),
    // Soft pewter muscle shading on belly/inner thigh & recessed seams
    coatShade: mk('coatShade', {
      seed: 28.7,
      ink: [0.50, 0.52, 0.58],
      emissive: [0.05, 0.06, 0.08],
      wyrm: { light: [0.98, 0.90, 0.56, 0.06], strokes: 'axis', strokeEdge: 0.28 },
    }),
    // Gradient charcoal-slate cannon stockings on lower fore/hind legs (matches reference profile)
    cannon: mk('cannon', {
      seed: 37.2,
      ink: [0.24, 0.26, 0.31],
      emissive: [0.02, 0.02, 0.03],
      wyrm: { light: [0.95, 0.88, 0.54, 0.04], strokes: 'axis', strokeEdge: 0.30 },
    }),
    // Dark obsidian-iron flared hooves & muzzle nostrils
    hoof: mk('hoof', {
      seed: 44.5,
      ink: [0.11, 0.115, 0.14],
      emissive: [0.01, 0.01, 0.015],
      wyrm: { light: [0.90, 0.84, 0.50, 0.04], strokes: 'axis', strokeEdge: 0.32 },
    }),
    // Minimal dark walnut/espresso tack (saddle, bridle straps, girth)
    leather: mk('leather', {
      seed: 61.3,
      ink: [0.18, 0.13, 0.10],
      emissive: [0.02, 0.015, 0.01],
      wyrm: { light: [0.90, 0.82, 0.46, 0.03], strokes: 'axis', strokeEdge: 0.30 },
    }),
    // Brushed pewter/silver stirrups & curb bits
    metal: mk('metal', {
      seed: 73.1,
      ink: [0.70, 0.74, 0.82],
      emissive: [0.10, 0.12, 0.15],
      wyrm: { light: [1.25, 1.10, 0.70, 0.06], strokes: 'axis', strokeEdge: 0.20 },
    }),
    // Luminous flowing silver-white mane, forelock, tail & fetlock feathers
    hair: mk('hair', {
      seed: 88.9,
      side: THREE.DoubleSide,
      ink: [1.18, 1.20, 1.26],
      inkGlow: 0.28,
      emissive: [0.42, 0.48, 0.56],
      wyrm: { light: [1.18, 1.08, 0.74, 0.16], glow: [0, 0.24], strokes: 'axis', strokeEdge: 0.18 },
    }),
  };
}

/** Build anatomical 3-joint equine leg (FR/FL forelimb or BR/BL zig-zag hock hindlimb). */
function buildEquineLeg(isBack, mats) {
  const upper = new THREE.Group();
  const lower = new THREE.Group();
  const pastern = new THREE.Group();

  if (!isBack) {
    // Foreleg: muscular forearm + triceps swelling -> carpus knee -> dark cannon -> fetlock -> sloped pastern -> flared hoof
    const upperLen = 0.46;
    const lowerLen = 0.38;
    const pastLen = 0.16;

    // Upper shoulder cap & muscled forearm
    addMesh(upper, mergeGeometries([
      sub(ellipsoidGeometry(0.11, 0.19, 0.14, { widthSegs: 10, heightSegs: 8 }).translate(0, -0.06, 0.02), 0),
      sub(taperLimbY(upperLen, 0.092, 0.115, 0.048, 0.056, 0.016, 10, 5), 1),
    ]), mats.coat);

    lower.position.set(0, -upperLen, 0);
    upper.add(lower);
    // Knee (carpus) bulge + tapering darkened cannon stocking
    addMesh(lower, mergeGeometries([
      sub(ellipsoidGeometry(0.050, 0.056, 0.058, { widthSegs: 8, heightSegs: 6 }), 0),
      sub(taperLimbY(lowerLen, 0.043, 0.050, 0.036, 0.040, -0.004, 8, 4), 1),
    ]), mats.cannon);

    pastern.position.set(0, -lowerLen, 0);
    pastern.rotation.set(-0.34, 0, 0); // natural forward-sloping equine pastern!
    lower.add(pastern);
    addMesh(pastern, mergeGeometries([
      sub(ellipsoidGeometry(0.041, 0.042, 0.045, { widthSegs: 8, heightSegs: 6 }), 0),
      sub(taperLimbY(pastLen, 0.036, 0.038, 0.041, 0.044, 0, 8, 3), 1),
    ]), mats.coatShade);
    // Silver fetlock feathering trailing behind ankle
    addMesh(pastern, clean(place(tatterStrip(0.14, 0.044, { fork: true, curl: 0.16, seed: 301 }), 0, -0.01, -0.028, 0.35, 0, 0), 0), mats.hair);
    // Conical flared hoof leveled against floor
    addMesh(pastern, clean(place(taperLimbY(0.085, 0.044, 0.048, 0.058, 0.066, 0, 10, 2), 0, -pastLen + 0.02, 0.01, 0.32, 0, 0), 0), mats.hoof);
    return { upper, lower, pastern };
  }

  // Hindleg: sweeping thigh/gaskin angled slightly forward to stifle -> sharp backward hock -> slender vertical dark cannon -> sloped pastern -> hoof
  const upperLen = 0.50;
  const lowerLen = 0.40;
  const pastLen = 0.16;

  // Muscular gaskin & thigh sweeping forward (+Z) then tucked to stifle
  addMesh(upper, mergeGeometries([
    sub(ellipsoidGeometry(0.125, 0.22, 0.175, { widthSegs: 12, heightSegs: 8 }).translate(0, -0.08, 0.03), 0),
    sub(place(taperLimbY(upperLen, 0.105, 0.145, 0.052, 0.068, 0.020, 10, 5), 0, -0.02, 0.03, -0.26, 0, 0), 1),
  ]), mats.coat);

  lower.position.set(0, -upperLen * 0.92, -0.10);
  lower.rotation.set(0.16, 0, 0); // subtle forward cannon tilt from clean hock point
  upper.add(lower);
  addMesh(lower, mergeGeometries([
    sub(ellipsoidGeometry(0.050, 0.064, 0.068, { widthSegs: 8, heightSegs: 6 }).translate(0, 0.02, -0.018), 0),
    sub(taperLimbY(lowerLen, 0.044, 0.056, 0.036, 0.040, -0.005, 8, 4), 1),
  ]), mats.cannon);

  pastern.position.set(0, -lowerLen, 0);
  pastern.rotation.set(-0.42, 0, 0);
  lower.add(pastern);
  addMesh(pastern, mergeGeometries([
    sub(ellipsoidGeometry(0.041, 0.042, 0.045, { widthSegs: 8, heightSegs: 6 }), 0),
    sub(taperLimbY(pastLen, 0.036, 0.038, 0.041, 0.044, 0, 8, 3), 1),
  ]), mats.coatShade);
  addMesh(pastern, clean(place(tatterStrip(0.14, 0.044, { fork: true, curl: 0.16, seed: 407 }), 0, -0.01, -0.028, 0.35, 0, 0), 0), mats.hair);
  addMesh(pastern, clean(place(taperLimbY(0.085, 0.044, 0.048, 0.058, 0.066, 0, 10, 2), 0, -pastLen + 0.02, 0.01, 0.28, 0, 0), 0), mats.hoof);
  return { upper, lower, pastern };
}

/** Build articulated 3D ASCII Majestic Silver Warhorse rig. */
export function buildHorseModel(U) {
  const root = new THREE.Group();
  root.name = 'mount:warhorse';
  const M = createHorseMaterials(U);

  const body = new THREE.Group();
  body.position.set(0, 1.16, 0);
  root.add(body);

  // 1. Continuous Anatomical Lofted Equine Body (Brisket -> Pectorals -> Withers -> Dipped Back -> Loin -> Croup -> Dock)
  const bodyRings = [
    { y: 0.01, z: 0.90, rx: 0.04, ry: 0.05, rotX: 0.34, cleft: 0.2 }, // sternum cap
    { y: 0.01, z: 0.80, rx: 0.19, ry: 0.21, rotX: 0.28, cleft: 0.45 }, // pectoral chest
    { y: 0.05, z: 0.60, rx: 0.24, ry: 0.29, rotX: 0.14, pinchTop: 0.22 }, // shoulder girth
    { y: 0.11, z: 0.38, rx: 0.225, ry: 0.31, rotX: 0.04, pinchTop: 0.36 }, // prominent withers crest
    { y: 0.03, z: 0.12, rx: 0.23, ry: 0.255, rotX: 0, pinchTop: 0.14 }, // dipped rider saddle hollow
    { y: 0.02, z: -0.16, rx: 0.255, ry: 0.28, rotX: 0, flatBottom: 0.22 }, // deep sleek rib barrel
    { y: 0.07, z: -0.44, rx: 0.245, ry: 0.275, rotX: -0.05 }, // arched loin
    { y: 0.09, z: -0.66, rx: 0.24, ry: 0.27, rotX: -0.16, cleft: 0.25 }, // rounded croup / haunches
    { y: 0.06, z: -0.84, rx: 0.16, ry: 0.18, rotX: -0.30, cleft: 0.25 }, // buttock taper
    { y: 0.10, z: -0.92, rx: 0.04, ry: 0.05, rotX: -0.45 }, // dock close
  ];
  addMesh(body, sub(loftEquine(bodyRings, 18), 0), M.coat);

  // Subtle shoulder blade & gluteal muscle volumes for high-definition normal ASCII shading
  const muscles = mergeGeometries([
    sub(ellipsoidGeometry(0.10, 0.23, 0.21, { widthSegs: 10, heightSegs: 8 }).rotateX(-0.22).translate(-0.18, 0.01, 0.50), 0),
    sub(ellipsoidGeometry(0.10, 0.23, 0.21, { widthSegs: 10, heightSegs: 8 }).rotateX(-0.22).translate(0.18, 0.01, 0.50), 1),
    sub(ellipsoidGeometry(0.10, 0.24, 0.23, { widthSegs: 10, heightSegs: 8 }).rotateX(0.14).translate(-0.175, 0.04, -0.58), 0),
    sub(ellipsoidGeometry(0.10, 0.24, 0.23, { widthSegs: 10, heightSegs: 8 }).rotateX(0.14).translate(0.175, 0.04, -0.58), 1),
  ]);
  addMesh(body, muscles, M.coatShade);

  // Minimal slim dark leather war-saddle (seated tightly into dipped back so silhouette stays purely equine)
  const saddle = mergeGeometries([
    sub(loftEquine([
      { y: 0.275, z: -0.22, rx: 0.17, ry: 0.050 },
      { y: 0.270, z: -0.08, rx: 0.22, ry: 0.040 },
      { y: 0.250, z: 0.10, rx: 0.23, ry: 0.038 },
      { y: 0.270, z: 0.24, rx: 0.19, ry: 0.044 },
    ], 12), 0),
    sub(taperLimbY(0.40, 0.016, 0.024, 0.013, 0.018, 0, 6, 2).rotateZ(-0.18).translate(-0.23, 0.20, 0.06), 1),
    sub(taperLimbY(0.40, 0.016, 0.024, 0.013, 0.018, 0, 6, 2).rotateZ(0.18).translate(0.23, 0.20, 0.06), 1),
  ]);
  addMesh(body, saddle, M.leather);
  addMesh(body, mergeGeometries([
    sub(ring(0.044, 0.048, 0.012, 8).rotateY(Math.PI / 2).translate(-0.29, -0.17, 0.06), 0),
    sub(ring(0.044, 0.048, 0.012, 8).rotateY(Math.PI / 2).translate(0.29, -0.17, 0.06), 1),
  ]), M.metal);

  // 2. Proud Forward-Reaching Arched S-Curve Neck (sculpted loft with dorsal crest & throatlatch)
  const neck = new THREE.Group();
  neck.position.set(0, 0.14, 0.64);
  neck.rotation.set(0.52, 0, 0); // +X rotates +Y forward toward +Z in right-handed space!
  body.add(neck);

  const neckRings = [
    { y: -0.05, z: 0.00, rx: 0.20, ry: 0.26, rotX: -0.10, pinchTop: 0.30 },
    { y: 0.14, z: 0.04, rx: 0.17, ry: 0.22, rotX: -0.02, pinchTop: 0.38 },
    { y: 0.34, z: 0.05, rx: 0.145, ry: 0.185, rotX: 0.06, pinchTop: 0.42 },
    { y: 0.54, z: 0.02, rx: 0.12, ry: 0.15, rotX: 0.14, pinchTop: 0.40 },
    { y: 0.72, z: -0.03, rx: 0.10, ry: 0.13, rotX: 0.22, pinchTop: 0.28 },
  ];
  addMesh(neck, sub(loftEquine(neckRings, 14), 0), M.coat);

  // 8 Volumetric Spring-Animated Wavy Silver Mane Locks cascading thickly along neck crest & right shoulder
  const maneLocks = [];
  for (let i = 0; i < 8; i++) {
    const f = i / 7;
    const pivot = new THREE.Group();
    pivot.position.set(-0.025, 0.08 + f * 0.64, -0.115 - Math.sin(f * Math.PI) * 0.045);
    pivot.rotation.set(0.46 - f * 0.10, -0.28, 0.44 + (i % 2) * 0.14);
    neck.add(pivot);
    const lockLen = 0.48 + Math.sin(f * Math.PI) * 0.24;
    const lockW = 0.155 + (i % 2) * 0.035;
    const lockGeo = mergeGeometries([
      sub(foldLines(tatterStrip(lockLen, lockW, { fork: true, curl: 0.30, seed: 41 + i * 17 }), ribbonCrease(lockW, 0.4 + i * 0.35)), 0),
      sub(foldLines(tatterStrip(lockLen * 0.92, lockW * 0.88, { fork: true, curl: -0.26, seed: 97 + i * 13 }), ribbonCrease(lockW * 0.88, 1.2)).rotateY(Math.PI / 3).translate(-0.022, -0.01, 0.018), 1),
      sub(foldLines(tatterStrip(lockLen * 0.84, lockW * 0.80, { fork: true, curl: 0.22, seed: 151 + i * 19 }), ribbonCrease(lockW * 0.80, 1.9)).rotateY(-Math.PI / 3).translate(0.018, -0.015, -0.012), 0),
    ]);
    addMesh(pivot, lockGeo, M.hair);
    maneLocks.push({ pivot, baseRot: pivot.rotation.clone(), f });
  }

  // 3. Sculpted Equine Head (angled proudly forward-downward ~44 deg out ahead of the chest)
  const head = new THREE.Group();
  head.position.set(0, 0.74, -0.03);
  head.rotation.set(0.24, 0, 0); // net angle from horizontal ~44° down-forward
  neck.add(head);

  const headRings = [
    { y: 0.01, z: -0.14, rx: 0.04, ry: 0.04, rotX: 0 }, // poll close
    { y: 0.02, z: -0.07, rx: 0.102, ry: 0.118, rotX: 0, pinchTop: 0.15 }, // cranium
    { y: 0.00, z: 0.05, rx: 0.104, ry: 0.128, rotX: 0.06, pinchTop: 0.18 }, // broad jowl/cheekbone
    { y: -0.028, z: 0.19, rx: 0.076, ry: 0.095, rotX: 0.12, pinchTop: 0.22 }, // tapered bridge
    { y: -0.055, z: 0.33, rx: 0.056, ry: 0.068, rotX: 0.14, pinchTop: 0.18 }, // sleek upper muzzle
    { y: -0.072, z: 0.45, rx: 0.058, ry: 0.056, rotX: 0.12 }, // flared nostril bulb
    { y: -0.080, z: 0.51, rx: 0.032, ry: 0.030, rotX: 0.10 }, // velvety nose close
  ];
  const skullGeo = mergeGeometries([
    sub(loftEquine(headRings, 14), 0),
    // Hollowed pointed ears angled alertly upward-forward
    sub(place(taperLimbY(0.165, 0.038, 0.025, 0.005, 0.004, 0.005, 7, 3), -0.068, 0.125, -0.035, Math.PI - 0.18, 0, 0.20), 0),
    sub(place(taperLimbY(0.165, 0.038, 0.025, 0.005, 0.004, 0.005, 7, 3), 0.068, 0.125, -0.035, Math.PI - 0.18, 0, -0.20), 1),
  ]);
  addMesh(head, skullGeo, M.coat);

  // Dark velvet muzzle tip + nostril hollows + bright expressive dark eyes
  addMesh(head, mergeGeometries([
    sub(ellipsoidGeometry(0.056, 0.048, 0.064, { widthSegs: 10, heightSegs: 6 }).translate(0, -0.074, 0.46), 0),
    sub(ellipsoidGeometry(0.017, 0.018, 0.022, { widthSegs: 6, heightSegs: 4 }).translate(-0.088, 0.038, 0.08), 1),
    sub(ellipsoidGeometry(0.017, 0.018, 0.022, { widthSegs: 6, heightSegs: 4 }).translate(0.088, 0.038, 0.08), 1),
  ]), M.hoof);

  // Minimal thin leather bridle noseband & reins (zero armor plates covering face)
  addMesh(head, mergeGeometries([
    sub(ring(0.068, 0.082, 0.009, 12).rotateX(Math.PI / 2 - 0.12).translate(0, -0.042, 0.30), 0),
    sub(taperLimbY(0.46, 0.007, 0.009, 0.007, 0.009, 0, 5, 2).rotateX(1.38).rotateY(0.16).translate(-0.075, -0.05, 0.34), 1),
    sub(taperLimbY(0.46, 0.007, 0.009, 0.007, 0.009, 0, 5, 2).rotateX(1.38).rotateY(-0.16).translate(0.075, -0.05, 0.34), 1),
  ]), M.leather);

  // Twin Volumetric Forelock Hair Plumes sweeping boldly over poll & brow
  const forelock = [];
  for (let i = 0; i < 2; i++) {
    const flPivot = new THREE.Group();
    flPivot.position.set(i === 0 ? -0.028 : 0.028, 0.126, 0.018);
    flPivot.rotation.set(0.36, (i === 0 ? -0.28 : 0.22), i === 0 ? -0.18 : 0.20);
    head.add(flPivot);
    const flGeo = mergeGeometries([
      sub(foldLines(tatterStrip(0.34, 0.105, { fork: true, curl: 0.26, seed: 503 + i * 29 }), ribbonCrease(0.105, 0.5 + i)), i),
      sub(foldLines(tatterStrip(0.30, 0.090, { fork: true, curl: -0.22, seed: 557 + i * 23 }), ribbonCrease(0.090, 1.3 + i)).rotateY(Math.PI / 3), 1 - i),
    ]);
    addMesh(flPivot, clean(flGeo, i), M.hair);
    forelock.push({ pivot: flPivot, baseRot: flPivot.rotation.clone(), i });
  }

  // 4. Articulated 3-Segment Flowing Silver Tail (Dense 4-vane billowing plume matching hair test silhouette)
  const makePlume = (len, w, s0) => clean(mergeGeometries([
    sub(foldLines(tatterStrip(len, w, { fork: true, curl: 0.22, seed: s0 }), ribbonCrease(w, 0.4)), 0),
    sub(foldLines(tatterStrip(len * 0.95, w * 0.94, { fork: true, curl: -0.24, seed: s0 + 19 }), ribbonCrease(w * 0.94, 1.0)).rotateY(Math.PI / 4), 1),
    sub(foldLines(tatterStrip(len * 0.92, w * 0.90, { fork: true, curl: 0.20, seed: s0 + 37 }), ribbonCrease(w * 0.90, 1.6)).rotateY(Math.PI / 2), 0),
    sub(foldLines(tatterStrip(len * 0.88, w * 0.85, { fork: true, curl: -0.18, seed: s0 + 53 }), ribbonCrease(w * 0.85, 2.2)).rotateY(-Math.PI / 4), 1),
  ]), 0);

  const tail = new THREE.Group();
  tail.position.set(0, 0.13, -0.89);
  body.add(tail);
  addMesh(tail, makePlume(0.54, 0.24, 701), M.hair);

  const tailMid = new THREE.Group();
  tailMid.position.set(0, -0.40, -0.09);
  tail.add(tailMid);
  addMesh(tailMid, makePlume(0.52, 0.26, 733), M.hair);

  const tailTip = new THREE.Group();
  tailTip.position.set(0, -0.38, -0.09);
  tailMid.add(tailTip);
  addMesh(tailTip, makePlume(0.46, 0.22, 773), M.hair);

  // 5. 4 Anatomical 3-Jointed Legs (FR, FL, BR, BL)
  const mkLeg = (x, y, z, back) => {
    const leg = buildEquineLeg(back, M);
    leg.upper.position.set(x, y, z);
    body.add(leg.upper);
    return leg;
  };
  const legs = {
    FR: mkLeg(-0.17, -0.08, 0.56, false),
    FL: mkLeg(0.17, -0.08, 0.56, false),
    BR: mkLeg(-0.18, -0.03, -0.58, true),
    BL: mkLeg(0.18, -0.03, -0.58, true),
  };

  markCaster(root);
  const batch = U ? batchRigid(U, root) : null;
  const mats = Object.values(M);
  const dispose = () => {
    batch?.dispose?.();
    root.traverse((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
    for (const m of mats) m.dispose?.();
  };

  return {
    root,
    body,
    neck,
    head,
    tail,
    tailMid,
    tailTip,
    maneLocks,
    forelock,
    legs,
    M,
    mats,
    batch,
    saddleY: 1.56,
    dispose,
  };
}
