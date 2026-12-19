/**
 * Continent Day/Night Cycle, Dynamic Weather & Unexpected World Events (`src/world/openWorldWeather.js`).
 * Drives Open World time-of-day sky blending, weather particle bursts (rain, snow, mist),
 * and Story §47 World Events (Red Eclipse, Dimensional Fracture, Guardian's Echo,
 * Wandering Calamity, System Corruption, The Twelfth Hour).
 */

const clamp01 = (v) => Math.max(0, Math.min(1, Number(v) || 0));
const lerp = (a, b, k) => a + (b - a) * k;

let owSeed = 0x39c1f827;
const owRnd = () => (owSeed = (Math.imul(owSeed, 1664525) + 1013904223) >>> 0) / 4294967296;

const BIOME_WEATHER_POOLS = Object.freeze({
  ring: ['snow', 'snow', 'mist', 'storm', 'clear'],
  ash: ['clear', 'clear', 'storm', 'mist'],
  starless: ['clear', 'storm', 'mist'],
  interchange: ['storm', 'clear', 'mist', 'drizzle'],
  veil: ['mist', 'mist', 'drizzle', 'storm', 'clear'],
  fox: ['clear', 'mist', 'drizzle', 'clear'],
  grove: ['mist', 'drizzle', 'clear', 'snow'],
});

export const DAY_NIGHT_PHASES = Object.freeze([
  { id: 'midnight', label: 'Midnight', hour: 0.0, moon: [0.22, 0.27, 0.40], amb: [0.16, 0.19, 0.28], fog: [0.04, 0.05, 0.08], near: 42, far: 175 },
  { id: 'dawn', label: 'Dawn', hour: 6.0, moon: [0.85, 0.56, 0.36], amb: [0.42, 0.34, 0.32], fog: [0.14, 0.10, 0.10], near: 48, far: 190 },
  { id: 'day', label: 'High Day', hour: 12.0, moon: [0.88, 0.90, 0.86], amb: [0.56, 0.58, 0.60], fog: [0.14, 0.16, 0.20], near: 54, far: 215 },
  { id: 'dusk', label: 'Crimson Dusk', hour: 18.5, moon: [0.92, 0.44, 0.24], amb: [0.38, 0.24, 0.24], fog: [0.14, 0.08, 0.08], near: 44, far: 185 },
  { id: 'night', label: 'Nightfall', hour: 21.5, moon: [0.24, 0.29, 0.43], amb: [0.17, 0.20, 0.30], fog: [0.045, 0.055, 0.085], near: 42, far: 175 },
]);

export const OW_WEATHER_SPELLS = Object.freeze({
  clear: { id: 'clear', label: 'Clear Sky', rain: 0, snow: 0, mist: 0.12, fogScale: 1.0, skyDim: 1.0 },
  mist: { id: 'mist', label: 'Veiled Mist', rain: 0, snow: 0, mist: 0.85, fogScale: 0.80, skyDim: 0.88 },
  drizzle: { id: 'drizzle', label: 'Night Drizzle', rain: 0.52, snow: 0, mist: 0.45, fogScale: 0.86, skyDim: 0.82 },
  storm: { id: 'storm', label: 'Ashen Tempest', rain: 1.0, snow: 0, mist: 0.65, fogScale: 0.72, skyDim: 0.70 },
  snow: { id: 'snow', label: 'Silent Snowfall', rain: 0, snow: 0.90, mist: 0.50, fogScale: 0.78, skyDim: 0.94 },
});

