import { OPEN_LANDMARKS, OPEN_REGIONS, OPEN_WATERFALLS, regionById, sampleOpenWorld } from '../world/openWorldLayout.js';
import { TESTING_ARENA } from '../world/testingArena.js';
import { WATERFALL_SPOT } from '../world/testingWaterfall.js';
import { el } from './dom.js';
import { GothicClock } from './gothicClock.js';

// Top-right HUD Corner (`src/ui/minimap.js`):
// - In Boss Rush: minimal clean zone title, `MAP [M]`, FPS, and Rush split timer (no canvas clutter).
// - In Open World & Testing Grounds: docks the live ASCII Gothic 11th Hour Clock beside a real
//   centered ASCII terrain/landmark/player Minimap canvas (`X / Z` + `Players`), Waypoint ETA,
//   and collapsible docked `QUESTS [Y]` tracker directly beneath.

const FPS_PERIOD = 0.25;
const MINI_COLS = 25;
const MINI_ROWS = 15;
const OW_SPAN_M = 150;
const TEST_SPAN_M = 62;

function toTitleCase(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

function classifyOpenWorldCell(wx, wz) {
  if (Math.hypot(wx, wz) > 1190) return { ch: '^', col: '#566070' };
  const s = sampleOpenWorld(wx, wz);
  if (s.lava > 0.44) return { ch: '~', col: '#e25e36' };
  if (s.bridge) return { ch: '=', col: '#ccb28a' };
  if (s.water > 0.40) return { ch: '≈', col: '#5d96cb' };
  if (s.road > 0.40 || s.plaza > 0.42) return { ch: '·', col: '#9b9589' };
  if ((s.surface?.mountainFactor ?? 0) > 0.42) return { ch: '^', col: '#697485' };
  if ((s.surface?.forestFactor ?? 0) > 0.40) return { ch: '*', col: '#557d5e' };
  if (s.dry > 0.55) return { ch: ',', col: '#645c54' };
  return { ch: '.', col: '#2c3644' };
}

function classifyTestingCell(wx, wz) {
  const S = WATERFALL_SPOT;
  const distArena = Math.hypot(wx, wz);
  if (distArena > 27.6) return { ch: '#', col: '#4e5868' };
  if (wz < -21.2 && Math.abs(wx) < 13) return { ch: '^', col: '#7a8494' };
  if (wz >= -21.2 && wz <= S.spillZ + 0.8 && Math.abs(wx - S.cliffX) <= S.fallWidth * 0.52) {
    return { ch: 'o', col: '#b8e8ff' };
  }
  const pondD = Math.hypot((wx - S.pondX) / (S.pondRx + 0.6), (wz - S.pondZ) / (S.pondRz + 0.6));
  if (pondD <= 1.0) return { ch: '~', col: '#5c9ad2' };
  // Eastbound Testing outlet stream from pond
  if (wx >= S.pondX + S.pondRx * 0.4 && Math.abs(wz - (S.pondZ + 3.2 + (wx - 4) * 0.38)) < 2.2) {
    return { ch: '≈', col: '#4c86b8' };
  }
  // Stepping stone path between bonfire (0,24) and sparring plaza (0,-2)
  if (Math.abs(wx) <= 1.4 && wz >= 7 && wz <= 22) return { ch: '·', col: '#9e978a' };
  if (Math.hypot(wx - TESTING_ARENA.center.x, wz - TESTING_ARENA.center.z) <= 9.6) {
    return { ch: '.', col: '#3a424e' };
  }
  return { ch: '.', col: '#252e3a' };
}

export class Minimap {
  constructor(game, parent) {
    this.game = game;
    // IMPORTANT: Keep `ab-map` free of `.ab-panel` (verified by `integ.mjs` HUD test)
    this.root = el('div', 'ab-map ab-play', null, parent);

    // Left slot: Functional ASCII Gothic 11th Hour Clock (only visible in Open World & Testing)
    this.clock = new GothicClock(game, this.root);

    // Right slot: Column housing the Minimap box, live stats, and docked QUESTS [Y] card
    this.colEl = el('div', 'ab-map-col', null, this.root);
    this.boxEl = el('div', 'ab-map-box', null, this.colEl);

    const head = el('div', 'ab-map-head', null, this.boxEl);
    this.zoneEl = el('div', 'ab-map-zone', String(game.level?.name ?? 'Cinderwood Hollow').toUpperCase(), head);
    const mapKey = game.input?.bindings?.keyText?.('worldMap') || 'M';
    this.mapBtn = el('button', 'ab-map-btn', `MAP [${mapKey}]`, head);
    this.mapBtn.type = 'button';
    this.mapBtn.tabIndex = -1;
    this.mapBtn.title = `Open World Map [${mapKey}]`;
    game.input?.bindings?.onChange?.(() => {
      const k = game.input?.bindings?.keyText?.('worldMap') || 'M';
      this.mapBtn.textContent = `MAP [${k}]`;
      this.mapBtn.title = `Open World Map [${k}]`;
    });
    this.mapBtn.addEventListener?.('mousedown', (e) => e?.preventDefault?.());
    this.mapBtn.addEventListener?.('click', (e) => {
      e?.preventDefault?.();
      this.game?.hud?.worldMapUi?.open?.();
      this.mapBtn.blur?.();
    });

    this.canvas = el('canvas', 'ab-map-canvas', null, this.boxEl);
    this._ctx = null;
    this._cw = 0;
    this._ch = 0;
    this._dpr = 1;

    const foot = el('div', 'ab-map-foot', null, this.boxEl);
    this.coordEl = el('div', 'ab-map-line coords', '', foot);
    this.playersEl = el('div', 'ab-map-line players', '', foot);

    this.wayEl = el('div', 'ab-map-way', '', this.boxEl);
    this.fpsEl = el('div', 'ab-map-line fps', '', this.boxEl);
    this.rushEl = el('div', 'ab-map-line rush', '', this.colEl);
    this._rush = null;
    this.splitEl = el('div', 'ab-map-line split', '', this.colEl);

    // Docked Quests [Y] card directly beneath the Minimap
    this.questsEl = el('div', 'ab-quests-box', null, this.colEl);
    this.questsHead = el('button', 'ab-quests-head', null, this.questsEl);
    this.questsHead.type = 'button';
    this.questsHead.tabIndex = -1;
    this.questsHead.dataset.questsAction = 'toggle';
    this.questsHead.addEventListener?.('mousedown', (e) => e?.preventDefault?.());
    this.questsHead.addEventListener?.('click', (e) => {
      e?.preventDefault?.();
      this.toggleQuests();
      this.questsHead.blur?.();
    });
    this.questsTitleEl = el('span', 'ab-quests-title', 'QUESTS', this.questsHead);
    this.questsBadgeEl = el('span', 'ab-quests-badge', '[Y]', this.questsHead);
    this.questsBody = el('div', 'ab-quests-body', null, this.questsEl);

    this._questsCollapsed = false;
    this._questsUserSet = false;
    this._questsKey = '';
    this._lastPaintKey = '';
    this._paintAge = 0;
    this._coordKey = '';
    this._playersKey = '';

    this._zone = '';
    this._way = '';
    this._fpsShown = false;
    this._fpsT = 0;
    this._frames = 0;
    this._fps = 0;

    if (typeof globalThis.addEventListener === 'function') {
      this._onKey = (e) => {
        if (e?.code !== 'KeyY' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
        const tag = e.target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        const g = this.game;
        if (g?.input?.bindings?.hasKbCode?.(e.code)) return;
        if (!(g?.level?.isOpenWorld || g?.level?.isTesting)) return;
        if (g.state === 'title' || g.state === 'paused' || g.state === 'dead') return;
        const h = g.hud;
        if (h?.settingsUi?.on || h?.remapUi?.on || h?.charUi?.on || h?.newsUi?.on || h?.movesUi?.on || h?.worldMapUi?.on || h?.bonfireUi?.on || h?.npcDialogUi?.on || h?.realmsUi?.on || h?.coopUi?.on) return;
        e.preventDefault?.();
        this.toggleQuests();
      };
      globalThis.addEventListener('keydown', this._onKey);
    }
  }

  get questsVisible() {
    return !!(this.game?.level?.isOpenWorld || this.game?.level?.isTesting) && this.game?.state === 'explore';
  }

  toggleQuests(force) {
    this._questsUserSet = true;
    this._questsCollapsed = force === undefined ? !this._questsCollapsed : !force;
    this.questsEl?.classList?.toggle?.('collapsed', this._questsCollapsed);
    if (this.questsEl?.dataset) this.questsEl.dataset.collapsed = this._questsCollapsed ? '1' : '0';
    this.game?.audio?.playUiTick?.();
    return !this._questsCollapsed;
  }

  _syncCanvasSize(touch, compactPhone) {
    const w = touch ? (compactPhone ? 104 : 136) : 168;
    const h = touch ? (compactPhone ? 62 : 84) : 104;
    const dpr = Math.min(2, Math.max(1, Number(globalThis.devicePixelRatio) || 1));
    if (w === this._cw && h === this._ch && dpr === this._dpr) return;
    this._cw = w;
    this._ch = h;
    this._dpr = dpr;
    if (this.canvas) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      if (this.canvas.style) {
        this.canvas.style.width = `${w}px`;
        this.canvas.style.height = `${h}px`;
      }
      try {
        this._ctx = this.canvas.getContext?.('2d') ?? null;
      } catch {
        this._ctx = null;
      }
    }
  }

  update(dt) {
    const g = this.game;
    const isWorldHud = !!(g?.level?.isOpenWorld || g?.level?.isTesting);
    const touch = !!g?.touch?.active;
    const vw = globalThis.innerWidth || 1280;
    const vh = globalThis.innerHeight || 720;
    const compactPhone = touch && (vh <= 560 || vw <= 560);

    // Update companion Gothic Clock continuously
    this.clock?.update?.(dt);

    // Auto-collapse Quests panel to a slim tap chip on small Mobile Landscape unless user opened it
    if (isWorldHud && compactPhone && !this._questsUserSet && !this._questsCollapsed) {
      this._questsCollapsed = true;
    } else if (!compactPhone && !this._questsUserSet && this._questsCollapsed) {
      this._questsCollapsed = false;
    }
    if (this.questsEl) {
      const showQuests = isWorldHud && (g.state === 'explore' || g.state === 'boss' || g.state === 'bossIntro');
      this.questsEl.classList.toggle('on', showQuests);
      this.questsEl.classList.toggle('collapsed', this._questsCollapsed);
      if (this.questsEl.dataset) this.questsEl.dataset.collapsed = this._questsCollapsed ? '1' : '0';
      if (showQuests) this._syncQuests();
    }

    let zName = '';
    if (g?.level?.isOpenWorld) {
      const curReg = regionById(g.dragon?.currentRegionId);
      const baseName = curReg?.name ?? g.level?.name ?? 'THE ELEVENTH HOUR WORLD';
      zName = compactPhone ? baseName : toTitleCase(baseName);
    } else {
      zName = isWorldHud ? toTitleCase(g?.level?.name ?? 'Testing Grounds') : String(g?.level?.name ?? 'Cinderwood Hollow').toUpperCase();
    }
    if (zName !== this._zone) {
      this._zone = zName;
      this.zoneEl.textContent = zName;
    }

    if (isWorldHud) {
      this._syncCanvasSize(touch, compactPhone);
      const p = g.player?.position;
      const px = Math.round(p?.x ?? 0);
      const pz = Math.round(p?.z ?? 0);
      const cText = `X: ${px}  Z: ${pz}`;
      if (cText !== this._coordKey) {
        this._coordKey = cText;
        this.coordEl.textContent = cText;
      }
      const pCount = Math.max(1, g.coop?.scaling?.players ?? g.coop?.players?.length ?? 1);
      const pText = compactPhone ? `${pCount}P` : `Players: ${pCount}`;
      if (pText !== this._playersKey) {
        this._playersKey = pText;
        this.playersEl.textContent = pText;
      }

      this._paintAge += Math.max(0, Number(dt) || 0);
      const yawQ = Math.round(((g.player?.yaw ?? 0) * 12) / Math.PI);
      const mk = g.dragon?.mapMarker;
      const mobsLen = g.dragon?.mobs?.length ?? 0;
      const bossAlive = g.dragon?.activeBoss && !g.dragon?._bossDead?.(g.dragon.activeBoss) ? 1 : 0;
      const paintKey = `${g.level?.isOpenWorld ? 'ow' : 't'}:${Math.round((p?.x ?? 0) / 1.5)}:${Math.round((p?.z ?? 0) / 1.5)}:${yawQ}:${mk?.x ?? ''},${mk?.z ?? ''}:${mobsLen}:${bossAlive}:${this._cw}`;
      if (paintKey !== this._lastPaintKey || this._paintAge >= 0.25) {
        this._lastPaintKey = paintKey;
        this._paintAge = 0;
        this._paintAsciiMinimap();
      }
    }

    // Live Custom Waypoint / Compass ETA inside Open World
    let wayTxt = '';
    const d = g?.dragon;
    const mk = d?.mapMarker;
    const p = g?.player?.position;
    if (g?.level?.isOpenWorld && mk && p) {
      const dist = Math.round(Math.hypot(mk.x - p.x, mk.z - p.z));
      const spd = g.player?.mounted ? 14.5 : 6.4;
      const eta = Math.max(1, Math.round(dist / spd));
      wayTxt = `[★ ${mk.label}] ${dist}m · ~${eta}s`;
    }
    if (wayTxt !== this._way) {
      this._way = wayTxt;
      this.wayEl.textContent = wayTxt;
      this.wayEl.classList.toggle('on', !!wayTxt);
    }

    const rush = this._rushLine();
    if (rush !== this._rush) {
      this._rush = rush;
      this.rushEl.textContent = rush;
      this.rushEl.classList.toggle('on', !!rush);
      this.splitEl.textContent = this._splitLine();
    }

    const showFps = !!g?.settings?.showFps;
    if (showFps !== this._fpsShown) {
      this._fpsShown = showFps;
      this.fpsEl.classList.toggle('on', showFps);
      this._fpsT = 0;
      this._frames = 0;
      if (showFps) this.fpsEl.textContent = '-- FPS';
    }
    if (showFps && dt > 0) {
      this._fpsT += dt;
      this._frames++;
      if (this._fpsT >= FPS_PERIOD) {
        this._fps = Math.round(this._frames / this._fpsT);
        this.fpsEl.textContent = `${this._fps} FPS`;
        this._fpsT = 0;
        this._frames = 0;
      }
    }
  }

  _syncQuests() {
    const g = this.game;
    const d = g?.dragon;
    const rawEntries = typeof d?.getQuestTrackerEntries === 'function' ? d.getQuestTrackerEntries(g) : [];
    const entries = Array.isArray(rawEntries) ? rawEntries.slice(0, 3) : [];
    const key = entries
      .map((e) => `${e.id}|${e.title}|${(e.steps ?? []).map((s) => `${s.done ? 1 : 0}:${s.text}`).join(';')}`)
      .join('||');
    if (key === this._questsKey) return;
    this._questsKey = key;
    if (!this.questsBody) return;
    this.questsBody.textContent = '';
    for (const q of entries) {
      const item = el('div', 'ab-q-item', null, this.questsBody);
      item.dataset.questId = q.id;
      el('div', 'ab-q-title', q.title, item);
      for (const st of q.steps ?? []) {
        const row = el('div', `ab-q-step${st.done ? ' done' : ''}`, `${st.done ? '✓' : '·'} ${st.text}`, item);
        if (st.done) row.dataset.done = '1';
      }
    }
  }

  _paintAsciiMinimap() {
    const ctx = this._ctx;
    if (!ctx) return;
    const g = this.game;
    const isOw = !!g?.level?.isOpenWorld;
    const W = this._cw;
    const H = this._ch;
    const dpr = this._dpr;
    const p = g?.player?.position;
    const px = p?.x ?? (isOw ? -858 : 0);
    const pz = p?.z ?? (isOw ? 566 : 22);
    const spanX = isOw ? OW_SPAN_M : TEST_SPAN_M;
    const spanZ = spanX * (H / Math.max(1, W));

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, W, H);

    // Subtle crisp inset grid frame
    ctx.strokeStyle = 'rgba(255, 168, 96, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

    const cellW = W / MINI_COLS;
    const cellH = H / MINI_ROWS;
    const fontPx = Math.max(6, Math.min(10, Math.round(cellH * 0.92)));
    ctx.font = `700 ${fontPx}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Sample ASCII world terrain cells centered on player
    for (let r = 0; r < MINI_ROWS; r++) {
      const nz = (r + 0.5) / MINI_ROWS - 0.5;
      const wz = pz + nz * spanZ;
      const cy = (r + 0.5) * cellH;
      for (let c = 0; c < MINI_COLS; c++) {
        const nx = (c + 0.5) / MINI_COLS - 0.5;
        const wx = px + nx * spanX;
        const cx = (c + 0.5) * cellW;
        const cell = isOw ? classifyOpenWorldCell(wx, wz) : classifyTestingCell(wx, wz);
        ctx.fillStyle = cell.col;
        ctx.fillText(cell.ch, cx, cy);
      }
    }

    const toCanvas = (wx, wz) => ({
      x: ((wx - px) / spanX + 0.5) * W,
      y: ((wz - pz) / spanZ + 0.5) * H,
    });
    const inView = (pt) => pt.x >= 4 && pt.x <= W - 4 && pt.y >= 4 && pt.y <= H - 4;

    if (isOw) {
      const d = g?.dragon;
      // Campfires & Boss Sanctums in view
      for (const reg of OPEN_REGIONS) {
        const bx = reg.bonfire?.x ?? reg.x;
        const bz = reg.bonfire?.z ?? reg.z;
        const pt = toCanvas(bx, bz);
        if (inView(pt)) {
          const unlocked = d?.unlockedBonfires?.has?.(reg.id);
          ctx.fillStyle = reg.id === 'refuge' ? '#ffe08a' : (unlocked ? '#ff9f4d' : '#7a8394');
          ctx.fillText(reg.id === 'refuge' ? '♜' : '*', pt.x, pt.y);
        }
        if (reg.kind === 'boss') {
          const bp = toCanvas(reg.x, reg.z);
          if (inView(bp)) {
            const conq = d?.conquered?.has?.(reg.id);
            ctx.fillStyle = conq ? '#78cf95' : '#ef5656';
            ctx.fillText(conq ? '✓' : '⚔', bp.x, bp.y);
          }
        }
      }
      for (const lm of OPEN_LANDMARKS) {
        const pt = toCanvas(lm.x, lm.z);
        if (!inView(pt)) continue;
        ctx.fillStyle = '#e5be66';
        ctx.fillText('?', pt.x, pt.y);
      }
      for (const wf of OPEN_WATERFALLS) {
        const pt = toCanvas(wf.x, wf.z);
        if (!inView(pt)) continue;
        ctx.fillStyle = '#9be0ff';
        ctx.fillText('o', pt.x, pt.y);
      }
      // Custom Map Marker + directional edge arrow when outside frame
      if (d?.mapMarker) {
        const mp = toCanvas(d.mapMarker.x, d.mapMarker.z);
        ctx.fillStyle = '#ffd65c';
        if (inView(mp)) {
          ctx.fillText('★', mp.x, mp.y);
        } else {
          const dx = mp.x - W * 0.5;
          const dy = mp.y - H * 0.5;
          const scale = Math.min((W * 0.44) / Math.max(1e-4, Math.abs(dx)), (H * 0.42) / Math.max(1e-4, Math.abs(dy)));
          const ax = W * 0.5 + dx * scale;
          const ay = H * 0.5 + dy * scale;
          const arrow = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '►' : '◄') : (dy > 0 ? '▼' : '▲');
          ctx.fillText(arrow, ax, ay);
        }
      }
    } else {
      // Testing Grounds features: Bonfire, Beacons, NPCs
      const bf = toCanvas(TESTING_ARENA.bonfire.x, TESTING_ARENA.bonfire.z);
      if (inView(bf)) {
        ctx.fillStyle = '#ff9d4a';
        ctx.fillText('*', bf.x, bf.y);
      }
      for (const b of TESTING_ARENA.beacons) {
        const bp = toCanvas(b.x, b.z);
        if (!inView(bp)) continue;
        ctx.fillStyle = '#8b99ac';
        ctx.fillText('▲', bp.x, bp.y);
      }
      for (const n of g?.dragon?.npcs?.items ?? []) {
        const np = toCanvas(n.def?.x ?? n.x ?? 0, n.def?.z ?? n.z ?? 0);
        if (!inView(np)) continue;
        ctx.fillStyle = '#f2c864';
        ctx.fillText('?', np.x, np.y);
      }
    }

    // Live Hostiles & Active Keeper Boss
    for (const m of g?.dragon?.mobs ?? []) {
      if (!m?.position || (typeof m.isTargetable === 'function' && !m.isTargetable())) continue;
      const mp = toCanvas(m.position.x, m.position.z);
      if (!inView(mp)) continue;
      ctx.fillStyle = m.elite || m.miniboss ? '#ff8b4a' : '#e05050';
      ctx.fillText('•', mp.x, mp.y);
    }
    const ab = g?.dragon?.activeBoss;
    if (ab?.position && !g.dragon?._bossDead?.(ab)) {
      const bp = toCanvas(ab.position.x, ab.position.z);
      if (inView(bp)) {
        ctx.fillStyle = '#ff4656';
        ctx.fillText('⚔', bp.x, bp.y);
      }
    }

    // Cardinal North hint + Center Player (`@`) + Heading Tip
    ctx.fillStyle = 'rgba(220, 228, 242, 0.58)';
    ctx.font = `700 ${Math.max(6, fontPx - 2)}px monospace`;
    ctx.fillText('N', W * 0.5, 6);

    const pYaw = g?.player?.yaw ?? 0;
    ctx.font = `700 ${Math.max(8, fontPx + 1)}px monospace`;
    ctx.fillStyle = '#ffe074';
    ctx.fillText('@', W * 0.5, H * 0.5);
    const tipX = W * 0.5 + Math.sin(pYaw) * 8.5;
    const tipY = H * 0.5 + Math.cos(pYaw) * 8.5;
    ctx.fillStyle = '#ffae52';
    ctx.font = `700 ${Math.max(6, fontPx - 1)}px monospace`;
    ctx.fillText('·', tipX, tipY);

    ctx.restore();
  }

  _rushLine() {
    const r = this.game?.rush;
    if (!r?.active) return '';
    return `RUSH ${r.index + 1}/${r.total}  ${fmtClock(r.totalMs)}`;
  }

  _splitLine() {
    const s = this.game?.rush?.lastSplit;
    this.splitEl.classList.toggle('on', !!s);
    this.splitEl.classList.toggle('ahead', !!s && s.deltaMs <= 0);
    this.splitEl.classList.toggle('behind', !!s && s.deltaMs > 0);
    if (!s) return '';
    if (s.deltaMs == null) return `${s.levelName.toUpperCase()}  PB SET`;
    const sign = s.deltaMs <= 0 ? '-' : '+';
    return `${s.levelName.toUpperCase()}  ${sign}${fmtClock(Math.abs(s.deltaMs))}`;
  }

  dispose() {
    if (this._onKey) globalThis.removeEventListener?.('keydown', this._onKey);
  }
}

function fmtClock(ms) {
  const n = Math.max(0, Math.round(ms));
  const m = Math.floor(n / 60000), s = Math.floor((n % 60000) / 1000), c = Math.floor((n % 1000) / 10);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}
