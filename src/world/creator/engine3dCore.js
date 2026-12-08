import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLAG } from '../../render/materials.js';
import { prep, paint, carve } from '../forest.js';

/**
 * 11th Hour 3D Engine Core (`src/world/creator/engine3dCore.js`).
 * Provides parametric Three.js geometry primitives, non-destructive modifiers,
 * 3D vertex sculpting, .OBJ import/export, starter model blueprints, undo/redo history,
 * and compilation into OBB/deck/ASCII-shader-compatible Game Objects for Testing
 * Sandbox & Open World Creator.
 */

export const ENGINE3D_PRIMITIVES = Object.freeze([
  { id: 'box', label: 'Box', category: 'basic' },
  { id: 'sphere', label: 'Sphere', category: 'basic' },
  { id: 'icosahedron', label: 'Facet Rock', category: 'basic' },
  { id: 'cylinder', label: 'Cylinder', category: 'basic' },
  { id: 'cone', label: 'Cone', category: 'basic' },
  { id: 'torus', label: 'Torus', category: 'basic' },
  { id: 'capsule', label: 'Capsule', category: 'basic' },
  { id: 'octahedron', label: 'Crystal', category: 'basic' },
  { id: 'wedge', label: 'Wedge/Ramp', category: 'arch' },
  { id: 'arch', label: 'Gothic Arch', category: 'arch' },
  { id: 'lathe', label: 'Lathe Vessel', category: 'procedural' },
  { id: 'extrude', label: 'Extrude Emblem', category: 'procedural' },
  { id: 'pipe', label: 'Curved Pipe', category: 'procedural' },
  { id: 'terrain_grid', label: 'Sculpt Plane', category: 'procedural' },
]);

export const ENGINE3D_MAT_KINDS = Object.freeze([
  { id: 'stone', label: 'Carved Stone' },
  { id: 'wood', label: 'Painted Timber' },
  { id: 'metal', label: 'Forged Metal' },
  { id: 'foliage', label: 'Swaying Foliage' },
  { id: 'slab', label: 'Walkable Slab' },
  { id: 'glow', label: 'Emissive Rune' },
]);

export const ENGINE3D_COLLISION_MODES = Object.freeze([
  { id: 'auto_obb', label: 'Auto OBB Solid Wall' },
  { id: 'walkable_deck', label: 'Walkable Top Deck' },
  { id: 'walkable_ramp', label: 'Walkable Slope Ramp' },
  { id: 'cylinder_prop', label: 'Cylinder Collider' },
  { id: 'none', label: 'No Collision (Visual)' },
]);

export const ENGINE3D_LATHE_PRESETS = Object.freeze({
  urn: [[0, 0], [0.35, 0], [0.58, 0.45], [0.42, 0.95], [0.24, 1.35], [0.38, 1.55], [0.32, 1.6]],
  pillar: [[0, 0], [0.65, 0], [0.65, 0.25], [0.44, 0.35], [0.38, 1.85], [0.44, 2.0], [0.68, 2.25], [0, 2.25]],
  lantern: [[0, 0], [0.25, 0], [0.45, 0.35], [0.48, 0.95], [0.65, 1.1], [0.18, 1.48], [0, 1.6]],
  blade: [[0, 0], [0.14, 0], [0.18, 0.35], [0.42, 0.45], [0.15, 0.55], [0.11, 2.1], [0, 2.45]],
  dome: [[0, 0], [0.95, 0], [0.92, 0.35], [0.76, 0.72], [0.45, 0.96], [0, 1.1]],
});

export const ENGINE3D_EXTRUDE_PRESETS = Object.freeze({
  hex: 6,
  star: 5,
  cross: 4,
  shield: 3,
  crown: 7,
});

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

function hash3(x, y, z, seed = 1) {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 19.31) * 43758.5453;
  return s - Math.floor(s);
}

