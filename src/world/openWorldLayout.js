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
 * Original organic dark-fantasy geography across the 2400 × 1800 m continent while preserving all
 * 11 authentic Boss Rush arenas (`0..reg.r`) 100% intact.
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
    x: -860, z: 525,
    r: 56, outerR: 125,
    bonfire: { x: -870, z: 552 },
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
    dirHint: 'South-West Autumn Terrace above Oakvale',
    lv: [20, 35],
    x: -445, z: 225,
    r: 44, outerR: 105,
    bonfire: { x: -445, z: 261 },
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
    x: -790, z: -20,
    r: 52, outerR: 118,
    bonfire: { x: -790, z: 17 },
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
    x: -245, z: 585,
    r: 44, outerR: 105,
    bonfire: { x: -245, z: 621 },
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
    x: 175, z: 515,
    r: 44, outerR: 102,
    bonfire: { x: 175, z: 551 },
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
    x: 685, z: 55,
    r: 46, outerR: 106,
    bonfire: { x: 685, z: 93 },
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
    x: -445, z: -255,
    r: 44, outerR: 104,
    bonfire: { x: -445, z: -219 },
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
    x: 785, z: 515,
    r: 46, outerR: 106,
    bonfire: { x: 785, z: 551 },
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
    x: -735, z: -560,
    r: 46, outerR: 108,
    bonfire: { x: -735, z: -527 },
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
    x: 520, z: -315,
    r: 46, outerR: 106,
    bonfire: { x: 520, z: -279 },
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
    x: 20, z: -615,
    r: 48, outerR: 112,
    bonfire: { x: 20, z: -579 },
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
    x: 915, z: -515,
    r: 46, outerR: 108,
    bonfire: { x: 915, z: -480 },
    bossId: 'interchange',
    bossName: 'THE HAULER',
    kind: 'boss',
    biomeKey: 0.96,
    col: [0.15, 0.12, 0.24],
    dry: 0.78,
    patrol: { variant: 'champion', count: 3, level: 48 },
  },
]);

/** Rich Story Villages, Watchforts, Sanctuaries & Outposts seated cleanly beside roads on grassy clearings. */
export const OPEN_LANDMARKS = Object.freeze([
  { id: 'wilds_outpost', name: 'Ashbourne Watchpost (Fallen Knight)', x: -758, z: 472, r: 22, kind: 'outpost', patrol: null },
  { id: 'oakvale_hamlet', name: 'Oakvale Brick Hamlet & Mill Pond', x: -545, z: 356, r: 34, kind: 'village', patrol: { variant: 'skirmisher', count: 4, level: 4 } },
  { id: 'moonlit_sanctuary', name: 'Moonlit Sanctuary & Waterfall (Oracle)', x: -182, z: -124, r: 28, kind: 'sanctuary', patrol: null },
  { id: 'misty_watchfort', name: 'Old Frontier Stone Watchfort', x: -585, z: -145, r: 26, kind: 'fort', patrol: { variant: 'warrior', count: 4, level: 12 } },
  { id: 'whispering_woods', name: 'Whispering Pine Woods & Grave', x: -325, z: 42, r: 34, kind: 'forest', patrol: { variant: 'skirmisher', count: 4, level: 8 } },
  { id: 'lost_caravan', name: 'The Lost Caravan & River Crossing', x: 378, z: 274, r: 24, kind: 'caravan', patrol: { variant: 'warrior', count: 3, level: 16 } },
  { id: 'sunken_abbey', name: 'Sunken Brick Abbey & Crypt', x: 332, z: -102, r: 30, kind: 'castle', patrol: { variant: 'caster', count: 3, level: 24 } },
  { id: 'caldera_garrison', name: 'Obsidian Foothill Gatehouse', x: -24, z: -425, r: 26, kind: 'fort', patrol: { variant: 'champion', count: 3, level: 32 } },
  { id: 'marsh_village', name: 'Drowned Marsh Stilted Houses', x: 635, z: 458, r: 30, kind: 'village', patrol: { variant: 'warrior', count: 4, level: 28 } },
]);

/** Reflective lakes & ponds nestled cleanly beside river bends and cliffs. */
export const OPEN_PONDS = Object.freeze([
  { id: 'pond_sanctuary', name: 'Moonlit Sanctuary Lake', x: -226, z: -148, r: 17, kind: 'pond' },
  { id: 'pond_oakvale', name: 'Oakvale Mill Pond', x: -628, z: 386, r: 16, kind: 'pond' },
  { id: 'pond_refuge', name: 'Kingdom Courtyard Fountain Pool', x: 30, z: -14, r: 10, kind: 'pond' },
  { id: 'pond_foxfire', name: 'Foxfire Reflection Pool', x: -522, z: 248, r: 14, kind: 'pond' },
  { id: 'pond_grove', name: 'Windless Silent Lake', x: -340, z: 626, r: 18, kind: 'pond' },
  { id: 'pond_veil', name: 'Veiled Marsh Lagoon', x: 715, z: 572, r: 19, kind: 'pond' },
]);

