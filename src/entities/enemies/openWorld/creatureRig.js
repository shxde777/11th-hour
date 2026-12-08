import * as THREE from 'three';
import { createSurfaceGlyphMaterial, FLAG } from '../../../render/materials.js';
import { ellipsoidGeometry, limbGeometry } from '../../../render/glyphGeometry.js';
import { markCaster } from '../../../render/pipeline.js';
import { batchRigid } from '../../../render/rigidBatch.js';
import {
  boxGeometry, kiteGeometry, ring, spike, place,
  mergeGeometries, sub, tatterStrip,
} from '../../player/heroGeo.js';

/**
 * Shared Procedural 3D ASCII Anatomy Rig Builder (`src/entities/enemies/openWorld/creatureRig.js`).
 * Constructs distinct silhouettes, armor plates, wings, shields, bows, halberds, fangs, spider legs,
 * bells, astrolabe halos & clockwork wheels for all 20 Open World Bestiary creatures using `FLAG.ART`.
 */

function ensurePart(geo, p = 0) {
  if (!geo) return geo;
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position?.count ?? 0;
  if (!g.attributes.aGUV) g.setAttribute('aGUV', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  if (!g.attributes.aPart) g.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(n).fill(p), 1));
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

function createCreatureMaterials(U, spec) {
  const pal = spec.palette ?? {};
  const make = (name, opts) => {
    const m = createSurfaceGlyphMaterial(U, {
      flag: FLAG.ART,
      wyrm: { key: [-0.5, 0.9, 1.0], envSat: 0.25, ...opts.wyrm },
      seed: opts.seed,
      glowMask: 1,
      inkGlow: opts.inkGlow ?? 0,
      ink: opts.ink,
      emissive: opts.emissive ?? pal.accent ?? [1.2, 0.35, 0.14],
      side: opts.side ?? THREE.FrontSide,
    });
    m.name = `ow_${spec.id}:${name}`;
    return m;
  };

  return {
    main: make('main', {
      seed: 11.3,
      ink: pal.main ?? [0.45, 0.42, 0.38],
      wyrm: { light: [1.05, 0.88, 0.52, 0.04], strokes: 'axis', strokeEdge: 0.34 },
    }),
    shade: make('shade', {
      seed: 23.7,
      ink: pal.shade ?? [0.22, 0.20, 0.22],
      wyrm: { light: [0.92, 0.78, 0.48, 0.03], strokes: 'axis', strokeEdge: 0.30 },
    }),
    armor: make('armor', {
      seed: 37.9,
      ink: pal.armor ?? [0.26, 0.24, 0.28],
      wyrm: { light: [1.05, 0.95, 1.25, 0.03], strokes: 'axis', strokeEdge: 0.26 },
    }),
    tatter: make('tatter', {
      seed: 53.1,
      side: THREE.DoubleSide,
      ink: pal.tatter ?? [0.32, 0.12, 0.16],
      wyrm: { light: [1.0, 0.75, 0.42, 0.02], strokes: 'axis', strokeEdge: 0.36 },
    }),
    accent: make('accent', {
      seed: 67.5,
      ink: pal.accent ?? [1.45, 0.42, 0.20],
      inkGlow: 0.85,
      emissive: pal.accent ?? [1.45, 0.42, 0.20],
      wyrm: { light: [0.42, 0.25, 0.22, 0.12], glow: [0, 0.85], strokes: 'none' },
    }),
    edge: make('edge', {
      seed: 83.3,
      ink: pal.edge ?? [0.76, 0.72, 0.78],
      inkGlow: 0.28,
      emissive: pal.accent ?? [1.35, 0.38, 0.18],
      wyrm: { light: [1.05, 0.95, 1.38, 0.04], glow: [0, 0.28], strokes: 'axis', strokeEdge: 0.22 },
    }),
  };
}

function limbMesh(length, r0 = 0.045, r1 = 0.032) {
  const shaft = limbGeometry({ length: Math.max(0.06, length), r0, r1, radial: 7, rings: 2, capSegs: 1 });
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, -0.01, 0);
  const knob = ellipsoidGeometry(r0 * 1.15, r0 * 0.9, r0 * 1.05, { widthSegs: 8, heightSegs: 5 });
  return mergeGeometries([cleanPart(shaft, 0), cleanPart(knob, 1)]);
}