export function hexToRgbNorm(hex) {
  const clean = String(hex ?? '#7b8794').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '8').slice(0, 6);
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [0.48, 0.52, 0.58];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function createDefaultPart(type = 'box', overrides = {}) {
  const uid = overrides.id ?? `part_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e5).toString(36)}`;
  const defaults = {
    box: { pos: [0, 0.75, 0], scale: [1.4, 1.5, 1.4], color: '#5b6675', matKind: 'stone' },
    sphere: { pos: [0, 0.9, 0], scale: [1.1, 1.1, 1.1], color: '#64748b', matKind: 'stone', segs: 16 },
    icosahedron: { pos: [0, 0.85, 0], scale: [1.3, 1.1, 1.2], color: '#4c5664', matKind: 'stone', detail: 1, strata: 0.25 },
    cylinder: { pos: [0, 1.0, 0], scale: [0.9, 2.0, 0.9], color: '#6b7280', matKind: 'stone', segs: 14 },
    cone: { pos: [0, 0.9, 0], scale: [1.0, 1.8, 1.0], color: '#785a3c', matKind: 'wood', segs: 12 },
    torus: { pos: [0, 1.5, 0], scale: [1.2, 1.2, 1.2], color: '#38bdf8', matKind: 'glow', anim: 'spinY' },
    capsule: { pos: [0, 1.0, 0], scale: [0.85, 1.5, 0.85], color: '#94a3b8', matKind: 'metal', segs: 10 },
    octahedron: { pos: [0, 1.2, 0], scale: [0.7, 1.5, 0.7], color: '#38bdf8', matKind: 'glow' },
    wedge: { pos: [0, 0.65, 0], scale: [1.8, 1.3, 2.2], color: '#5c6674', matKind: 'slab' },
    arch: { pos: [0, 0, 0], scale: [1.2, 1.2, 1.0], color: '#56616e', matKind: 'stone' },
    lathe: { pos: [0, 0, 0], scale: [1.0, 1.0, 1.0], color: '#8a6d4b', matKind: 'metal', preset: 'urn', segs: 16 },
    extrude: { pos: [0, 1.2, 0], scale: [1.0, 1.0, 1.0], color: '#c084fc', matKind: 'metal', preset: 'star' },
    pipe: { pos: [0, 0.2, 0], scale: [1.0, 1.0, 1.0], color: '#7c8a99', matKind: 'metal', segs: 18 },
    terrain_grid: { pos: [0, 0.08, 0], scale: [3.6, 1.0, 3.6], color: '#475569', matKind: 'stone', segs: 14, strata: 0.32 },
    custom_mesh: { pos: [0, 0, 0], scale: [1, 1, 1], color: '#6c7a89', matKind: 'stone' },
  };
  const d = defaults[type] ?? defaults.box;
  return {
    id: uid,
    name: overrides.name ?? `${type}_${uid.slice(-4)}`,
    type,
    visible: overrides.visible !== false,
    pos: [...(overrides.pos ?? d.pos)],
    rot: [...(overrides.rot ?? [0, 0, 0])],
    scale: [...(overrides.scale ?? d.scale)],
    matKind: overrides.matKind ?? d.matKind,
    color: overrides.color ?? d.color,
    moss: overrides.moss ?? (d.matKind === 'stone' ? 0.22 : 0),
    edge: overrides.edge ?? (d.matKind === 'metal' ? 0.82 : 0.35),
    ao: overrides.ao ?? 0.85,
    ink: overrides.ink ?? 1.0,
    sway: overrides.sway ?? (d.matKind === 'foliage' ? 0.45 : 0),
    glow: overrides.glow ?? (d.matKind === 'glow' ? 0.85 : 0),
    anim: overrides.anim ?? d.anim ?? 'none',
    segs: overrides.segs ?? d.segs ?? 12,
    detail: overrides.detail ?? d.detail ?? 1,
    preset: overrides.preset ?? d.preset ?? 'urn',
    twist: overrides.twist ?? 0,
    taper: overrides.taper ?? 0,
    bend: overrides.bend ?? 0,
    strata: overrides.strata ?? d.strata ?? 0,
    wave: overrides.wave ?? 0,
    mirrorX: !!overrides.mirrorX,
    customPositions: Array.isArray(overrides.customPositions) ? [...overrides.customPositions] : null,
  };
}

function buildWedgeGeometry() {
  // Unit prism (width=1, height=1, depth=1) sloping from y=-0.5 at z=+0.5 up to y=+0.5 at z=-0.5
  const g = new THREE.BufferGeometry();
  const hw = 0.5, hh = 0.5, hd = 0.5;
  const pts = [
    // Bottom face (y = -hh)
    [-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd],
    [-hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd],
    // Back vertical face (z = -hd)
    [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd],
    [-hw, -hh, -hd], [hw, hh, -hd], [hw, -hh, -hd],
    // Sloped ramp top face (-hd/+hh to +hd/-hh)
    [-hw, hh, -hd], [-hw, -hh, hd], [hw, -hh, hd],
    [-hw, hh, -hd], [hw, -hh, hd], [hw, hh, -hd],
    // Left triangle face (x = -hw)
    [-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, -hd],
    // Right triangle face (x = +hw)
    [hw, -hh, -hd], [hw, hh, -hd], [hw, -hh, hd],
  ];
  const arr = new Float32Array(pts.length * 3);
  pts.forEach((p, idx) => { arr[idx * 3] = p[0]; arr[idx * 3 + 1] = p[1]; arr[idx * 3 + 2] = p[2]; });
  g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  g.computeVertexNormals();
  return g;
}

function buildArchGeometry(segs = 12) {
  const s = new THREE.Shape();
  const ow = 1.4, ih = 2.1, oh = 2.9, iw = 0.82;
  s.moveTo(-ow, 0);
  s.lineTo(-iw, 0);
  s.lineTo(-iw, ih);
  const steps = Math.max(6, Math.min(20, Math.round(segs)));
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI - (i / steps) * Math.PI;
    s.lineTo(Math.cos(a) * iw, ih + Math.sin(a) * iw * 0.95);
  }
  s.lineTo(iw, 0);
  s.lineTo(ow, 0);
  s.lineTo(ow, oh);
  s.lineTo(-ow, oh);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1 });
  geo.translate(0, 0, -0.36);
  return geo;
}

function buildExtrudeEmblemGeometry(preset = 'star') {
  const s = new THREE.Shape();
  if (preset === 'cross') {
    const t = 0.28, a = 0.9;
    s.moveTo(-t, a); s.lineTo(t, a); s.lineTo(t, t); s.lineTo(a, t);
    s.lineTo(a, -t); s.lineTo(t, -t); s.lineTo(t, -a); s.lineTo(-t, -a);
    s.lineTo(-t, -t); s.lineTo(-a, -t); s.lineTo(-a, t); s.lineTo(-t, t);
  } else if (preset === 'shield') {
    s.moveTo(-0.75, 0.95);
    s.lineTo(0.75, 0.95);
    s.lineTo(0.8, 0.05);
    s.lineTo(0, -1.05);
    s.lineTo(-0.8, 0.05);
  } else if (preset === 'crown') {
    s.moveTo(-0.9, -0.55); s.lineTo(-0.95, 0.55); s.lineTo(-0.45, 0.05);
    s.lineTo(0, 0.75); s.lineTo(0.45, 0.05); s.lineTo(0.95, 0.55); s.lineTo(0.9, -0.55);
  } else if (preset === 'hex') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (i === 0) s.moveTo(Math.cos(a) * 0.85, Math.sin(a) * 0.85);
      else s.lineTo(Math.cos(a) * 0.85, Math.sin(a) * 0.85);
    }
  } else {
    // 5-pointed star
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI * 0.5;
      const r = i % 2 === 0 ? 0.95 : 0.42;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1 });
  geo.translate(0, 0, -0.17);
  return geo;
}