/** Cascading Open World waterfalls (shared source of truth between openWorld.js meshes and worldMapArt.js). */
export const OPEN_WATERFALLS = Object.freeze([
  { x: -226, z: -168, w: 8.5, h: 15.0, yaw: 0.35, col: [0.58, 0.82, 1.1] },
  { x: -630, z: -645, w: 10.0, h: 19.0, yaw: 0.28, col: [0.64, 0.86, 1.15] },
  { x: -365, z: 165, w: 7.2, h: 11.5, yaw: 0.72, col: [0.55, 0.82, 1.05] },
  { x: 425, z: -385, w: 8.8, h: 15.5, yaw: -0.35, col: [0.68, 0.88, 1.18] },
  { x: 545, z: 108, w: 8.0, h: 13.0, yaw: -0.48, col: [0.60, 0.84, 1.12] },
]);

const REGION_BY_ID = new Map(OPEN_REGIONS.map((r) => [r.id, r]));
export function regionById(id) {
  return REGION_BY_ID.get(id) ?? REGION_BY_ID.get(id === 'testing' ? 'refuge' : id) ?? null;
}

/**
 * Spine-and-Spur kingdom highways & mountain trails:
 * Roads skirt PAST grassy settlements/monuments and terminate cleanly at gatehouse arches, bridges,
 * and Boss Arena approach entrances—never slicing through interiors, walls, chapels, or towers.
 */
