import { GEAR, SWORD_PARAM, getItem } from '../entities/player/gear/index.js';
import { HERO_LOOKS, LOOK_IDS } from '../entities/player/gear/looks.js';
import { MAGE_LOOKS } from '../entities/player/gear/mage.js';
import { ELDEN_LOOKS } from '../entities/player/gear/eldenSets.js';
import { REF11_LOOKS } from '../entities/player/gear/ref11.js';
import { ACTIVE_TECHNIQUES } from '../game/techniques.js';
import { LEVELS } from '../levels/index.js';
import { button, el } from './dom.js';

const WEATHER_MODES = Object.freeze([
  ['auto', 'AUTO'],
  ['clear', 'CLEAR'],
  ['drizzle', 'DRIZZLE'],
  ['rain', 'RAIN'],
  ['storm', 'STORM'],
]);

const AI_MODES = Object.freeze([
  ['passive', 'PASSIVE'],
  ['spar', 'SPAR'],
  ['active', 'ACTIVE'],
]);

const SPEEDS = Object.freeze([0.5, 1, 1.5]);

/**
 * In-world Sandbox Settings & Spawner drawer (`[SANDBOX · T]`), mounted exclusively inside
 * `?level=testing`. Lets the player control Rain/Storm weather, summon or clear Skeleton mobs,
 * swap any blade/poison/lifesteal/mage weapon/outfit/technique live, toggle God/Flasks/Speed,
 * and inspect live DPS telemetry without disturbing any of the 9 boss worlds.
 */