export function createBasePrimitiveGeometry(part) {
  const segs = clamp(Math.round(part.segs ?? 12), 4, 32);
  const detail = clamp(Math.round(part.detail ?? 1), 0, 2);
  let raw;
  switch (part.type) {
    case 'sphere':
      raw = new THREE.SphereGeometry(0.65, segs, Math.max(6, Math.round(segs * 0.65)));
      break;
    case 'icosahedron':
      raw = new THREE.IcosahedronGeometry(0.72, detail);
      break;
    case 'cylinder':
      raw = new THREE.CylinderGeometry(0.55, 0.55, 1.0, segs);
      break;
    case 'cone':
      raw = new THREE.ConeGeometry(0.68, 1.0, segs);
      break;
    case 'torus':
      raw = new THREE.TorusGeometry(0.65, 0.16, Math.max(6, Math.round(segs * 0.6)), segs * 2);
      break;
    case 'capsule':
      raw = new THREE.CapsuleGeometry(0.42, 0.72, 4, segs);
      break;
    case 'octahedron':
      raw = new THREE.OctahedronGeometry(0.72, Math.min(1, detail));
      break;
    case 'wedge':
      raw = buildWedgeGeometry();
      break;
    case 'arch':
      raw = buildArchGeometry(segs);
      break;
    case 'lathe': {
      const pts = (ENGINE3D_LATHE_PRESETS[part.preset] ?? ENGINE3D_LATHE_PRESETS.urn).map(([r, y]) => new THREE.Vector2(r, y));
      raw = new THREE.LatheGeometry(pts, segs);
      break;
    }
    case 'extrude':
      raw = buildExtrudeEmblemGeometry(part.preset);
      break;
    case 'pipe': {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.9, 0, 0),
        new THREE.Vector3(-0.45, 0.9, 0.2),
        new THREE.Vector3(0.45, 1.05, -0.2),
        new THREE.Vector3(0.9, 0.15, 0),
      ]);
      raw = new THREE.TubeGeometry(curve, segs, 0.18, 8, false);
      break;
    }
    case 'terrain_grid': {
      raw = new THREE.BoxGeometry(1, 0.18, 1, segs, 1, segs);
      break;
    }
    case 'box':
    default:
      raw = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2);
      break;
  }
  const clean = prep(raw);
  raw.dispose();
  return clean;
}

export function applyMeshModifiers(geo, part) {
  const pos = geo.attributes.position;
  if (!pos) return geo;
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const minY = bb.min.y;
  const h = Math.max(0.05, bb.max.y - minY);
  const twistRad = (part.twist ?? 0) * DEG;
  const taper = part.taper ?? 0;
  const bend = part.bend ?? 0;
  const strata = part.strata ?? 0;
  const wave = part.wave ?? 0;

  if (Math.abs(twistRad) > 1e-4 || Math.abs(taper) > 1e-4 || Math.abs(bend) > 1e-4 || Math.abs(strata) > 1e-4 || Math.abs(wave) > 1e-4) {
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const t = clamp((y - minY) / h, 0, 1);

      if (Math.abs(taper) > 1e-4) {
        const s = Math.max(0.12, 1 + taper * t);
        x *= s;
        z *= s;
      }
      if (Math.abs(twistRad) > 1e-4) {
        const a = twistRad * t;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = x * ca - z * sa;
        const nz = x * sa + z * ca;
        x = nx;
        z = nz;
      }
      if (Math.abs(bend) > 1e-4) {
        x += Math.pow(t, 1.65) * bend;
        y -= Math.abs(bend) * 0.15 * t;
      }
      if (Math.abs(wave) > 1e-4) {
        y += Math.sin(x * 4.5 + z * 3.8) * wave;
      }
      if (Math.abs(strata) > 1e-4) {
        const qx = Math.round(x * 6) / 6;
        const qy = Math.round(y * 5) / 5;
        const qz = Math.round(z * 6) / 6;
        const n = (hash3(qx, qy, qz, 7) - 0.5) * 2.0 * strata;
        const d = Math.hypot(x, z) || 1;
        x += (x / d) * n * 0.55;
        z += (z / d) * n * 0.55;
        y += n * 0.35;
      }
      pos.setXYZ(i, x, y, z);
    }
    pos.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildPartGeometry(part) {
  let geo;
  if (Array.isArray(part.customPositions) && part.customPositions.length >= 9) {
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(part.customPositions, 3));
  } else {
    geo = createBasePrimitiveGeometry(part);
  }
  applyMeshModifiers(geo, part);
  if (part.mirrorX) {
    const mir = geo.clone();
    const mp = mir.attributes.position;
    for (let i = 0; i < mp.count; i += 3) {
      // Flip X and reverse triangle winding so normals stay outward
      const x0 = -mp.getX(i), y0 = mp.getY(i), z0 = mp.getZ(i);
      const x1 = -mp.getX(i + 1), y1 = mp.getY(i + 1), z1 = mp.getZ(i + 1);
      const x2 = -mp.getX(i + 2), y2 = mp.getY(i + 2), z2 = mp.getZ(i + 2);
      mp.setXYZ(i, x0, y0, z0);
      mp.setXYZ(i + 1, x2, y2, z2);
      mp.setXYZ(i + 2, x1, y1, z1);
    }
    mp.needsUpdate = true;
    mir.computeVertexNormals();
    const combined = mergeGeometries([geo, mir]);
    geo.dispose();
    mir.dispose();
    geo = combined ?? geo;
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  return geo;
}

/**
 * Interactive 3D Sculpt Brush directly on part vertex buffers (local coordinates).
 * Automatically freezes modifiers into `part.customPositions` on first stroke.
 */
export function sculptPartVertices(part, localPoint, { mode = 'inflate', radius = 0.45, strength = 0.14 } = {}) {
  if (!part || !localPoint) return false;
  if (!Array.isArray(part.customPositions)) {
    const baked = buildPartGeometry({ ...part, mirrorX: false });
    part.customPositions = Array.from(baked.attributes.position.array);
    part.twist = 0;
    part.taper = 0;
    part.bend = 0;
    part.strata = 0;
    part.wave = 0;
    baked.dispose();
  }
  const arr = part.customPositions;
  const r2 = Math.max(0.05, radius) ** 2;
  let moved = 0;
  for (let i = 0; i + 2 < arr.length; i += 3) {
    const vx = arr[i], vy = arr[i + 1], vz = arr[i + 2];
    const dx = vx - localPoint.x;
    const dy = vy - localPoint.y;
    const dz = vz - localPoint.z;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > r2) continue;
    const w = Math.pow(1 - Math.sqrt(d2 / r2), 1.6);
    if (mode === 'flatten') {
      arr[i + 1] += (localPoint.y - vy) * clamp(strength * w * 2.2, 0, 0.7);
    } else if (mode === 'pinch') {
      const pull = clamp(strength * w * 1.4, 0, 0.65);
      arr[i] += (localPoint.x - vx) * pull;
      arr[i + 1] += (localPoint.y - vy) * pull;
      arr[i + 2] += (localPoint.z - vz) * pull;
    } else if (mode === 'crag') {
      const n = (hash3(Math.round(vx * 8), Math.round(vy * 8), Math.round(vz * 8), 11) - 0.5) * 2.0;
      const len = Math.hypot(vx, vy, vz) || 1;
      arr[i] += (vx / len) * n * strength * w;
      arr[i + 1] += (vy / len) * n * strength * w;
      arr[i + 2] += (vz / len) * n * strength * w;
    } else if (mode === 'smooth') {
      arr[i] += (localPoint.x - vx) * strength * w * 0.35;
      arr[i + 1] += (localPoint.y - vy) * strength * w * 0.35;
      arr[i + 2] += (localPoint.z - vz) * strength * w * 0.35;
    } else {
      // 'inflate' (or push outward along vector from origin/hit center)
      const ox = d2 > 1e-4 ? dx : vx;
      const oy = d2 > 1e-4 ? dy : vy;
      const oz = d2 > 1e-4 ? dz : vz;
      const len = Math.hypot(ox, oy, oz) || 1;
      arr[i] += (ox / len) * strength * w;
      arr[i + 1] += (oy / len) * strength * w;
      arr[i + 2] += (oz / len) * strength * w;
    }
    moved++;
  }
  return moved > 0;
}