function buildWeaponGeometry(kind, M, weaponGroup, spec) {
  if (kind === 'bow') {
    const limbs = mergeGeometries([
      cleanPart(place(boxGeometry(0.03, 0.56, 0.036), 0, 0.26, 0.10, -0.32, 0, 0), 0),
      cleanPart(place(boxGeometry(0.03, 0.56, 0.036), 0, -0.26, 0.10, 0.32, 0, 0), 1),
      cleanPart(place(boxGeometry(0.012, 1.02, 0.012), 0, 0, -0.04), 1),
    ]);
    addMesh(weaponGroup, limbs, M.armor);
    addMesh(weaponGroup, cleanPart(place(kiteGeometry(0.024, 0.024, 0.68), 0, 0, 0.26, 0, 0, 0), 0), M.accent);
    return;
  }

  if (kind === 'halberd' || kind === 'crozier') {
    const len = kind === 'halberd' ? 1.85 : 1.72;
    addMesh(weaponGroup, cleanPart(limbGeometry({ length: len, r0: 0.020, r1: 0.016, radial: 7, rings: 2, capSegs: 1 }).translate(0, 0, -0.45), 0), M.shade);
    if (kind === 'halberd') {
      const head = mergeGeometries([
        cleanPart(place(kiteGeometry(0.024, 0.22, 0.42), 0, 0.10, len - 0.52, -0.2, 0, 0), 0),
        cleanPart(place(kiteGeometry(0.022, 0.09, 0.34), 0, -0.06, len - 0.30), 1),
      ]);
      addMesh(weaponGroup, head, M.edge);
    } else {
      const wheel = mergeGeometries([
        cleanPart(ring(0.14, 0.14, 0.02, 14).rotateY(Math.PI * 0.5).translate(0, 0, len - 0.35), 0),
        cleanPart(place(boxGeometry(0.022, 0.36, 0.022), 0, 0, len - 0.35), 1),
        cleanPart(place(boxGeometry(0.022, 0.022, 0.36), 0, 0, len - 0.35), 1),
      ]);
      addMesh(weaponGroup, wheel, M.armor);
      addMesh(weaponGroup, cleanPart(ellipsoidGeometry(0.05, 0.05, 0.05, { widthSegs: 8, heightSegs: 6 }).translate(0, 0, len - 0.35), 0), M.accent);
    }
    return;
  }

  if (kind === 'cleaver' || kind === 'morningstar') {
    if (kind === 'cleaver') {
      addMesh(weaponGroup, cleanPart(limbGeometry({ length: 1.45, r0: 0.024, r1: 0.020, radial: 7, rings: 2, capSegs: 1 }).translate(0, 0, -0.25), 0), M.shade);
      const blade = mergeGeometries([
        cleanPart(place(boxGeometry(0.032, 0.34, 1.08), 0, 0.14, 0.72), 0),
        cleanPart(place(kiteGeometry(0.026, 0.32, 0.26), 0, 0.14, 1.32), 1),
      ]);
      addMesh(weaponGroup, blade, M.edge);
    } else {
      addMesh(weaponGroup, cleanPart(limbGeometry({ length: 1.55, r0: 0.028, r1: 0.024, radial: 7, rings: 2, capSegs: 1 }).translate(0, 0, -0.22), 0), M.shade);
      const ball = [cleanPart(ellipsoidGeometry(0.24, 0.24, 0.24, { widthSegs: 10, heightSegs: 8 }).translate(0, 0, 1.38), 0)];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ball.push(cleanPart(spike(0.16, 0.038, [Math.cos(a) * 0.18, Math.sin(a) * 0.18, 1.38], [Math.cos(a), Math.sin(a), 0.15], [0, 0, 1], 0.15, 4), 1));
      }
      addMesh(weaponGroup, mergeGeometries(ball), M.edge);
    }
    return;
  }

  if (kind === 'twinDaggers') {
    addMesh(weaponGroup, cleanPart(place(kiteGeometry(0.028, 0.018, 0.62), 0, 0, 0.34), 0), M.edge);
    return;
  }

  if (kind === 'katana') {
    const hilt = cleanPart(limbGeometry({ length: 0.24, r0: 0.015, r1: 0.014, radial: 6, rings: 1 }).translate(0, 0, -0.12), 0);
    const tsuba = cleanPart(ring(0.042, 0.042, 0.008, 12).translate(0, 0, 0.11), 1);
    const blade = mergeGeometries([
      cleanPart(place(boxGeometry(0.016, 0.022, 0.94), 0, 0.018, 0.62, -0.04, 0, 0), 0),
      cleanPart(place(kiteGeometry(0.014, 0.020, 0.24), 0, 0.048, 1.15, -0.09, 0, 0), 1),
    ]);
    addMesh(weaponGroup, mergeGeometries([hilt, tsuba]), M.shade);
    addMesh(weaponGroup, blade, M.accent);
    return;
  }

  if (kind === 'greatsword' || kind === 'sword' || spec.archetype === 'automaton') {
    const bLen = kind === 'sword' ? 0.84 : 1.28;
    const bWid = kind === 'sword' ? 0.032 : 0.054;
    const hilt = mergeGeometries([
      cleanPart(limbGeometry({ length: 0.28, r0: 0.020, r1: 0.018, radial: 6, rings: 1, capSegs: 1 }).translate(0, 0, -0.14), 0),
      cleanPart(place(boxGeometry(bWid * 4.8, 0.028, 0.032), 0, 0, 0.12), 1),
    ]);
    const blade = mergeGeometries([
      cleanPart(place(boxGeometry(bWid, 0.016, bLen), 0, 0, 0.16 + bLen * 0.5), 0),
      cleanPart(place(kiteGeometry(bWid * 1.15, 0.014, 0.24), 0, 0, 0.18 + bLen + 0.08), 1),
    ]);
    addMesh(weaponGroup, hilt, M.armor);
    addMesh(weaponGroup, blade, M.edge);
    addMesh(weaponGroup, cleanPart(place(boxGeometry(bWid * 0.35, 0.022, bLen * 0.72), 0, 0, 0.20 + bLen * 0.38), 0), M.accent);
  }
}

