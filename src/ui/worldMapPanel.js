import { button, el, svgEl } from './dom.js';
import { formatTime } from '../game/records.js';
import { injectTitleMenuStyle } from './titleMenuStyle.js';
import { paintWorldMapCanvas } from './worldMapArt.js';
import {
  OPEN_LANDMARKS, OPEN_REGIONS, mapSvgToWorld, worldToMapSvg,
} from '../world/openWorldLayout.js';

/**
 * Interactive 11th Hour World Map (`src/ui/worldMapPanel.js`):
 * Cartographic map synced 1:1 with the 2400 × 1800 m Open World continent, showing
 * kingdoms, castles, brick villages, lakes, rivers, mountain peaks, Boss Rush Sanctums,
 * live player position, distance/travel-time ETAs, and click-to-place custom Waypoint Markers.
 */

const mapPos = (regId, fx, fy) => {
  const r = OPEN_REGIONS.find((o) => o.id === (regId === 'testing' ? 'refuge' : regId));
  if (!r) return { x: fx, y: fy };
  const p = worldToMapSvg(r.x, r.z);
  return { x: Math.round(p.x), y: Math.round(p.y) };
};

export const WORLD_MAP_REGIONS = Object.freeze([
  {
    id: 'testing',
    ...mapPos('testing', 500, 295),
    kind: 'hub',
    lv: 'Lv. 1 – 15',
    name: 'Testing Grounds · Sanctuary',
    keeper: '5 Story NPCs · Royal Castle Keep',
    design: 'Walled Royal Kingdom, Castle Towers, Brick Houses, Pond, Forge & Obelisk.',
    ascii: '  [ ≈≈ ]  * Castle Keep · Forge · Sanctuary',
    col: '#ff9d4a',
  },
  {
    id: 'wilds',
    ...mapPos('wilds', 185, 435),
    kind: 'lore',
    lv: 'Lv. 1 – 8',
    name: 'Resurrection Wilds',
    keeper: 'Chapter One · Open-World Territory',
    design: 'Ashbourne Graveyards, Ruined Brick Chapel, Elder Ribs & Fallen Knight Outpost.',
    ascii: '  (x_x)   † Ruined Cemetery & Fallen Knight',
    col: '#8f9bb0',
  },
  {
    id: 'cinderwood',
    ...mapPos('cinderwood', 221, 286),
    kind: 'boss',
    lv: 'Lv. 8 – 15',
    name: 'Cinderwood Hollow',
    keeper: 'Vaelgrim, the Cinder Wyrm',
    design: 'Circular Moonlit Forest Clearing, Giant Elder Dragon Skeleton, Destructible Pines & Cinder Tree.',
    ascii: '  ^/^\\^   ❦ Ancient Bones & Ember Woods',
    col: '#ff6e3a',
  },
  {
    id: 'ash',
    ...mapPos('ash', 359, 223),
    kind: 'boss',
    lv: 'Lv. 15 – 22',
    name: 'Ashfall Courtyard',
    keeper: 'Shen Hui, the Ash Disciple',
    design: 'Burned Sword-Sect Walled Courtyard, Ruined Columns, Brass Guardians & Ash Squalls.',
    ascii: '  [|Π|]   ⚔ Sword Sect Walls & Ash Steps',
    col: '#ff9044',
  },
  {
    id: 'starless',
    ...mapPos('starless', 500, 130),
    kind: 'boss',
    lv: 'Lv. 22 – 30',
    name: 'Starfall Crater',
    keeper: 'Varr Nihil, the Starless Lord',
    design: 'Shattered Meteor Crater Rim, Cracked Crimson Star-Inlay Floor, Hovering Shards & Glowing Vents.',
    ascii: '  \\*O*/   ✦ Meteor Impact Rim & Obsidian Throne',
    col: '#ff4238',
  },
  {
    id: 'ring',
    ...mapPos('ring', 236, 144),
    kind: 'boss',
    lv: 'Lv. 30 – 38',
    name: 'Skybreak Ring',
    keeper: 'Tian Lei, the Ascendant',
    design: 'Highland Butte Ring Crown Above Abyssal Badlands with Shattered Lightning Pylons.',
    ascii: '  /⚡\\    ⛰ Highland Storm Butte & Stone Ring',
    col: '#7fc8ff',
  },
  {
    id: 'fox',
    ...mapPos('fox', 339, 350),
    kind: 'boss',
    lv: 'Lv. 38 – 46',
    name: 'Foxfire Terrace',
    keeper: 'Wen Yao, the Thousand-body Fox',
    design: 'Scarlet Torii Approach, Circular Carved Terrace, Paper-Charm Stakes & Cyan Foxfire Wisps.',
    ascii: '  ╤╦╤╦╤   ❖ Foxfire Lamps & Paper Seals',
    col: '#5fe2ff',
  },
  {
    id: 'grove',
    ...mapPos('grove', 397, 446),
    kind: 'boss',
    lv: 'Lv. 46 – 54',
    name: 'Windless Grove',
    keeper: 'Lu Wusheng, the Sheathed',
    design: 'Motionless Pale Bamboo Thick Forest (denseBamboo), Stone Lantern Clearing & Cut-Leaf Silence.',
    ascii: '  |||||   ⛩ Pale Bamboo Stalks & Still Air',
    col: '#9fe2c4',
  },
  {
    id: 'code',
    ...mapPos('code', 548, 433),
    kind: 'boss',
    lv: 'Lv. 54 – 62',
    name: 'Hall of Falling Script',
    keeper: 'Xin Yi, the Woken One',
    design: 'Towering Ink Script Columns, Cascading Luminous Code Glyphs & Central Watcher Dais.',
    ascii: '  01#8A   📜 Script Pillars & Morphing Void',
    col: '#7df7c8',
  },
  {
    id: 'city',
    ...mapPos('city', 749, 304),
    kind: 'boss',
    lv: 'Lv. 62 – 70',
    name: 'Halcyon Plaza',
    keeper: 'Halcyon, the Last Saviour',
    design: 'The City That Has Not Been Built Yet: Unfinished Steel Frames, Cranes, Curbside Plaza & Monument.',
    ascii: '  [╤══]   ⌘ Unbuilt Skyscrapers & Crane Plaza',
    col: '#ffe07d',
  },
  {
    id: 'veil',
    ...mapPos('veil', 790, 433),
    kind: 'boss',
    lv: 'Lv. 70 – 78',
    name: 'The Veiled Crossing',
    keeper: 'Bai Wuji, the Untouched',
    design: 'Shattered Nocturnal City Scramble Crosswalk, Ruined Overpass, Buses & Gantry Under Black Veil.',
    ascii: '  ==#==   ▓ Ruined City Crosswalk & Signal Gantry',
    col: '#c299ff',
  },
  {
    id: 'foundry',
    ...mapPos('foundry', 693, 211),
    kind: 'boss',
    lv: 'Lv. 78 – 88',
    name: 'The Last Foundry',
    keeper: 'Anselm, the False Saint',
    design: 'Nocturnal Steel Foundry, Blast Furnace, Overhead Ladle & Molten Sacred Nave / Stained Glass.',
    ascii: '  [🔥⚙]   ✝ Molten Steel Nave & Cathedral Forge',
    col: '#ff8a48',
  },
  {
    id: 'interchange',
    ...mapPos('interchange', 834, 155),
    kind: 'boss',
    lv: 'Lv. 88 – 100',
    name: 'Interchange',
    keeper: 'The Hauler',
    design: 'Fractured Void Highway Overpass, Floating Shipping Containers, Steel Girders & Eclipse Rift.',
    ascii: '  ((◎))   ◈ Void Overpass & Horizon Rift',
    col: '#c678ff',
  },
]);