export function parseObjToModelParts(objText, name = 'imported_obj') {
  const verts = [];
  const tris = [];
  for (const rawLine of String(objText ?? '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const tokens = line.split(/\s+/);
    if (tokens[0] === 'v' && tokens.length >= 4) {
      verts.push([parseFloat(tokens[1]) || 0, parseFloat(tokens[2]) || 0, parseFloat(tokens[3]) || 0]);
    } else if (tokens[0] === 'f' && tokens.length >= 4) {
      const idx = tokens.slice(1).map((t) => {
        const vi = parseInt(t.split('/')[0], 10);
        return vi < 0 ? verts.length + vi : vi - 1;
      }).filter((n) => n >= 0 && n < verts.length);
      for (let i = 1; i + 1 < idx.length; i++) {
        tris.push(verts[idx[0]], verts[idx[i]], verts[idx[i + 1]]);
      }
    }
  }
  if (!tris.length) throw new Error('No triangle faces found in .OBJ');
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const [x, y, z] of tris) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const span = Math.max(0.01, maxX - minX, maxY - minY, maxZ - minZ);
  const scale = 2.4 / span;
  const flat = [];
  for (const [x, y, z] of tris) {
    flat.push((x - cx) * scale, (y - minY) * scale, (z - cz) * scale);
  }
  return [createDefaultPart('custom_mesh', { name: name || 'imported_mesh', customPositions: flat, matKind: 'stone' })];
}

