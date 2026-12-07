import * as THREE from 'three';
import { evaluateNaturalZone } from './nature/biomeRegistry.js';

/**
 * Combined Open World Layout & Atlas (`src/world/openWorldLayout.js`).
 * An original, expansive 2400 × 1800 m (4.32 sq km) dark-fantasy continent inspired by
 * `assets/world map/The Eleventh Hour_ Dark Fantasy World Map.png` and `docs/11TH_HOUR_GAME_STORY.md`.
 * Features kingdoms, castles, brick villages, graveyards, forests, lakes/ponds, bridged rivers,
 * volcanic lava trenches, mountain ranges & passes, and all 11 authentic Boss Rush arenas.
 */

export const OPEN_WORLD_BOUNDS = Object.freeze({
  halfX: 1200,
  halfZ: 900,
  spanX: 2400,
  spanZ: 1800,
  atlasW: 768,
  atlasH: 576,
});

/**
 * Linear conversion helpers between continent `(x, z)` metres and the `1000 × 590` SVG World Map canvas.
 */
export function worldToMapSvg(x, z) {
  const sx = 60 + ((x + OPEN_WORLD_BOUNDS.halfX) / OPEN_WORLD_BOUNDS.spanX) * 880;
  const sy = 52 + ((z + OPEN_WORLD_BOUNDS.halfZ) / OPEN_WORLD_BOUNDS.spanZ) * 486;
  return { x: sx, y: sy };
}

export function mapSvgToWorld(sx, sy) {
  const nx = Math.max(0, Math.min(1, (sx - 60) / 880));
  const nz = Math.max(0, Math.min(1, (sy - 52) / 486));
  return {
    x: Math.round(nx * OPEN_WORLD_BOUNDS.spanX - OPEN_WORLD_BOUNDS.halfX),
    z: Math.round(nz * OPEN_WORLD_BOUNDS.spanZ - OPEN_WORLD_BOUNDS.halfZ),
  };
}

/**
 * All 13 interconnected Campfire Territories (`biomeKey` drives shader soil & grass biome palettes:
 *   0.08 Lush Green Wilds/Kingdom, 0.25 Misty Frost/Teal, 0.50 Autumn Amber Foxfire,
 *   0.74 Volcanic Ash/Cinder Ember, 0.94 Snowy Highlands/Astral Void).
 */