export const OPEN_ROADS = Object.freeze([
  // SW Crossroads -> Oakvale North Bend -> Foxfire South Spirit Gate
  { id: 'wilds_oakvale_fox', w: 4.4, pts: [[-808, 498], [-772, 444], [-682, 392], [-615, 342], [-555, 308], [-495, 292], [-445, 276]] },
  // Foxfire South Approach -> Whispering Woods edge -> Refuge West Bridge & Gatehouse (-64, 0)
  { id: 'fox_refuge', w: 4.8, pts: [[-445, 276], [-365, 212], [-255, 132], [-155, 58], [-108, 14], [-64, 0]] },
  // SW Crossroads -> Western Charred Valley -> Cinderwood South Clearing
  { id: 'wilds_cinder', w: 4.2, pts: [[-808, 498], [-878, 345], [-852, 175], [-790, 48], [-790, 26]] },
  // Foxfire Trail -> Southern Bank of Pond -> Western Valley Bridge -> Cinderwood South Clearing
  { id: 'fox_cinder', w: 4.0, pts: [[-445, 276], [-518, 286], [-615, 215], [-715, 112], [-790, 48]] },
  // Cinderwood South Clearing -> Eastern Gorge Bypass -> Watchfort Gatehouse (-585, -145) -> Ashfall South Gate
  { id: 'cinder_fort_ash', w: 4.4, pts: [[-730, 12], [-680, -85], [-585, -145], [-490, -205], [-445, -206]] },
  // Ashfall South Entry -> High NW Pass (clear of Ashfall Dungeon/Barracks) -> Skybreak Ring South
  { id: 'ash_ring', w: 4.2, pts: [[-445, -206], [-555, -295], [-660, -405], [-735, -512]] },
  // Cinderwood Far-West Ridge Trail -> Skybreak Foothills
  { id: 'cinder_ring', w: 3.8, pts: [[-865, -25], [-925, -185], [-895, -385], [-785, -502], [-735, -512]] },
  // Ashfall South Entry -> River Bridge -> Refuge West Gatehouse (-64, 0)
  { id: 'ash_refuge', w: 4.6, pts: [[-445, -206], [-325, -155], [-210, -82], [-112, -16], [-64, 0]] },
  // West River Trail -> Moonlit Sanctuary East Arrival Circle (dry east bank, clear of pond & crypt!)
  { id: 'refuge_sanctuary', w: 3.8, pts: [[-112, -16], [-145, -66], [-164, -104]] },
  // Refuge North Gatehouse (0, -64) -> Obsidian Foothill Gatehouse (-24, -425) -> Starless South Gate
  { id: 'refuge_obsidian', w: 4.8, pts: [[0, -64], [-18, -195], [-34, -335], [-24, -425], [-14, -515], [20, -562]] },
  // Ashfall Pass -> North Ridge -> Obsidian Approach
  { id: 'ash_obsidian', w: 4.0, pts: [[-445, -206], [-355, -345], [-195, -435], [-24, -425]] },
  // Skybreak Northern Traverse -> Starless South Gate
  { id: 'ring_obsidian', w: 3.8, pts: [[-735, -512], [-510, -622], [-220, -612], [20, -562]] },
  // SW Crossroads -> Southern Timber Trail -> Windless Grove South Gate
  { id: 'wilds_grove', w: 4.0, pts: [[-808, 498], [-730, 625], [-510, 668], [-245, 636], [-245, 626]] },
  // Foxfire South -> Bamboo Valley -> Windless Grove South Gate
  { id: 'fox_grove', w: 4.0, pts: [[-445, 276], [-405, 445], [-295, 598], [-245, 626]] },
  // Windless Grove South -> Archive Trail -> Hall of Falling Script South
  { id: 'grove_code', w: 4.2, pts: [[-245, 626], [-85, 632], [85, 600], [175, 566], [175, 558]] },
  // Refuge South Gatehouse (0, 64) -> South Moat Bridge -> Hall of Falling Script South
  { id: 'refuge_code', w: 4.8, pts: [[0, 64], [14, 155], [78, 360], [175, 558]] },
  // Hall of Falling Script South -> Southern Marsh Causeway -> Veiled Crossing South
  { id: 'code_veil', w: 4.2, pts: [[175, 558], [395, 578], [625, 592], [775, 562]] },
  // Refuge East Gatehouse (64, 0) -> East Bridge -> Halcyon South Promenade
  { id: 'refuge_city', w: 4.8, pts: [[64, 0], [115, 4], [255, 55], [465, 108], [685, 108]] },
  // Refuge East Bridge -> Southern Abbey Approach (skirts SE clear of Abbey & Aqueduct!) -> Cathedral South
  { id: 'refuge_abbey_foundry', w: 4.4, pts: [[115, 4], [215, -34], [340, -42], [455, -108], [520, -264]] },
  // Starless South Approach -> Volcanic Bridge -> Cathedral South (skirts south of Cathedral Inner Sanctum)
  { id: 'obsidian_foundry', w: 4.0, pts: [[20, -562], [195, -430], [348, -310], [442, -252], [520, -264]] },
  // Cathedral South -> Eastern Gorge Highway -> Halcyon South Promenade
  { id: 'foundry_city', w: 4.2, pts: [[520, -264], [615, -95], [685, 108]] },
  // Halcyon South -> Lost Caravan Shoulder (skirts wagons at (378,274)) -> Marsh Village Shoulder (skirts (635,458)) -> Veiled Crossing
  { id: 'city_caravan_veil', w: 4.2, pts: [[685, 108], [525, 198], [352, 238], [465, 345], [588, 468], [692, 526], [775, 562]] },
  // Cathedral South -> Northeast Rift Viaduct -> Interchange South
  { id: 'foundry_interchange', w: 4.0, pts: [[520, -264], [705, -365], [840, -430], [915, -468]] },
  // Halcyon -> Eastern Rift Highway -> Interchange South
  { id: 'city_interchange', w: 4.0, pts: [[685, 108], [820, -105], [890, -295], [915, -468]] },
]);

