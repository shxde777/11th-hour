import { GlyphParticles } from '../../render/particles.js';

// Phase 3 Elemental Weapon Enchantments & Armor Aura FX (`Cinema Grove` ?level=cinema only).
// Uses a private deterministic PRNG stream and remains completely dormant on campaign worlds.

let cseed = 0x91e47b3d;
const crnd = () => (cseed = (Math.imul(cseed, 1664525) + 1013904223) >>> 0) / 4294967296;
const crange = (a, b) => a + crnd() * (b - a);

export const ENCHANT_IDS = Object.freeze(['auto', 'fire', 'shadow', 'frost', 'emerald', 'gold', 'none']);

export const ENCHANT_DEFS = Object.freeze({
  none: Object.freeze({
    id: 'none', label: 'UNENCHANTED',
    runeColor: [0, 0, 0], strength: 0, glyph: '+*:',
    flamePal: null,
    lightColor: [0, 0, 0], lightIntensity: 0,
  }),
  fire: Object.freeze({
    id: 'fire', label: 'MOONLACE FIRE',
    runeColor: [1.55, 0.56, 0.14], strength: 1.0, glyph: '^*.+',
    flamePal: Object.freeze({ cool: [1.15, 0.28, 0.04], body: [1.85, 0.72, 0.12], hot: [2.35, 1.35, 0.48], alpha: [0.62, 0.92] }),
    lightColor: [1.0, 0.46, 0.14], lightIntensity: 0.95,
  }),
  shadow: Object.freeze({
    id: 'shadow', label: 'ABYSSAL MONARCH',
    runeColor: [0.96, 0.28, 1.75], strength: 1.0, glyph: '*+^~',
    flamePal: Object.freeze({ cool: [0.46, 0.10, 0.92], body: [0.88, 0.34, 1.75], hot: [1.35, 0.72, 2.35], alpha: [0.62, 0.92] }),
    lightColor: [0.68, 0.28, 1.0], lightIntensity: 1.0,
  }),
  frost: Object.freeze({
    id: 'frost', label: 'ASTRAL FROST',
    runeColor: [0.34, 0.96, 1.78], strength: 1.0, glyph: '*+:.',
    flamePal: Object.freeze({ cool: [0.16, 0.52, 1.25], body: [0.38, 1.15, 2.05], hot: [0.95, 1.68, 2.45], alpha: [0.60, 0.90] }),
    lightColor: [0.32, 0.78, 1.0], lightIntensity: 0.92,
  }),
  emerald: Object.freeze({
    id: 'emerald', label: 'EMERALD GALE',
    runeColor: [0.28, 1.48, 0.68], strength: 1.0, glyph: '~*+^',
    flamePal: Object.freeze({ cool: [0.14, 0.58, 0.26], body: [0.36, 1.35, 0.62], hot: [0.85, 1.95, 1.12], alpha: [0.60, 0.90] }),
    lightColor: [0.28, 0.95, 0.48], lightIntensity: 0.88,
  }),
  gold: Object.freeze({
    id: 'gold', label: 'SOLAR RADIANCE',
    runeColor: [1.42, 1.08, 0.36], strength: 1.0, glyph: '+*^o',
    flamePal: Object.freeze({ cool: [0.85, 0.56, 0.12], body: [1.55, 1.18, 0.38], hot: [2.15, 1.78, 0.82], alpha: [0.62, 0.90] }),
    lightColor: [1.0, 0.78, 0.28], lightIntensity: 0.92,
  }),
});