export const OPEN_REGIONS = Object.freeze([
  {
    id: 'refuge',
    levelId: 'testing',
    mapId: 'testing',
    name: 'THE LAST REFUGE',
    sub: 'walled royal kingdom · central castle & forge',
    dirHint: 'Center Citadel Kingdom',
    lv: [1, 15],
    x: 0, z: 0,
    r: 68, outerR: 120,
    bonfire: { x: 0, z: 32 },
    spawn: { x: 0, z: 42 },
    kind: 'hub',
    biomeKey: 0.08,
    col: [0.16, 0.17, 0.21],
    dry: 0.16,
  },
  {
    id: 'wilds',
    levelId: 'wilds',
    mapId: 'wilds',
    name: 'RESURRECTION WILDS',
    sub: 'ashbourne graveyard · chapel ruins & risen dead',
    dirHint: 'South-West Cemetery Valley',
    lv: [1, 8],
    x: -860, z: 520,
    r: 56, outerR: 125,
    bonfire: { x: -870, z: 548 },
    spawn: { x: -858, z: 566 },
    kind: 'wild',
    biomeKey: 0.08,
    col: [0.09, 0.15, 0.10],
    dry: 0.08,
    patrol: { variant: 'skirmisher', count: 3, level: 2 },
  },
  {
    id: 'fox',
    levelId: 'fox',
    mapId: 'fox',
    name: 'FOXFIRE TERRACE',
    sub: 'autumn maple shrine · domain of wen yao',
    dirHint: 'South-West Autumn Valley beyond Oakvale',
    lv: [20, 35],
    x: -440, z: 205,
    r: 44, outerR: 105,
    bonfire: { x: -440, z: 241 },
    bossId: 'fox',
    bossName: 'WEN YAO, THE THOUSAND-BODY FOX',
    kind: 'boss',
    biomeKey: 0.50,
    col: [0.21, 0.11, 0.07],
    dry: 0.45,
    patrol: { variant: 'skirmisher', count: 3, level: 7 },
  },
  {
    id: 'cinderwood',
    levelId: 'cinderwood',
    mapId: 'cinderwood',
    name: 'CINDERWOOD HOLLOW',
    sub: 'charred elder forest · domain of vaelgrim',
    dirHint: 'Deep Western Scorched Woods',
    lv: [15, 30],
    x: -760, z: -35,
    r: 52, outerR: 118,
    bonfire: { x: -760, z: 2 },
    bossId: 'cinderwood',
    bossName: 'VAELGRIM, THE CINDER WYRM',
    kind: 'boss',
    biomeKey: 0.08,
    col: [0.10, 0.14, 0.09],
    dry: 0.05,
    patrol: { variant: 'warrior', count: 3, level: 10 },
  },
  {
    id: 'grove',
    levelId: 'grove',
    mapId: 'grove',
    name: 'WINDLESS GROVE',
    sub: 'motionless bamboo & silent lake · domain of lu wusheng',
    dirHint: 'Southern Misty Bamboo Sanctuary',
    lv: [30, 45],
    x: -280, z: 560,
    r: 44, outerR: 105,
    bonfire: { x: -280, z: 596 },
    bossId: 'grove',
    bossName: 'LU WUSHENG, THE SHEATHED',
    kind: 'boss',
    biomeKey: 0.28,
    col: [0.10, 0.17, 0.17],
    dry: 0.22,
    patrol: { variant: 'skirmisher', count: 3, level: 14 },
  },
  {
    id: 'code',
    levelId: 'code',
    mapId: 'code',
    name: 'HALL OF FALLING SCRIPT',
    sub: 'sunken archive library · domain of xin yi',
    dirHint: 'Southern Library Colonnade',
    lv: [35, 50],
    x: 130, z: 510,
    r: 44, outerR: 102,
    bonfire: { x: 130, z: 545 },
    bossId: 'code',
    bossName: 'XIN YI, THE WOKEN ONE',
    kind: 'boss',
    biomeKey: 0.24,
    col: [0.09, 0.15, 0.13],
    dry: 0.35,
    patrol: { variant: 'caster', count: 3, level: 18 },
  },
  {
    id: 'city',
    levelId: 'city',
    mapId: 'city',
    name: 'HALCYON PLAZA',
    sub: 'unbuilt steel towers & canal plaza · domain of halcyon',
    dirHint: 'Eastern District beyond Kingdom Bridge',
    lv: [40, 55],
    x: 680, z: 35,
    r: 46, outerR: 106,
    bonfire: { x: 680, z: 72 },
    bossId: 'city',
    bossName: 'HALCYON, THE LAST SAVIOUR',
    kind: 'boss',
    biomeKey: 0.18,
    col: [0.18, 0.17, 0.19],
    dry: 0.32,
    patrol: { variant: 'warrior', count: 3, level: 22 },
  },
  {
    id: 'ash',
    levelId: 'ash',
    mapId: 'ash',
    name: 'ASHFALL COURTYARD',
    sub: 'burned sword-sect fortress · domain of shen hui',
    dirHint: 'North-West Ashen Watchfort Pass',
    lv: [45, 60],
    x: -385, z: -265,
    r: 44, outerR: 104,
    bonfire: { x: -385, z: -229 },
    bossId: 'ash',
    bossName: 'SHEN HUI, THE ASH DISCIPLE',
    kind: 'boss',
    biomeKey: 0.74,
    col: [0.16, 0.11, 0.09],
    dry: 0.82,
    patrol: { variant: 'warrior', count: 3, level: 25 },
  },
  {
    id: 'veil',
    levelId: 'veil',
    mapId: 'veil',
    name: 'VEILED CROSSING',
    sub: 'flooded city houses & mist marsh · domain of bai wuji',
    dirHint: 'South-East Flooded Marsh Canals',
    lv: [50, 65],
    x: 790, z: 510,
    r: 46, outerR: 106,
    bonfire: { x: 790, z: 546 },
    bossId: 'veil',
    bossName: 'BAI WUJI, THE UNTOUCHED',
    kind: 'boss',
    biomeKey: 0.25,
    col: [0.10, 0.12, 0.16],
    dry: 0.34,
    patrol: { variant: 'caster', count: 3, level: 29 },
  },
  {
    id: 'ring',
    levelId: 'ring',
    mapId: 'ring',
    name: 'SKYBREAK RING',
    sub: 'snowy highland peaks · domain of tian lei',
    dirHint: 'Far North-West Mountain Range',
    lv: [55, 70],
    x: -720, z: -560,
    r: 46, outerR: 108,
    bonfire: { x: -720, z: -527 },
    bossId: 'ring',
    bossName: 'TIAN LEI, THE ASCENDANT',
    kind: 'boss',
    biomeKey: 0.94,
    col: [0.24, 0.28, 0.35],
    dry: 0.68,
    patrol: { variant: 'champion', count: 2, level: 34 },
  },
  {
    id: 'foundry',
    levelId: 'foundry',
    mapId: 'foundry',
    name: 'CATHEDRAL OF GLASS',
    sub: 'crystal nave & last foundry · domain of anselm',
    dirHint: 'North-East Highland Abbey',
    lv: [60, 75],
    x: 525, z: -310,
    r: 46, outerR: 106,
    bonfire: { x: 525, z: -274 },
    bossId: 'foundry',
    bossName: 'ANSELM, THE FALSE SAINT',
    kind: 'boss',
    biomeKey: 0.26,
    col: [0.19, 0.22, 0.30],
    dry: 0.38,
    patrol: { variant: 'champion', count: 2, level: 38 },
  },
  {
    id: 'starless',
    levelId: 'starless',
    mapId: 'starless',
    name: 'OBSIDIAN THRONE',
    sub: 'starfall caldera & molten fortress · domain of varr nihil',
    dirHint: 'Far North Magma Mountains',
    lv: [65, 80],
    x: 0, z: -610,
    r: 48, outerR: 112,
    bonfire: { x: 0, z: -574 },
    bossId: 'starless',
    bossName: 'VARR NIHIL, THE STARLESS LORD',
    kind: 'boss',
    biomeKey: 0.78,
    col: [0.16, 0.08, 0.08],
    dry: 0.92,
    patrol: { variant: 'champion', count: 3, level: 42 },
  },
  {
    id: 'interchange',
    levelId: 'interchange',
    mapId: 'interchange',
    name: 'INTERCHANGE',
    sub: 'eclipse rift & floating viaducts · domain of the hauler',
    dirHint: 'Far North-East Frontier Overpass',
    lv: [80, 100],
    x: 910, z: -520,
    r: 46, outerR: 108,
    bonfire: { x: 910, z: -485 },
    bossId: 'interchange',
    bossName: 'THE HAULER',
    kind: 'boss',
    biomeKey: 0.96,
    col: [0.15, 0.12, 0.24],
    dry: 0.78,
    patrol: { variant: 'champion', count: 3, level: 48 },
  },
]);