export const WORLD_EVENTS = Object.freeze({
  red_eclipse: {
    id: 'red_eclipse',
    name: 'RED ECLIPSE',
    sub: 'Blood Moon Rises · Foes Emboldened · +25% Echoes & EXP',
    moon: [1.32, 0.22, 0.18],
    amb: [0.46, 0.14, 0.14],
    fog: [0.22, 0.04, 0.05],
    glyph: '*',
    color: [1.65, 0.22, 0.18],
    rewardMult: 1.25,
  },
  dimensional_fracture: {
    id: 'dimensional_fracture',
    name: 'DIMENSIONAL FRACTURE',
    sub: 'Rift Energy Bleeds Across the Continent · +20% Echoes',
    moon: [0.46, 0.78, 1.38],
    amb: [0.20, 0.32, 0.52],
    fog: [0.06, 0.10, 0.20],
    glyph: '#',
    color: [0.45, 1.35, 1.95],
    rewardMult: 1.20,
  },
  guardians_echo: {
    id: 'guardians_echo',
    name: "GUARDIAN'S ECHO",
    sub: 'Golden Memory Surge · Restored Guard & Spirit Resonance',
    moon: [1.18, 0.92, 0.44],
    amb: [0.42, 0.36, 0.20],
    fog: [0.16, 0.13, 0.07],
    glyph: '+',
    color: [1.85, 1.42, 0.48],
    rewardMult: 1.15,
  },
  wandering_calamity: {
    id: 'wandering_calamity',
    name: 'WANDERING CALAMITY',
    sub: 'Ash Winds Sweeping the Frontier Roads · Storm Intensifies',
    moon: [0.68, 0.36, 0.24],
    amb: [0.28, 0.18, 0.16],
    fog: [0.14, 0.08, 0.06],
    glyph: '~',
    color: [1.35, 0.65, 0.28],
    rewardMult: 1.20,
  },
  system_corruption: {
    id: 'system_corruption',
    name: 'SYSTEM CORRUPTION',
    sub: 'Cipher Glyphs Tear the Canopy · High Anomaly Flux',
    moon: [0.34, 1.22, 0.74],
    amb: [0.14, 0.38, 0.26],
    fog: [0.04, 0.13, 0.09],
    glyph: '%',
    color: [0.42, 1.90, 1.05],
    rewardMult: 1.25,
  },
  twelfth_hour: {
    id: 'twelfth_hour',
    name: 'THE TWELFTH HOUR',
    sub: 'All Sanctuary Clocks Chime Together · Sacred Resonance +30%',
    moon: [1.28, 1.08, 0.76],
    amb: [0.46, 0.40, 0.30],
    fog: [0.18, 0.15, 0.11],
    glyph: '!',
    color: [2.0, 1.65, 0.78],
    rewardMult: 1.30,
  },
});

const WEATHER_ORDER = Object.keys(OW_WEATHER_SPELLS);
const EVENT_ORDER = Object.keys(WORLD_EVENTS);

const BASE_HOURS_PER_SEC = 24 / 360; // Full 24h cycle = 6 minutes explore time at 1x speed

export class OpenWorldWeatherController {
  constructor(opts = {}) {
    this.hour = 22.8; // Start under canonical atmospheric moonlit night, gently cycling forward
    this.dayCount = 1;
    this.timeScaleMult = 1;
    this.hoursPerSec = BASE_HOURS_PER_SEC;
    this.clockPaused = false;
    this.autoWeatherCycle = opts.autoWeatherCycle !== undefined ? !!opts.autoWeatherCycle : true;
    this.autoEvents = opts.autoEvents !== undefined ? !!opts.autoEvents : true;

    this.weatherId = 'clear';
    this._nextWeatherId = 'clear';
    this._weatherBlend = 1;
    this._weatherHoldT = 50;
    this._weatherIdx = 0;

    this.activeEvent = null;
    this.eventTimer = 0;
    this.nextEventWait = 95;
    this._eventIdx = 0;
    this._fxAcc = 0;

    this.sky = {
      moonDir: [0.06, 0.76, -0.65],
      moonColor: [0.24, 0.29, 0.43],
      ambient: [0.17, 0.20, 0.30],
      fogColor: [0.045, 0.055, 0.085],
      fogNear: 42,
      fogFar: 175,
    };
    this._audioParams = { rain: 0, wind: 0.22, thunder: 0, event: null };
    this._moteAcc = 0;

    this._applyUrlOverrides();
    this._sampleSky();
  }

  serialize() {
    return {
      hour: Number(this.hour.toFixed(4)),
      dayCount: Math.max(1, Math.round(this.dayCount || 1)),
      clockPaused: !!this.clockPaused,
      timeScaleMult: Number(this.timeScaleMult) || 1,
      weatherId: this._nextWeatherId || this.weatherId || 'clear',
    };
  }

  load(data) {
    if (!data || typeof data !== 'object') return false;
    if (Number.isFinite(Number(data.hour))) {
      this.hour = ((Number(data.hour) % 24) + 24) % 24;
    }
    if (Number.isFinite(Number(data.dayCount))) {
      this.dayCount = Math.max(1, Math.round(Number(data.dayCount)));
    }
    if (typeof data.clockPaused === 'boolean') {
      this.clockPaused = data.clockPaused;
    }
    if (Number.isFinite(Number(data.timeScaleMult))) {
      this.setTimeSpeed(Number(data.timeScaleMult));
    }
    if (typeof data.weatherId === 'string' && OW_WEATHER_SPELLS[data.weatherId]) {
      this.forceWeather(data.weatherId, true);
    }
    this._sampleSky();
    return true;
  }

