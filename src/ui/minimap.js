import { CONFIG } from '../core/config.js';
import { qualityLabel } from '../render/autoQuality.js';
import { el, num } from './dom.js';

/**
 * Top-Right Corner Continent Map Prompt, Live Waypoint ETA & Rush/FPS Readout (`src/ui/minimap.js`).
 * Replaces the legacy circular radar canvas with a clean clickable `[M / N] WORLD MAP` trigger
 * and live Waypoint distance + travel-time ETA while preserving all FPS & Boss Rush split lines.
 */

function compassDir(dx, dz) {
  const a = (Math.atan2(dx, -dz) * 180) / Math.PI;
  const deg = (a + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export class Minimap {
  constructor(game, parent) {
    this.game = game;
    this.root = el('div', 'ab-map ab-play', null, parent);
    this.zoneEl = el('div', 'ab-map-zone', String(game.level?.name ?? 'Cinderwood Hollow').toUpperCase(), this.root);
    this.mapBtn = el('button', 'ab-map-btn', 'MAP [M / N]', this.root);
    this.mapBtn.type = 'button';
    this.mapBtn.addEventListener?.('click', () => {
      this.game?.hud?.worldMapUi?.open?.();
      this.mapBtn.blur?.();
    });
    this.wayEl = el('div', 'ab-map-way', '', this.root);

    // Legacy elements preserved silently for CSS & layout checks without rendering a radar disc
    this.canvas = el('canvas', '', null, this.root);
    this.coordEl = el('div', 'ab-map-line', '', this.root);
    this.fpsEl = el('div', 'ab-map-line fps', '', this.root);
    this.rushEl = el('div', 'ab-map-line rush', '', this.root);
    this._rush = null;
    this.splitEl = el('div', 'ab-map-line split', '', this.root);
    this._split = null;

    this.textAcc = 1;
    this._zone = '';
    this._way = '';
    this._fps = '';
    this._fpsOn = null;
  }

  update(dt) {
    this._rushLine();
    this.textAcc += dt;
    if (this.textAcc >= 0.14) {
      this.textAcc = 0;
      this._text();
    }
  }

  _text() {
    const g = this.game;
    const isOw = !!g.level?.isOpenWorld;
    const p = g.player?.position;
    const ow = g.dragon;

    const regName = isOw && ow?.currentRegionId
      ? (ow.currentRegionId === 'refuge' ? 'THE LAST REFUGE' : String(ow.currentRegionId).toUpperCase())
      : String(g.level?.name ?? 'CINDERWOOD HOLLOW').toUpperCase();
    const zStr = isOw && p
      ? `${regName} (${Math.round(num(p.x))}, ${Math.round(num(p.z))})`
      : regName;
    if (zStr !== this._zone) {
      this._zone = zStr;
      this.zoneEl.textContent = zStr;
    }

    if (this.mapBtn?.style) {
      this.mapBtn.style.display = g.state === 'title' ? 'none' : '';
    }

    let wayStr = '';
    if (isOw && ow?.mapMarker && p) {
      const mk = ow.mapMarker;
      const dx = mk.x - num(p.x);
      const dz = mk.z - num(p.z);
      const dist = Math.hypot(dx, dz);
      const speed = p.mounted ? 12.8 : 7.4;
      const etaSec = Math.max(1, Math.round(dist / speed));
      const eta = etaSec >= 60 ? `${Math.floor(etaSec / 60)}m ${etaSec % 60}s` : `${etaSec}s`;
      wayStr = `✦ ${mk.label ? `${mk.label} · ` : ''}${Math.round(dist)}m (~${eta}) [${compassDir(dx, dz)}]`;
    }
    if (wayStr !== this._way) {
      this._way = wayStr;
      this.wayEl.textContent = wayStr;
      this.wayEl.classList.toggle('on', !!wayStr);
    }

    const on = !!g.settings?.showFps;
    if (on !== this._fpsOn) {
      this._fpsOn = on;
      this.fpsEl.classList.toggle('on', on);
    }
    if (on) {
      const q = qualityLabel(g.settings, g.autoQ, CONFIG.quality);
      const s = `FPS ${Math.round(num(g.fps))}  ·  ${q}`;
      if (s !== this._fps) {
        this._fps = s;
        this.fpsEl.textContent = s;
      }
    }
  }

  _rushLine() {
    const c = this.game.flow?.recorder?.rushClock?.();
    let s = '';
    if (c) {
      const ds = Math.floor(num(c.ms) / 100);
      const t = ds % 10, sec = Math.floor(ds / 10) % 60, m = Math.floor(ds / 600);
      s = `${c.index} / ${c.count}  ${m}:${sec < 10 ? '0' : ''}${sec}.${t}`;
    }
    this._splitLine(c);
    if (s === this._rush) return;
    if (!s !== !this._rush) this.rushEl.classList.toggle('on', !!s);
    this._rush = s;
    this.rushEl.textContent = s;
  }

  _splitLine(c) {
    const d = c ? c.delta : null;
    let s = '';
    if (typeof d === 'number' && Number.isFinite(d)) {
      const ds = Math.floor(Math.abs(d) / 100);
      const t = ds % 10, sec = Math.floor(ds / 10) % 60, m = Math.floor(ds / 600);
      s = `${d < 0 ? '-' : '+'}${m}:${sec < 10 ? '0' : ''}${sec}.${t}`;
    }
    if (s === this._split) return;
    this._split = s;
    this.splitEl.textContent = s;
    this.splitEl.className = `ab-map-line split${s ? ' on' : ''}${s && d < 0 ? ' ahead' : s ? ' behind' : ''}`;
  }
}