/** Rich Story Villages, Castles, Frontier Outposts & Grinding Encounters scattered across the 2400 x 1800 m map. */
export const OPEN_LANDMARKS = Object.freeze([
  { id: 'wilds_outpost', name: 'Ashbourne Watchpost (Fallen Knight)', x: -770, z: 450, r: 22, kind: 'outpost', patrol: null },
  { id: 'oakvale_hamlet', name: 'Oakvale Brick Hamlet & Mill Pond', x: -560, z: 335, r: 34, kind: 'village', patrol: { variant: 'skirmisher', count: 4, level: 4 } },
  { id: 'moonlit_sanctuary', name: 'Moonlit Sanctuary & Waterfall (Oracle)', x: -185, z: -125, r: 30, kind: 'sanctuary', patrol: null },
  { id: 'misty_watchfort', name: 'Old Frontier Stone Watchfort', x: -545, z: -145, r: 28, kind: 'fort', patrol: { variant: 'warrior', count: 4, level: 12 } },
  { id: 'whispering_woods', name: 'Whispering Pine Woods & Grave', x: -320, z: 35, r: 34, kind: 'forest', patrol: { variant: 'skirmisher', count: 4, level: 8 } },
  { id: 'lost_caravan', name: 'The Lost Caravan & River Crossing', x: 355, z: 270, r: 26, kind: 'caravan', patrol: { variant: 'warrior', count: 3, level: 16 } },
  { id: 'sunken_abbey', name: 'Sunken Brick Abbey & Crypt', x: 325, z: -85, r: 30, kind: 'castle', patrol: { variant: 'caster', count: 3, level: 24 } },
  { id: 'caldera_garrison', name: 'Obsidian Foothill Gatehouse', x: -125, z: -435, r: 28, kind: 'fort', patrol: { variant: 'champion', count: 3, level: 32 } },
  { id: 'marsh_village', name: 'Drowned Marsh Stilted Houses', x: 645, z: 430, r: 32, kind: 'village', patrol: { variant: 'warrior', count: 4, level: 28 } },
]);

/** Reflective lakes & ponds fed by rivers, waterfalls & springs. */
export const OPEN_PONDS = Object.freeze([
  { id: 'pond_sanctuary', name: 'Moonlit Sanctuary Lake', x: -195, z: -140, r: 22, kind: 'pond' },
  { id: 'pond_oakvale', name: 'Oakvale Mill Pond', x: -608, z: 372, r: 16, kind: 'pond' },
  { id: 'pond_refuge', name: 'Kingdom Courtyard Fountain Pool', x: 30, z: -14, r: 10, kind: 'pond' },
  { id: 'pond_foxfire', name: 'Foxfire Reflection Pool', x: -515, z: 242, r: 15, kind: 'pond' },
  { id: 'pond_grove', name: 'Windless Silent Lake', x: -355, z: 615, r: 19, kind: 'pond' },
  { id: 'pond_veil', name: 'Veiled Marsh Lagoon', x: 705, z: 545, r: 21, kind: 'pond' },
]);

const REGION_BY_ID = new Map(OPEN_REGIONS.map((r) => [r.id, r]));
export function regionById(id) {
  return REGION_BY_ID.get(id) ?? REGION_BY_ID.get(id === 'testing' ? 'refuge' : id) ?? null;
}