/** Resolve `'auto'` enchantment cleanly from equipped weapon / armor look. */
export function resolveWeaponEnchant(enchantId = 'auto', lookId = 'shroud', weaponId = 'wanderer.sword') {
  const raw = String(enchantId || 'auto').toLowerCase();
  if (raw !== 'auto' && ENCHANT_DEFS[raw]) return ENCHANT_DEFS[raw];
  const wid = String(weaponId || '').toLowerCase();
  const lid = String(lookId || '').toLowerCase();
  if (wid.includes('purple') || wid.includes('scythe') || /\bnight|midnight|nightstalker|nightblade/.test(wid) || wid.includes('death') || wid.includes('black') || wid.includes('eclipse') || wid.includes('maliketh') || wid.includes('godskin') || wid.includes('abyss') || wid.includes('void') || lid === 'monarch' || lid.includes('abyss') || /\bnight|midnight|nightstalker/.test(lid) || lid.includes('wraith') || lid.includes('reaper') || lid.includes('maliketh')) return ENCHANT_DEFS.shadow;
  if (wid.includes('glaive') || wid.includes('rot') || wid.includes('poison') || wid.includes('pest') || wid.includes('viper') || wid.includes('verdigris') || wid.includes('emerald') || wid.includes('serpent') || lid === 'ranger' || lid.includes('rot') || lid.includes('druid') || lid.includes('warden') || lid.includes('verdigris')) return ENCHANT_DEFS.emerald;
  if (wid.includes('blood') || wid.includes('flame') || wid.includes('fire') || wid.includes('lava') || wid.includes('magma') || wid.includes('giant') || wid.includes('blasphemous') || wid.includes('mohg') || wid.includes('rivers') || wid.includes('eleonora') || wid.includes('frenzy') || lid === 'lion-knight' || lid === 'samurai' || lid === 'ronin' || lid === 'crimson-assassin' || lid.includes('flame') || lid.includes('blood') || lid.includes('ash') || lid.includes('oni') || lid.includes('shogun')) return ENCHANT_DEFS.fire;
  if (wid.includes('seal') || wid.includes('gold') || wid.includes('holy') || wid.includes('sacred') || wid.includes('halo') || wid.includes('cipher') || wid.includes('erd') || wid.includes('radagon') || wid.includes('order') || lid === 'confessor' || lid === 'crucible' || lid.includes('seraph') || lid.includes('valkyrie') || lid.includes('paladin') || lid.includes('gold') || lid.includes('sun') || lid.includes('divine')) return ENCHANT_DEFS.gold;
  if (wid.includes('staff') || wid.includes('bow') || wid.includes('wand') || wid.includes('crescent') || wid.includes('glint') || wid.includes('azur') || wid.includes('lusat') || wid.includes('carian') || wid.includes('moon') || wid.includes('star') || wid.includes('crystal') || wid.includes('comet') || wid.includes('axe') || lid.includes('arcanist') || lid === 'mage' || lid === 'beastcrest' || lid === 'carian' || lid.includes('mystic') || lid.includes('astral') || lid.includes('lunar') || lid.includes('frost')) return ENCHANT_DEFS.frost;
  return ENCHANT_DEFS.frost;
}

export class CinemaEnchantFx {
  constructor(player) {
    this.player = player;
    this.game = player?.game ?? null;
    this.sys = null;
    this.light = null;
    this.acc = 0;
    this.auraAcc = 0;
  }

  active() {
    const g = this.game;
    return !!(g && (g.level?.isCinemaWorld || (g.U?.uCinemaHero?.value ?? 0) > 0.5));
  }

  currentDef() {
    if (!this.active()) return ENCHANT_DEFS.none;
    const g = this.game;
    const eid = g?.weaponEnchant ?? 'auto';
    const lid = this.player?.look ?? g?.heroLook ?? 'shroud';
    const wid = this.player?.rig?.loadout?.weapon ?? g?.heroLoadout?.weapon ?? 'wanderer.sword';
    return resolveWeaponEnchant(eid, lid, wid);
  }

  _ensureSys() {
    if (this.sys || !this.game?.pipeline?.registerParticles) return this.sys;
    this.sys = new GlyphParticles(this.game.U, { max: 140, additive: true });
    this.game.pipeline.registerParticles(this.sys);
    return this.sys;
  }

  _clearSys() {
    if (!this.sys) return;
    this.sys.count = 0;
    if (this.sys.geometry) this.sys.geometry.instanceCount = 0;
    if (this.sys.mesh) this.sys.mesh.visible = false;
  }

  _clearLight() {
    if (this.light) {
      this.light.intensity = 0;
      this.light.radius = 0.01;
    }
  }

  reset() {
    this.acc = 0;
    this.auraAcc = 0;
    this._clearSys();
    this._clearLight();
  }

