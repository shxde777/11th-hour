import * as THREE from 'three';
import { CHARS, gi } from './glyphs.js';
import { COMMON_GLSL, WIND_GLSL, WIND_FRONTS_LEN } from './shaderLib.js';
import { FLAG } from './materials.js';

const CHAR_SET = new Set(CHARS);

export function safeGlyph(ch, fallback = '#') {
  return typeof ch === 'string' && ch.length > 0 && CHAR_SET.has(ch[0]) ? ch[0] : fallback;
}

/**
 * Material-specific glyph ramps (all characters strictly verified in `glyphs.js` `CHARS`).
 */
export const GLYPH_MATERIALS = Object.freeze({
  foliage: Object.freeze({
    id: 'foliage',
    label: 'Foliage / Cypress',
    ramp: " .,:;co0OQ8@#",
    edgeThreshold: 0.44,
    defaultWind: 0.85,
    flag: FLAG.LEAF,
  }),
  bark: Object.freeze({
    id: 'bark',
    label: 'Twisted Bark',
    ramp: " .:|/\\!I=#B",
    edgeThreshold: 0.36,
    defaultWind: 0.22,
    flag: FLAG.ART_PROP,
  }),
  stone: Object.freeze({
    id: 'stone',
    label: 'Ancient Stone',
    ramp: " .:-~=+*%#&@",
    edgeThreshold: 0.34,
    defaultWind: 0.0,
    flag: FLAG.ART_PROP,
  }),
  crystal: Object.freeze({
    id: 'crystal',
    label: 'Runic / Crystal',
    ramp: " .°*^x+|/#@",
    edgeThreshold: 0.38,
    defaultWind: 0.14,
    flag: FLAG.ART_PROP,
    animated: true,
  }),
});

export const GLYPH_MATERIAL_IDS = Object.freeze(['auto', 'foliage', 'bark', 'stone', 'crystal']);

const EDGE_STROKES = ['-', '\\', '|', '/'];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const finite = (v, d = 0) => (Number.isFinite(v) ? v : d);

function pickMaterialFromColor(r, g, b) {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const chroma = maxC - minC;
  if (b > g * 1.18 && b > r * 1.15 && maxC > 0.35) return 'crystal';
  if (g > r * 1.14 && g >= b * 1.05 && chroma > 0.03) return 'foliage';
  if (r > b * 1.25 && maxC < 0.45 && chroma > 0.03) return 'bark';
  return 'stone';
}

function selectSymbolForCell(lum, gx, gy, matId) {
  const mat = GLYPH_MATERIALS[matId] ?? GLYPH_MATERIALS.stone;
  const gMag = Math.hypot(gx, gy);
  if (gMag > mat.edgeThreshold && lum > 0.12) {
    const ang = Math.atan2(gy, gx) + Math.PI * 0.5;
    const oct = ((Math.round((ang / Math.PI) * 4) % 4) + 4) % 4;
    return EDGE_STROKES[oct];
  }
  const ramp = mat.ramp;
  const idx = Math.min(ramp.length - 1, Math.max(1, Math.round(clamp01(lum) * (ramp.length - 1))));
  return ramp[idx];
}

export function createEmptyGlyphAsset({
  id = 'custom_asset',
  name = 'Custom Glyph Asset',
  category = 'custom',
  width = 28,
  height = 32,
  worldWidth = 4.2,
  worldHeight = 5.2,
  collisionRadius = 0.55,
  windResponse = 0.65,
  defaultMaterial = 'stone',
} = {}) {
  return {
    version: 1,
    id: String(id || 'custom_asset').replace(/[^a-zA-Z0-9_-]/g, '_'),
    name: String(name || 'Custom Glyph Asset'),
    category,
    width: Math.max(8, Math.min(64, width | 0)),
    height: Math.max(8, Math.min(64, height | 0)),
    worldWidth: Math.max(0.8, finite(worldWidth, 4.2)),
    worldHeight: Math.max(0.8, finite(worldHeight, 5.2)),
    collisionRadius: Math.max(0, finite(collisionRadius, 0.55)),
    windResponse: Math.max(0, Math.min(2.5, finite(windResponse, 0.65))),
    defaultMaterial: GLYPH_MATERIALS[defaultMaterial] ? defaultMaterial : 'stone',
    cells: [],
    footprint: [{ x: 0, z: 0, r: Math.max(0, finite(collisionRadius, 0.55)) }],
    meta: { source: 'manual', createdAt: new Date().toISOString() },
  };
}

