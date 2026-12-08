import * as THREE from 'three';

/**
 * Dynamic Shifting Lighting & Atmosphere Controller (`src/render/lightingPresets.js`).
 * Drives smooth transitions across moonlight, ambient light, fog density/tint, and sun/moon
 * direction in Testing Sandbox & visual previews without altering campaign arenas.
 */

export const LIGHTING_PRESETS = Object.freeze({
  default: Object.freeze({
    id: 'default',
    label: 'Moonlit Standard',
    moonDir: [0.06, 0.76, -0.65],
    moonColor: [0.42, 0.46, 0.58],
    ambient: [0.22, 0.24, 0.32],
    fogColor: [0.04, 0.05, 0.08],
    fogNear: 38,
    fogFar: 175,
  }),
  warm_amber: Object.freeze({
    id: 'warm_amber',
    label: 'Warm Amber Lantern',
    moonDir: [0.48, 0.52, -0.71],
    moonColor: [0.92, 0.58, 0.28],
    ambient: [0.34, 0.22, 0.16],
    fogColor: [0.12, 0.07, 0.04],
    fogNear: 34,
    fogFar: 165,
  }),
  cool_blue: Object.freeze({
    id: 'cool_blue',
    label: 'Cool Azure Moonlight',
    moonDir: [-0.28, 0.78, -0.56],
    moonColor: [0.34, 0.58, 0.96],
    ambient: [0.16, 0.24, 0.42],
    fogColor: [0.03, 0.06, 0.12],
    fogNear: 36,
    fogFar: 170,
  }),
  neutral_silver: Object.freeze({
    id: 'neutral_silver',
    label: 'Neutral Silver Contrast',
    moonDir: [0.14, 0.84, -0.52],
    moonColor: [0.68, 0.70, 0.74],
    ambient: [0.30, 0.31, 0.34],
    fogColor: [0.06, 0.065, 0.075],
    fogNear: 44,
    fogFar: 195,
  }),
  crimson_dusk: Object.freeze({
    id: 'crimson_dusk',
    label: 'Crimson Eclipse Dusk',
    moonDir: [0.32, 0.46, -0.82],
    moonColor: [0.96, 0.28, 0.24],
    ambient: [0.32, 0.14, 0.16],
    fogColor: [0.13, 0.04, 0.05],
    fogNear: 30,
    fogFar: 150,
  }),
  foggy_dawn: Object.freeze({
    id: 'foggy_dawn',
    label: 'Misty Morning Veil',
    moonDir: [-0.36, 0.58, -0.72],
    moonColor: [0.62, 0.66, 0.72],
    ambient: [0.36, 0.38, 0.42],
    fogColor: [0.14, 0.15, 0.18],
    fogNear: 18,
    fogFar: 98,
  }),
});

export const LIGHTING_PRESET_IDS = Object.freeze([...Object.keys(LIGHTING_PRESETS), 'shifting']);

const SHIFT_RING = ['cool_blue', 'foggy_dawn', 'warm_amber', 'crimson_dusk', 'neutral_silver'];
const lerp = (a, b, k) => a + (b - a) * k;

export class DynamicLightingController {
  constructor() {
    this.mode = 'default';
    this.t = 0;
    this.active = false;
    this._dir = new THREE.Vector3(0.06, 0.76, -0.65).normalize();
    this._cur = {
      moonDir: [...LIGHTING_PRESETS.default.moonDir],
      moonColor: [...LIGHTING_PRESETS.default.moonColor],
      ambient: [...LIGHTING_PRESETS.default.ambient],
      fogColor: [...LIGHTING_PRESETS.default.fogColor],
      fogNear: LIGHTING_PRESETS.default.fogNear,
      fogFar: LIGHTING_PRESETS.default.fogFar,
    };
  }