/** Flowing rivers, moat channels & northern lava rivers routed cleanly around regions & buildings. */
export const OPEN_WATERWAYS = Object.freeze([
  {
    id: 'westRiver',
    kind: 'water',
    w: 15.0,
    pts: [[-295, -820], [-285, -560], [-265, -320], [-212, -148], [-152, 18], [-128, 175], [-98, 345], [-115, 520], [-95, 710], [-72, 880]],
  },
  {
    id: 'eastRiver',
    kind: 'water',
    w: 15.5,
    pts: [[375, -820], [335, -540], [288, -315], [225, -135], [160, 22], [285, 125], [418, 165], [448, 285], [538, 428], [625, 610], [700, 880]],
  },
  {
    id: 'refugeSouthChannel',
    kind: 'water',
    w: 13.0,
    pts: [[-152, 18], [-65, 118], [75, 118], [160, 22]],
  },
  {
    id: 'oakvaleStream',
    kind: 'water',
    w: 11.0,
    pts: [[-678, 620], [-652, 480], [-628, 386], [-580, 225], [-525, 105]],
  },
  {
    id: 'veilCanal',
    kind: 'water',
    w: 13.5,
    pts: [[538, 428], [685, 392], [875, 415], [1030, 515], [1160, 645]],
  },
  {
    id: 'northLavaWest',
    kind: 'lava',
    w: 12.5,
    pts: [[-210, -820], [-138, -620], [-178, -455], [-258, -345]],
  },
  {
    id: 'northLavaEast',
    kind: 'lava',
    w: 12.5,
    pts: [[245, -820], [175, -620], [208, -455], [282, -345]],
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

/** True when `(x, z)` lies within `pad` metres of any river channel, lava fissure, or reflective pond. */
export function isInWaterway(x, z, pad = 2.0) {
  if (isInPond(x, z, pad)) return true;
  const recs = WATER_GRID[cellOf(x, z)];
  for (let i = 0; i < recs.length; i++) {
    const w = recs[i];
    const [d2] = distSegSq(x, z, w.ax, w.az, w.bx, w.bz);
    const rad = w.half + pad;
    if (d2 <= rad * rad) return true;
  }
  return false;
}

/** Compute world point and `+Z` road tangent along a named road spline segment (`segIdx`, `u in [0,1]`). */
export function roadTangentAt(roadId, segIdx = 0, u = 0.5) {
  const road = OPEN_ROADS.find((r) => r.id === roadId);
  if (!road?.pts?.length || road.pts.length < 2) return { x: 0, z: 0, tx: 0, tz: 1, yaw: 0 };
  const i = Math.max(0, Math.min(road.pts.length - 2, segIdx));
  const a = road.pts[i], b = road.pts[i + 1];
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) || 1;
  const tx = dx / len, tz = dz / len;
  return {
    x: a[0] + dx * u,
    z: a[1] + dz * u,
    tx,
    tz,
    yaw: Math.atan2(tx, tz),
  };
}

/** Find nearest point & tangent on `ROAD_GRID` around `(x, z)` so buildings face roads naturally. */
export function nearestRoadPoint(x, z) {
  let best = null;
  let bestD2 = Infinity;
  for (let ri = 0; ri < ROAD_SEGS.length; ri++) {
    const pts = ROAD_SEGS[ri].segs;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1];
      const bx = pts[i + 1][0], bz = pts[i + 1][1];
      const [d2, t] = distSegSq(x, z, ax, az, bx, bz);
      if (d2 < bestD2) {
        bestD2 = d2;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        const dx = bx - ax, dz = bz - az;
        const len = Math.hypot(dx, dz) || 1;
        best = { x: px, z: pz, dist: Math.sqrt(d2), tx: dx / len, tz: dz / len };
      }
    }
  }
  return best;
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
      // Citadel Crossroads Boulevards + Central Plaza + Clocktower Forecourt (leaving ward lawns green!)
      const hubCore = d < 15.0 ? Math.min(1, (15.0 - d) / 4.0) : 0;
      const clockApronD = Math.hypot(x - reg.x, z - (reg.z - 33.5));
      const clockApron = clockApronD < 8.5 ? Math.min(1, (8.5 - clockApronD) / 3.0) : 0;
      const nsBoulevard = Math.abs(x - reg.x) < 2.8 && z >= reg.z - 35.0 && z <= reg.z + 65.0
        ? Math.min(1, (2.8 - Math.abs(x - reg.x)) / 0.9)
        : 0;
      const northGateApron = Math.abs(x - reg.x) < 2.8 && z <= reg.z - 58.0 && z >= reg.z - 67.0
        ? Math.min(1, (2.8 - Math.abs(x - reg.x)) / 0.9)
        : 0;
      const ewBoulevard = Math.abs(z - reg.z) < 2.8 && Math.abs(x - reg.x) <= 65.0
        ? Math.min(1, (2.8 - Math.abs(z - reg.z)) / 0.9)
        : 0;
      const k = Math.max(hubCore, clockApron, nsBoulevard, northGateApron, ewBoulevard);
      if (k > plaza) plaza = k;
    }
    if ((!preserveOriginalGrass || reg.kind === 'boss') && reg.bonfire) {
      const bd = Math.hypot(x - reg.bonfire.x, z - reg.bonfire.z);
      if (bd < 4.0) {
        const bk = 1 - Math.max(0, (bd - 2.0) / 2.0);
        if (bk > plaza) plaza = bk;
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
      const maxR = r.half + 1.6;
      if (d2 < maxR * maxR) {
        const d = Math.sqrt(d2);
        const k = Math.max(0, Math.min(1, 1 - (d - r.half * 0.58) / (r.half * 0.42 + 1.6)));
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
  { id: 'caravan_ambush', regionId: 'city', x: 392, z: 212, level: 15, members: ['abyssalWeaver', 'abyssalWeaver', 'blightHound'] },
  { id: 'marsh_butcher_dock', regionId: 'veil', x: 692, z: 428, level: 27, elite: true, members: ['bellButcher', 'abyssalWeaver'] },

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