export class TestingPanel {
  constructor(game, parent) {
    this.game = game;
    this.on = false;
    this._buttons = { weather: [], ai: [], foeLevel: [], bosses: [], weapons: [], looks: [], techs: [], speed: [] };

    this.toggleBtn = button(parent, 'ab-sbx-toggle ab-play', () => {
      this.toggle();
      this.toggleBtn.blur?.();
    });
    this.toggleBtn.textContent = 'SANDBOX [T]';
    this.toggleBtn.dataset.sandbox = 'toggle';

    this.panel = el('div', 'ab-sbx ab-panel', null, parent);

    const head = el('div', 'ab-sbx-head', null, this.panel);
    el('span', 'ab-sbx-title', 'SANDBOX · TESTING GROUNDS', head);
    const closeBtn = button(head, 'ab-sbx-close', () => {
      this.close();
      closeBtn.blur?.();
    });
    closeBtn.textContent = 'CLOSE [T]';
    closeBtn.dataset.sandbox = 'close';

    this.body = el('div', 'ab-sbx-body', null, this.panel);
    this._buildTelemetry();
    this._buildWeatherSection();
    this._buildMobSection();
    this._buildWeaponSection();
    this._buildAssistsSection();

    this._onKey = (e) => {
      if (e.code !== 'KeyT' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const st = this.game?.state;
      if (st === 'title' || st === 'paused' || st === 'dead') return;
      if (this.game?.hud?.settingsUi?.on || this.game?.hud?.remapUi?.on || this.game?.hud?.newsUi?.on) return;
      e.preventDefault();
      this.toggle();
    };
    globalThis.addEventListener?.('keydown', this._onKey);
    this.refresh();
  }

  _dir() {
    const d = this.game?.dragon;
    return d?.isTesting ? d : null;
  }

  _weather() {
    return this.game?.world?.life?.weather ?? null;
  }

  _section(title) {
    const sec = el('div', 'ab-sbx-sec', null, this.body);
    el('div', 'ab-sbx-stitle', title, sec);
    return sec;
  }

  _buildTelemetry() {
    const sec = this._section('LIVE READOUT');
    const grid = el('div', 'ab-sbx-stats', null, sec);
    const mk = (k) => {
      const cell = el('div', 'ab-sbx-stat', null, grid);
      el('span', 'k', k, cell);
      return el('span', 'v', '—', cell);
    };
    this.statTarget = mk('TARGET');
    this.statMobs = mk('SKELETONS');
    this.statWeather = mk('WEATHER');
    this.statDps = mk('LAST / 5S DPS');
  }

  _buildWeatherSection() {
    const sec = this._section('WEATHER & STORM');
    const row = el('div', 'ab-sbx-grid', null, sec);
    for (const [id, label] of WEATHER_MODES) {
      const b = button(row, 'ab-sbx-btn', () => {
        this._weather()?.setMode?.(id, 0.8);
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.weatherMode = id;
      this._buttons.weather.push([id, b]);
    }
  }

  _buildMobSection() {
    const sec = this._section('SKELETONS & BOSS SUMMONER');
    el('div', 'ab-sbx-sub', 'SKELETON ARCHETYPES', sec);
    const spawnRow = el('div', 'ab-sbx-grid', null, sec);
    const spawns = [
      ['skirmisher', '+ WEAK SKELETON', 1, 'skirmisher'],
      ['warrior', '+ SHIELDBEARER', 1, 'warrior'],
      ['champion', '+ SKELETON CHAMPION', 1, 'champion'],
      ['caster', '+ BONE MAGE', 1, 'caster'],
      ['dummy', '+ BONE DUMMY', 1, 'dummy'],
      ['pack', '+ PACK ×3', 3, 'skirmisher'],
    ];
    for (const [id, label, count, variant] of spawns) {
      const b = button(spawnRow, 'ab-sbx-btn', () => {
        this._dir()?.summon?.({ variant, count });
        b.blur?.();
        this.refresh();
      });
      b.textContent = label;
      b.dataset.summon = id;
    }

    el('div', 'ab-sbx-sub', 'FOE LEVEL SCALING', sec);
    const lvRow = el('div', 'ab-sbx-grid', null, sec);
    for (const lv of [1, 5, 15, 30, 50]) {
      const b = button(lvRow, 'ab-sbx-btn', () => {
        this._dir()?.setFoeLevel?.(lv);
        b.blur?.();
        this.refresh();
      });
      b.textContent = `LV ${lv}`;
      b.dataset.foeLevel = String(lv);
      this._buttons.foeLevel.push([lv, b]);
    }

    el('div', 'ab-sbx-sub', 'BOSS SUMMONER · ALL 9 WORLDS', sec);
    const bRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const L of LEVELS) {
      const b = button(bRow, 'ab-sbx-btn', () => {
        this._dir()?.summonBoss?.(L.id);
        b.blur?.();
        this.refresh();
      });
      b.textContent = String(L.boss).split(',')[0].replace(/^THE\s+/i, '');
      b.title = `${L.boss} (${L.name})`;
      b.dataset.summonBoss = L.id;
      this._buttons.bosses.push([L.id, b]);
    }

    const ctrlRow = el('div', 'ab-sbx-grid', null, sec);
    const clearBtn = button(ctrlRow, 'ab-sbx-btn warn', () => {
      this._dir()?.clearAll?.();
      clearBtn.blur?.();
      this.refresh();
    });
    clearBtn.textContent = 'CLEAR MOBS';
    clearBtn.dataset.sandboxAction = 'clearMobs';

    this.respawnBtn = button(ctrlRow, 'ab-sbx-btn', () => {
      const d = this._dir();
      if (d) d.autoRespawn = !d.autoRespawn;
      this.respawnBtn.blur?.();
      this.refresh();
    });
    this.respawnBtn.dataset.sandboxAction = 'autoRespawn';

    const aiRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const [id, label] of AI_MODES) {
      const b = button(aiRow, 'ab-sbx-btn', () => {
        this._dir()?.setAiMode?.(id);
        b.blur?.();
        this.refresh();
      });
      b.textContent = `AI: ${label}`;
      b.dataset.aiMode = id;
      this._buttons.ai.push([id, b]);
    }
  }

  _buildWeaponSection() {
    const sec = this._section('WEAPONS · INSTANT SWAP');
    const wGrid = el('div', 'ab-sbx-grid', null, sec);
    const seen = new Set();
    const weaponIds = ['wanderer.sword', ...Object.values(SWORD_PARAM)];
    const weapons = [];
    for (const id of weaponIds) {
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const item = getItem(id) ?? GEAR[id];
      if (item && item.slot === 'weapon') weapons.push(item);
    }
    const shortWeaponLabel = (w) => {
      if (w.id === 'wanderer.sword') return 'Moonlit Sword';
      if (w.id === 'moon.sheet' || w.id === 'moonblade.sheet') return 'Sheet Moonblade';
      if (w.id === 'moon.ribbon' || w.id === 'moonblade.ribbon') return 'Ribbon Blade';
      if (w.id === 'moon.crescent') return 'Crescent Blade';
      return String(w.name).replace(/\s*\([^)]*\)/g, '');
    };
    for (const w of weapons) {
      const b = button(wGrid, 'ab-sbx-btn', () => {
        this.game?.pickGearSlot?.('weapon', w.id, { fromArmory: true });
        b.blur?.();
        this.refresh();
      });
      b.textContent = shortWeaponLabel(w);
      b.title = w.name;
      b.dataset.sbxWeapon = w.id;
      this._buttons.weapons.push([w.id, b]);
    }

    el('div', 'ab-sbx-sub', 'SPIRIT TECHNIQUE', sec);
    const tGrid = el('div', 'ab-sbx-grid cols3', null, sec);
    const techs = [{ id: null, name: 'None' }, ...ACTIVE_TECHNIQUES];
    for (const t of techs) {
      const b = button(tGrid, 'ab-sbx-btn', () => {
        this.game?.pickTechnique?.(t.id, { fromArmory: true });
        b.blur?.();
        this.refresh();
      });
      b.textContent = t.name;
      b.dataset.sbxTech = t.id ?? 'none';
      this._buttons.techs.push([t.id, b]);
    }

    el('div', 'ab-sbx-sub', 'OUTFIT PRESET', sec);
    const lGrid = el('div', 'ab-sbx-grid cols3', null, sec);
    const allLooks = { ...HERO_LOOKS, arcanist: MAGE_LOOKS.arcanist, ...ELDEN_LOOKS, ...REF11_LOOKS };
    for (const [id, look] of Object.entries(allLooks)) {
      if (!look) continue;
      const b = button(lGrid, 'ab-sbx-btn', () => {
        this.game?.pickHeroLook?.(id, { fromArmory: true });
        b.blur?.();
        this.refresh();
      });
      b.textContent = look.name;
      b.dataset.sbxLook = id;
      this._buttons.looks.push([id, b]);
    }
  }

