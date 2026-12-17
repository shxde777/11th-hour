// Blade Stances — Tactical Combat Attitude Switcher (`src/entities/player/bladeStances.js`).
// Three switchable stances: Still Ash (balanced deflect), Pale Moon (speed, counter & spirit),
// Crimson Rift (heavy posture & cleave power). Active inside Open World & Testing Sandbox only;
// Boss Rush (11 LEVELS) stays at neutral Still Ash (1.0x/0) to preserve ranked balance invariants.

export const BLADE_STANCES = Object.freeze([
  Object.freeze({
    id: 'still_ash',
    short: 'ASH',
    name: 'Still Ash',
    color: '#d8b86a',
    sigil: '◈',
    desc: 'Balanced footing · Standard deflect window and Guard balance.',
    mods: Object.freeze({}),
  }),
  Object.freeze({
    id: 'pale_moon',
    short: 'MOON',
    name: 'Pale Moon',
    color: '#6ec4ff',
    sigil: '☽',
    desc: '+14% Parry Window · +0.20s Counter-Cut · +18% Spirit Gain · -8% Heavy Poise.',
    mods: Object.freeze({
      parryWindowMult: 1.14,
      counterWindowAdd: 0.20,
      counterDmgBonus: 0.12,
      spiritMult: 1.18,
      heavyMult: 0.94,
    }),
  }),
  Object.freeze({
    id: 'crimson_rift',
    short: 'RIFT',
    name: 'Crimson Rift',
    color: '#ff5244',
    sigil: '⚔',
    desc: '+18% Heavy & Posture DMG · +4 Poise Resist · +12% Guard Cost · -6% Parry Window.',
    mods: Object.freeze({
      heavyMult: 1.18,
      poiseDmgMult: 1.18,
      poiseResistBonus: 4,
      guardCostDelta: 0.12,
      parryWindowMult: 0.94,
    }),
  }),
]);

export const STANCE_BY_ID = Object.freeze(Object.fromEntries(BLADE_STANCES.map((s) => [s.id, s])));

export class BladeStanceController {
  constructor(player) {
    this.player = player;
    this.index = 0;
    this.id = BLADE_STANCES[0].id;
    this.cooldown = 0;
    this._pulseT = 0;
  }

  get current() {
    return BLADE_STANCES[this.index] ?? BLADE_STANCES[0];
  }

  isAllowedInWorld() {
    const g = this.player?.game;
    if (!g) return false;
    return Boolean((g.level?.isOpenWorld || g.level?.isTesting) && !g.rush?.active);
  }

  /** Switch to a stance id or index (silent no-op outside Open World / Testing Sandbox). */
  set(idOrIdx) {
    if (!this.isAllowedInWorld()) {
      this.index = 0;
      this.id = BLADE_STANCES[0].id;
      return this.current;
    }
    let idx = -1;
    if (typeof idOrIdx === 'number' && Number.isFinite(idOrIdx)) {
      idx = ((Math.round(idOrIdx) % BLADE_STANCES.length) + BLADE_STANCES.length) % BLADE_STANCES.length;
    } else if (typeof idOrIdx === 'string') {
      idx = BLADE_STANCES.findIndex((s) => s.id === idOrIdx);
    }
    if (idx < 0 || idx === this.index) return this.current;
    this.index = idx;
    this.id = BLADE_STANCES[idx].id;
    this.cooldown = 0.25;
    this._pulseT = 0.45;
    const cur = this.current;
    this.player?.syncBuildModifiers?.();
    const emit = this.player?._emit ?? this.player?.emit;
    emit?.call(this.player, 'player:stanceChange', { id: cur.id, name: cur.name, short: cur.short, color: cur.color });
    return cur;
  }

  cycle(dir = 1) {
    if (!this.isAllowedInWorld() || this.cooldown > 0) return this.current;
    return this.set(this.index + (dir >= 0 ? 1 : -1));
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this._pulseT > 0) this._pulseT = Math.max(0, this._pulseT - dt);
  }

  mods() {
    return this.isAllowedInWorld() ? this.current.mods : BLADE_STANCES[0].mods;
  }
}