export const WORLD_MAP_ROUTES = Object.freeze([
  // [from, to, kind] ('road' solid amber main road | 'trail' dashed pass | 'river' waterway)
  ['wilds', 'fox', 'road'],
  ['fox', 'cinderwood', 'road'],
  ['cinderwood', 'ash', 'road'],
  ['ash', 'testing', 'road'],
  ['fox', 'testing', 'road'],
  ['testing', 'city', 'road'],
  ['testing', 'code', 'road'],
  ['city', 'veil', 'road'],
  ['ash', 'ring', 'trail'],
  ['ring', 'starless', 'trail'],
  ['ash', 'starless', 'trail'],
  ['testing', 'starless', 'road'],
  ['starless', 'foundry', 'trail'],
  ['foundry', 'city', 'road'],
  ['foundry', 'interchange', 'trail'],
  ['city', 'interchange', 'trail'],
  ['fox', 'grove', 'trail'],
  ['grove', 'code', 'road'],
  ['code', 'veil', 'trail'],
]);

const byId = (id) => WORLD_MAP_REGIONS.find((r) => r.id === id) ?? null;

export class WorldMapPanel {
  constructor(game, parent, opts = {}) {
    injectTitleMenuStyle();
    this.game = game;
    this.embedded = !!opts.embedded;
    this.onTravel = opts.onTravel ?? null;
    this.onBossRush = opts.onBossRush ?? null;
    this.onClose = opts.onClose ?? null;
    this.on = false;
    this.selectedId = this._initialSelection();
    this.nodes = new Map();

    if (this.embedded) {
      this.root = el('div', 'gm-wmap gm-wmap-embed', null, parent);
      this._buildInner(this.root);
    } else {
      this.root = el('div', 'ab-settings gm-wmap-modal', null, parent);
      this.root.addEventListener?.('click', (e) => {
        if (e?.target === this.root) this.close();
      });
      const shell = el('div', 'ab-panel gm-wmap-shell', null, this.root);
      this._buildInner(shell);
      if (typeof globalThis.addEventListener === 'function') {
        this._onKey = (e) => {
          if (e?.code === 'Escape' && this.on) {
            e.preventDefault?.();
            e.stopImmediatePropagation?.();
            e.stopPropagation?.();
            this.close();
            return;
          }
          const mapCodes = this.game?.input?.bindings?.codes?.('worldMap') ?? ['KeyM'];
          if (mapCodes.includes(e?.code) && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            const hud = this.game?.hud;
            if (this.game?.state === 'title' && !this.on) return;
            if (hud?.settingsUi?.on || hud?.remapUi?.on || hud?.charUi?.on || hud?.newsUi?.on || hud?.movesUi?.on || hud?.realmsUi?.on || hud?.coopUi?.on || hud?.bonfireUi?.on || hud?.npcDialogUi?.on) return;
            e.preventDefault?.();
            if (this.on) this.close();
            else this.open();
          }
        };
        globalThis.addEventListener('keydown', this._onKey, true);
      }
    }
    this.refresh();
  }