  _buildAssistsSection() {
    const sec = this._section('ASSISTS & TIME SCALE');
    const row = el('div', 'ab-sbx-grid', null, sec);

    this.godBtn = button(row, 'ab-sbx-btn', () => {
      const p = this.game?.player;
      if (p) p.god = !p.god;
      this.godBtn.blur?.();
      this.refresh();
    });
    this.godBtn.dataset.sandboxAction = 'god';

    this.flaskBtn = button(row, 'ab-sbx-btn', () => {
      const p = this.game?.player;
      if (p) p.infiniteFlasks = !p.infiniteFlasks;
      this.flaskBtn.blur?.();
      this.refresh();
    });
    this.flaskBtn.dataset.sandboxAction = 'infFlasks';

    const refillBtn = button(row, 'ab-sbx-btn', () => {
      const g = this.game, p = g?.player;
      if (p) {
        p.hp = p.maxHp;
        p.guard = p.maxGuard ?? p.guard;
        p.flasks = p.maxFlasks ?? p.flasks;
        if (p.tech) p.tech.gauge = p.tech.max ?? 100;
        g?.events?.emit?.('player:spirit');
      }
      refillBtn.blur?.();
      this.refresh();
    });
    refillBtn.textContent = 'REFILL HP / SP';
    refillBtn.dataset.sandboxAction = 'refill';

    const rstBtn = button(row, 'ab-sbx-btn', () => {
      const d = this._dir();
      if (d) {
        d.totalHits = 0;
        d.totalDamage = 0;
        d.lastHitDamage = 0;
        d.dpsSamples.length = 0;
      }
      rstBtn.blur?.();
      this.refresh();
    });
    rstBtn.textContent = 'RESET DPS';
    rstBtn.dataset.sandboxAction = 'resetDps';

    const charBtn = button(row, 'ab-sbx-btn', () => {
      this.game?.hud?.charUi?.open?.();
      charBtn.blur?.();
    });
    charBtn.textContent = 'STATS & SKILLS [C]';
    charBtn.dataset.sandboxAction = 'openChar';

    const expBtn = button(row, 'ab-sbx-btn', () => {
      this.game?.progression?.grantExp?.(250, 'sandbox');
      this.game?.applyProgressionToPlayer?.();
      expBtn.blur?.();
      this.refresh();
    });
    expBtn.textContent = '+250 EXP';
    expBtn.dataset.sandboxAction = 'grantExp';

    this.mountBtn = button(row, 'ab-sbx-btn', () => {
      this.game?.player?.mount?.toggle?.();
      this.mountBtn.blur?.();
      this.refresh();
    });
    this.mountBtn.textContent = 'SUMMON STEED [G]';
    this.mountBtn.dataset.sandboxAction = 'toggleMount';

    const spRow = el('div', 'ab-sbx-grid cols3', null, sec);
    for (const s of SPEEDS) {
      const b = button(spRow, 'ab-sbx-btn', () => {
        if (this.game) this.game.debugTimeScale = s;
        b.blur?.();
        this.refresh();
      });
      b.textContent = `SPEED ${s}×`;
      b.dataset.sbxSpeed = String(s);
      this._buttons.speed.push([s, b]);
    }
  }