  _applyUrlOverrides() {
    try {
      const s = globalThis.location?.search;
      if (!s) return;
      const q = new URLSearchParams(s);
      const t = q.get('time') || q.get('tod');
      if (t) this.setTimeOfDay(t);
      const w = q.get('owWeather') || q.get('weather');
      if (w && OW_WEATHER_SPELLS[w]) this.forceWeather(w, true);
      const ev = q.get('worldEvent');
      if (ev && WORLD_EVENTS[ev]) this.triggerEvent(ev, 90);
    } catch {}
  }

  setTimeOfDay(val) {
    if (typeof val === 'string') {
      const low = val.trim().toLowerCase();
      const map = {
        midnight: 0.0, night: 22.8, dawn: 6.0, morning: 8.5, day: 12.0, noon: 12.0,
        dusk: 18.5, sunset: 18.5, eleventh: 23.0, '11th': 23.0, eleventh_hour: 23.0,
      };
      if (low in map) {
        this.hour = map[low];
        this._sampleSky();
        return this.hour;
      }
    }
    const n = Number(val);
    if (Number.isFinite(n)) {
      this.hour = ((n % 24) + 24) % 24;
      this._sampleSky();
    }
    return this.hour;
  }

  advanceHours(deltaHours = 0) {
    const d = Number(deltaHours);
    if (!Number.isFinite(d) || d === 0) return this.hour;
    let next = this.hour + d;
    while (next >= 24) {
      next -= 24;
      this.dayCount = Math.max(1, (this.dayCount || 1) + 1);
    }
    while (next < 0) {
      next += 24;
      this.dayCount = Math.max(1, (this.dayCount || 1) - 1);
    }
    this.hour = next;
    this._sampleSky();
    return this.hour;
  }

  setTimeSpeed(mult = 1) {
    const m = Math.max(0.25, Math.min(24, Number(mult) || 1));
    this.timeScaleMult = m;
    this.hoursPerSec = BASE_HOURS_PER_SEC * m;
    return this.timeScaleMult;
  }

  togglePause(force) {
    this.clockPaused = force === undefined ? !this.clockPaused : !!force;
    return this.clockPaused;
  }

  forceWeather(id, instant = false) {
    if (!OW_WEATHER_SPELLS[id]) return false;
    this._nextWeatherId = id;
    if (instant) {
      this.weatherId = id;
      this._weatherBlend = 1;
    } else {
      this._weatherBlend = 0;
    }
    this._weatherHoldT = 55;
    return true;
  }

  triggerEvent(id, duration = 45, game = null) {
    const def = WORLD_EVENTS[id];
    if (!def) return null;
    this.activeEvent = def;
    this.eventTimer = Math.max(8, Number(duration) || 45);
    if (game?.hud) {
      game.hud.banner?.(`WORLD EVENT · ${def.name}`, 'phase', { sub: def.sub });
      game.hud.logPanel?.add?.(`[WORLD EVENT] ${def.name}: ${def.sub}`, 'lore');
    }
    game?.events?.emit?.('world:event', { id, name: def.name, sub: def.sub });
    game?.audio?.playUiTick?.();
    return def;
  }

  getWeatherParams() {
    const wA = OW_WEATHER_SPELLS[this.weatherId] ?? OW_WEATHER_SPELLS.clear;
    const wB = OW_WEATHER_SPELLS[this._nextWeatherId] ?? OW_WEATHER_SPELLS.clear;
    const kW = this._weatherBlend;
    const rain = lerp(wA.rain, wB.rain, kW);
    const mist = lerp(wA.mist, wB.mist, kW);
    const ev = this.activeEvent?.id ?? null;
    const out = this._audioParams;
    out.rain = rain;
    out.wind = clamp01(0.2 + rain * 0.55 + mist * 0.2 + (ev === 'wandering_calamity' ? 0.28 : 0));
    out.thunder = this._nextWeatherId === 'storm' || this.weatherId === 'storm' ? clamp01(rain * 0.85) : 0;
    out.event = ev;
    return out;
  }

  clearEvent() {
    this.activeEvent = null;
    this.eventTimer = 0;
  }

  get phaseLabel() {
    const h = this.hour;
    if (h >= 5 && h < 8.5) return 'DAWN';
    if (h >= 8.5 && h < 17) return 'DAY';
    if (h >= 17 && h < 20.5) return 'DUSK';
    return 'NIGHT';
  }