export function createModelTemplate(templateId = 'runic_obelisk') {
  const templates = {
    blank: {
      name: 'Custom 3D Model',
      category: 'custom_3d',
      collisionMode: 'auto_obb',
      parts: [createDefaultPart('box', { name: 'base_block', pos: [0, 0.75, 0], scale: [1.5, 1.5, 1.5] })],
    },
    runic_obelisk: {
      name: 'Runic Obsidian Obelisk',
      category: 'monument',
      collisionMode: 'auto_obb',
      lightEnabled: true,
      lightColor: '#38bdf8',
      lightIntensity: 2.2,
      parts: [
        createDefaultPart('box', { name: 'plinth_base', pos: [0, 0.25, 0], scale: [2.4, 0.5, 2.4], color: '#3b4252', matKind: 'stone', moss: 0.45 }),
        createDefaultPart('box', { name: 'plinth_step', pos: [0, 0.65, 0], scale: [1.7, 0.35, 1.7], color: '#4c566a', matKind: 'stone', edge: 0.55 }),
        createDefaultPart('cylinder', { name: 'obelisk_shaft', pos: [0, 2.35, 0], scale: [0.88, 3.1, 0.88], segs: 4, rot: [0, 45, 0], taper: -0.45, twist: 12, color: '#2b323d', matKind: 'metal', edge: 0.85 }),
        createDefaultPart('octahedron', { name: 'apex_crystal', pos: [0, 4.35, 0], scale: [0.45, 0.85, 0.45], color: '#38bdf8', matKind: 'glow', glow: 1.0, anim: 'float' }),
        createDefaultPart('torus', { name: 'orbital_rune_ring', pos: [0, 3.2, 0], scale: [1.15, 1.15, 1.15], rot: [22, 0, 14], color: '#67e8f9', matKind: 'glow', glow: 0.9, anim: 'spinY' }),
      ],
    },
    pagoda_shrine: {
      name: 'Lantern Shrine Pagoda',
      category: 'structure',
      collisionMode: 'auto_obb',
      lightEnabled: true,
      lightColor: '#ffb35c',
      lightIntensity: 2.0,
      parts: [
        createDefaultPart('box', { name: 'stone_dais', pos: [0, 0.22, 0], scale: [3.6, 0.44, 3.6], color: '#525b66', matKind: 'slab', moss: 0.35 }),
        createDefaultPart('cylinder', { name: 'pillar_fl', pos: [-1.1, 1.45, 1.1], scale: [0.28, 2.1, 0.28], color: '#5c3322', matKind: 'wood' }),
        createDefaultPart('cylinder', { name: 'pillar_fr', pos: [1.1, 1.45, 1.1], scale: [0.28, 2.1, 0.28], color: '#5c3322', matKind: 'wood' }),
        createDefaultPart('cylinder', { name: 'pillar_bl', pos: [-1.1, 1.45, -1.1], scale: [0.28, 2.1, 0.28], color: '#5c3322', matKind: 'wood' }),
        createDefaultPart('cylinder', { name: 'pillar_br', pos: [1.1, 1.45, -1.1], scale: [0.28, 2.1, 0.28], color: '#5c3322', matKind: 'wood' }),
        createDefaultPart('cone', { name: 'tier1_roof', pos: [0, 2.95, 0], rot: [0, 45, 0], scale: [4.2, 1.1, 4.2], segs: 4, color: '#2e3440', matKind: 'stone', moss: 0.25 }),
        createDefaultPart('lathe', { name: 'center_lantern', pos: [0, 0.44, 0], scale: [0.75, 0.75, 0.75], preset: 'lantern', color: '#f59e0b', matKind: 'glow', glow: 0.9 }),
      ],
    },
    gothic_arch_gate: {
      name: 'Ashlar Archway Gate',
      category: 'monument',
      collisionMode: 'none',
      parts: [
        createDefaultPart('arch', { name: 'stone_portal', pos: [0, 0, 0], scale: [1.35, 1.35, 1.2], color: '#545f6d', matKind: 'stone', moss: 0.32 }),
        createDefaultPart('box', { name: 'buttress_left', pos: [-1.95, 1.6, 0], scale: [0.75, 3.2, 1.25], taper: -0.25, color: '#454f5b', matKind: 'stone' }),
        createDefaultPart('box', { name: 'buttress_right', pos: [1.95, 1.6, 0], scale: [0.75, 3.2, 1.25], taper: -0.25, color: '#454f5b', matKind: 'stone' }),
        createDefaultPart('octahedron', { name: 'keystone_rune', pos: [0, 3.7, 0.42], scale: [0.32, 0.48, 0.22], color: '#fb7185', matKind: 'glow', glow: 0.95 }),
      ],
    },
    crystal_cluster: {
      name: 'Astral Crystal Spire',
      category: 'rock',
      collisionMode: 'cylinder_prop',
      lightEnabled: true,
      lightColor: '#38bdf8',
      lightIntensity: 1.8,
      parts: [
        createDefaultPart('icosahedron', { name: 'slate_bed', pos: [0, 0.45, 0], scale: [2.1, 0.72, 1.85], strata: 0.32, color: '#39424e', matKind: 'stone', moss: 0.4 }),
        createDefaultPart('octahedron', { name: 'main_spire', pos: [0, 1.6, 0], scale: [0.68, 2.2, 0.68], rot: [4, 15, -6], color: '#38bdf8', matKind: 'glow', glow: 0.95 }),
        createDefaultPart('octahedron', { name: 'side_crystal_l', pos: [-0.65, 1.1, 0.32], scale: [0.42, 1.45, 0.42], rot: [15, 0, 26], color: '#22d3ee', matKind: 'glow', glow: 0.85 }),
        createDefaultPart('octahedron', { name: 'side_crystal_r', pos: [0.68, 1.05, -0.28], scale: [0.38, 1.35, 0.38], rot: [-18, 25, -24], color: '#60a5fa', matKind: 'glow', glow: 0.85 }),
      ],
    },
    heroic_statue: {
      name: 'Fallen Knight Statue',
      category: 'monument',
      collisionMode: 'auto_obb',
      parts: [
        createDefaultPart('box', { name: 'pedestal', pos: [0, 0.45, 0], scale: [2.0, 0.9, 2.0], color: '#47515e', matKind: 'stone', moss: 0.38 }),
        createDefaultPart('cylinder', { name: 'knight_torso', pos: [0, 1.85, 0], scale: [0.85, 1.85, 0.58], taper: 0.25, color: '#64748b', matKind: 'metal', edge: 0.8 }),
        createDefaultPart('sphere', { name: 'knight_helm', pos: [0, 3.05, 0.05], scale: [0.48, 0.54, 0.48], color: '#708090', matKind: 'metal', edge: 0.9 }),
        createDefaultPart('lathe', { name: 'greatsword', pos: [0.55, 0.95, 0.45], rot: [8, 0, -10], scale: [0.9, 0.95, 0.9], preset: 'blade', color: '#94a3b8', matKind: 'metal', edge: 0.95 }),
      ],
    },
  };
  const chosen = templates[templateId] ?? templates.runic_obelisk;
  return {
    id: `model_${Date.now().toString(36)}`,
    name: chosen.name,
    category: chosen.category,
    collisionMode: chosen.collisionMode,
    inspectText: '',
    lightEnabled: !!chosen.lightEnabled,
    lightColor: chosen.lightColor ?? '#ffaa55',
    lightIntensity: chosen.lightIntensity ?? 1.8,
    parts: chosen.parts.map((p) => JSON.parse(JSON.stringify(p))),
  };
}