/** Main kingdom highways & winding mountain passes connecting villages, keeps, bridges, and Boss Rush entrances. */
export const OPEN_ROADS = Object.freeze([
  { id: 'wilds_oakvale_fox', w: 6.4, pts: [[-860, 520], [-770, 450], [-660, 395], [-560, 335], [-495, 290], [-440, 248], [-440, 205]] },
  { id: 'fox_refuge', w: 6.8, pts: [[-440, 248], [-320, 170], [-195, 95], [-85, 52], [0, 44], [0, 0]] },
  { id: 'wilds_cinder', w: 5.8, pts: [[-860, 520], [-895, 320], [-830, 140], [-760, 35], [-760, -35]] },
  { id: 'fox_cinder', w: 5.8, pts: [[-440, 248], [-595, 165], [-715, 75], [-760, 14]] },
  { id: 'cinder_fort_ash', w: 6.0, pts: [[-760, 14], [-655, -75], [-545, -145], [-445, -195], [-385, -220], [-385, -265]] },
  { id: 'ash_ring', w: 5.8, pts: [[-385, -220], [-515, -310], [-645, -425], [-720, -515], [-720, -560]] },
  { id: 'cinder_ring', w: 5.4, pts: [[-760, 14], [-865, -170], [-835, -380], [-720, -515]] },
  { id: 'ash_refuge', w: 6.4, pts: [[-385, -220], [-255, -135], [-115, -48], [0, 0]] },
  { id: 'refuge_sanctuary', w: 5.4, pts: [[0, 0], [-95, -58], [-178, -116]] },
  { id: 'refuge_obsidian', w: 6.8, pts: [[0, 0], [0, -185], [-45, -365], [0, -565], [0, -610]] },
  { id: 'ash_obsidian', w: 5.6, pts: [[-385, -220], [-255, -345], [-125, -435], [0, -565]] },
  { id: 'ring_obsidian', w: 5.4, pts: [[-720, -515], [-480, -610], [-210, -605], [0, -565]] },
  { id: 'wilds_grove', w: 5.8, pts: [[-860, 520], [-695, 625], [-485, 645], [-280, 608], [-280, 560]] },
  { id: 'fox_grove', w: 5.6, pts: [[-440, 248], [-395, 425], [-280, 608]] },
  { id: 'grove_code', w: 6.0, pts: [[-280, 608], [-115, 618], [55, 585], [130, 552], [130, 510]] },
  { id: 'refuge_code', w: 6.6, pts: [[0, 0], [32, 195], [88, 375], [130, 552]] },
  { id: 'code_veil', w: 6.0, pts: [[130, 552], [355, 568], [595, 580], [790, 556], [790, 510]] },
  { id: 'refuge_city', w: 6.8, pts: [[0, 0], [220, 38], [465, 82], [680, 82], [680, 35]] },
  { id: 'refuge_abbey_foundry', w: 6.2, pts: [[0, 0], [185, -48], [325, -85], [445, -185], [525, -264], [525, -310]] },
  { id: 'obsidian_foundry', w: 5.6, pts: [[0, -565], [215, -460], [395, -345], [525, -264]] },
  { id: 'foundry_city', w: 6.0, pts: [[525, -264], [615, -95], [680, 82]] },
  { id: 'city_caravan_veil', w: 6.0, pts: [[680, 82], [535, 210], [355, 270], [495, 365], [645, 430], [790, 556]] },
  { id: 'foundry_interchange', w: 5.8, pts: [[525, -264], [705, -360], [845, -430], [910, -475], [910, -520]] },
  { id: 'city_interchange', w: 5.6, pts: [[680, 82], [815, -110], [890, -295], [910, -475]] },
]);

/** Flowing rivers, moat channels & northern lava rivers. */
export const OPEN_WATERWAYS = Object.freeze([
  {
    id: 'westRiver',
    kind: 'water',
    w: 16.0,
    pts: [[-640, -820], [-525, -520], [-415, -340], [-235, -145], [-142, 18], [-115, 150], [-65, 290], [-105, 465], [-85, 680], [-58, 880]],
  },
  {
    id: 'eastRiver',
    kind: 'water',
    w: 16.5,
    pts: [[425, -820], [375, -520], [315, -295], [228, -115], [148, 32], [285, 118], [445, 145], [485, 265], [545, 405], [630, 610], [705, 880]],
  },
  {
    id: 'refugeSouthChannel',
    kind: 'water',
    w: 14.0,
    pts: [[-142, 18], [-62, 118], [70, 122], [148, 32]],
  },
  {
    id: 'oakvaleStream',
    kind: 'water',
    w: 11.5,
    pts: [[-665, 585], [-640, 450], [-608, 372], [-565, 230], [-495, 130]],
  },
  {
    id: 'veilCanal',
    kind: 'water',
    w: 14.0,
    pts: [[545, 405], [695, 365], [895, 395], [1045, 505], [1165, 645]],
  },
  {
    id: 'northLavaWest',
    kind: 'lava',
    w: 13.0,
    pts: [[-225, -820], [-155, -620], [-190, -455], [-275, -345]],
  },
  {
    id: 'northLavaEast',
    kind: 'lava',
    w: 13.0,
    pts: [[225, -820], [152, -620], [185, -455], [268, -348]],
  },
]);

function densify(pts, step = 18) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(d / step));
    for (let k = (i === 0 ? 0 : 1); k <= n; k++) {
      const t = k / n;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

const ROAD_SEGS = OPEN_ROADS.map((r) => ({ ...r, segs: densify(r.pts, 20) }));
const WATER_SEGS = OPEN_WATERWAYS.map((w) => ({ ...w, segs: densify(w.pts, 18) }));

const GRID_NX = 48;
const GRID_NZ = 36;
const CELL_X = OPEN_WORLD_BOUNDS.spanX / GRID_NX;
const CELL_Z = OPEN_WORLD_BOUNDS.spanZ / GRID_NZ;

function buildSegmentGrid(curves, extraPad) {
  const buckets = Array.from({ length: GRID_NX * GRID_NZ }, () => []);
  for (let ci = 0; ci < curves.length; ci++) {
    const c = curves[ci];
    const pad = c.w * 0.5 + extraPad;
    const pts = c.segs;
    for (let si = 0; si < pts.length - 1; si++) {
      const ax = pts[si][0], az = pts[si][1];
      const bx = pts[si + 1][0], bz = pts[si + 1][1];
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - pad + OPEN_WORLD_BOUNDS.halfX) / CELL_X));
      const x1 = Math.min(GRID_NX - 1, Math.floor((Math.max(ax, bx) + pad + OPEN_WORLD_BOUNDS.halfX) / CELL_X));
      const z0 = Math.max(0, Math.floor((Math.min(az, bz) - pad + OPEN_WORLD_BOUNDS.halfZ) / CELL_Z));
      const z1 = Math.min(GRID_NZ - 1, Math.floor((Math.max(az, bz) + pad + OPEN_WORLD_BOUNDS.halfZ) / CELL_Z));
      const rec = { ax, az, bx, bz, half: c.w * 0.5, kind: c.kind };
      for (let gz = z0; gz <= z1; gz++) {
        for (let gx = x0; gx <= x1; gx++) {
          buckets[gz * GRID_NX + gx].push(rec);
        }
      }
    }
  }
  return buckets;
}