  get hourText() {
    const h = ((this.hour % 24) + 24) % 24;
    let hh = Math.floor(h);
    let mm = Math.floor((h % 1) * 60 + 1e-6);
    if (mm >= 60) { mm = 0; hh = (hh + 1) % 24; }
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  get isEleventhHour() {
    const h = ((this.hour % 24) + 24) % 24;
    return h >= 23.0 && h < 24.0;
  }

  get rewardMult() {
    return this.activeEvent?.rewardMult ?? 1.0;
  }

  getSummary() {
    const w = OW_WEATHER_SPELLS[this._nextWeatherId] ?? OW_WEATHER_SPELLS.clear;
    return {
      hour: +this.hour.toFixed(2),
      dayCount: Math.max(1, Math.round(this.dayCount || 1)),
      clockPaused: !!this.clockPaused,
      timeScaleMult: this.timeScaleMult || 1,
      hourText: this.hourText,
      phaseLabel: this.phaseLabel,
      isEleventhHour: this.isEleventhHour,
      weatherId: w.id,
      weatherLabel: w.label,
      eventId: this.activeEvent?.id ?? null,
      eventName: this.activeEvent?.name ?? null,
      rewardMult: this.rewardMult,
    };
  }

  _sampleSky() {
    const h = ((this.hour % 24) + 24) % 24;
    const pts = DAY_NIGHT_PHASES;
    let a = pts[0], b = pts[pts.length - 1], t = 0;
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i];
      const nxt = pts[(i + 1) % pts.length];
      const endH = nxt.hour <= cur.hour ? nxt.hour + 24 : nxt.hour;
      const cmpH = h < cur.hour ? h + 24 : h;
      if (cmpH >= cur.hour && cmpH <= endH) {
        a = cur;
        b = nxt;
        t = clamp01((cmpH - cur.hour) / Math.max(0.01, endH - cur.hour));
        break;
      }
    }

    const wA = OW_WEATHER_SPELLS[this.weatherId] ?? OW_WEATHER_SPELLS.clear;
    const wB = OW_WEATHER_SPELLS[this._nextWeatherId] ?? OW_WEATHER_SPELLS.clear;
    const kW = this._weatherBlend;
    const skyDim = lerp(wA.skyDim, wB.skyDim, kW);
    const fogScale = lerp(wA.fogScale, wB.fogScale, kW);

