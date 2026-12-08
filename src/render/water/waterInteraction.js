import { gi } from '../glyphs.js';
import { TAU } from '../../core/math.js';

let wiSeed = 0x41e9a7c3;
const wrnd = () => (wiSeed = (Math.imul(wiSeed, 1664525) + 1013904223) >>> 0) / 4294967296;

/**
 * Water Interaction & Ripple Dispatch Bus (`src/render/water/waterInteraction.js`).
 * Bridges real player movement, Warhorse hoof contacts, jumps/landings, dodges,
 * waterfall impacts, stone drops, and weather rain directly into active `GpuRippleSimulation`
 * domains, analytical ripple slots (`U.uWaterRipples`), and ASCII splash particles.
 */
export class WaterInteractionBus {
  constructor(game) {
    this.game = game ?? null;
    this.bodies = [];
    this._slots = game?.U?.uWaterRipples?.value ?? null;
    this._slotHead = 0;
    this.stats = {
      hoofContacts: 0,
      playerSteps: 0,
      impacts: 0,
      rainDrops: 0,
      lastX: 0,
      lastZ: 0,
    };
  }

  /** Register an active water pool/basin so entities & waterfalls dispatch physical waves into it. */
  registerBody(body) {
    if (!body) return null;
    const idx = this.bodies.indexOf(body);
    if (idx < 0) this.bodies.push(body);
    return body;
  }

  unregisterBody(body) {
    const idx = this.bodies.indexOf(body);
    if (idx >= 0) this.bodies.splice(idx, 1);
  }

  clear() {
    this.bodies.length = 0;
  }