const ROAD_GRID = buildSegmentGrid(ROAD_SEGS, 3.5);
const WATER_GRID = buildSegmentGrid(WATER_SEGS, 4.0);

function cellOf(x, z) {
  const gx = Math.max(0, Math.min(GRID_NX - 1, Math.floor((x + OPEN_WORLD_BOUNDS.halfX) / CELL_X)));
  const gz = Math.max(0, Math.min(GRID_NZ - 1, Math.floor((z + OPEN_WORLD_BOUNDS.halfZ) / CELL_Z)));
  return gz * GRID_NX + gx;
}

function distSegSq(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const wx = px - ax, wz = pz - az;
  const c1 = vx * wx + vz * wz;
  if (c1 <= 0) return [wx * wx + wz * wz, 0];
  const c2 = vx * vx + vz * vz;
  if (c1 >= c2) return [(px - bx) ** 2 + (pz - bz) ** 2, 1];
  const t = c1 / c2;
  const dx = px - (ax + t * vx), dz = pz - (az + t * vz);
  return [dx * dx + dz * dz, t];
}

function computeBridges() {
  const bridges = [];
  for (const road of ROAD_SEGS) {
    const rPts = densify(road.pts, 8);
    for (const water of WATER_SEGS) {
      const wPts = densify(water.pts, 8);
      let minD = Infinity;
      let hitX = 0, hitZ = 0, tx = 1, tz = 0;
      for (let i = 0; i < rPts.length - 1; i++) {
        const ax = rPts[i][0], az = rPts[i][1];
        const bx = rPts[i + 1][0], bz = rPts[i + 1][1];
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        for (let j = 0; j < wPts.length - 1; j++) {
          const cx = wPts[j][0], cz = wPts[j][1];
          const dx = wPts[j + 1][0], dz = wPts[j + 1][1];
          const [d2] = distSegSq(mx, mz, cx, cz, dx, dz);
          if (d2 < minD) {
            minD = d2;
            hitX = mx;
            hitZ = mz;
            const len = Math.hypot(bx - ax, bz - az) || 1;
            tx = (bx - ax) / len;
            tz = (bz - az) / len;
          }
        }
      }
      if (Math.sqrt(minD) <= water.w * 0.62) {
        const dup = bridges.some((b) => Math.hypot(b.x - hitX, b.z - hitZ) < 28);
        if (!dup) {
          bridges.push({
            x: hitX,
            z: hitZ,
            yaw: Math.atan2(tx, tz),
            len: water.w + 13.0,
            wid: Math.max(6.8, road.w + 0.8),
            kind: water.kind === 'lava' ? 'stone_lava' : road.id.includes('veil') ? 'timber' : 'stone',
            tx, tz,
          });
        }
      }
    }
  }
  return Object.freeze(bridges);
}

/** Auto-resolved bridges everywhere a RoadSpline crosses a River or Lava fissure. */
export const OPEN_BRIDGES = computeBridges();

/** Outer continental mountain perimeter at angle `a`. */
export function openWorldOuterBoundAt(a) {
  const c = Math.cos(a), s = Math.sin(a);
  const rx = 1155, rz = 865;
  const r = (rx * rz) / Math.hypot(rx * s, rz * c);
  return r + 14 * Math.sin(a * 5 + 0.4) + 8 * Math.cos(a * 11 - 1.1);
}

export function bridgeContains(x, z, padW = 0.25, padL = 1.6) {
  for (let i = 0; i < OPEN_BRIDGES.length; i++) {
    const b = OPEN_BRIDGES[i];
    const dx = x - b.x, dz = z - b.z;
    const along = dx * b.tx + dz * b.tz;
    const side = Math.abs(-dx * b.tz + dz * b.tx);
    if (Math.abs(along) <= b.len * 0.5 + padL && side <= b.wid * 0.5 + padW) return b;
  }
  return null;
}

export function isOnOpenRoad(x, z, pad = 2.0) {
  const recs = ROAD_GRID[cellOf(x, z)];
  for (let i = 0; i < recs.length; i++) {
    const r = recs[i];
    const [d2] = distSegSq(x, z, r.ax, r.az, r.bx, r.bz);
    const rad = r.half + pad;
    if (d2 <= rad * rad) return true;
  }
  return false;
}

export function isInPond(x, z, pad = 0) {
  for (let i = 0; i < OPEN_PONDS.length; i++) {
    const p = OPEN_PONDS[i];
    if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return p;
  }
  return null;
}

/**
 * Evaluate Open World biome hue key, road factor, river/pond water, lava factor, and grass density at `(x, z)`.
 */