    for (let i = 0; i < 3; i++) {
      let mc = lerp(a.moon[i], b.moon[i], t) * skyDim;
      let ac = lerp(a.amb[i], b.amb[i], t) * skyDim;
      let fc = lerp(a.fog[i], b.fog[i], t) * (0.9 + 0.1 * skyDim);
      if (this.activeEvent) {
        mc = lerp(mc, this.activeEvent.moon[i], 0.72);
        ac = lerp(ac, this.activeEvent.amb[i], 0.65);
        fc = lerp(fc, this.activeEvent.fog[i], 0.72);
      }
      this.sky.moonColor[i] = mc;
      this.sky.ambient[i] = ac;
      this.sky.fogColor[i] = fc;
    }
    // Sun / moon azimuth sweeps from east at Dawn (06:00) through high noon (12:00) to west Dusk (18:00),
    // settling on the canonical moonlit diagonal at Night (~22:48)
    const solarPhase = ((h - 6) / 24) * Math.PI * 2;
    const sx = Math.cos(solarPhase) * 0.68;
    const sy = Math.max(0.28, 0.56 + 0.36 * Math.sin(solarPhase));
    const sz = -0.62;
    const sl = Math.hypot(sx, sy, sz) || 1;
    this.sky.moonDir[0] = sx / sl;
    this.sky.moonDir[1] = sy / sl;
    this.sky.moonDir[2] = sz / sl;
    this.sky.fogNear = lerp(a.near, b.near, t) * fogScale;
    this.sky.fogFar = lerp(a.far, b.far, t) * fogScale;
    return this.sky;
  }

  update(dt, game) {
    if (!(dt > 0) || !Number.isFinite(dt)) return this._sampleSky();

    if (!this.clockPaused) {
      this.hour += dt * this.hoursPerSec;
      while (this.hour >= 24) {
        this.hour -= 24;
        this.dayCount = Math.max(1, (this.dayCount || 1) + 1);
      }
    }

    // Smooth weather cycle when exploring open world
    if (this._weatherBlend < 1) {
      this._weatherBlend = Math.min(1, this._weatherBlend + dt * 0.14);
      if (this._weatherBlend >= 1) this.weatherId = this._nextWeatherId;
    } else if (this.autoWeatherCycle) {
      this._weatherHoldT -= dt;
      if (this._weatherHoldT <= 0) {
        const regId = game?.openWorld?.currentRegionId ?? null;
        const pool = BIOME_WEATHER_POOLS[regId] ?? WEATHER_ORDER;
        this._weatherIdx = (this._weatherIdx + 1) % pool.length;
        this.forceWeather(pool[this._weatherIdx], false);
      }
    }

    // World events countdown & unexpected triggers
    if (this.activeEvent) {
      this.eventTimer -= dt;
      if (this.activeEvent.id === 'guardians_echo' && game?.player) {
        const p = game.player;
        if (Number.isFinite(p.guard) && Number.isFinite(p.maxGuard)) p.guard = Math.min(p.maxGuard, p.guard + dt * 5);
        if (Number.isFinite(p.spirit) && Number.isFinite(p.maxSpirit) && typeof p.tech?.setSpirit === 'function') {
          p.tech.setSpirit(Math.min(p.maxSpirit, p.spirit + dt * 4), true);
        }
      }
      if (this.eventTimer <= 0) {
        this.activeEvent = null;
        this.nextEventWait = 105;
      }
    } else if (this.autoEvents && game?.state === 'explore') {
      this.nextEventWait -= dt;
      if (this.nextEventWait <= 0) {
        const evId = EVENT_ORDER[this._eventIdx % EVENT_ORDER.length];
        this._eventIdx++;
        this.triggerEvent(evId, 42, game);
      }
    }

    this._sampleSky();
    const wA = OW_WEATHER_SPELLS[this.weatherId] ?? OW_WEATHER_SPELLS.clear;
    const wB = OW_WEATHER_SPELLS[this._nextWeatherId] ?? OW_WEATHER_SPELLS.clear;
    const kW = this._weatherBlend;
    const rainAmt = lerp(wA.rain, wB.rain, kW);
    const snowAmt = lerp(wA.snow, wB.snow, kW);
    const mistAmt = lerp(wA.mist, wB.mist, kW);

    // Emit ambient ASCII weather / world-event particles around hero
    const pos = game?.player?.position;
    const add = game?.fx?.add;
    const alpha = game?.fx?.alpha;
    if (pos && (add?.spawn || alpha?.spawn)) {
      const rate = rainAmt * 42 + snowAmt * 26 + mistAmt * 8 + (this.activeEvent ? 18 : 0);
      this._fxAcc = Math.min(8, this._fxAcc + dt * rate);
      let budget = 8;
      while (this._fxAcc >= 1 && budget-- > 0) {
        this._fxAcc -= 1;
        const rx = pos.x + (owRnd() - 0.5) * 28;
        const rz = pos.z + (owRnd() - 0.5) * 24;
        if (this.activeEvent && owRnd() < 0.35 && add?.spawn) {
          add.spawn({
            x: rx, y: 0.4 + owRnd() * 5.2, z: rz,
            vx: (owRnd() - 0.5) * 0.8, vy: 1.4 + owRnd() * 1.4, vz: (owRnd() - 0.5) * 0.8,
            life: 0.85, size: 0.34, sizeEnd: 0.08,
            glyph: this.activeEvent.glyph,
            color: this.activeEvent.color,
            colorEnd: [0.15, 0.12, 0.16],
            alpha: 0.85,
            alphaEnd: 0,
          });
        } else if (rainAmt > 0.1 && owRnd() < rainAmt && alpha?.spawn) {
          alpha.spawn({
            x: rx, y: 7.5 + owRnd() * 2.5, z: rz,
            vx: -0.9, vy: -10.5, vz: 0.4,
            life: 0.65, size: 0.28, sizeEnd: 0.22,
            glyph: owRnd() < 0.5 ? "'" : ',',
            color: [0.46, 0.56, 0.72],
            colorEnd: [0.35, 0.44, 0.58],
            alpha: 0.38,
            alphaEnd: 0.08,
          });
        } else if (snowAmt > 0.1 && alpha?.spawn) {
          alpha.spawn({
            x: rx, y: 6.5 + owRnd() * 2.5, z: rz,
            vx: (owRnd() - 0.5) * 0.7, vy: -1.6, vz: (owRnd() - 0.5) * 0.7,
            life: 2.2, size: 0.28, sizeEnd: 0.16,
            glyph: owRnd() < 0.5 ? '*' : '.',
            color: [0.78, 0.84, 0.94],
            colorEnd: [0.52, 0.58, 0.68],
            alpha: 0.42,
            alphaEnd: 0,
          });
        }
      }
    }

    return this.sky;
  }
}