/**
 * Convert an RGBA pixel buffer (`Uint8ClampedArray` / `Uint8Array`) into a normalized authored Glyph Asset
 * with Sobel normals, edge-bevel depth map, material glyph mapping, wind profile & base collision footprint.
 */
export function convertPixelsToGlyphAsset(rgba, imgW, imgH, opts = {}) {
  const cols = Math.max(8, Math.min(64, (opts.width ?? 28) | 0));
  const rows = Math.max(8, Math.min(64, (opts.height ?? 32) | 0));
  const overrideMat = opts.material && opts.material !== 'auto' && GLYPH_MATERIALS[opts.material] ? opts.material : null;
  const worldHeight = Math.max(1.0, finite(opts.worldHeight, 5.0));
  const worldWidth = Math.max(1.0, finite(opts.worldWidth, (worldHeight * cols) / Math.max(rows, 1)));
  const windResponse = finite(opts.windResponse, overrideMat ? GLYPH_MATERIALS[overrideMat].defaultWind : 0.7);
  const alphaCutoff = finite(opts.alphaCutoff, 0.16);

  // 1. Box-downsample RGBA into target grid
  const rBuf = new Float32Array(cols * rows);
  const gBuf = new Float32Array(cols * rows);
  const bBuf = new Float32Array(cols * rows);
  const aBuf = new Float32Array(cols * rows);
  const lumBuf = new Float32Array(cols * rows);

  for (let y = 0; y < rows; y++) {
    const sy0 = Math.floor((y * imgH) / rows);
    const sy1 = Math.max(sy0 + 1, Math.floor(((y + 1) * imgH) / rows));
    for (let x = 0; x < cols; x++) {
      const sx0 = Math.floor((x * imgW) / cols);
      const sx1 = Math.max(sx0 + 1, Math.floor(((x + 1) * imgW) / cols));
      let sr = 0, sg = 0, sb = 0, sa = 0, cnt = 0;
      for (let py = sy0; py < sy1; py++) {
        for (let px = sx0; px < sx1; px++) {
          const i = (py * imgW + px) * 4;
          const a = rgba[i + 3] / 255;
          sr += rgba[i] / 255 * a;
          sg += rgba[i + 1] / 255 * a;
          sb += rgba[i + 2] / 255 * a;
          sa += a;
          cnt++;
        }
      }
      const idx = y * cols + x;
      const a = cnt > 0 ? sa / cnt : 0;
      aBuf[idx] = a;
      if (a > alphaCutoff) {
        const invA = 1 / Math.max(sa, 1e-4);
        const rr = Math.pow(clamp01(sr * invA), 1.85);
        const gg = Math.pow(clamp01(sg * invA), 1.85);
        const bb = Math.pow(clamp01(sb * invA), 1.85);
        rBuf[idx] = rr;
        gBuf[idx] = gg;
        bBuf[idx] = bb;
        lumBuf[idx] = 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
      }
    }
  }

  // 2. Compute opaque horizontal bounds at trunk base for collision radius + Sobel normals + interior depth
  let baseMinX = cols, baseMaxX = -1;
  const cells = [];
  const sampleLum = (x, y) => {
    const cx = Math.max(0, Math.min(cols - 1, x));
    const cy = Math.max(0, Math.min(rows - 1, y));
    return lumBuf[cy * cols + cx];
  };
  const sampleAlpha = (x, y) => {
    if (x < 0 || y < 0 || x >= cols || y >= rows) return 0;
    return aBuf[y * cols + x] > alphaCutoff ? 1 : 0;
  };

  for (let y = 0; y < rows; y++) {
    const hFrac = 1 - y / Math.max(1, rows - 1); // 0 bottom -> 1 top
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      const alpha = aBuf[idx];
      if (alpha <= alphaCutoff) continue;

      if (hFrac <= 0.18) {
        baseMinX = Math.min(baseMinX, x);
        baseMaxX = Math.max(baseMaxX, x);
      }

      const gx = (sampleLum(x + 1, y) - sampleLum(x - 1, y)) * 1.4
        + (sampleAlpha(x + 1, y) - sampleAlpha(x - 1, y)) * 0.45;
      const gy = (sampleLum(x, y - 1) - sampleLum(x, y + 1)) * 1.4
        + (sampleAlpha(x, y - 1) - sampleAlpha(x, y + 1)) * 0.45;
      let nx = -gx * 1.25;
      let ny = gy * 1.25 + 0.22;
      let nz = 0.78;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;

      // Smooth interior relief depth (border pixels sit back, central ridges protrude forward)
      const nSum =
        sampleAlpha(x - 1, y) + sampleAlpha(x + 1, y) + sampleAlpha(x, y - 1) + sampleAlpha(x, y + 1) +
        sampleAlpha(x - 2, y) + sampleAlpha(x + 2, y) + sampleAlpha(x, y - 2) + sampleAlpha(x, y + 2);
      const centerK = 1 - Math.abs((x / Math.max(1, cols - 1)) - 0.5) * 0.75;
      const depth = +clamp01((nSum / 8) * 0.65 + centerK * 0.35).toFixed(3);

      const r = +rBuf[idx].toFixed(3);
      const g = +gBuf[idx].toFixed(3);
      const b = +bBuf[idx].toFixed(3);
      const matId = overrideMat ?? pickMaterialFromColor(r, g, b);
      const lum = clamp01(0.28 + lumBuf[idx] * 1.45);
      const ch = safeGlyph(selectSymbolForCell(lum, gx, gy, matId));
      const isEdge = nSum < 6;
      const layer = (matId === 'crystal' && lum > 0.55) || (opts.animateTips && isEdge && hFrac > 0.35) ? 1 : 0;
      const matWind = GLYPH_MATERIALS[matId]?.defaultWind ?? 0.5;
      const wind = +(Math.pow(clamp01(hFrac), 1.35) * windResponse * matWind).toFixed(3);

      cells.push({
        x,
        y,
        ch,
        color: [r, g, b],
        alpha: +clamp01(alpha).toFixed(3),
        normal: [+nx.toFixed(3), +ny.toFixed(3), +nz.toFixed(3)],
        depth,
        material: matId,
        wind,
        layer,
      });
    }
  }

  const autoRadius = baseMaxX >= baseMinX
    ? Math.max(0.28, Math.min(2.4, ((baseMaxX - baseMinX + 1) / cols) * worldWidth * 0.35))
    : 0.48;
  const collisionRadius = +(Number.isFinite(opts.collisionRadius) ? opts.collisionRadius : autoRadius).toFixed(2);

  return {
    version: 1,
    id: String(opts.id ?? 'imported_png').replace(/[^a-zA-Z0-9_-]/g, '_'),
    name: String(opts.name ?? 'Imported Glyph Asset'),
    category: opts.category ?? 'custom',
    width: cols,
    height: rows,
    worldWidth: +worldWidth.toFixed(2),
    worldHeight: +worldHeight.toFixed(2),
    collisionRadius,
    windResponse: +windResponse.toFixed(2),
    defaultMaterial: overrideMat ?? 'auto',
    cells,
    footprint: [{ x: 0, z: 0, r: collisionRadius }],
    meta: { source: opts.source ?? 'png', cellCount: cells.length },
  };
}