export function sampleOpenWorld(x, z, customOverrides = null) {
  const preserveOriginalGrass = !!customOverrides?.preserveOriginalGrass;
  let nearest = OPEN_REGIONS[0];
  let nearestD = Infinity;
  let wSum = 0;
  let bKeySum = 0, drySum = 0;
  let plaza = 0;

  for (let i = 0; i < OPEN_REGIONS.length; i++) {
    const reg = OPEN_REGIONS[i];
    const d = Math.hypot(x - reg.x, z - reg.z);
    if (d < nearestD) {
      nearestD = d;
      nearest = reg;
    }
    const w = 1 / Math.pow(Math.max(24, d * 0.42), 2.4);
    wSum += w;
    bKeySum += (reg.biomeKey ?? 0.08) * w;
    drySum += reg.dry * w;

    if (!preserveOriginalGrass && reg.kind === 'hub' && d <= reg.r) {
      const k = 1 - Math.max(0, (d - reg.r * 0.72) / (reg.r * 0.28));
      if (k > plaza) plaza = k;
    }
    if ((!preserveOriginalGrass || reg.kind === 'boss') && reg.bonfire) {
      const bd = Math.hypot(x - reg.bonfire.x, z - reg.bonfire.z);
      if (bd < 4.2) {
        const bk = 1 - Math.max(0, (bd - 2.2) / 2.0);
        if (bk > plaza) plaza = bk;
      }
    }
  }

  if (!preserveOriginalGrass) {
    for (let i = 0; i < OPEN_LANDMARKS.length; i++) {
      const lm = OPEN_LANDMARKS[i];
      if (lm.kind === 'village' || lm.kind === 'fort' || lm.kind === 'ruin' || lm.kind === 'outpost' || lm.kind === 'castle') {
        const d = Math.hypot(x - lm.x, z - lm.z);
        if (d < 22) {
          const k = 1 - Math.max(0, (d - 12) / 10);
          if (k * 0.85 > plaza) plaza = k * 0.85;
        }
      }
    }
  }

  const cIdx = cellOf(x, z);
  let road = 0;
  if (!preserveOriginalGrass) {
    const rRecs = ROAD_GRID[cIdx];
    for (let i = 0; i < rRecs.length; i++) {
      const r = rRecs[i];
      const [d2] = distSegSq(x, z, r.ax, r.az, r.bx, r.bz);
      const maxR = r.half + 2.2;
      if (d2 < maxR * maxR) {
        const d = Math.sqrt(d2);
        const k = Math.max(0, Math.min(1, 1 - (d - r.half * 0.62) / (r.half * 0.38 + 2.2)));
        if (k > road) road = k;
      }
    }
  }
  if (customOverrides?.roads?.length) {
    for (let i = 0; i < customOverrides.roads.length; i++) {
      const cr = customOverrides.roads[i];
      if (!cr?.pts?.length || cr.pts.length < 2) continue;
      const half = (cr.width ?? 5.6) * 0.5;
      for (let s = 0; s < cr.pts.length - 1; s++) {
        const [a, b] = [cr.pts[s], cr.pts[s + 1]];
        const [d2] = distSegSq(x, z, a[0], a[1], b[0], b[1]);
        const maxR = half + 2.0;
        if (d2 < maxR * maxR) {
          const d = Math.sqrt(d2);
          const k = Math.max(0, Math.min(1, 1 - (d - half * 0.62) / (half * 0.38 + 2.0)));
          if (k > road) road = k;
        }
      }
    }
  }

  let water = 0;
  let lava = 0;
  const wRecs = WATER_GRID[cIdx];
  for (let i = 0; i < wRecs.length; i++) {
    const w = wRecs[i];
    const [d2] = distSegSq(x, z, w.ax, w.az, w.bx, w.bz);
    const maxW = w.half + 2.8;
    if (d2 < maxW * maxW) {
      const d = Math.sqrt(d2);
      const k = Math.max(0, Math.min(1, 1 - (d - w.half * 0.45) / (w.half * 0.55 + 2.8)));
      if (w.kind === 'lava') {
        if (k > lava) lava = k;
      } else if (k > water) {
        water = k;
      }
    }
  }

  // Reflective Ponds
  for (let i = 0; i < OPEN_PONDS.length; i++) {
    const p = OPEN_PONDS[i];
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 2.5) {
      const k = Math.max(0, Math.min(1, 1 - (d - p.r * 0.68) / (p.r * 0.32 + 2.5)));
      if (k > water) water = k;
    }
  }

  const onBridge = bridgeContains(x, z, 0.35, 1.0);
  if (onBridge) road = Math.max(road, 1);

  const inBossClearing = nearest.kind === 'boss' && nearestD < nearest.r * 0.88;
  const surfRoad = inBossClearing ? plaza : Math.max(plaza, road);
  const fluidBlock = onBridge ? 0 : Math.max(water, lava);
  const pat = 0.78 + 0.20 * Math.sin(x * 0.035) * Math.cos(z * 0.035);
  let grass = Math.max(0, Math.min(1, (1 - surfRoad * 1.1) * (1 - fluidBlock * 1.5) * pat));

  const hasCustomSurfacePaint = !!(customOverrides?.surfaceBrushes?.length);
  const surface = hasCustomSurfacePaint
    ? evaluateNaturalZone(
        x,
        z,
        { region: nearest, regionDist: nearestD, water, lava, road: surfRoad, plaza },
        customOverrides,
      )
    : {
        biomeId: nearest.id,
        surfaceId: surfRoad > 0.45 ? 'stone_pavement' : water > 0.45 ? 'shallow_water' : 'grass',
        surfaceIdx: surfRoad > 0.45 ? 6 : water > 0.45 ? 16 : 0,
        forestFactor: 0,
        mountainFactor: 0,
        shoreFactor: 0,
        canopyShade: 0,
        naturalGrass: grass,
      };

  if (nearest.id === 'cinderwood' && nearestD < nearest.r * 0.72) {
    grass = Math.max(grass, (1 - plaza) * (0.85 + 0.15 * pat));
  } else if (nearest.kind === 'boss' && nearestD < nearest.r * 0.88) {
    if (['city', 'veil', 'code', 'foundry', 'interchange', 'ring'].includes(nearest.id)) {
      grass = 0;
    } else if (nearest.id === 'fox' && nearestD < 26) {
      grass = 0;
    }
  } else if (hasCustomSurfacePaint && !customOverrides?.preserveOriginalGrass) {
    grass = Math.min(grass, surface.naturalGrass);
  }

  return {
    region: nearest,
    regionDist: nearestD,
    biomeKey: hasCustomSurfacePaint ? (bKeySum / wSum) : 0.08,
    dry: hasCustomSurfacePaint ? (drySum / wSum) : 0.08,
    road: surfRoad,
    plaza,
    water,
    lava,
    bridge: !!onBridge,
    grass,
    surface,
  };
}