  toggle(force) {
    const next = force === undefined ? !this.on : !!force;
    if (next === this.on) return this.on;
    this.on = next;
    this.panel.classList.toggle('on', next);
    this.toggleBtn.classList.toggle('on', next);
    if (next) this.refresh();
    return next;
  }

  open() { return this.toggle(true); }
  close() { return this.toggle(false); }

  refresh() {
    const g = this.game;
    const w = this._weather();
    const wMode = w?.mode ?? 'auto';
    for (const [id, b] of this._buttons.weather) b.classList.toggle('on', id === wMode);

    const d = this._dir();
    const aiMode = d?.aiMode ?? 'spar';
    for (const [id, b] of this._buttons.ai) b.classList.toggle('on', id === aiMode);
    const foeLv = d?.foeLevel ?? 1;
    for (const [lv, b] of this._buttons.foeLevel) b.classList.toggle('on', lv === foeLv);
    const activeBossId = d?.activeBossId ?? null;
    for (const [bid, b] of this._buttons.bosses) b.classList.toggle('on', bid === activeBossId);
    if (this.respawnBtn) {
      const ar = !!d?.autoRespawn;
      this.respawnBtn.textContent = `AUTO-RESPAWN: ${ar ? 'ON' : 'OFF'}`;
      this.respawnBtn.classList.toggle('on', ar);
    }

    const eqWeapon = g?.player?.loadout?.weapon ?? g?.heroLoadout?.weapon ?? 'wanderer.sword';
    for (const [id, b] of this._buttons.weapons) b.classList.toggle('on', id === eqWeapon);

    const eqTech = g?.technique ?? null;
    for (const [id, b] of this._buttons.techs) b.classList.toggle('on', id === eqTech);

    const eqLook = g?.player?.look ?? g?.heroLook ?? 'shroud';
    for (const [id, b] of this._buttons.looks) b.classList.toggle('on', id === eqLook);

    const p = g?.player;
    if (this.godBtn) {
      const on = !!p?.god;
      this.godBtn.textContent = `GOD MODE: ${on ? 'ON' : 'OFF'}`;
      this.godBtn.classList.toggle('on', on);
    }
    if (this.flaskBtn) {
      const on = !!p?.infiniteFlasks;
      this.flaskBtn.textContent = `INF FLASKS: ${on ? 'ON' : 'OFF'}`;
      this.flaskBtn.classList.toggle('on', on);
    }
    const spd = g?.debugTimeScale ?? 1;
    for (const [s, b] of this._buttons.speed) b.classList.toggle('on', Math.abs(spd - s) < 0.05);
    if (this.mountBtn) {
      const m = !!p?.mounted;
      this.mountBtn.textContent = m ? 'DISMOUNT STEED [G]' : 'SUMMON STEED [G]';
      this.mountBtn.classList.toggle('on', m);
    }

    this._syncReadout();
  }

  _syncReadout() {
    const d = this._dir();
    const t = d?.activeTarget && (d.activeTarget.isTargetable?.() ?? !d._bossDead?.(d.activeTarget)) ? d.activeTarget : null;
    const w = this._weather();
    const wetPct = Math.round(Math.max(0, Math.min(1, w?.wet ?? 0)) * 100);
    const wLbl = `${w?.mode === 'auto' ? w?.spell ?? 'auto' : w?.mode ?? 'clear'} (${wetPct}%)`;
    const tLabel = String(t?.variant ?? t?.bossId ?? t?.name ?? 'target').toUpperCase();
    if (this.statTarget) this.statTarget.textContent = t ? `${tLabel} ${Math.round(t.hp)}/${Math.round(t.maxHp)}` : 'NONE';
    if (this.statMobs) this.statMobs.textContent = `${d?.livingCount ?? 0} LIVE`;
    if (this.statWeather) this.statWeather.textContent = wLbl.toUpperCase();
    if (this.statDps) this.statDps.textContent = d ? `${Math.round(d.lastHitDamage)} / ${d.recentDps} DPS` : '0 / 0 DPS';
  }

  update() {
    if (!this.on) return;
    this._syncReadout();
  }

  dispose() {
    globalThis.removeEventListener?.('keydown', this._onKey);
    this.toggleBtn?.remove?.();
    this.panel?.remove?.();
  }
}