  _initialSelection() {
    const cur = this.game?.level?.id;
    return byId(cur) ? cur : 'testing';
  }

  _buildInner(host) {
    const head = el('div', 'gm-wmap-head', null, host);
    el('span', 'gm-wmap-title', 'WORLD MAP · THE ELEVENTH HOUR CONTINENT', head);
    const note = el('span', 'gm-wmap-note', 'UNLOCK CAMPFIRES IN THE WORLD TO ENABLE FAST TRAVEL · BOSS RUSH ROUTES', head);
    this.noteEl = note;
    if (!this.embedded) {
      const close = button(head, 'gm-close', () => this.close());
      el('span', '', 'CLOSE [ESC]', close);
    }

    const body = el('div', 'gm-wmap-body', null, host);
    const canvasWrap = el('div', 'gm-wmap-canvas', null, body);
    this._buildSvgMap(canvasWrap);

    const side = el('div', 'gm-wmap-side ab-panel', null, body);
    this.sideBadgesEl = el('div', 'gm-wmap-sbadges', null, side);
    this.sideNameEl = el('div', 'gm-wmap-sname', '', side);
    this.sideKeeperEl = el('div', 'gm-wmap-skeeper', '', side);
    this.sideAsciiEl = el('pre', 'gm-wmap-sascii', '', side);
    this.sideDesignEl = el('div', 'gm-wmap-sdesign', '', side);
    this.sideRecEl = el('div', 'gm-wmap-srec', '', side);
    this.sideEtaEl = el('div', 'gm-wmap-srec', '', side);

    const acts = el('div', 'gm-wmap-sacts', null, side);
    this.btnTravel = button(acts, 'primary gm-wmap-btn', () => this._actTravel());
    this.btnTravel.dataset.mapAction = 'travel';
    this.btnMark = button(acts, 'gm-wmap-btn', () => this._actMarkSelected());
    this.btnMark.textContent = 'SET WAYPOINT MARKER ON SELECTED ›';
    this.btnMark.dataset.mapAction = 'mark';
    this.btnClearMark = button(acts, 'gm-wmap-btn', () => this._actClearMarker());
    this.btnClearMark.textContent = 'REMOVE WAYPOINT MARKER ✕';
    this.btnClearMark.dataset.mapAction = 'clear-mark';
    this.btnTest = button(acts, 'gm-wmap-btn', () => this._travelTo('testing'));
    this.btnTest.textContent = 'GO TO TESTING GROUNDS ›';
    this.btnTest.dataset.mapAction = 'testing';
    this.btnRush = button(acts, 'gm-wmap-btn', () => this._actRush());
    this.btnRush.textContent = 'START 11-KEEPER BOSS RUSH ›';
    this.btnRush.dataset.mapAction = 'rush';

    const legend = el('div', 'gm-wmap-legend', null, side);
    el('div', '', '🔥 Unlocked Campfire (Fast Travel)   🔒 Undiscovered (Explore)', legend);
    el('div', '', '◉ Your Position   ✦ Waypoint Marker (Click Map to Place · Right-Click to Clear)', legend);
    el('div', '', '◆ Keeper Dominion   ★ Central Citadel (The Last Refuge)', legend);
  }