/** Prevents falling into unbridged rivers, lava fissures, and deep ponds. */
export function resolveOpenWater(pos, radius = 0.45) {
  if (!pos || bridgeContains(pos.x, pos.z, -0.1, 0.4)) return false;
  let hit = false;

  const wRecs = WATER_GRID[cellOf(pos.x, pos.z)];
  for (let i = 0; i < wRecs.length; i++) {
    const w = wRecs[i];
    const [d2, t] = distSegSq(pos.x, pos.z, w.ax, w.az, w.bx, w.bz);
    const safeR = w.half * 0.88 + radius;
    if (d2 < safeR * safeR) {
      const cx = w.ax + (w.bx - w.ax) * t;
      const cz = w.az + (w.bz - w.az) * t;
      let dx = pos.x - cx, dz = pos.z - cz;
      const d = Math.hypot(dx, dz);
      if (d > 1e-4) {
        dx /= d;
        dz /= d;
      } else {
        const vx = w.bx - w.ax, vz = w.bz - w.az;
        const l = Math.hypot(vx, vz) || 1;
        dx = -vz / l;
        dz = vx / l;
      }
      pos.x = cx + dx * safeR;
      pos.z = cz + dz * safeR;
      hit = true;
    }
  }

  for (let i = 0; i < OPEN_PONDS.length; i++) {
    const p = OPEN_PONDS[i];
    const dx = pos.x - p.x, dz = pos.z - p.z;
    const d = Math.hypot(dx, dz);
    const safeR = p.r * 0.88 + radius;
    if (d < safeR) {
      const nx = d > 1e-4 ? dx / d : 0;
      const nz = d > 1e-4 ? dz / d : 1;
      pos.x = p.x + nx * safeR;
      pos.z = p.z + nz * safeR;
      hit = true;
    }
  }

  return hit;
}

/** Physical Gothic Armor Stand Pavilions for swapping outfits, weapons, metals & upgrades. */
export const OPEN_ARMOR_STANDS = Object.freeze([
  { id: 'refuge_armory', name: 'Sanctuary Armory Stand Pavilion', x: -16.0, z: 14.0, yaw: 0.48, testing: false },
  { id: 'testing_armory', name: 'Training Grounds Armor Stand', x: -11.5, z: 19.5, yaw: 0.56, testing: true },
]);

/**
 * Wilderness Monster & Elite Packs patrolling the 2400 x 1800 m Open World.
 * Combines Skeleton patrols with all 6 Normal Monsters and 6 rarer Elite Monsters,
 * scaling dynamically with the Wanderer's level.
 */