  /**
   * Test whether `(wx, wz)` sits inside any registered active water basin.
   * Returns `{ body, waterY, normR, edgeDist }` or `null`.
   */
  findBodyAt(wx, wz, margin = 1.0) {
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (!b || b.visible === false) continue;
      if (typeof b.containsPoint === 'function') {
        const hit = b.containsPoint(wx, wz, margin);
        if (hit) return { body: b, waterY: b.waterY ?? 0.05, ...hit };
      } else {
        const rx = Math.max(0.25, b.rx ?? b.radius ?? 5);
        const rz = Math.max(0.25, b.rz ?? b.radius ?? 5);
        const dx = (wx - (b.x ?? 0)) / rx;
        const dz = (wz - (b.z ?? 0)) / rz;
        const r = Math.hypot(dx, dz);
        if (r <= margin) return { body: b, waterY: b.waterY ?? 0.05, normR: r };
      }
    }
    return null;
  }

  /** Push an analytical wave ring into shared `uWaterRipples` slots for LOW preset / distant visibility. */
  _pushAnalyticalSlot(wx, wz, strength) {
    const slots = this._slots ?? this.game?.U?.uWaterRipples?.value;
    if (!slots || !slots.length) return;
    const t = this.game?.time ?? 0;
    const idx = this._slotHead % slots.length;
    this._slotHead++;
    slots[idx].set(wx, wz, t, Math.min(1.6, Math.max(0.1, strength)));
  }

  /**
   * Emit a localized physical wave impulse + optional ASCII droplet splash burst.
   */
  emitRipple(wx, wz, {
    strength = -0.18,
    radius = 0.52,
    foam = 0.14,
    vx = 0,
    vz = 0,
    splashCount = 0,
    splashVel = 1.15,
    analyticalWeight = 0.72,
    glyphs = 'o°.',
  } = {}) {
    const hit = this.findBodyAt(wx, wz, 1.05);
    if (!hit) return false;
    const b = hit.body;
    const wy = hit.waterY;

    // 1. Dispatch into bounded GPU ping-pong wave heightfield if active
    b.sim?.emitImpulse?.(wx, wz, strength, radius, foam, vx, vz);

    // 2. Also populate analytical slots for LOW preset & additive long-range ring definition
    this._pushAnalyticalSlot(wx, wz, analyticalWeight);

    // 3. Emit upward/outward ASCII glyph splash spray (`o O ° . · ~`)
    if (splashCount > 0 && b.splashSys?.spawn) {
      for (let i = 0; i < splashCount; i++) {
        const a = wrnd() * TAU;
        const spd = (0.35 + wrnd() * 0.85) * splashVel;
        const ch = glyphs[Math.floor(wrnd() * glyphs.length)] ?? 'o';
        b.splashSys.spawn({
          x: wx + (wrnd() - 0.5) * 0.28,
          y: wy + 0.06,
          z: wz + (wrnd() - 0.5) * 0.28,
          vx: Math.cos(a) * spd + vx * 0.22,
          vy: (0.85 + wrnd() * 0.95) * (0.7 + splashVel * 0.35),
          vz: Math.sin(a) * spd + vz * 0.22,
          life: 0.38 + wrnd() * 0.28,
          size: 0.14 + wrnd() * 0.10,
          sizeEnd: 0.06,
          glyph: gi(ch),
          color: [0.85, 0.96, 1.12],
          colorEnd: [0.28, 0.56, 0.78],
          alpha: 0.82,
          alphaEnd: 0,
          gravity: -7.8,
          drag: 1.6,
        });
      }
    }
    this.stats.lastX = wx;
    this.stats.lastZ = wz;
    return true;
  }

  /** Trigger player footstep / sprint / dodge / jump-landing water response. */
  emitPlayerStep(wx, wz, kind = 'walk', vx = 0, vz = 0) {
    const heavy = kind === 'land' || kind === 'dodge';
    const sprint = kind === 'sprint';
    const amp = Math.max(0.15, Math.min(2.5, this.rippleAmplitude ?? 1.0));
    const str = (heavy ? -0.34 : sprint ? -0.22 : -0.14) * amp;
    const rad = heavy ? 0.80 : sprint ? 0.56 : 0.42;
    const foam = (heavy ? 0.30 : sprint ? 0.16 : 0.08) * amp;
    const count = heavy ? 11 : sprint ? 5 : 3;
    const ok = this.emitRipple(wx, wz, {
      strength: str,
      radius: rad,
      foam,
      vx,
      vz,
      splashCount: count,
      splashVel: heavy ? 1.85 : sprint ? 1.35 : 0.90,
      analyticalWeight: (heavy ? 1.15 : sprint ? 0.85 : 0.62) * Math.min(1.5, amp),
      glyphs: heavy ? 'oO°.' : 'o°·',
    });
    if (ok) this.stats.playerSteps++;
    return ok;
  }

  /** Trigger realistic horse hoof strike + directional trailing V-wake inside water basin. */
  emitHoofContact(wx, wz, vx = 0, vz = 0, speed = 4, fast = false) {
    const k = Math.min(1.5, Math.max(0.55, speed / 7.5));
    const amp = Math.max(0.15, Math.min(2.5, this.rippleAmplitude ?? 1.0));
    const str = -(0.20 + 0.14 * k) * amp;
    const rad = fast ? 0.72 : 0.54;
    const ok = this.emitRipple(wx, wz, {
      strength: str,
      radius: rad,
      foam: (fast ? 0.32 : 0.20) * amp,
      vx,
      vz,
      splashCount: fast ? 10 : 6,
      splashVel: 1.0 + 0.68 * k,
      analyticalWeight: (fast ? 1.12 : 0.86) * Math.min(1.5, amp),
      glyphs: fast ? 'oO°·~' : 'o°.',
    });
    if (ok) this.stats.hoofContacts++;
    return ok;
  }

  /** Trigger horse double-jump launch or landing splash into water basin. */
  emitMountLanding(wx, wz, massScale = 1.0) {
    const amp = Math.max(0.15, Math.min(2.5, this.rippleAmplitude ?? 1.0));
    const ok = this.emitRipple(wx, wz, {
      strength: -0.34 * massScale * amp,
      radius: 0.88,
      foam: 0.42 * amp,
      splashCount: 16,
      splashVel: 2.2,
      analyticalWeight: 1.25 * Math.min(1.5, amp),
      glyphs: 'oO°.~',
    });
    if (ok) this.stats.impacts++;
    return ok;
  }

  /** Generic stone / spell / weapon slam / droplet impact on water surface. */
  emitImpact(wx, wz, strength = -0.26, radius = 0.68, splashCount = 8) {
    const ok = this.emitRipple(wx, wz, {
      strength,
      radius,
      foam: Math.min(0.45, Math.abs(strength) * 1.1),
      splashCount,
      splashVel: 1.5,
      analyticalWeight: Math.min(1.4, Math.abs(strength) * 3.5),
      glyphs: 'oO°.',
    });
    if (ok) this.stats.impacts++;
    return ok;
  }
}

export function ensureWaterBus(game) {
  if (!game) return null;
  if (!game.water) game.water = new WaterInteractionBus(game);
  return game.water;
}