  _buildSvgMap(parent) {
    // Rich atmospheric illustrated + stippled ASCII terrain layer underneath the interactive vector pins
    this.artCanvas = el('canvas', 'gm-wmap-art', null, parent);
    paintWorldMapCanvas(this.artCanvas);

    const svg = svgEl('svg', { viewBox: '0 0 1000 590', class: 'gm-wmap-svg', role: 'img', 'aria-label': '11th Hour World Map' }, null, parent);

    // Connecting highways & mountain/void trails laid crisply over painted terrain
    for (const [aId, bId, kind] of WORLD_MAP_ROUTES) {
      const a = byId(aId);
      const b = byId(bId);
      if (!a || !b) continue;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5 + (aId === 'testing' || bId === 'testing' ? -10 : 8);
      const d = `M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`;
      svgEl('path', {
        d,
        fill: 'none',
        stroke: kind === 'road' ? 'rgba(246, 188, 108, 0.72)' : 'rgba(182, 202, 228, 0.48)',
        'stroke-width': kind === 'road' ? '2.2' : '1.4',
        'stroke-dasharray': kind === 'trail' ? '5 5' : 'none',
      }, null, svg);
    }

    // Compact Frontier Settlement / Landmark tags
    const shortLmNames = {
      wilds_outpost: 'Knight Post',
      oakvale_hamlet: 'Oakvale',
      moonlit_sanctuary: 'Moonlit Falls',
      misty_watchfort: 'Watchfort',
      whispering_woods: 'Pine Woods',
      lost_caravan: 'Lost Caravan',
      sunken_abbey: 'Sunken Abbey',
      caldera_garrison: 'Caldera Gate',
      marsh_village: 'Marsh Village',
    };
    for (const lm of OPEN_LANDMARKS) {
      const lp = worldToMapSvg(lm.x, lm.z);
      const lg = svgEl('g', { transform: `translate(${lp.x.toFixed(1)}, ${lp.y.toFixed(1)})`, opacity: '0.78' }, null, svg);
      svgEl('circle', { r: '3.2', fill: 'rgba(12, 18, 26, 0.86)', stroke: '#e8c488', 'stroke-width': '0.9' }, null, lg);
      svgEl('text', { x: '0', y: '10.5', 'text-anchor': 'middle', fill: '#cfd9e8', 'font-size': '6.4', 'font-family': 'monospace' }, shortLmNames[lm.id] || lm.name.split('(')[0].trim(), lg);
    }

    // Compass rose & scale bar (lower left, matching reference cartography)
    const comp = svgEl('g', { transform: 'translate(76, 540)' }, null, svg);
    svgEl('circle', { r: '22', fill: 'rgba(6, 9, 14, 0.78)', stroke: 'rgba(220, 178, 112, 0.65)', 'stroke-width': '1.2' }, null, comp);
    svgEl('polygon', { points: '0,-18 4,-4 18,0 4,4 0,18 -4,4 -18,0 -4,-4', fill: 'none', stroke: '#e8b674', 'stroke-width': '1.1' }, null, comp);
    svgEl('text', { x: '0', y: '-25', 'text-anchor': 'middle', fill: '#f2dec0', 'font-size': '9', 'font-family': 'serif' }, 'N', comp);
    svgEl('text', { x: '28', y: '3', 'text-anchor': 'start', fill: '#cfd6e6', 'font-size': '8', 'font-family': 'serif' }, 'E', comp);
    svgEl('text', { x: '0', y: '31', 'text-anchor': 'middle', fill: '#cfd6e6', 'font-size': '8', 'font-family': 'serif' }, 'S', comp);
    svgEl('text', { x: '-28', y: '3', 'text-anchor': 'end', fill: '#cfd6e6', 'font-size': '8', 'font-family': 'serif' }, 'W', comp);
    svgEl('line', { x1: '40', y1: '10', x2: '150', y2: '10', stroke: '#cfd6e6', 'stroke-width': '1.4' }, null, comp);
    svgEl('text', { x: '40', y: '2', fill: '#cfd6e6', 'font-size': '8', 'font-family': 'monospace' }, '0   5  10   25   50 km', comp);

    // Interactive region rings (translucent centers so painted + ASCII Arena Art stays heroically visible!)
    for (const R of WORLD_MAP_REGIONS) {
      const g = svgEl('g', {
        class: `gm-wm-node gm-wm-${R.kind}`,
        transform: `translate(${R.x}, ${R.y})`,
        tabindex: '0',
        role: 'button',
        'aria-label': `${R.name} (${R.lv})`,
      }, null, svg);
      g.dataset.region = R.id;

      const halo = svgEl('circle', { r: R.kind === 'hub' ? '26' : '21', fill: 'rgba(6, 9, 14, 0.14)', stroke: R.col, 'stroke-width': '1.6', opacity: '0.88' }, null, g);
      const diamond = svgEl('polygon', { points: '0,-5 5,0 0,5 -5,0', fill: R.col, stroke: '#070a10', 'stroke-width': '0.9', opacity: '0.92' }, null, g);
      const badge = svgEl('text', {
        x: '17', y: '-14', 'text-anchor': 'middle',
        fill: R.col, 'font-size': '10', 'font-family': 'monospace', 'font-weight': '700',
      }, R.kind === 'hub' ? '★' : R.kind === 'lore' ? '○' : '◆', g);

      const nameBg = svgEl('rect', { x: '-64', y: '21', width: '128', height: '21', rx: '3', fill: 'rgba(5, 8, 13, 0.84)', stroke: 'rgba(207, 214, 230, 0.25)' }, null, g);
      const nameTxt = svgEl('text', {
        x: '0', y: '30', 'text-anchor': 'middle',
        fill: '#f5ebd9', 'font-size': '8.8', 'font-family': 'monospace', 'font-weight': '700', 'letter-spacing': '0.5',
      }, R.name.replace(/^The /, '').toUpperCase(), g);
      const lvTxt = svgEl('text', {
        x: '0', y: '39.5', 'text-anchor': 'middle',
        fill: R.col, 'font-size': '7.6', 'font-family': 'monospace',
      }, R.lv, g);

      const pick = () => {
        this.select(R.id);
      };
      g.addEventListener?.('click', (e) => {
        e?.stopPropagation?.();
        this.select(R.id);
      });
      g.addEventListener?.('mouseenter', pick);
      g.addEventListener?.('focus', pick);
      g.addEventListener?.('keydown', (e) => {
        if (e?.code === 'Enter' || e?.code === 'Space') {
          e.preventDefault?.();
          this.select(R.id);
          this._actTravel();
        }
      });
      this.nodes.set(R.id, { spec: R, g, halo, diamond, badge, nameBg, nameTxt, lvTxt });
    }

    // Dynamic Waypoint Route Line + Custom Marker Pin + Live Player Marker
    this.markerLine = svgEl('line', {
      x1: '0', y1: '0', x2: '0', y2: '0',
      stroke: '#64d8ff', 'stroke-width': '1.8', 'stroke-dasharray': '5 4', opacity: '0',
    }, null, svg);

    this.markerPin = svgEl('g', { class: 'gm-wm-marker', opacity: '0' }, null, svg);
    svgEl('circle', { r: '12', fill: 'rgba(30, 180, 240, 0.16)', stroke: '#64d8ff', 'stroke-width': '1.6' }, null, this.markerPin);
    svgEl('text', { x: '0', y: '4', 'text-anchor': 'middle', fill: '#9ee8ff', 'font-size': '13', 'font-weight': '700' }, '✦', this.markerPin);
    this.markerLabel = svgEl('text', { x: '0', y: '-15', 'text-anchor': 'middle', fill: '#9ee8ff', 'font-size': '8.5', 'font-family': 'monospace' }, 'MARKER', this.markerPin);

    this.playerPin = svgEl('g', { class: 'gm-wm-player', opacity: '0' }, null, svg);
    svgEl('circle', { r: '10', fill: 'rgba(255, 195, 92, 0.25)', stroke: '#ffd166', 'stroke-width': '2' }, null, this.playerPin);
    svgEl('circle', { r: '3.5', fill: '#fff5d6' }, null, this.playerPin);
    svgEl('text', { x: '0', y: '-14', 'text-anchor': 'middle', fill: '#ffd166', 'font-size': '8.5', 'font-family': 'monospace', 'font-weight': '700' }, 'YOU', this.playerPin);

    this.svg = svg;
    svg.addEventListener?.('click', (e) => {
      if (!this.game?.level?.isOpenWorld) return;
      const rect = svg.getBoundingClientRect?.();
      let sx = e?.svgX;
      let sy = e?.svgY;
      if ((sx == null || sy == null) && rect && rect.width > 0 && rect.height > 0 && Number.isFinite(e?.clientX)) {
        sx = ((e.clientX - rect.left) / rect.width) * 1000;
        sy = ((e.clientY - rect.top) / rect.height) * 590;
      }
      if (!Number.isFinite(sx) || !Number.isFinite(sy)) return;
      const wp = mapSvgToWorld(sx, sy);
      this.setCustomMarker(wp.x, wp.z, `Pin (${wp.x}m, ${wp.z}m)`);
    });
    svg.addEventListener?.('contextmenu', (e) => {
      e?.preventDefault?.();
      if (this.game?.level?.isOpenWorld) this.clearCustomMarker();
    });
  }

