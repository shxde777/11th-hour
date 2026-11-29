import * as THREE from 'three';
import { createSurfaceGlyphMaterial, FLAG } from '../../render/materials.js';
import { ellipsoidGeometry, limbGeometry } from '../../render/glyphGeometry.js';
import { markCaster } from '../../render/pipeline.js';
import { batchRigid } from '../../render/rigidBatch.js';
import {
  boxGeometry, kiteGeometry, ring, spike, place,
  mergeGeometries, sub, tatterStrip, foldLines, ribbonCrease,
} from '../player/heroGeo.js';

// Sculpted 3D ASCII Spectral Warhorse (`FLAG.ART` charcoal hide, iron chamfron & saddle barding,
// glowing azure/ember mane & tail wisps) built to pair cleanly at Hero scale without plastic shaders.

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

function createHorseMaterials(U) {
  const mk = (name, o) => {
    const m = createSurfaceGlyphMaterial(U, {
      flag: FLAG.ART,
      wyrm: { key: [-0.45, 0.9, 0.95], envSat: 0.25, ...o.wyrm },
      seed: o.seed,
      glowMask: 1,
      inkGlow: o.inkGlow ?? 0,
      ink: o.ink,
      emissive: o.emissive ?? [0.35, 1.15, 2.0],
      side: o.side ?? THREE.FrontSide,
    });
    m.name = `horse:${name}`;
    return m;
  };
  return {
    hide: mk('hide', {
      seed: 31.4,
      ink: [0.11, 0.12, 0.16],
      wyrm: { light: [0.95, 0.85, 0.55, 0.04], strokes: 'axis', strokeEdge: 0.34 },
    }),
    hideShade: mk('hideShade', {
      seed: 42.1,
      ink: [0.06, 0.065, 0.09],
      wyrm: { light: [0.85, 0.78, 0.52, 0.03], strokes: 'axis', strokeEdge: 0.3 },
    }),
    barding: mk('barding', {
      seed: 55.2,
      ink: [0.28, 0.32, 0.40],
      wyrm: { light: [1.15, 1.0, 0.65, 0.05], strokes: 'axis', strokeEdge: 0.26 },
    }),
    trim: mk('trim', {
      seed: 68.9,
      ink: [0.76, 0.68, 0.50],
      wyrm: { light: [1.2, 1.05, 0.7, 0.05], strokes: 'axis', strokeEdge: 0.22 },
    }),
    leather: mk('leather', {
      seed: 79.3,
      ink: [0.26, 0.16, 0.12],
      wyrm: { light: [0.9, 0.78, 0.45, 0.03], strokes: 'axis', strokeEdge: 0.32 },
    }),
    spectral: mk('spectral', {
      seed: 91.7,
      side: THREE.DoubleSide,
      ink: [0.45, 1.45, 2.35],
      inkGlow: 0.72,
      emissive: [0.45, 1.45, 2.35],
      wyrm: { light: [0.45, 0.35, 0.55, 0.14], glow: [0, 0.75], strokes: 'axis', strokeEdge: 0.28 },
    }),
  };
}

function buildLegGeo(upperLen, lowerLen, isBack) {
  const up = clean(limbGeometry({ length: upperLen, r0: isBack ? 0.12 : 0.10, r1: 0.065, radial: 8, rings: 2, capSegs: 1 }).rotateX(Math.PI / 2), 0);
  const low = clean(limbGeometry({ length: lowerLen, r0: 0.058, r1: 0.045, radial: 7, rings: 2, capSegs: 1 }).rotateX(Math.PI / 2), 1);
  const hock = clean(ellipsoidGeometry(0.068, 0.068, 0.075, { widthSegs: 8, heightSegs: 6 }), 1);
  const hoof = clean(place(boxGeometry(0.11, 0.08, 0.13), 0, -lowerLen, 0.025, 0.08, 0, 0), 0);
  return { up, low: mergeGeometries([low, hock]), hoof };
}