/** Browser helper converting HTMLImageElement / HTMLCanvasElement via 2D canvas readback. */
export function convertImageToGlyphAsset(imgOrCanvas, opts = {}) {
  if (typeof document === 'undefined') throw new Error('convertImageToGlyphAsset requires browser canvas');
  const w = Math.max(1, imgOrCanvas.naturalWidth || imgOrCanvas.videoWidth || imgOrCanvas.width || 64);
  const h = Math.max(1, imgOrCanvas.naturalHeight || imgOrCanvas.videoHeight || imgOrCanvas.height || 64);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(imgOrCanvas, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  return convertPixelsToGlyphAsset(data, w, h, { ...opts, source: 'png' });
}

/**
 * Rasterize a 3D Three.js BufferGeometry arrayorthographically into an authored Glyph Asset
 * preserving real vertex normals, linear vertex colors, wind sway weights, and base collision footprint.
 */
export function convertGeosToGlyphAsset(geos, opts = {}) {
  const list = Array.isArray(geos) ? geos.filter(Boolean) : [geos].filter(Boolean);
  const cols = Math.max(8, Math.min(64, (opts.width ?? 28) | 0));
  const rows = Math.max(8, Math.min(64, (opts.height ?? 32) | 0));
  const overrideMat = opts.material && opts.material !== 'auto' && GLYPH_MATERIALS[opts.material] ? opts.material : null;

  const box = new THREE.Box3();
  for (const g of list) {
    g.computeBoundingBox?.();
    if (g.boundingBox) box.union(g.boundingBox);
  }
  if (box.isEmpty()) return createEmptyGlyphAsset(opts);

  const minX = box.min.x, maxX = box.max.x;
  const minY = box.min.y, maxY = box.max.y;
  const minZ = box.min.z, maxZ = box.max.z;
  const spanX = Math.max(0.2, maxX - minX);
  const spanY = Math.max(0.2, maxY - minY);
  const spanZ = Math.max(0.2, maxZ - minZ);

  const nCells = cols * rows;
  const zBuf = new Float32Array(nCells).fill(-Infinity);
  const cBuf = new Array(nCells).fill(null);

  const sampleTri = (p0, p1, p2, n0, n1, n2, col0, col1, col2, sw0, sw1, sw2, flagVal) => {
    const sx0 = ((p0[0] - minX) / spanX) * (cols - 1);
    const sy0 = (1 - (p0[1] - minY) / spanY) * (rows - 1);
    const sx1 = ((p1[0] - minX) / spanX) * (cols - 1);
    const sy1 = (1 - (p1[1] - minY) / spanY) * (rows - 1);
    const sx2 = ((p2[0] - minX) / spanX) * (cols - 1);
    const sy2 = (1 - (p2[1] - minY) / spanY) * (rows - 1);

    const xLo = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)));
    const xHi = Math.min(cols - 1, Math.ceil(Math.max(sx0, sx1, sx2)));
    const yLo = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)));
    const yHi = Math.min(rows - 1, Math.ceil(Math.max(sy0, sy1, sy2)));
    const area = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
    if (Math.abs(area) < 1e-6) return;

    for (let gy = yLo; gy <= yHi; gy++) {
      for (let gx = xLo; gx <= xHi; gx++) {
        const px = gx + 0.5, py = gy + 0.5;
        let w0 = ((sx1 - sx0) * (py - sy0) - (sy1 - sy0) * (px - sx0)) / area;
        let w1 = ((sx2 - sx1) * (py - sy1) - (sy2 - sy1) * (px - sx1)) / area;
        let w2 = ((sx0 - sx2) * (py - sy2) - (sy0 - sy2) * (px - sx2)) / area;
        // Relax edge tolerance slightly so thin trunks and jagged foliage never drop inside cell grid
        if (w0 < -0.18 || w1 < -0.18 || w2 < -0.18) continue;
        w0 = Math.max(0, w0); w1 = Math.max(0, w1); w2 = Math.max(0, w2);
        const ws = w0 + w1 + w2 || 1;
        w0 /= ws; w1 /= ws; w2 /= ws;

        const z = p0[2] * w1 + p1[2] * w2 + p2[2] * w0;
        const idx = gy * cols + gx;
        if (z <= zBuf[idx]) continue;
        zBuf[idx] = z;

        const r = clamp01(col0[0] * w1 + col1[0] * w2 + col2[0] * w0);
        const gg = clamp01(col0[1] * w1 + col1[1] * w2 + col2[1] * w0);
        const b = clamp01(col0[2] * w1 + col1[2] * w2 + col2[2] * w0);
        let nx = n0[0] * w1 + n1[0] * w2 + n2[0] * w0;
        let ny = n0[1] * w1 + n1[1] * w2 + n2[1] * w0;
        let nz = n0[2] * w1 + n1[2] * w2 + n2[2] * w0;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        const sw = sw0 * w1 + sw1 * w2 + sw2 * w0;

        let matId = overrideMat;
        if (!matId) {
          if (Math.abs(flagVal - FLAG.LEAF) < 0.03) matId = 'foliage';
          else if (pickMaterialFromColor(r, gg, b) === 'crystal') matId = 'crystal';
          else if (pickMaterialFromColor(r, gg, b) === 'bark') matId = 'bark';
          else matId = pickMaterialFromColor(r, gg, b);
        }
        const depth = clamp01((z - minZ) / spanZ);
        const litApprox = clamp01(0.32 + Math.max(0, nx * -0.45 + ny * 0.72 + nz * 0.45) * 0.68);
        const ch = safeGlyph(selectSymbolForCell(litApprox, nx, -ny, matId));
        const layer = matId === 'crystal' && litApprox > 0.5 ? 1 : 0;

        cBuf[idx] = {
          x: gx,
          y: gy,
          ch,
          color: [+r.toFixed(3), +gg.toFixed(3), +b.toFixed(3)],
          alpha: 1,
          normal: [+nx.toFixed(3), +ny.toFixed(3), +nz.toFixed(3)],
          depth: +depth.toFixed(3),
          material: matId,
          wind: +clamp01(sw * (opts.windResponse ?? 0.9)).toFixed(3),
          layer,
        };
      }
    }
  };

  for (const g of list) {
    const pos = g.getAttribute('position');
    if (!pos) continue;
    const nrm = g.getAttribute('normal');
    const col = g.getAttribute('aCol') ?? g.getAttribute('color');
    const flg = g.getAttribute('aFlag');
    const sw = g.getAttribute('aSway');
    const index = g.getIndex();
    const triCount = index ? index.count : pos.count;

    const getV = (vi) => [pos.getX(vi), pos.getY(vi), pos.getZ(vi)];
    const getN = (vi) => (nrm ? [nrm.getX(vi), nrm.getY(vi), nrm.getZ(vi)] : [0, 0.35, 0.94]);
    const getC = (vi) => (col ? [col.getX(vi), col.getY(vi), col.getZ(vi)] : [0.35, 0.4, 0.42]);
    const getS = (vi) => (sw ? sw.getX(vi) : 0);

    for (let t = 0; t + 2 < triCount; t += 3) {
      const i0 = index ? index.getX(t) : t;
      const i1 = index ? index.getX(t + 1) : t + 1;
      const i2 = index ? index.getX(t + 2) : t + 2;
      sampleTri(
        getV(i0), getV(i1), getV(i2),
        getN(i0), getN(i1), getN(i2),
        getC(i0), getC(i1), getC(i2),
        getS(i0), getS(i1), getS(i2),
        flg ? flg.getX(i0) : FLAG.ART_PROP,
      );
    }
  }

  let baseMinX = cols, baseMaxX = -1;
  const cells = [];
  for (let i = 0; i < nCells; i++) {
    const c = cBuf[i];
    if (!c) continue;
    cells.push(c);
    if (c.y >= Math.floor(rows * 0.8)) {
      baseMinX = Math.min(baseMinX, c.x);
      baseMaxX = Math.max(baseMaxX, c.x);
    }
  }
  const autoRad = baseMaxX >= baseMinX
    ? Math.max(0.32, Math.min(2.2, ((baseMaxX - baseMinX + 1) / cols) * spanX * 0.42))
    : 0.55;
  const collisionRadius = +(Number.isFinite(opts.collisionRadius) ? opts.collisionRadius : autoRad).toFixed(2);

  return {
    version: 1,
    id: String(opts.id ?? 'mesh_asset').replace(/[^a-zA-Z0-9_-]/g, '_'),
    name: String(opts.name ?? '3D Glyph Asset'),
    category: opts.category ?? 'custom',
    width: cols,
    height: rows,
    worldWidth: +Math.max(0.8, opts.worldWidth ?? spanX).toFixed(2),
    worldHeight: +Math.max(0.8, opts.worldHeight ?? spanY).toFixed(2),
    collisionRadius,
    windResponse: +finite(opts.windResponse, 0.7).toFixed(2),
    defaultMaterial: overrideMat ?? 'auto',
    cells,
    footprint: [{ x: 0, z: 0, r: collisionRadius }],
    meta: { source: 'mesh', cellCount: cells.length },
  };
}