export function buildPartWorldMatrix(part) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(
    new THREE.Euler((part.rot[0] ?? 0) * DEG, (part.rot[1] ?? 0) * DEG, (part.rot[2] ?? 0) * DEG, 'YXZ')
  );
  m.compose(
    new THREE.Vector3(part.pos[0] ?? 0, part.pos[1] ?? 0, part.pos[2] ?? 0),
    q,
    new THREE.Vector3(
      Math.max(0.05, part.scale[0] ?? 1),
      Math.max(0.05, part.scale[1] ?? 1),
      Math.max(0.05, part.scale[2] ?? 1)
    )
  );
  return m;
}

export function computeModelBounds(model) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (const part of model?.parts ?? []) {
    if (part.visible === false) continue;
    const g = buildPartGeometry(part);
    const mat = buildPartWorldMatrix(part);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mat);
      box.expandByPoint(v);
    }
    g.dispose();
  }
  if (box.isEmpty()) {
    return { minX: -1, minY: 0, minZ: -1, maxX: 1, maxY: 2, maxZ: 1, w: 2, h: 2, d: 2 };
  }
  return {
    minX: box.min.x, minY: box.min.y, minZ: box.min.z,
    maxX: box.max.x, maxY: box.max.y, maxZ: box.max.z,
    w: Math.max(0.4, box.max.x - box.min.x),
    h: Math.max(0.4, box.max.y - box.min.y),
    d: Math.max(0.4, box.max.z - box.min.z),
  };
}

export function compileModelToGameObject(model, overrides = {}) {
  const cleanName = String(overrides.name ?? model?.name ?? 'Custom 3D Object').trim() || 'Custom 3D Object';
  const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 28) || 'object';
  const id = overrides.id ?? `custom_${slug}_${Date.now().toString(36).slice(-4)}`;
  const bounds = computeModelBounds(model);
  const category = overrides.category ?? model?.category ?? 'custom_3d';
  const collisionMode = overrides.collisionMode ?? model?.collisionMode ?? 'auto_obb';
  const snapshot = JSON.parse(JSON.stringify(model));
  snapshot.name = cleanName;
  snapshot.category = category;
  snapshot.collisionMode = collisionMode;

  return {
    id,
    name: cleanName,
    category,
    collisionMode,
    inspectText: String(overrides.inspectText ?? model?.inspectText ?? '').trim(),
    lightEnabled: overrides.lightEnabled ?? !!model?.lightEnabled,
    lightColor: overrides.lightColor ?? model?.lightColor ?? '#ffaa55',
    lightIntensity: Number(overrides.lightIntensity ?? model?.lightIntensity ?? 1.8) || 1.8,
    footprint: {
      w: Number(bounds.w.toFixed(2)),
      d: Number(bounds.d.toFixed(2)),
      h: Number(bounds.h.toFixed(2)),
    },
    bounds,
    model: snapshot,
    createdAt: new Date().toISOString(),
  };
}

export function makeAssetDefFromCustomObject(objectSpec) {
  const cLabel = ENGINE3D_COLLISION_MODES.find((c) => c.id === objectSpec.collisionMode)?.label ?? 'Auto OBB';
  return {
    id: objectSpec.id,
    refIndex: null,
    refFile: '3D Engine Maker',
    name: objectSpec.name,
    category: objectSpec.category || 'custom_3d',
    subCategory: '3D Engine Objects',
    characteristics: `${objectSpec.model?.parts?.length ?? 1} procedural/sculpted 3D parts · ${cLabel}`,
    regions: ['all'],
    hasInterior: false,
    interactive: !!objectSpec.inspectText,
    animated: (objectSpec.model?.parts ?? []).some((p) => p.anim && p.anim !== 'none'),
    collisionMode: cLabel,
    footprint: objectSpec.footprint ?? { w: 2.5, d: 2.5, h: 2.5 },
    builderId: objectSpec.id,
    kind: 'custom_3d',
    status: 'implemented',
    module: 'src/world/creator/engine3dCore.js',
  };
}

/**
 * Instantiates a compiled Custom 3D Game Object inside `assetFactory.spawnSharedAsset`.
 */