  update(dt) {
    const g = this.game;
    const P = this.player;
    const U = g?.U;
    if (!g || !P) return;

    if (!this.active() || !P.alive || P.state === 'dead' || P.object3d?.visible === false) {
      if (U?.uHeroEnchant) U.uHeroEnchant.value.set(0, 0, 0, 0);
      this._clearSys();
      this._clearLight();
      return;
    }

    const def = this.currentDef();
    if (U?.uHeroEnchant) {
      const pulse = def.strength > 0 ? (0.85 + 0.15 * Math.sin((g.time ?? 0) * 3.6)) * def.strength : 0;
      U.uHeroEnchant.value.set(def.runeColor[0], def.runeColor[1], def.runeColor[2], pulse);
    }

    const fdt = Math.max(Number.isFinite(g?.fxDt) ? g.fxDt : 0, Number.isFinite(dt) ? dt : 0);
    if (!(fdt > 0)) return;
    const sys = this._ensureSys();
    const armed = !!P.rig?.loadout?.weapon;
    const stowed = (P.anim?.stow ?? 0) > 0.72;
    const e = P.rig?.sword?.matrixWorld?.elements;

    // 1. Floating rune & elemental ember particles along enchanted weapon spine
    if (sys && armed && !stowed && e && def.strength > 0) {
      const tipL = P.rig?.weaponDims?.drawnTip ?? 1.35;
      const z0 = 0.22;
      const z1 = Math.max(0.65, tipL - 0.04);
      const flare = 1 + (P.bladeFlare ?? 0) * 1.4;
      this.acc = Math.min(8, this.acc + fdt * 14 * def.strength * flare);
      while (this.acc >= 1) {
        this.acc -= 1;
        const u = crnd();
        const zz = z0 + (z1 - z0) * u;
        const off = crange(-0.045, 0.045);
        const px = e[0] * off + e[8] * zz + e[12];
        const py = e[1] * off + e[9] * zz + e[13];
        const pz = e[2] * off + e[10] * zz + e[14];
        if (!Number.isFinite(px + py + pz)) continue;
        sys.spawn({
          x: px,
          y: py + 0.03,
          z: pz,
          vx: crange(-0.18, 0.18),
          vy: crange(0.28, 0.72),
          vz: crange(-0.18, 0.18),
          life: crange(0.32, 0.62),
          size: crange(0.085, 0.135),
          sizeEnd: 0.03,
          glyph: def.glyph,
          color: def.runeColor,
          colorEnd: [def.runeColor[0] * 0.25, def.runeColor[1] * 0.25, def.runeColor[2] * 0.25],
          alpha: 0.85,
          alphaEnd: 0,
          drag: 1.4,
        });
      }

      // Dynamic blade point light reflecting softly onto wet flagstones, grass & Moonlit Lake
      if (g.lights?.add) {
        const mz = (z0 + z1) * 0.55;
        const lx = e[8] * mz + e[12];
        const ly = Math.max(0.35, e[9] * mz + e[13]);
        const lz = e[10] * mz + e[14];
        if (!this.light) {
          this.light = g.lights.add({ x: lx, y: ly, z: lz, color: def.lightColor, intensity: def.lightIntensity, radius: 4.8, flicker: 0.10 });
        }
        if (this.light) {
          this.light.x = lx;
          this.light.y = ly;
          this.light.z = lz;
          this.light.color = def.lightColor;
          this.light.intensity = def.lightIntensity * flare;
          this.light.radius = 4.8;
        }
      }
    } else {
      this._clearLight();
    }

    // 2. Shadow Monarch shoulder flame plumes & Arcanist arcane motes in Cinema Grove
    const lid = P.look ?? '';
    const isArcanist = lid.includes('arcanist') || lid === 'mage';
    if (sys && (lid === 'monarch' || isArcanist) && def.strength > 0) {
      const auraCol = lid === 'monarch' ? ENCHANT_DEFS.shadow.runeColor : ENCHANT_DEFS.frost.runeColor;
      this.auraAcc = Math.min(4, this.auraAcc + fdt * 9);
      while (this.auraAcc >= 1) {
        this.auraAcc -= 1;
        const side = crnd() < 0.5 ? -1 : 1;
        const ang = (P.yaw ?? 0) + side * Math.PI * 0.5;
        const sx = P.position.x + Math.sin(ang) * 0.34 + crange(-0.08, 0.08);
        const sz = P.position.z + Math.cos(ang) * 0.34 + crange(-0.08, 0.08);
        const sy = P.position.y + 1.56 + crange(-0.05, 0.12);
        sys.spawn({
          x: sx,
          y: sy,
          z: sz,
          vx: crange(-0.12, 0.12),
          vy: crange(0.42, 0.88),
          vz: crange(-0.12, 0.12),
          life: crange(0.36, 0.68),
          size: crange(0.09, 0.14),
          sizeEnd: 0.03,
          glyph: lid === 'monarch' ? '^~*' : '*+.',
          color: auraCol,
          colorEnd: [auraCol[0] * 0.2, auraCol[1] * 0.2, auraCol[2] * 0.2],
          alpha: 0.78,
          alphaEnd: 0,
          drag: 1.6,
        });
      }
    }
    sys?.update(fdt, g.time);
  }
}