function buildHumanoidCreature(root, body, M, spec) {
  const arch = spec.archetype;
  const tall = arch === 'juggernaut' ? 1.15 : 1.0;
  body.position.set(0, 0.98 * tall, 0);

  const pelvis = new THREE.Group();
  const torso = new THREE.Group();
  const head = new THREE.Group();
  body.add(pelvis);
  pelvis.add(torso);
  torso.position.set(0, 0.12, 0);
  torso.add(head);
  head.position.set(0, 0.50 * tall, 0);

  // Torso silhouette per archetype
  if (arch === 'wraith') {
    addMesh(pelvis, cleanPart(tatterStrip(0.32, 0.88, 3, { curve: 0.14, flare: 0.22, seed: 5 }).translate(0, 0.04, 0.05), 0), M.main);
    addMesh(pelvis, cleanPart(tatterStrip(0.30, 0.92, 3, { curve: -0.16, flare: 0.24, seed: 9 }).translate(0, 0.02, -0.05), 1), M.tatter);
    addMesh(torso, cleanPart(ellipsoidGeometry(0.20, 0.34, 0.16, { widthSegs: 10, heightSegs: 7 }).translate(0, 0.24, 0), 0), M.shade);
    addMesh(torso, cleanPart(tatterStrip(0.24, 0.65, 3, { curve: -0.12, flare: 0.18, seed: 13 }).translate(0, 0.38, -0.14), 0), M.tatter);
    if (spec.hasHalo) {
      const halo = [cleanPart(ring(0.26, 0.26, 0.018, 18).translate(0, 0.72, -0.04), 0)];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        halo.push(cleanPart(spike(0.14, 0.018, [Math.cos(a) * 0.26, 0.72 + Math.sin(a) * 0.26, -0.04], [Math.cos(a), Math.sin(a), 0], [0, 0, 1], 0.1, 4), 1));
      }
      addMesh(torso, mergeGeometries(halo), M.accent);
    }
    if (spec.id === 'voidArchon') {
      addMesh(torso, cleanPart(ellipsoidGeometry(0.14, 0.14, 0.14, { widthSegs: 10, heightSegs: 8 }).translate(-0.34, 0.26, 0.36), 0), M.armor);
      addMesh(torso, cleanPart(ring(0.19, 0.19, 0.014, 16).translate(-0.34, 0.26, 0.36), 1), M.accent);
    }
  } else if (arch === 'juggernaut') {
    const bulk = [
      cleanPart(place(boxGeometry(0.56, 0.56, 0.36), 0, 0.26, 0), 0),
      cleanPart(place(boxGeometry(0.32, 0.36, 0.30), -0.32, 0.42, 0.02, 0, 0, 0.15), 1),
      cleanPart(place(boxGeometry(0.32, 0.36, 0.30), 0.32, 0.42, 0.02, 0, 0, -0.15), 1),
    ];
    addMesh(torso, mergeGeometries(bulk), M.main);
    addMesh(torso, cleanPart(ellipsoidGeometry(0.16, 0.22, 0.18, { widthSegs: 8, heightSegs: 6 }).translate(0, 0.26, 0.12), 0), M.accent);
    if (spec.hasBells) {
      const bells = [];
      for (let i = -2; i <= 2; i++) {
        bells.push(cleanPart(ring(0.06, 0.09, 0.12, 8).translate(i * 0.12, -0.04, 0.18), i & 1));
      }
      addMesh(pelvis, mergeGeometries(bells), M.accent);
    }
    if (spec.hasSpires) {
      addMesh(torso, cleanPart(spike(0.34, 0.055, [-0.36, 0.56, -0.02], [-0.2, 1, 0], [0, 0, 1], 0.2, 5), 0), M.armor);
      addMesh(torso, cleanPart(spike(0.34, 0.055, [0.36, 0.56, -0.02], [0.2, 1, 0], [0, 0, 1], 0.2, 5), 1), M.armor);
    }
  } else if (arch === 'treant') {
    const bark = [
      cleanPart(place(boxGeometry(0.46, 0.62, 0.32), 0, 0.28, 0), 0),
      cleanPart(spike(0.46, 0.055, [-0.20, 0.62, 0], [-0.45, 0.9, 0.1], [0, 0, 1], 0.35, 5), 1),
      cleanPart(spike(0.46, 0.055, [0.20, 0.62, 0], [0.45, 0.9, 0.1], [0, 0, 1], 0.35, 5), 1),
    ];
    addMesh(torso, mergeGeometries(bark), M.main);
    addMesh(torso, cleanPart(ellipsoidGeometry(0.32, 0.18, 0.22, { widthSegs: 8, heightSegs: 6 }).translate(0, 0.54, 0), 0), M.armor);
    addMesh(torso, cleanPart(ellipsoidGeometry(0.11, 0.14, 0.08, { widthSegs: 8, heightSegs: 6 }).translate(0, 0.28, 0.16), 0), M.accent);
  } else if (arch === 'spectralSamurai' || arch === 'spectralGuardian') {
    // Spectral Japanese robed samurai silhouette with wide layered sleeves, pleated hakama & crimson crown halo
    addMesh(pelvis, cleanPart(tatterStrip(0.36, 0.72, 3, { curve: 0.12, flare: 0.18, seed: 41 }).translate(0, 0.04, 0.08), 0), M.main);
    addMesh(pelvis, cleanPart(tatterStrip(0.36, 0.74, 3, { curve: -0.14, flare: 0.20, seed: 47 }).translate(0, 0.02, -0.08), 1), M.main);
    addMesh(pelvis, cleanPart(tatterStrip(0.28, 0.68, 3, { curve: 0.08, flare: 0.22, seed: 53 }).rotateY(Math.PI * 0.5).translate(-0.14, 0.04, 0), 0), M.shade);
    addMesh(pelvis, cleanPart(tatterStrip(0.28, 0.68, 3, { curve: -0.08, flare: 0.22, seed: 59 }).rotateY(-Math.PI * 0.5).translate(0.14, 0.04, 0), 1), M.shade);
    addMesh(torso, cleanPart(place(boxGeometry(0.34, 0.48, 0.24), 0, 0.24, 0), 0), M.main);
    addMesh(torso, cleanPart(place(boxGeometry(0.18, 0.36, 0.26), 0, 0.26, 0.02), 1), M.shade);
    if (arch === 'spectralGuardian' || spec.hasHalo) {
      addMesh(torso, cleanPart(ring(0.26, 0.26, 0.018, 20).rotateX(Math.PI * 0.44).translate(0, 0.78, -0.04), 0), M.accent);
      addMesh(torso, cleanPart(ellipsoidGeometry(0.065, 0.065, 0.065, { widthSegs: 8, heightSegs: 6 }).translate(0.24, 0.26, 0.20), 0), M.accent);
    }
  } else if (arch === 'corruptedHollow') {
    // Gaunt dark corrupted skeletal humanoid silhouette from Reference Video 02
    addMesh(pelvis, cleanPart(place(boxGeometry(0.20, 0.10, 0.14), 0, 0.02, 0), 0), M.shade);
    addMesh(torso, cleanPart(place(boxGeometry(0.24, 0.42, 0.16), 0, 0.24, 0.02, 0.18, 0, 0), 0), M.main);
    addMesh(torso, cleanPart(tatterStrip(0.20, 0.46, 3, { curve: -0.18, flare: 0.24, seed: 61 }).translate(0, 0.38, -0.10), 1), M.tatter);
  } else {
    addMesh(pelvis, cleanPart(place(boxGeometry(0.24, 0.13, 0.16), 0, 0.02, 0), 0), M.shade);
    addMesh(pelvis, cleanPart(tatterStrip(0.20, 0.48, 3, { curve: 0.08, flare: 0.12, seed: 7 }).translate(0, 0.02, 0.09), 0), M.tatter);
    addMesh(pelvis, cleanPart(tatterStrip(0.22, 0.54, 3, { curve: -0.09, flare: 0.14, seed: 12 }).translate(0, 0.02, -0.09), 1), M.tatter);
    addMesh(torso, cleanPart(place(boxGeometry(0.32, 0.44, 0.22), 0, 0.24, 0), 0), M.main);
    addMesh(torso, cleanPart(tatterStrip(0.26, 0.68, 3, { curve: -0.14, flare: 0.22, seed: 19 }).translate(0, 0.42, -0.14), 0), M.tatter);
    addMesh(torso, cleanPart(ellipsoidGeometry(0.08, 0.10, 0.06, { widthSegs: 8, heightSegs: 6 }).translate(0, 0.26, 0.10), 0), M.accent);
    if (arch === 'ranger') {
      addMesh(torso, cleanPart(place(boxGeometry(0.09, 0.40, 0.09), -0.14, 0.26, -0.16, 0.12, 0, -0.25), 0), M.shade);
    }
  }

  // Head + Crown + Eyes
  const cranium = cleanPart(ellipsoidGeometry(0.10, 0.12, 0.11, { widthSegs: 10, heightSegs: 8 }).translate(0, 0.14, 0), 0);
  addMesh(head, cranium, M.armor);
  if (spec.hasCrown || arch === 'automaton') {
    const crown = [cleanPart(ring(0.11, 0.12, 0.03, 10).translate(0, 0.22, 0), 0)];
    for (let i = -2; i <= 2; i++) {
      crown.push(cleanPart(spike(0.10, 0.018, [Math.sin(i * 0.5) * 0.10, 0.23, Math.cos(i * 0.5) * 0.10], [Math.sin(i * 0.5) * 0.25, 1, Math.cos(i * 0.5) * 0.25], [0, 1, 0], 0.1, 4), 1));
    }
    addMesh(head, mergeGeometries(crown), arch === 'automaton' ? M.accent : M.edge);
  }
  addMesh(head, mergeGeometries([
    cleanPart(ellipsoidGeometry(0.018, 0.012, 0.018, { widthSegs: 6, heightSegs: 4 }).translate(-0.038, 0.15, 0.098), 0),
    cleanPart(ellipsoidGeometry(0.018, 0.012, 0.018, { widthSegs: 6, heightSegs: 4 }).translate(0.038, 0.15, 0.098), 1),
  ]), M.accent);

  // Automaton spinning shoulder gear wheels (Chrono Sentinel)
  let wheels = null;
  if (arch === 'automaton') {
    wheels = [];
    for (const s of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(s * 0.38, 0.58, -0.10);
      torso.add(wg);
      const geo = [cleanPart(ring(0.24, 0.24, 0.025, 16), 0)];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        geo.push(cleanPart(place(boxGeometry(0.026, 0.46, 0.02), 0, 0, 0, 0, 0, a), i & 1));
      }
      addMesh(wg, mergeGeometries(geo), M.accent);
      wheels.push(wg);
    }
  }

  // Arms & Legs
  const mkArm = (s) => {
    const upper = new THREE.Group();
    const fore = new THREE.Group();
    const wrist = new THREE.Group();
    torso.add(upper);
    upper.position.set(s * (arch === 'juggernaut' || arch === 'treant' ? 0.34 : 0.22), 0.44 * tall, 0);
    upper.add(fore);
    fore.position.set(0, -0.32 * tall, 0);
    fore.add(wrist);
    wrist.position.set(0, -0.30 * tall, 0);
    const r0 = arch === 'juggernaut' || arch === 'treant' ? 0.075 : 0.036;
    addMesh(upper, limbMesh(0.32 * tall, r0, r0 * 0.85), M.main);
    addMesh(upper, cleanPart(ellipsoidGeometry(r0 * 1.5, r0 * 1.3, r0 * 1.5, { widthSegs: 8, heightSegs: 6 }), 0), M.armor);
    addMesh(fore, limbMesh(0.30 * tall, r0 * 0.85, r0 * 0.7), M.shade);
    return { upper, fore, wrist };
  };
  const arms = { R: mkArm(-1), L: mkArm(1) };

  const legs = { R: { thigh: new THREE.Group(), shin: new THREE.Group() }, L: { thigh: new THREE.Group(), shin: new THREE.Group() } };
  if (arch !== 'wraith') {
    for (const s of [-1, 1]) {
      const lg = legs[s < 0 ? 'R' : 'L'];
      pelvis.add(lg.thigh);
      lg.thigh.position.set(s * 0.11, -0.02, 0);
      lg.thigh.add(lg.shin);
      lg.shin.position.set(0, -0.44 * tall, 0);
      const lr = arch === 'juggernaut' || arch === 'treant' ? 0.075 : 0.042;
      addMesh(lg.thigh, limbMesh(0.44 * tall, lr, lr * 0.82), M.main);
      addMesh(lg.shin, limbMesh(0.44 * tall, lr * 0.82, lr * 0.65), M.shade);
      addMesh(lg.shin, cleanPart(place(boxGeometry(0.085, 0.055, 0.17), 0, -0.44 * tall, 0.04), 0), M.armor);
    }
  }

  const weapon = new THREE.Group();
  arms.R.wrist.add(weapon);
  weapon.position.set(0, -0.02, 0.02);
  weapon.rotation.set(Math.PI * 0.44, 0, 0);
  buildWeaponGeometry(spec.weaponKind ?? 'sword', M, weapon, spec);

  if (spec.hasDaggers) {
    const offW = new THREE.Group();
    arms.L.wrist.add(offW);
    offW.position.set(0, -0.02, 0.02);
    offW.rotation.set(Math.PI * 0.44, 0, 0);
    buildWeaponGeometry('twinDaggers', M, offW, spec);
  }

  let shield = null;
  if (spec.shielded) {
    shield = new THREE.Group();
    arms.L.fore.add(shield);
    shield.position.set(0.08, -0.18, 0.04);
    shield.rotation.set(0.08, -0.25, -0.12);
    const tower = spec.tier === 'elite';
    const shH = tower ? 0.68 : 0.44;
    const shW = tower ? 0.44 : 0.34;
    addMesh(shield, cleanPart(place(boxGeometry(0.036, shH, shW), 0, 0, 0), 0), M.armor);
    addMesh(shield, mergeGeometries([
      cleanPart(place(boxGeometry(0.042, shH * 0.72, 0.04), 0.01, 0, 0), 0),
      cleanPart(place(boxGeometry(0.042, 0.04, shW * 0.68), 0.01, shH * 0.1, 0), 1),
    ]), spec.tier === 'elite' ? M.accent : M.tatter);
  }

  return { body, pelvis, torso, head, arms, legs, weapon, shield, wheels };
}