export function buildCustomObjectAsset(objectSpec, _rng, x, z, yaw, scale, out, _regionId, opts = {}) {
  const model = objectSpec?.model;
  if (!model || !Array.isArray(model.parts)) return;
  const worldY = opts.y ?? 0;

  const worldPlacement = new THREE.Matrix4();
  const qWorld = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0, 'YXZ'));
  worldPlacement.compose(
    new THREE.Vector3(x, worldY, z),
    qWorld,
    new THREE.Vector3(scale, scale, scale)
  );

  for (let i = 0; i < model.parts.length; i++) {
    const part = model.parts[i];
    if (part.visible === false) continue;
    const g = buildPartGeometry(part);
    const localMat = buildPartWorldMatrix(part);
    const baseCol = hexToRgbNorm(part.color);

    if (part.anim && part.anim !== 'none') {
      // Animate around part pivot in world space
      const worldPivot = new THREE.Vector3(part.pos[0] ?? 0, part.pos[1] ?? 0, part.pos[2] ?? 0)
        .multiplyScalar(scale)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
        .add(new THREE.Vector3(x, worldY, z));
      const pivotOnly = new THREE.Matrix4().compose(
        new THREE.Vector3(0, 0, 0),
        new THREE.Quaternion().setFromEuler(new THREE.Euler((part.rot[0] ?? 0) * DEG, (part.rot[1] ?? 0) * DEG, (part.rot[2] ?? 0) * DEG, 'YXZ')),
        new THREE.Vector3((part.scale[0] ?? 1) * scale, (part.scale[1] ?? 1) * scale, (part.scale[2] ?? 1) * scale)
      );
      g.applyMatrix4(pivotOnly);
      applyEngineMaterialAttrs(g, part, baseCol);
      out.animBatches.push({
        id: `${objectSpec.id}_p${i}`,
        kind: part.anim === 'float' ? 'runeHalo' : 'astralRing',
        x: worldPivot.x,
        y: worldPivot.y,
        z: worldPivot.z,
        yaw,
        speed: part.anim === 'float' ? 0.65 : 0.72,
        tilt: part.anim === 'tilt' ? 0.35 : 0.08,
        phase: i * 1.1,
        geos: [g],
      });
      continue;
    }

    g.applyMatrix4(localMat);
    g.applyMatrix4(worldPlacement);
    applyEngineMaterialAttrs(g, part, baseCol);

    if (part.matKind === 'slab') out.slabGeos.push(g);
    else if (part.matKind === 'glow') out.glowGeos.push(g);
    else if (part.matKind === 'wood' || part.matKind === 'foliage') out.woodGeos.push(g);
    else out.stoneGeos.push(g);
  }

  // Physics & Collisions (inspired by JoltPhysics + ArchitecturePhysics)
  const b = objectSpec.bounds ?? computeModelBounds(model);
  const cxLocal = (b.minX + b.maxX) * 0.5 * scale;
  const czLocal = (b.minZ + b.maxZ) * 0.5 * scale;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const wx = x + cxLocal * cos + czLocal * sin;
  const wz = z - cxLocal * sin + czLocal * cos;
  const hw = Math.max(0.28, (b.w * scale) * 0.5);
  const hd = Math.max(0.28, (b.d * scale) * 0.5);
  const maxY = worldY + b.maxY * scale;
  const minY = worldY + b.minY * scale;

  const colMode = objectSpec.collisionMode ?? 'auto_obb';
  if (colMode === 'auto_obb') {
    out.physics?.addBox?.(wx, wz, hw, hd, yaw, `c3d_${objectSpec.id}`, { minY: minY - 0.2, maxY: maxY + 0.5 });
    out.colliders?.add?.(wx, wz, Math.min(hw, hd) * 0.92, 'wall');
  } else if (colMode === 'walkable_deck') {
    out.physics?.addDeck?.(wx, wz, hw, hd, yaw, { y0: maxY, y1: maxY });
  } else if (colMode === 'walkable_ramp') {
    out.physics?.addDeck?.(wx, wz, hw, hd, yaw, { y0: Math.max(0, minY), y1: maxY, rampAxis: 'z' });
  } else if (colMode === 'cylinder_prop') {
    out.colliders?.add?.(wx, wz, Math.max(hw, hd) * 0.9, 'stone');
  }

  if (objectSpec.inspectText) {
    out.interactables?.push?.({
      id: `${objectSpec.id}_${opts.id ?? 'inst'}`,
      kind: 'signpost',
      label: objectSpec.name,
      text: objectSpec.inspectText,
      x: wx,
      y: worldY + 1.0,
      z: wz,
      r: Math.max(2.0, Math.max(hw, hd) + 1.2),
    });
  }

  if (objectSpec.lightEnabled) {
    out.lightSpecs?.push?.({
      x: wx,
      y: worldY + Math.max(1.2, b.h * scale * 0.65),
      z: wz,
      color: objectSpec.lightColor ?? '#ffaa55',
      intensity: objectSpec.lightIntensity ?? 1.8,
      distance: 14 * scale,
    });
  }
}

function applyEngineMaterialAttrs(geo, part, baseCol) {
  if (part.matKind === 'wood' || part.matKind === 'foliage' || part.matKind === 'glow') {
    const boost = part.matKind === 'glow' ? 1.35 + (part.glow ?? 0.85) * 0.9 : 1.0;
    const col = [baseCol[0] * boost, baseCol[1] * boost, baseCol[2] * boost];
    const flag = part.matKind === 'foliage' ? FLAG.LEAF : part.matKind === 'glow' ? FLAG.FIRE : FLAG.WOOD;
    paint(geo, { col, flag, sway: part.sway ?? 0, ao: part.ao ?? 0.88 });
  } else {
    carve(geo, {
      col: baseCol,
      ao: part.ao ?? 0.85,
      moss: part.moss ?? 0.18,
      ink: part.ink ?? 1.0,
      edge: part.edge ?? (part.matKind === 'metal' ? 0.82 : 0.35),
    });
  }
}

export function exportModelToObjText(model) {
  const lines = [`# 11th Hour 3D Engine Maker Export: ${model?.name ?? 'Model'}`];
  let vOffset = 1;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const normMat = new THREE.Matrix3();
  for (const part of model?.parts ?? []) {
    if (part.visible === false) continue;
    lines.push(`o ${part.name || part.id}`);
    const g = buildPartGeometry(part);
    const mat = buildPartWorldMatrix(part);
    normMat.getNormalMatrix(mat);
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mat);
      lines.push(`v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}`);
    }
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(nrm, i).applyMatrix3(normMat).normalize();
      lines.push(`vn ${n.x.toFixed(4)} ${n.y.toFixed(4)} ${n.z.toFixed(4)}`);
    }
    for (let i = 0; i + 2 < pos.count; i += 3) {
      const a = vOffset + i, b = vOffset + i + 1, c = vOffset + i + 2;
      lines.push(`f ${a}//${a} ${b}//${b} ${c}//${c}`);
    }
    vOffset += pos.count;
    g.dispose();
  }
  return lines.join('\n');
}

/**
 * Stateful headless/editor modeling session with full undo/redo history.
 */