  _formatEta(dist) {
    if (!Number.isFinite(dist) || dist < 1) return '0m (Here)';
    const horseSec = Math.round(dist / 12.8);
    const footSec = Math.round(dist / 7.4);
    const fmt = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
    return `${Math.round(dist)}m (~${fmt(horseSec)} Steed / ~${fmt(footSec)} Foot)`;
  }

  setCustomMarker(x, z, label = 'Custom Waypoint') {
    const dir = this.game?.dragon;
    if (!dir?.setMarker) return null;
    const mk = dir.setMarker(x, z, label);
    this.refresh();
    return mk;
  }

  clearCustomMarker() {
    const dir = this.game?.dragon;
    if (!dir?.clearMarker) return false;
    const cleared = dir.clearMarker();
    this.refresh();
    return cleared;
  }

  _actMarkSelected() {
    const sel = byId(this.selectedId);
    if (!sel) return null;
    const owId = sel.id === 'testing' ? 'refuge' : sel.id;
    const reg = OPEN_REGIONS.find((r) => r.id === owId);
    if (reg) return this.setCustomMarker(reg.bonfire?.x ?? reg.x, reg.bonfire?.z ?? reg.z, sel.name);
    const wp = mapSvgToWorld(sel.x, sel.y);
    return this.setCustomMarker(wp.x, wp.z, sel.name);
  }