/** Build articulated 3D ASCII Spectral Warhorse rig. */
export function buildHorseModel(U) {
  const root = new THREE.Group();
  root.name = 'mount:warhorse';
  const M = createHorseMaterials(U);

  const body = new THREE.Group();
  body.position.set(0, 1.18, 0);
  root.add(body);

  // Barrel ribcage + muscular hindquarters + chest breastplate
  const barrel = [
    clean(ellipsoidGeometry(0.32, 0.35, 0.78, { widthSegs: 14, heightSegs: 10 }).translate(0, 0, 0), 0),
    clean(ellipsoidGeometry(0.30, 0.34, 0.38, { widthSegs: 12, heightSegs: 8 }).translate(0, 0.03, 0.45), 1),
    clean(ellipsoidGeometry(0.30, 0.33, 0.38, { widthSegs: 12, heightSegs: 8 }).translate(0, 0.04, -0.46), 1),
  ];
  addMesh(body, mergeGeometries(barrel), M.hide);

  // Dark steel flank barding armor & breastplate collar + golden trim bands
  const armor = [
    clean(place(boxGeometry(0.58, 0.32, 0.46), 0, 0.06, 0.48, -0.22, 0, 0), 0),
    clean(place(boxGeometry(0.62, 0.28, 0.50), 0, 0.05, -0.46, 0.14, 0, 0), 1),
    clean(ring(0.34, 0.36, 0.06, 14).translate(0, 0.08, 0.58), 1),
    clean(place(kiteGeometry(0.14, 0.22, 0.05, { zNeg: 0.7 }), 0, -0.02, 0.73, -0.22, 0, 0), 1),
  ];
  addMesh(body, mergeGeometries(armor), M.barding);
  // Golden chestplate crest medallion + rear crupper armor straps
  addMesh(body, mergeGeometries([
    clean(ring(0.085, 0.085, 0.018, 10).translate(0, 0.04, 0.76), 0),
    clean(place(kiteGeometry(0.055, 0.09, 0.02, { zNeg: 0.6 }), 0, 0.04, 0.78), 1),
    clean(place(boxGeometry(0.045, 0.03, 0.36), -0.18, 0.31, -0.44, 0.12, -0.14, 0), 0),
    clean(place(boxGeometry(0.045, 0.03, 0.36), 0.18, 0.31, -0.44, 0.12, 0.14, 0), 0),
  ]), M.trim);

  // Leather war-saddle + cantle + stirrup straps on both flanks
  const saddle = mergeGeometries([
    clean(place(boxGeometry(0.46, 0.11, 0.48), 0, 0.33, 0.02), 0),
    clean(place(boxGeometry(0.44, 0.16, 0.14), 0, 0.40, -0.20, 0.24, 0, 0), 1),
    clean(place(boxGeometry(0.40, 0.14, 0.12), 0, 0.39, 0.24, -0.24, 0, 0), 1),
    clean(place(boxGeometry(0.04, 0.44, 0.06), -0.31, 0.08, 0.06, 0, 0, 0.08), 0),
    clean(place(boxGeometry(0.04, 0.44, 0.06), 0.31, 0.08, 0.06, 0, 0, -0.08), 0),
  ]);
  addMesh(body, saddle, M.leather);
  addMesh(body, mergeGeometries([
    clean(ring(0.055, 0.06, 0.016, 8).rotateY(Math.PI / 2).translate(-0.33, -0.15, 0.06), 0),
    clean(ring(0.055, 0.06, 0.016, 8).rotateY(Math.PI / 2).translate(0.33, -0.15, 0.06), 1),
  ]), M.trim);

  // Neck + armored neck guard + glowing spectral mane crest
  const neck = new THREE.Group();
  neck.position.set(0, 0.18, 0.62);
  neck.rotation.set(-0.58, 0, 0);
  body.add(neck);
  addMesh(neck, clean(limbGeometry({ length: 0.68, r0: 0.20, r1: 0.13, radial: 10, rings: 3, capSegs: 1 }).rotateX(-Math.PI / 2), 0), M.hide);
  // Neck crinet armor plates
  const crinet = [];
  for (let i = 0; i < 4; i++) {
    crinet.push(clean(place(boxGeometry(0.24 - i * 0.02, 0.12, 0.14), 0, 0.14 + i * 0.13, 0.06 - i * 0.01, -0.1, 0, 0), i & 1));
  }
  addMesh(neck, mergeGeometries(crinet), M.barding);

  // Spectral mane plumes along neck crest
  const mane = [];
  for (let i = 0; i < 5; i++) {
    mane.push(clean(place(tatterStrip(0.24, 0.055, { fork: true, curl: 0.18, seed: 31 + i * 11 }), 0, 0.14 + i * 0.11, -0.14, 0.45, 0, 0), i & 1));
  }
  addMesh(neck, mergeGeometries(mane), M.spectral);

  // Sculpted Horse Head + Iron Chamfron armor + spectral horns + glowing eyes
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0.04);
  head.rotation.set(1.22, 0, 0);
  neck.add(head);
  const skull = mergeGeometries([
    clean(ellipsoidGeometry(0.13, 0.14, 0.22, { widthSegs: 10, heightSegs: 8 }), 0),
    clean(place(boxGeometry(0.14, 0.13, 0.34), 0, -0.02, 0.24, 0.12, 0, 0), 1),
    clean(place(kiteGeometry(0.055, 0.11, 0.05, { zNeg: 0.6 }), -0.08, 0.14, -0.06, -0.18, 0, 0.2), 0),
    clean(place(kiteGeometry(0.055, 0.11, 0.05, { zNeg: 0.6 }), 0.08, 0.14, -0.06, -0.18, 0, -0.2), 0),
  ]);
  addMesh(head, skull, M.hide);
  // Steel Chamfron faceplate + central brow horn + nose bit & reins
  const chamfron = mergeGeometries([
    clean(place(boxGeometry(0.15, 0.06, 0.36), 0, 0.085, 0.21, 0.12, 0, 0), 0),
    clean(spike(0.18, 0.024, [0, 0.14, 0.12], [0, 0.68, 0.72], [0, 1, 0], 0.15, 5), 1),
    clean(ring(0.032, 0.032, 0.008, 8).rotateY(Math.PI / 2).translate(-0.085, -0.05, 0.33), 0),
    clean(ring(0.032, 0.032, 0.008, 8).rotateY(Math.PI / 2).translate(0.085, -0.05, 0.33), 0),
  ]);
  addMesh(head, chamfron, M.trim);
  // Leather reins sweeping back from bit toward saddle horn
  addMesh(head, mergeGeometries([
    clean(place(boxGeometry(0.012, 0.018, 0.46), -0.10, -0.06, 0.10, -0.16, 0.18, 0), 0),
    clean(place(boxGeometry(0.012, 0.018, 0.46), 0.10, -0.06, 0.10, -0.16, -0.18, 0), 0),
  ]), M.leather);
  // Spectral eyes + horned Torrent-like spectral antlers
  const headGlow = mergeGeometries([
    clean(ellipsoidGeometry(0.022, 0.018, 0.024, { widthSegs: 6, heightSegs: 4 }).translate(-0.11, 0.05, 0.06), 0),
    clean(ellipsoidGeometry(0.022, 0.018, 0.024, { widthSegs: 6, heightSegs: 4 }).translate(0.11, 0.05, 0.06), 0),
    clean(spike(0.28, 0.022, [-0.09, 0.16, -0.02], [-0.45, 0.92, -0.25], [0, 1, 0], 0.38, 5), 1),
    clean(spike(0.28, 0.022, [0.09, 0.16, -0.02], [0.45, 0.92, -0.25], [0, 1, 0], 0.38, 5), 1),
  ]);
  addMesh(head, headGlow, M.spectral);

  // Flowing multi-segment Spectral Tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.14, -0.78);
  body.add(tail);
  addMesh(tail, mergeGeometries([
    clean(foldLines(tatterStrip(0.68, 0.11, { fork: true, curl: 0.2, seed: 701 }), ribbonCrease(0.11, 0.5)), 0),
    clean(foldLines(tatterStrip(0.56, 0.085, { fork: true, curl: 0.26, seed: 719 }), ribbonCrease(0.085, 1.3)).translate(0.03, 0, -0.03), 1),
  ]), M.spectral);

  // 4 Articulated Legs (FR, FL, BR, BL)
  const mkLeg = (x, z, back) => {
    const upperLen = 0.54, lowerLen = 0.56;
    const g = buildLegGeo(upperLen, lowerLen, back);
    const upper = new THREE.Group();
    upper.position.set(x, -0.08, z);
    body.add(upper);
    addMesh(upper, g.up, M.hideShade);

    const lower = new THREE.Group();
    lower.position.set(0, -upperLen, 0);
    upper.add(lower);
    addMesh(lower, g.low, M.hide);
    addMesh(lower, g.hoof, M.trim);
    // Spectral fetlock wisp above hoof
    addMesh(lower, clean(place(tatterStrip(0.16, 0.04, { fork: true, curl: 0.12, seed: back ? 105 : 205 }), 0, -lowerLen + 0.12, -0.03, 0.3, 0, 0), 0), M.spectral);
    return { upper, lower };
  };

  const legs = {
    FR: mkLeg(-0.24, 0.52, false),
    FL: mkLeg(0.24, 0.52, false),
    BR: mkLeg(-0.24, -0.52, true),
    BL: mkLeg(0.24, -0.52, true),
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
    root, body, neck, head, tail, legs, M, mats, batch,
    saddleY: 1.56,
    dispose,
  };
}