export class Engine3dModelerSession {
  constructor(initialTemplate = 'runic_obelisk') {
    this.model = createModelTemplate(initialTemplate);
    this.selectedPartId = this.model.parts[0]?.id ?? null;
    this.toolMode = 'move'; // 'move' | 'rotate' | 'scale' | 'sculpt'
    this.sculptMode = 'inflate';
    this.sculptRadius = 0.45;
    this.sculptStrength = 0.14;
    this.gridSnap = 0;
    this.viewShading = 'lit'; // 'lit' | 'ascii' | 'wire'
    this.showColliders = true;
    this.undoStack = [];
    this.redoStack = [];
    this.lastStatus = `Loaded template: ${this.model.name}`;
  }

  _snapState() {
    return JSON.stringify({ model: this.model, selectedPartId: this.selectedPartId });
  }

  _pushUndo(label = 'Edit') {
    this.undoStack.push(this._snapState());
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack.length = 0;
    this.lastStatus = label;
  }

  get canUndo() { return this.undoStack.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  get selectedPart() { return this.model.parts.find((p) => p.id === this.selectedPartId) ?? this.model.parts[0] ?? null; }

  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this._snapState());
    const snap = JSON.parse(this.undoStack.pop());
    this.model = snap.model;
    this.selectedPartId = snap.selectedPartId;
    this.lastStatus = 'Undid last 3D Engine edit';
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this._snapState());
    const snap = JSON.parse(this.redoStack.pop());
    this.model = snap.model;
    this.selectedPartId = snap.selectedPartId;
    this.lastStatus = 'Redid 3D Engine edit';
    return true;
  }

  loadTemplate(templateId) {
    this._pushUndo(`Load ${templateId}`);
    this.model = createModelTemplate(templateId);
    this.selectedPartId = this.model.parts[0]?.id ?? null;
    return this.model;
  }

  loadModelData(modelData) {
    if (!modelData || !Array.isArray(modelData.parts)) throw new Error('Invalid 3D model JSON');
    this._pushUndo('Import Model JSON');
    this.model = JSON.parse(JSON.stringify(modelData));
    this.selectedPartId = this.model.parts[0]?.id ?? null;
    return this.model;
  }

  addPart(type = 'box', overrides = {}) {
    this._pushUndo(`Add ${type}`);
    const part = createDefaultPart(type, overrides);
    this.model.parts.push(part);
    this.selectedPartId = part.id;
    return part;
  }

  duplicateSelected() {
    const src = this.selectedPart;
    if (!src) return null;
    this._pushUndo(`Duplicate ${src.name}`);
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = `part_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e4).toString(36)}`;
    copy.name = `${src.name}_copy`;
    copy.pos[0] = (copy.pos[0] ?? 0) + 0.55;
    this.model.parts.push(copy);
    this.selectedPartId = copy.id;
    return copy;
  }

  deleteSelected() {
    if (this.model.parts.length <= 1) {
      this.lastStatus = 'Cannot delete the last part';
      return false;
    }
    const idx = this.model.parts.findIndex((p) => p.id === this.selectedPartId);
    if (idx < 0) return false;
    this._pushUndo(`Delete ${this.model.parts[idx].name}`);
    this.model.parts.splice(idx, 1);
    this.selectedPartId = this.model.parts[Math.max(0, idx - 1)]?.id ?? null;
    return true;
  }

  updateSelected(patch = {}, record = true) {
    const p = this.selectedPart;
    if (!p) return false;
    if (record) this._pushUndo(`Update ${p.name}`);
    Object.assign(p, patch);
    return true;
  }

  mergeVisibleParts() {
    const vis = this.model.parts.filter((p) => p.visible !== false);
    if (vis.length < 2) return false;
    this._pushUndo('Bake/Merge Visible Parts');
    const bakedGeos = [];
    for (const p of vis) {
      const g = buildPartGeometry(p);
      g.applyMatrix4(buildPartWorldMatrix(p));
      bakedGeos.push(g);
    }
    const merged = mergeGeometries(bakedGeos);
    for (const g of bakedGeos) g.dispose();
    if (!merged) return false;
    const base = vis[0];
    const combined = createDefaultPart('custom_mesh', {
      name: `${this.model.name.replace(/\s+/g, '_').toLowerCase()}_baked`,
      pos: [0, 0, 0],
      rot: [0, 0, 0],
      scale: [1, 1, 1],
      matKind: base.matKind,
      color: base.color,
      moss: base.moss,
      edge: base.edge,
      ao: base.ao,
      ink: base.ink,
      customPositions: Array.from(merged.attributes.position.array),
    });
    merged.dispose();
    const hidden = this.model.parts.filter((p) => p.visible === false);
    this.model.parts = [combined, ...hidden];
    this.selectedPartId = combined.id;
    this.lastStatus = 'Merged visible parts into one sculptable mesh';
    return true;
  }

  importObjText(objText, name = 'obj_import') {
    const parts = parseObjToModelParts(objText, name);
    this._pushUndo(`Import OBJ ${name}`);
    this.model.parts.push(...parts);
    this.selectedPartId = parts[0].id;
    return parts[0];
  }

  sculptAtWorldPoint(worldHitPoint, record = true) {
    const p = this.selectedPart;
    if (!p || !worldHitPoint) return false;
    const inv = buildPartWorldMatrix(p).invert();
    const localPt = new THREE.Vector3(worldHitPoint.x, worldHitPoint.y, worldHitPoint.z).applyMatrix4(inv);
    if (record) this._pushUndo(`Sculpt ${this.sculptMode}`);
    return sculptPartVertices(p, localPt, {
      mode: this.sculptMode,
      radius: this.sculptRadius,
      strength: this.sculptStrength,
    });
  }

  compileToObject(overrides = {}) {
    return compileModelToGameObject(this.model, overrides);
  }
}