  _actClearMarker() {
    return this.clearCustomMarker();
  }

  select(id) {
    if (!byId(id)) return;
    this.selectedId = id;
    this.refresh();
  }

  _travelTo(id) {
    if (typeof this.game?.dragon?.fastTravel === 'function' && this.game?.level?.isOpenWorld) {
      const targetId = id === 'testing' ? 'refuge' : id;
      if (this.game.dragon.fastTravel(targetId, { requireUnlocked: true })) {
        this.close();
      } else {
        this.refresh();
        if (this.sideRecEl) {
          this.sideRecEl.textContent = 'LOCKED CAMPFIRE · Physically explore this territory and ignite its campfire [E] first to unlock Fast Travel.';
        }
      }
      return;
    }
    if (typeof this.onTravel === 'function') {
      this.onTravel(id);
      return;
    }
    this.close();
    if (id === 'wilds') {
      this.game?.pickLevel?.('openworld', { begin: true });
      return;
    }
    if (id !== this.game?.level?.id) {
      this.game?.pickLevel?.(id, { begin: true });
    } else if (this.game?.state === 'title') {
      this.game?.flow?.beginFromTitle?.();
    }
  }

  _actTravel() {
    this._travelTo(this.selectedId);
  }

  _actRush() {
    if (typeof this.onBossRush === 'function') {
      this.onBossRush();
      return;
    }
    this.close();
    this.game?.startRush?.();
  }

  open(id = null) {
    if (id && byId(id)) this.selectedId = id;
    else this.selectedId = this._initialSelection();
    this.on = true;
    if (!this.embedded) {
      this.root.classList.add('on');
      this.game?.hud?.pauseUi?.root?.classList?.add('settings');
    }
    this.refresh();
  }

  close() {
    if (!this.on || this.embedded) return;
    this.on = false;
    this.root.classList.remove('on');
    this.game?.hud?.pauseUi?.root?.classList?.remove('settings');
    this.game?.hud?.pauseUi?.refresh?.();
    this.onClose?.();
  }