export const OPEN_MONSTER_PACKS = Object.freeze([
  { id: 'wilds_hounds', regionId: 'wilds', x: -730, z: 545, level: 2, members: ['blightHound', 'blightHound', 'skirmisher'] },
  { id: 'oakvale_approach', regionId: 'fox', x: -645, z: 395, level: 4, members: ['legionnaire', 'hollowRanger', 'blightHound'] },
  { id: 'oakvale_bridge_wraiths', regionId: 'fox', x: -495, z: 350, level: 5, members: ['shroudWraith', 'legionnaire', 'hollowRanger'] },

  { id: 'whispering_pack', regionId: 'refuge', x: -295, z: 75, level: 7, members: ['blightHound', 'blightHound', 'shroudWraith', 'hollowRanger'] },
  { id: 'whispering_elite_stalk', regionId: 'refuge', x: -355, z: -20, level: 11, elite: true, members: ['phantomBlade', 'shroudWraith'] },
  { id: 'cinder_outskirts_n', regionId: 'cinderwood', x: -660, z: -105, level: 11, members: ['blightHound', 'dreadKnight', 'hollowRanger'] },
  { id: 'cinder_ravager_den', regionId: 'cinderwood', x: -840, z: 120, level: 15, elite: true, members: ['plagueRavager', 'blightHound'] },

  { id: 'foxfire_trail', regionId: 'fox', x: -365, z: 315, level: 9, members: ['shroudWraith', 'hollowRanger', 'blightHound'] },
  { id: 'grove_bamboo_ambush', regionId: 'grove', x: -210, z: 465, level: 14, members: ['shroudWraith', 'phantomBlade'] },
  { id: 'script_library_guard', regionId: 'code', x: 65, z: 410, level: 17, members: ['dreadKnight', 'shroudWraith', 'hollowRanger'] },
  { id: 'script_hierophant', regionId: 'code', x: 245, z: 460, level: 21, elite: true, members: ['ashHierophant', 'dreadKnight'] },
  { id: 'caravan_ambush', regionId: 'city', x: 425, z: 225, level: 15, members: ['abyssalWeaver', 'abyssalWeaver', 'blightHound'] },
  { id: 'marsh_butcher_dock', regionId: 'veil', x: 685, z: 390, level: 27, elite: true, members: ['bellButcher', 'abyssalWeaver'] },

  { id: 'abbey_arachnids', regionId: 'foundry', x: 385, z: -135, level: 23, members: ['abyssalWeaver', 'dreadKnight', 'hollowRanger'] },
  { id: 'abbey_hierophant_sanctum', regionId: 'foundry', x: 265, z: -45, level: 26, elite: true, members: ['ashHierophant', 'legionnaire', 'legionnaire'] },
  { id: 'halcyon_outpost', regionId: 'city', x: 540, z: 95, level: 22, members: ['legionnaire', 'dreadKnight', 'hollowRanger'] },
  { id: 'halcyon_vanguard_gate', regionId: 'city', x: 585, z: -20, level: 28, elite: true, members: ['abyssalVanguard', 'hollowRanger'] },

  { id: 'watchfort_breach', regionId: 'ash', x: -495, z: -195, level: 18, members: ['legionnaire', 'dreadKnight', 'hollowRanger'] },
  { id: 'skybreak_frost_patrol', regionId: 'ring', x: -575, z: -440, level: 31, members: ['dreadKnight', 'shroudWraith', 'hollowRanger'] },
  { id: 'caldera_juggernaut', regionId: 'starless', x: -85, z: -380, level: 34, elite: true, members: ['cathedralJuggernaut', 'dreadKnight'] },
  { id: 'foundry_vanguard', regionId: 'foundry', x: 465, z: -240, level: 36, elite: true, members: ['abyssalVanguard', 'cathedralJuggernaut'] },
  { id: 'interchange_rift_pack', regionId: 'interchange', x: 760, z: -455, level: 42, elite: true, members: ['phantomBlade', 'ashHierophant', 'dreadKnight'] },
]);

/**
 * 8 Roaming Mini Bosses patrolling continental hunting grounds (distinct silhouette + remixed Keeper skills).
 */
export const OPEN_MINIBOSS_SPAWNS = Object.freeze([
  { id: 'verdantAncient', regionId: 'cinderwood', x: -490, z: 65, level: 10 },
  { id: 'emberdrake', regionId: 'ash', x: -645, z: -165, level: 16 },
  { id: 'abyssalLeviathan', regionId: 'veil', x: 410, z: 385, level: 19 },
  { id: 'pestilentChimera', regionId: 'foundry', x: 305, z: -195, level: 24 },
  { id: 'chronoSentinel', regionId: 'city', x: 595, z: -115, level: 28 },
  { id: 'obsidianBehemoth', regionId: 'starless', x: -215, z: -465, level: 32 },
  { id: 'rimebladeSovereign', regionId: 'ring', x: -595, z: -495, level: 36 },
  { id: 'voidArchon', regionId: 'interchange', x: 735, z: -385, level: 44 },
]);

/** Bake continuous 768×576 Open World Atlas texture (~1.7 MB RGBA8) in < 350 ms. */
export function buildOpenWorldAtlasTexture(customOverrides = null) {
  const { atlasW: W, atlasH: H, spanX, spanZ } = OPEN_WORLD_BOUNDS;
  const data = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) {
    const z = ((j + 0.5) / H) * spanZ - spanZ * 0.5;
    for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W) * spanX - spanX * 0.5;
      const s = sampleOpenWorld(x, z, customOverrides);
      const idx = (j * W + i) * 4;
      data[idx] = Math.round(Math.max(0, Math.min(1, s.biomeKey)) * 255);
      data[idx + 1] = Math.round(Math.max(0, Math.min(1, s.road)) * 255);
      const fluidEnc = s.lava > 0.02
        ? 0.55 + Math.min(0.45, s.lava * 0.45)
        : s.water > 0.02
          ? Math.min(0.48, s.water * 0.48)
          : 0;
      data[idx + 2] = Math.round(fluidEnc * 255);
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, s.grass)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Bake continuous 384×288 Natural Surface & Canopy Atlas (`R=surfaceIdx, G=forest, B=mountain, A=shore`). */
export function buildOpenWorldSurfaceAtlasTexture(customOverrides = null) {
  const W = 384;
  const H = 288;
  const { spanX, spanZ } = OPEN_WORLD_BOUNDS;
  const data = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) {
    const z = ((j + 0.5) / H) * spanZ - spanZ * 0.5;
    for (let i = 0; i < W; i++) {
      const x = ((i + 0.5) / W) * spanX - spanX * 0.5;
      const s = sampleOpenWorld(x, z, customOverrides);
      const surf = s.surface;
      const idx = (j * W + i) * 4;
      data[idx] = Math.round(Math.max(0, Math.min(1, (surf?.surfaceIdx ?? 2) / 17)) * 255);
      data[idx + 1] = Math.round(Math.max(0, Math.min(1, surf?.forestFactor ?? 0)) * 255);
      data[idx + 2] = Math.round(Math.max(0, Math.min(1, surf?.mountainFactor ?? 0)) * 255);
      data[idx + 3] = Math.round(Math.max(0, Math.min(1, surf?.shoreFactor ?? 0)) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}