  setMode(mode = 'default', instant = false) {
    const id = LIGHTING_PRESET_IDS.includes(mode) ? mode : 'default';
    this.mode = id;
    this.active = id !== 'default' || !instant;
    if (instant && LIGHTING_PRESETS[id]) {
      const p = LIGHTING_PRESETS[id];
      this._cur.moonDir = [...p.moonDir];
      this._cur.moonColor = [...p.moonColor];
      this._cur.ambient = [...p.ambient];
      this._cur.fogColor = [...p.fogColor];
      this._cur.fogNear = p.fogNear;
      this._cur.fogFar = p.fogFar;
    }
    return this.mode;
  }

  update(dt, game) {
    if (!this.active || !(dt > 0)) return;
    const U = game?.U;
    if (!U?.uMoonColor?.value) return;

    this.t += dt;
    let target = LIGHTING_PRESETS[this.mode];
    if (this.mode === 'shifting') {
      const cycle = (this.t * 0.085) % SHIFT_RING.length;
      const i0 = Math.floor(cycle) % SHIFT_RING.length;
      const i1 = (i0 + 1) % SHIFT_RING.length;
      const u = cycle - Math.floor(cycle);
      const s = u * u * (3 - 2 * u);
      const p0 = LIGHTING_PRESETS[SHIFT_RING[i0]];
      const p1 = LIGHTING_PRESETS[SHIFT_RING[i1]];
      target = {
        moonDir: [lerp(p0.moonDir[0], p1.moonDir[0], s), lerp(p0.moonDir[1], p1.moonDir[1], s), lerp(p0.moonDir[2], p1.moonDir[2], s)],
        moonColor: [lerp(p0.moonColor[0], p1.moonColor[0], s), lerp(p0.moonColor[1], p1.moonColor[1], s), lerp(p0.moonColor[2], p1.moonColor[2], s)],
        ambient: [lerp(p0.ambient[0], p1.ambient[0], s), lerp(p0.ambient[1], p1.ambient[1], s), lerp(p0.ambient[2], p1.ambient[2], s)],
        fogColor: [lerp(p0.fogColor[0], p1.fogColor[0], s), lerp(p0.fogColor[1], p1.fogColor[1], s), lerp(p0.fogColor[2], p1.fogColor[2], s)],
        fogNear: lerp(p0.fogNear, p1.fogNear, s),
        fogFar: lerp(p0.fogFar, p1.fogFar, s),
      };
    } else if (!target) {
      return;
    }

    const k = 1 - Math.exp(-dt * 2.4);
    for (let i = 0; i < 3; i++) {
      this._cur.moonDir[i] = lerp(this._cur.moonDir[i], target.moonDir[i], k);
      this._cur.moonColor[i] = lerp(this._cur.moonColor[i], target.moonColor[i], k);
      this._cur.ambient[i] = lerp(this._cur.ambient[i], target.ambient[i], k);
      this._cur.fogColor[i] = lerp(this._cur.fogColor[i], target.fogColor[i], k);
    }
    this._cur.fogNear = lerp(this._cur.fogNear, target.fogNear, k);
    this._cur.fogFar = lerp(this._cur.fogFar, target.fogFar, k);

    this._dir.set(this._cur.moonDir[0], this._cur.moonDir[1], this._cur.moonDir[2]).normalize();
    U.uMoonDir?.value?.copy?.(this._dir);
    U.uMoonColor?.value?.setRGB?.(this._cur.moonColor[0], this._cur.moonColor[1], this._cur.moonColor[2]);
    U.uAmbient?.value?.setRGB?.(this._cur.ambient[0], this._cur.ambient[1], this._cur.ambient[2]);
    U.uFogColor?.value?.setRGB?.(this._cur.fogColor[0], this._cur.fogColor[1], this._cur.fogColor[2]);
    if (U.uFogNear) U.uFogNear.value = this._cur.fogNear;
    if (U.uFogFar) U.uFogFar.value = this._cur.fogFar;

    if (this.mode === 'default') {
      const done = Math.abs(this._cur.moonColor[0] - LIGHTING_PRESETS.default.moonColor[0]) < 0.004;
      if (done) this.active = false;
    }
  }
}