  refresh() {
    const g = this.game;
    const isOw = !!g?.level?.isOpenWorld && typeof g?.dragon?.fastTravel === 'function';
    const curId = isOw ? (g.dragon.currentRegionId === 'refuge' ? 'testing' : g.dragon.currentRegionId) : g?.level?.id;
    let clearedCount = 0;

    for (const R of WORLD_MAP_REGIONS) {
      const n = this.nodes.get(R.id);
      if (!n) continue;
      const owId = R.id === 'testing' ? 'refuge' : R.id;
      const best = R.kind === 'boss' ? (g?.records?.best?.(R.id) ?? null) : null;
      const owClear = isOw && (g.dragon.conquered?.has?.(owId) ?? false);
      const isClear = owClear || Number(best?.clears ?? 0) > 0;
      const bfUnlocked = !isOw || (g.dragon.isBonfireUnlocked?.(owId) ?? false);
      if (isClear) clearedCount++;
      const isSel = R.id === this.selectedId;
      const isCur = R.id === curId;
      n.g.classList.toggle('sel', isSel);
      n.g.classList.toggle('cur', isCur);
      n.g.classList.toggle('cleared', isClear);
      n.halo.setAttribute?.('stroke-width', isSel ? '2.8' : isCur ? '2.2' : '1.4');
      n.halo.setAttribute?.('opacity', bfUnlocked ? '0.92' : '0.42');
      n.nameBg.setAttribute?.('stroke', isSel ? '#ff8a3d' : isClear ? 'rgba(130, 224, 150, 0.5)' : 'rgba(207, 214, 230, 0.2)');
      n.badge.textContent = isClear ? (best?.bestGrade?.grade ?? '✓') : isOw ? (bfUnlocked ? '🔥' : '🔒') : R.kind === 'hub' ? '★' : R.kind === 'lore' ? '○' : '◆';
    }

    const sel = byId(this.selectedId) ?? WORLD_MAP_REGIONS[0];
    const selOwId = sel.id === 'testing' ? 'refuge' : sel.id;
    const selUnlocked = !isOw || (g.dragon.isBonfireUnlocked?.(selOwId) ?? false);
    const bestSel = sel.kind === 'boss' ? (g?.records?.best?.(sel.id) ?? null) : null;
    const isClear = (isOw && (g.dragon.conquered?.has?.(selOwId) ?? false)) || Number(bestSel?.clears ?? 0) > 0;
    const isCur = sel.id === curId;

    this.sideBadgesEl.textContent = '';
    el('span', 'gm-wmap-tag', sel.lv, this.sideBadgesEl);
    el('span', `gm-wmap-tag ${sel.kind}`, sel.kind === 'hub' ? (isOw ? 'CENTRAL CITADEL' : 'SANCTUARY HUB') : sel.kind === 'lore' ? 'CHAPTER ONE' : 'KEEPER DOMINION', this.sideBadgesEl);
    if (isOw) {
      el('span', `gm-wmap-tag ${selUnlocked ? 'clr' : ''}`, selUnlocked ? '🔥 CAMPFIRE UNLOCKED' : '🔒 CAMPFIRE LOCKED', this.sideBadgesEl);
    }
    if (isCur) el('span', 'gm-wmap-tag cur', 'ACTIVE LOCATION', this.sideBadgesEl);
    if (isClear) el('span', 'gm-wmap-tag clr', `VANQUISHED · GRADE ${bestSel?.bestGrade?.grade ?? '✓'}`, this.sideBadgesEl);

    this.sideNameEl.textContent = sel.id === 'testing' && isOw ? 'THE LAST REFUGE · CITADEL' : sel.name.toUpperCase();
    this.sideKeeperEl.textContent = sel.kind === 'boss' ? `Keeper: ${sel.keeper}` : sel.keeper;
    this.sideAsciiEl.textContent = sel.ascii;
    this.sideDesignEl.textContent = sel.design;

    if (sel.kind === 'boss') {
      this.sideRecEl.textContent = bestSel?.bestGrade
        ? `Best Grade: ${bestSel.bestGrade.grade}  ·  Fastest Time: ${formatTime(bestSel.bestTime?.timeMs ?? bestSel.bestGrade.timeMs)}  ·  Clears: ${bestSel.clears}`
        : `Status: Unconquered Keeper (${clearedCount} / 11 Dominions Conquered)`;
    } else if (sel.kind === 'hub') {
      this.sideRecEl.textContent = `Forgotten Blacksmith (Forge +1..+10), Wandering Merchant, Keeper of Records & nearby Moonlit Sanctuary Oracle.`;
    } else {
      this.sideRecEl.textContent = `Starting Open-World Territory · Fallen Knight Outpost, Ruined Hamlet & Quest "Echoes of the Fallen".`;
    }

    if (this.sideEtaEl) {
      const pPos = g?.player?.position;
      const selOwId = sel.id === 'testing' ? 'refuge' : sel.id;
      const owReg = OPEN_REGIONS.find((r) => r.id === selOwId);
      const tx = owReg ? (owReg.bonfire?.x ?? owReg.x) : mapSvgToWorld(sel.x, sel.y).x;
      const tz = owReg ? (owReg.bonfire?.z ?? owReg.z) : mapSvgToWorld(sel.x, sel.y).z;
      const distSel = pPos ? Math.hypot(tx - pPos.x, tz - pPos.z) : Math.hypot(tx + 858, tz - 566);
      const mk = isOw ? g.dragon?.mapMarker : null;
      let etaLine = `Travel to ${sel.name}: ${this._formatEta(distSel)}`;
      if (pPos && isOw) {
        etaLine += ` · You: (${Math.round(pPos.x)}m, ${Math.round(pPos.z)}m)`;
      }
      if (mk && pPos) {
        const dMk = Math.hypot(mk.x - pPos.x, mk.z - pPos.z);
        etaLine += ` · Marker [${mk.label}]: ${this._formatEta(dMk)}`;
      }
      this.sideEtaEl.textContent = etaLine;
    }

    if (this.playerPin) {
      const pPos = isOw ? g?.player?.position : null;
      if (pPos) {
        const sp = worldToMapSvg(pPos.x, pPos.z);
        this.playerPin.setAttribute?.('transform', `translate(${sp.x.toFixed(1)}, ${sp.y.toFixed(1)})`);
        this.playerPin.setAttribute?.('opacity', '1');
      } else {
        this.playerPin.setAttribute?.('opacity', '0');
      }
    }

    if (this.markerPin && this.markerLine) {
      const mk = isOw ? g?.dragon?.mapMarker : null;
      const pPos = isOw ? g?.player?.position : null;
      if (mk) {
        const mp = worldToMapSvg(mk.x, mk.z);
        this.markerPin.setAttribute?.('transform', `translate(${mp.x.toFixed(1)}, ${mp.y.toFixed(1)})`);
        this.markerPin.setAttribute?.('opacity', '1');
        if (this.markerLabel) this.markerLabel.textContent = mk.label || 'MARKER';
        if (pPos) {
          const sp = worldToMapSvg(pPos.x, pPos.z);
          this.markerLine.setAttribute?.('x1', sp.x.toFixed(1));
          this.markerLine.setAttribute?.('y1', sp.y.toFixed(1));
          this.markerLine.setAttribute?.('x2', mp.x.toFixed(1));
          this.markerLine.setAttribute?.('y2', mp.y.toFixed(1));
          this.markerLine.setAttribute?.('opacity', '0.78');
        } else {
          this.markerLine.setAttribute?.('opacity', '0');
        }
      } else {
        this.markerPin.setAttribute?.('opacity', '0');
        this.markerLine.setAttribute?.('opacity', '0');
      }
    }

    if (this.btnMark) this.btnMark.disabled = !isOw;
    if (this.btnClearMark) this.btnClearMark.disabled = !isOw || !g?.dragon?.mapMarker;

    if (this.btnTravel) {
      if (isOw) {
        this.btnTravel.disabled = !selUnlocked;
        this.btnTravel.textContent = !selUnlocked
          ? 'LOCKED · EXPLORE & KINDLE CAMPFIRE FIRST'
          : isCur
            ? `RETURN TO ${selOwId === 'refuge' ? 'THE LAST REFUGE' : sel.name.toUpperCase()} CAMPFIRE ›`
            : `FAST TRAVEL TO ${selOwId === 'refuge' ? 'THE LAST REFUGE' : sel.name.toUpperCase()} ›`;
      } else if (sel.id === 'wilds') {
        this.btnTravel.disabled = false;
        this.btnTravel.textContent = 'ENTER COMBINED OPEN WORLD ›';
      } else if (isCur) {
        this.btnTravel.disabled = false;
        this.btnTravel.textContent = 'ENTER ACTIVE BONFIRE ›';
      } else {
        this.btnTravel.disabled = false;
        this.btnTravel.textContent = `TRAVEL TO ${sel.name.toUpperCase()} ›`;
      }
    }
    if (this.noteEl) {
      const bfCount = isOw ? (g.dragon.unlockedBonfires?.size ?? 1) : 13;
      this.noteEl.textContent = isOw
        ? `${clearedCount}/11 KEEPERS · ${bfCount}/13 CAMPFIRES UNLOCKED · CLICK MAP TO SET MARKER · RIGHT-CLICK TO CLEAR`
        : `${clearedCount} / 11 KEEPERS CONQUERED · SELECT REGION TO INSPECT OR TRAVEL`;
    }
  }
}