function buildQuadrupedOrMonster(root, body, M, spec) {
  const arch = spec.archetype;
  const isArach = arch === 'arachnid';
  const isDrake = arch === 'drake';
  const isSerp = arch === 'serpent';
  const isChimera = arch === 'chimera';
  const isBehemoth = arch === 'behemoth';
  const yBase = isSerp ? 0.95 : isArach ? 0.56 : 0.85;
  body.position.set(0, yBase, 0);

  const torso = new THREE.Group();
  const head = new THREE.Group();
  body.add(torso);
  torso.add(head);

  if (isSerp) {
    // Abyssal Leviathan: Sinuous multi-coil sea serpent with bioluminescent dorsal crest
    for (let i = 0; i < 6; i++) {
      const zOff = -i * 0.36;
      const yOff = Math.sin(i * 0.85) * 0.24 - 0.15;
      const r = 0.26 - i * 0.032;
      addMesh(torso, cleanPart(ellipsoidGeometry(r, r * 0.95, 0.28, { widthSegs: 10, heightSegs: 8 }).translate(0, yOff, zOff), i & 1), M.main);
      addMesh(torso, cleanPart(spike(0.26 - i * 0.025, 0.04, [0, yOff + r * 0.8, zOff], [0, 0.85, -0.45], [1, 0, 0], 0.25, 4), i & 1), M.accent);
    }
    head.position.set(0, 0.58, 0.42);
    addMesh(head, cleanPart(place(kiteGeometry(0.24, 0.18, 0.48), 0, 0, 0.18), 0), M.armor);
    addMesh(head, cleanPart(spike(0.32, 0.036, [0, 0.10, 0.02], [0, 0.5, -0.85], [1, 0, 0], 0.2, 4), 0), M.accent);
    addMesh(head, cleanPart(ellipsoidGeometry(0.03, 0.02, 0.03).translate(-0.08, 0.04, 0.22), 0), M.accent);
    addMesh(head, cleanPart(ellipsoidGeometry(0.03, 0.02, 0.03).translate(0.08, 0.04, 0.22), 1), M.accent);
    return { body, torso, head, arms: {}, legs: {} };
  }

  if (isArach) {
    // Abyssal Weaver: multi-eyed bulbous abdomen + 8 articulated spider legs
    addMesh(torso, cleanPart(ellipsoidGeometry(0.24, 0.18, 0.24, { widthSegs: 10, heightSegs: 8 }).translate(0, 0.04, 0.12), 0), M.main);
    addMesh(torso, cleanPart(ellipsoidGeometry(0.36, 0.30, 0.42, { widthSegs: 12, heightSegs: 10 }).translate(0, 0.16, -0.34), 0), M.armor);
    const eyes = [];
    for (let i = -2; i <= 2; i++) {
      eyes.push(cleanPart(ellipsoidGeometry(0.032, 0.032, 0.028).translate(i * 0.055, 0.08 + Math.abs(i) * 0.02, 0.34), i & 1));
      if (Math.abs(i) <= 1) eyes.push(cleanPart(ellipsoidGeometry(0.045, 0.045, 0.035).translate(i * 0.12, 0.32, -0.18), 0));
    }
    addMesh(torso, mergeGeometries(eyes), M.accent);
    head.position.set(0, 0.04, 0.26);
    const legs = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const lg = new THREE.Group();
        lg.position.set(side * 0.22, 0.02, 0.18 - i * 0.14);
        torso.add(lg);
        const legGeo = mergeGeometries([
          cleanPart(limbMesh(0.42, 0.028, 0.020).rotateZ(side * 1.1), 0),
          cleanPart(limbMesh(0.56, 0.022, 0.010).translate(side * 0.38, -0.02, 0), 1),
        ]);
        addMesh(lg, legGeo, M.shade);
        legs.push(lg);
      }
    }
    return { body, torso, head, arms: {}, legs: {}, spiderLegs: legs };
  }

  // Quadrupeds: Blight Hound / Plague Ravager / Emberdrake / Obsidian Behemoth / Pestilent Chimera
  const bodyLen = isBehemoth || isChimera || isDrake ? 0.92 : 0.72;
  const bodyW = isBehemoth ? 0.42 : isDrake || isChimera ? 0.30 : 0.22;
  addMesh(torso, cleanPart(ellipsoidGeometry(bodyW, bodyW * 0.92, bodyLen * 0.58, { widthSegs: 10, heightSegs: 8 }).translate(0, 0.04, 0), 0), M.main);
  if (spec.spined || isDrake || isBehemoth) {
    const spines = [];
    for (let i = 0; i < 5; i++) {
      spines.push(cleanPart(spike(0.24, 0.036, [0, bodyW * 0.85, 0.32 - i * 0.16], [0, 0.88, -0.35], [1, 0, 0], 0.18, 4), i & 1));
    }
    addMesh(torso, mergeGeometries(spines), isDrake || isBehemoth ? M.accent : M.armor);
  }
  if (spec.id === 'blightHound') {
    addMesh(torso, cleanPart(tatterStrip(0.20, 0.52, 2, { curve: 0.18, flare: 0.22, seed: 4 }).translate(0, 0.14, 0.06), 0), M.tatter);
  }

  head.position.set(0, 0.20, bodyLen * 0.54);
  if (isChimera) {
    // Lion head + Horned Goat head + Snake Tail-head
    addMesh(head, cleanPart(ellipsoidGeometry(0.18, 0.17, 0.22).translate(-0.12, 0.02, 0.14), 0), M.armor);
    addMesh(head, cleanPart(place(kiteGeometry(0.14, 0.14, 0.24), 0.14, 0.08, 0.12), 0), M.main);
    addMesh(head, cleanPart(spike(0.24, 0.026, [0.14, 0.14, 0.10], [0.25, 0.8, -0.5], [1, 0, 0], 0.25, 4), 1), M.shade);
    addMesh(head, cleanPart(ellipsoidGeometry(0.03, 0.022, 0.03).translate(-0.16, 0.06, 0.32), 0), M.accent);
    addMesh(head, cleanPart(ellipsoidGeometry(0.03, 0.022, 0.03).translate(0.14, 0.12, 0.32), 1), M.accent);
  } else if (isBehemoth) {
    // Massive Rhino Head with dual curved Horns
    addMesh(head, cleanPart(place(boxGeometry(0.32, 0.28, 0.40), 0, -0.04, 0.18), 0), M.main);
    addMesh(head, cleanPart(spike(0.48, 0.065, [0, 0.02, 0.34], [0, 0.55, 0.9], [1, 0, 0], 0.35, 6), 0), M.armor);
    addMesh(head, cleanPart(spike(0.26, 0.045, [0, 0.12, 0.22], [0, 0.7, 0.7], [1, 0, 0], 0.25, 5), 1), M.armor);
    addMesh(head, cleanPart(ellipsoidGeometry(0.032, 0.024, 0.032).translate(-0.14, 0.04, 0.30), 0), M.accent);
    addMesh(head, cleanPart(ellipsoidGeometry(0.032, 0.024, 0.032).translate(0.14, 0.04, 0.30), 1), M.accent);
  } else {
    // Wolf / Drake skull jaws
    addMesh(head, cleanPart(place(kiteGeometry(0.16, 0.14, 0.34), 0, 0.02, 0.16), 0), M.main);
    addMesh(head, cleanPart(ellipsoidGeometry(0.026, 0.02, 0.026).translate(-0.06, 0.06, 0.24), 0), M.accent);
    addMesh(head, cleanPart(ellipsoidGeometry(0.026, 0.02, 0.026).translate(0.06, 0.06, 0.24), 1), M.accent);
  }

  let wings = null;
  if (isDrake || isChimera) {
    wings = [];
    for (const s of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(s * 0.22, 0.20, 0.14);
      torso.add(wg);
      const wingGeo = mergeGeometries([
        cleanPart(place(boxGeometry(0.75, 0.04, 0.06), s * 0.36, 0.18, -0.05, 0, 0, s * 0.4), 0),
        cleanPart(tatterStrip(0.68, 0.72, 2, { curve: s * 0.1, flare: 0.18, seed: 2 }).rotateX(-Math.PI * 0.35).translate(s * 0.42, 0.10, -0.22), 1),
      ]);
      addMesh(wg, wingGeo, isDrake ? M.accent : M.tatter);
      wings.push(wg);
    }
  }

  const legs = { FL: new THREE.Group(), FR: new THREE.Group(), BL: new THREE.Group(), BR: new THREE.Group() };
  const slots = [
    ['FL', 1, 0.32], ['FR', -1, 0.32],
    ['BL', 1, -0.36], ['BR', -1, -0.36],
  ];
  for (const [k, s, z] of slots) {
    const lg = legs[k];
    lg.position.set(s * (bodyW * 0.78), -0.04, z);
    torso.add(lg);
    addMesh(lg, limbMesh(0.72, isBehemoth ? 0.095 : 0.055, isBehemoth ? 0.08 : 0.036), M.shade);
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.05, -bodyLen * 0.56);
  torso.add(tail);
  addMesh(tail, cleanPart(spike(0.76, 0.055, [0, 0, 0], [0, 0.25, -1], [0, 1, 0], 0.25, 6), 0), isChimera ? M.accent : M.tatter);

  return { body, torso, head, wings, legs, quad: legs, tail, arms: {} };
}

/** Build a complete rigid-batched 3D ASCII creature rig from BESTIARY_SPECS entry. */
export function buildCreatureModel(U, spec) {
  const root = new THREE.Group();
  root.name = `creature:${spec.id}`;
  const body = new THREE.Group();
  root.add(body);

  const M = createCreatureMaterials(U, spec);
  const arch = spec.archetype;
  const parts = (arch === 'quadrupedBeast' || arch === 'arachnid' || arch === 'drake' || arch === 'serpent' || arch === 'behemoth' || arch === 'chimera')
    ? buildQuadrupedOrMonster(root, body, M, spec)
    : buildHumanoidCreature(root, body, M, spec);

  const scale = spec.scale ?? 1.1;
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
    root,
    ...parts,
    M,
    mats,
    batch,
    spec,
    scale,
    dispose,
  };
}