/**
 * Parse a Wavefront `.obj` ASCII string (`v x y z`, `f a b c ...`) and convert directly to an Authored Glyph Asset.
 */
export function parseObjToGlyphAsset(objText, opts = {}) {
  const verts = [];
  const positions = [];
  const lines = String(objText ?? '').split(/\r?\n/);
  for (const raw of lines) {
    const s = raw.trim();
    if (!s || s.startsWith('#')) continue;
    const parts = s.split(/\s+/);
    if (parts[0] === 'v' && parts.length >= 4) {
      const x = parseFloat(parts[1]), y = parseFloat(parts[2]), z = parseFloat(parts[3]);
      if (Number.isFinite(x + y + z)) verts.push([x, y, z]);
    } else if (parts[0] === 'f' && parts.length >= 4) {
      const idx = [];
      for (let i = 1; i < parts.length; i++) {
        const vi = parseInt(parts[i].split('/')[0], 10);
        const mapped = vi < 0 ? verts.length + vi : vi - 1;
        if (mapped >= 0 && mapped < verts.length) idx.push(mapped);
      }
      for (let k = 1; k + 1 < idx.length; k++) {
        positions.push(...verts[idx[0]], ...verts[idx[k]], ...verts[idx[k + 1]]);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  const baseCol = opts.color ?? [0.42, 0.48, 0.46];
  const n = positions.length / 3;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = baseCol[0];
    cols[i * 3 + 1] = baseCol[1];
    cols[i * 3 + 2] = baseCol[2];
  }
  geo.setAttribute('aCol', new THREE.BufferAttribute(cols, 3));
  const out = convertGeosToGlyphAsset([geo], { ...opts, name: opts.name ?? 'Imported 3D OBJ' });
  geo.dispose();
  return out;
}

/** Paint or update a single glyph cell inside `asset.cells`. */
export function paintGlyphCell(asset, gx, gy, { ch = '#', color = [0.22, 0.42, 0.25], material = 'foliage', wind = 0.4, layer = 0, depth = 0.65, normal = [0, 0.35, 0.94] } = {}) {
  if (!asset || gx < 0 || gy < 0 || gx >= asset.width || gy >= asset.height) return false;
  const next = {
    x: gx | 0,
    y: gy | 0,
    ch: safeGlyph(ch),
    color: [clamp01(color[0]), clamp01(color[1]), clamp01(color[2])],
    alpha: 1,
    normal: [finite(normal[0], 0), finite(normal[1], 0.35), finite(normal[2], 0.94)],
    depth: clamp01(depth),
    material: GLYPH_MATERIALS[material] ? material : 'stone',
    wind: clamp01(wind),
    layer: layer > 0.5 ? 1 : 0,
  };
  const i = asset.cells.findIndex((c) => c.x === next.x && c.y === next.y);
  if (i >= 0) asset.cells[i] = next;
  else asset.cells.push(next);
  asset.meta = { ...(asset.meta ?? {}), cellCount: asset.cells.length };
  return true;
}

/** Erase a cell at `(gx, gy)` inside `asset.cells`. */
export function eraseGlyphCell(asset, gx, gy) {
  if (!asset?.cells) return false;
  const i = asset.cells.findIndex((c) => c.x === (gx | 0) && c.y === (gy | 0));
  if (i < 0) return false;
  asset.cells.splice(i, 1);
  asset.meta = { ...(asset.meta ?? {}), cellCount: asset.cells.length };
  return true;
}

export function validateGlyphAsset(asset) {
  if (!asset || typeof asset !== 'object' || !Array.isArray(asset.cells)) return false;
  return Number.isFinite(asset.width) && asset.width > 0 && Number.isFinite(asset.height) && asset.height > 0;
}

export function serializeGlyphAsset(asset) {
  return JSON.stringify(asset, null, 2);
}

export function parseGlyphAsset(jsonText) {
  const data = typeof jsonText === 'string' ? JSON.parse(jsonText) : jsonText;
  if (!validateGlyphAsset(data)) throw new Error('Invalid glyph studio asset JSON');
  data.cells = data.cells.map((c) => ({
    x: Math.max(0, Math.min(data.width - 1, c.x | 0)),
    y: Math.max(0, Math.min(data.height - 1, c.y | 0)),
    ch: safeGlyph(c.ch),
    color: Array.isArray(c.color) ? c.color.map((v) => clamp01(finite(v, 0.3))) : [0.35, 0.4, 0.42],
    alpha: clamp01(finite(c.alpha, 1)),
    normal: Array.isArray(c.normal) ? c.normal.map((v) => finite(v, 0)) : [0, 0.35, 0.94],
    depth: clamp01(finite(c.depth, 0.5)),
    material: GLYPH_MATERIALS[c.material] ? c.material : 'stone',
    wind: clamp01(finite(c.wind, 0)),
    layer: c.layer > 0.5 ? 1 : 0,
  }));
  return data;
}

/** Export a compact optimized ES module representation ready to import into levels/world sets. */
export function exportOptimizedAssetCode(asset) {
  const rows = Array.from({ length: asset.height }, () => Array(asset.width).fill(' '));
  for (const c of asset.cells) {
    if (c.y >= 0 && c.y < asset.height && c.x >= 0 && c.x < asset.width) rows[c.y][c.x] = safeGlyph(c.ch);
  }
  const constName = `${String(asset.id || 'ASSET').toUpperCase().replace(/[^A-Z0-9_]/g, '_')}_GLYPH_ASSET`;
  const layout = rows.map((r) => r.join('').replace(/\s+$/, ''));
  return [
    `// Exported from 11th Hour Glyph Studio (${asset.cells.length} active cells, ${asset.width}x${asset.height})`,
    `export const ${constName} = {`,
    `  id: ${JSON.stringify(asset.id)},`,
    `  name: ${JSON.stringify(asset.name)},`,
    `  worldSize: [${asset.worldWidth}, ${asset.worldHeight}],`,
    `  collisionRadius: ${asset.collisionRadius},`,
    `  windResponse: ${asset.windResponse},`,
    `  layout: ${JSON.stringify(layout, null, 2)},`,
    `  cells: ${JSON.stringify(asset.cells.map((c) => [c.x, c.y, c.ch, c.color, c.depth, c.wind, c.layer]))},`,
    `};`,
  ].join('\n');
}

/**
 * Compile any authored Glyph Studio Asset into an instanced WebGL2 `ShaderMaterial` mesh
 * that inherits real-time moonlight, moon shadows, warm lantern point lights, living-world wind sway,
 * Phase 1E Height Mist, and `#ifdef USE_CLIP_PLANE` planar water reflections!
 */
export function buildGlyphAssetMesh(asset, U, { x = 0, y = 0, z = 0, scale = 1, yaw = 0 } = {}) {
  const count = Math.max(1, asset?.cells?.length ?? 0);
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index;
  geo.attributes.position = quad.attributes.position;
  geo.attributes.uv = quad.attributes.uv;
  geo.instanceCount = asset?.cells?.length ?? 0;

  const cellPos = new Float32Array(count * 4);
  const cellCol = new Float32Array(count * 4);
  const cellData = new Float32Array(count * 4);
  const cellNrm = new Float32Array(count * 4);

  const cellW = (asset.worldWidth / Math.max(1, asset.width)) * scale;
  const cellH = (asset.worldHeight / Math.max(1, asset.height)) * scale;
  const cyYaw = Math.cos(yaw), syYaw = Math.sin(yaw);

  (asset.cells ?? []).forEach((c, i) => {
    const localX = ((c.x + 0.5) / asset.width - 0.5) * asset.worldWidth * scale;
    const localY = Math.max(0.08, (1 - (c.y + 0.5) / asset.height) * asset.worldHeight * scale);
    cellPos[i * 4] = localX;
    cellPos[i * 4 + 1] = localY;
    cellPos[i * 4 + 2] = c.depth ?? 0.5;
    cellPos[i * 4 + 3] = Math.max(cellW, cellH) * 1.18;

    const col = c.color ?? [0.4, 0.5, 0.45];
    cellCol[i * 4] = col[0];
    cellCol[i * 4 + 1] = col[1];
    cellCol[i * 4 + 2] = col[2];
    cellCol[i * 4 + 3] = c.alpha ?? 1;

    const mat = GLYPH_MATERIALS[c.material] ?? GLYPH_MATERIALS.stone;
    cellData[i * 4] = gi(safeGlyph(c.ch));
    cellData[i * 4 + 1] = mat.flag;
    cellData[i * 4 + 2] = c.wind ?? 0;
    cellData[i * 4 + 3] = c.layer ?? 0;

    const n = c.normal ?? [0, 0.35, 0.94];
    cellNrm[i * 4] = n[0] * cyYaw + n[2] * syYaw;
    cellNrm[i * 4 + 1] = n[1];
    cellNrm[i * 4 + 2] = -n[0] * syYaw + n[2] * cyYaw;
    cellNrm[i * 4 + 3] = 0;
  });

  geo.setAttribute('aCellPos', new THREE.InstancedBufferAttribute(cellPos, 4));
  geo.setAttribute('aCellCol', new THREE.InstancedBufferAttribute(cellCol, 4));
  geo.setAttribute('aCellData', new THREE.InstancedBufferAttribute(cellData, 4));
  geo.setAttribute('aCellNrm', new THREE.InstancedBufferAttribute(cellNrm, 4));
  geo.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(0, asset.worldHeight * scale * 0.5, 0),
    Math.max(asset.worldWidth, asset.worldHeight) * scale * 0.85,
  );

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: U.uTime,
      uMoonDir: U.uMoonDir,
      uMoonColor: U.uMoonColor,
      uAmbient: U.uAmbient,
      uFogColor: U.uFogColor,
      uFogNear: U.uFogNear,
      uFogFar: U.uFogFar,
      uFocus: U.uFocus,
      uCamPos: U.uCamPos,
      uCamRight: U.uCamRight,
      uBladeUp: U.uBladeUp,
      uPLPos: U.uPLPos,
      uPLCol: U.uPLCol,
      uPLRad: U.uPLRad,
      uShadowMap: U.uShadowMap,
      uShadowMatrix: U.uShadowMatrix,
      uShadowTexel: U.uShadowTexel,
      uGlyphAtlas: U.uGlyphAtlas,
      uScorch: U.uScorch,
      uScorchBounds: U.uScorchBounds,
      uGlass: U.uGlass,
      uGlassWall: U.uGlassWall,
      uGlassTint: U.uGlassTint,
      uClipPlane: U.uClipPlane ?? { value: new THREE.Vector4(0, 1, 0, 1e6) },
      uWaterLevel: U.uWaterLevel ?? { value: -999 },
      uHeightFog: U.uHeightFog ?? { value: new THREE.Vector4(0, 0.2, 0.85, 0) },
      uHeightFogColor: U.uHeightFogColor ?? { value: new THREE.Color(0.024, 0.048, 0.068) },
      uWind: U.uWind ?? { value: new THREE.Vector4(0, 0, 0, 0) },
      uWindFronts: U.uWindFronts ?? { value: Array.from({ length: WIND_FRONTS_LEN }, () => new THREE.Vector4()) },
      uCellDims: { value: new THREE.Vector2(cellW * 1.15, cellH * 1.15) },
      uDepthScale: { value: 0.72 * scale },
    },
    vertexShader: /* glsl */ `
      ${COMMON_GLSL}
      ${WIND_GLSL}
      attribute vec4 aCellPos;
      attribute vec4 aCellCol;
      attribute vec4 aCellData;
      attribute vec4 aCellNrm;
      uniform vec3 uCamRight;
      uniform vec3 uBladeUp;
      uniform vec2 uCellDims;
      uniform float uDepthScale;
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vCol;
      varying vec2 vUv;
      varying float vGlyph;
      varying float vFlag;
      varying float vLayer;

      void main() {
        vec4 originW = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 right = normalize(uCamRight);
        vec3 camFwd = normalize(originW.xyz - uCamPos);
        vec3 basePt = originW.xyz + right * aCellPos.x + vec3(0.0, aCellPos.y, 0.0);
        // Wind response & animated layer flutter
        float sway = aCellData.z;
        if (sway > 0.001) {
          float w = sin(uTime * 1.55 + basePt.x * 0.4 + basePt.z * 0.35 + aCellPos.y * 0.65) * 0.14;
          vec2 wd = windOn() ? windDirAt(originW.xz) * (0.24 * (1.0 + uWind.z * 0.2)) : vec2(0.18, 0.06);
          basePt.xz += (wd + vec2(w, w * 0.5)) * sway;
        }
        if (aCellData.w > 0.5) {
          basePt.y += sin(uTime * 3.1 + aCellPos.x * 2.1) * 0.045;
        }
        // Push front-facing depth cells subtly toward viewer for layered 3D silhouette ordering
        vec3 worldPt = basePt - camFwd * (aCellPos.z * uDepthScale)
          + right * (position.x * uCellDims.x)
          + uBladeUp * (position.y * uCellDims.y);

        vW = worldPt;
        vN = normalize(aCellNrm.xyz);
        vCol = aCellCol.rgb;
        vUv = uv;
        vGlyph = aCellData.x;
        vFlag = aCellData.y;
        vLayer = aCellData.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPt, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}
      varying vec3 vW;
      varying vec3 vN;
      varying vec3 vCol;
      varying vec2 vUv;
      varying float vGlyph;
      varying float vFlag;
      varying float vLayer;

      void main() {
        if (dot(vec4(vW, 1.0), uClipPlane) < 0.0) discard;
        float m = glyph(vGlyph, vUv);
        if (m < 0.20) discard;
        vec3 n = normalize(vN);
        float sh = shadowAt(vW + n * 0.14);
        vec3 L = lightAt(vW, n, 0.38, sh);
        float pulse = vLayer > 0.5 ? (1.1 + 0.3 * sin(uTime * 3.4 + vW.y * 2.5 + vW.x)) : 1.0;
        vec3 col = vCol * L * (0.50 + 0.88 * m) * pulse;
        if (vLayer > 0.5) col += vCol * 0.24 * pulse;
        col = applyFog(col, vW);
        gl_FragColor = vec4(col, vFlag > 0.58 ? 0.60 : 0.0);
      }
    `,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `glyphStudio_${asset.id}`;
  mesh.position.set(x, y, z);
  mesh.frustumCulled = false;
  return mesh;
}
