import * as THREE from 'three';

// Interactive 3D hero viewport controller for the Craft Armory modal.
// Drives `game.viewOverride` (zero per-frame allocations) so the live Three.js + ASCII pipeline
// frames and centers the Wanderer inside the transparent stage element while supporting orbit
// (LMB/RMB drag), zoom (mouse wheel / pinch), and pan (middle drag / Shift+drag).

const DEG = Math.PI / 180;
const DEFAULTS = Object.freeze({ yaw: 24, pitch: 10, dist: 4.75, panX: -0.08, panY: 0.96, spin: false });
const PITCH_MIN = -18;
const PITCH_MAX = 52;
const DIST_MIN = 1.05;
const DIST_MAX = 5.4;
const PAN_X_MAX = 0.75;
const PAN_Y_MIN = 0.25;
const PAN_Y_MAX = 1.7;
const SPIN_DEG_S = 26;
const AIM_DIST = 6;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export class ArmoryPreview {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.stageEl = null;
    this.yaw = DEFAULTS.yaw;
    this.pitch = DEFAULTS.pitch;
    this.dist = DEFAULTS.dist;
    this.panX = DEFAULTS.panX;
    this.panY = DEFAULTS.panY;
    this.spin = DEFAULTS.spin;
    this._ov = {
      pos: new THREE.Vector3(),
      target: new THREE.Vector3(),
      focus: new THREE.Vector3(),
    };
    this._aimYaw = null;
    this._restoreWorld = false;
    this._boss = null;
    this._restoreBoss = null;
    this._drag = null;
    this._pointers = new Map();
    this._attachedEls = new WeakSet();
    this._pinchDist = 0;
  }

  /** Bind orbit, zoom, and pan pointer handlers to the transparent Armory 3D viewport element. */
  attach(stageEl) {
    if (!stageEl) return;
    this.stageEl = stageEl;
    if (this._attachedEls.has(stageEl) || typeof stageEl.addEventListener !== 'function') return;
    this._attachedEls.add(stageEl);

    stageEl.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    stageEl.addEventListener(
      'wheel',
      (e) => {
        if (!this.active) return;
        e.preventDefault();
        e.stopPropagation();
        const dir = Math.sign(fin(e.deltaY, 0));
        if (dir !== 0) this.dist = clamp(this.dist * (dir > 0 ? 1.1 : 0.91), DIST_MIN, DIST_MAX);
      },
      { passive: false },
    );

    stageEl.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      if (e.target !== stageEl && e.target.closest?.('button')) return;
      e.stopPropagation();
      stageEl.setPointerCapture?.(e.pointerId);
      this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: e.button ?? 0 });
      if (this._pointers.size === 2) {
        const pts = [...this._pointers.values()];
        this._pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this._drag = null;
      } else if (this._pointers.size === 1) {
        const pan = e.button === 1 || !!e.shiftKey;
        this._drag = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: pan ? 'pan' : 'orbit' };
        if (e.button === 1) e.preventDefault();
      }
    });

    const onMove = (e) => {
      if (!this.active || !this._pointers.has(e.pointerId)) return;
      e.stopPropagation();
      if (this._pointers.size === 2) {
        this._pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, btn: this._pointers.get(e.pointerId)?.btn ?? 0 });
        const pts = [...this._pointers.values()];
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this._pinchDist > 4 && d > 4) {
          this.dist = clamp(this.dist * (this._pinchDist / d), DIST_MIN, DIST_MAX);
        }
        this._pinchDist = d;
        return;
      }
      if (!this._drag || this._drag.id !== e.pointerId) return;
      const dx = e.clientX - this._drag.x;
      const dy = e.clientY - this._drag.y;
      this._drag.x = e.clientX;
      this._drag.y = e.clientY;
      if (this._drag.mode === 'pan') {
        this.panX = clamp(this.panX - dx * 0.0032, -PAN_X_MAX, PAN_X_MAX);
        this.panY = clamp(this.panY + dy * 0.0032, PAN_Y_MIN, PAN_Y_MAX);
      } else {
        this.yaw = (this.yaw - dx * 0.55) % 360;
        this.pitch = clamp(this.pitch + dy * 0.42, PITCH_MIN, PITCH_MAX);
      }
    };

    const onUp = (e) => {
      this._pointers.delete(e.pointerId);
      if (this._drag?.id === e.pointerId) this._drag = null;
      if (this._pointers.size < 2) this._pinchDist = 0;
      stageEl.releasePointerCapture?.(e.pointerId);
    };

    stageEl.addEventListener('pointermove', onMove);
    stageEl.addEventListener('pointerup', onUp);
    stageEl.addEventListener('pointercancel', onUp);
  }

  /** Activate or exit the isolated 3D preview mode cleanly. */
  setActive(on, stageEl = null) {
    const next = !!on;
    if (stageEl) this.attach(stageEl);
    if (next === this.active) return this.active;
    const g = this.game;
    this.active = next;
    this._drag = null;
    this._pointers.clear();
    if (next) {
      const py = g?.player?.yaw;
      if (Number.isFinite(py)) this._aimYaw = py;
      if (g?.world?.debug && g.world.debug.visible !== false && typeof g.world.debug.setVisible === 'function') {
        g.world.debug.setVisible(false);
        this._restoreWorld = true;
      }
      const bossObj = g?.dragon?.object3d ?? null;
      if (bossObj) {
        this._boss = bossObj;
        this._restoreBoss = bossObj.visible;
        bossObj.visible = false;
      }
      if (g?.U?.uArmoryStudio) g.U.uArmoryStudio.value = 1;
      g?.pipeline?.setArmoryMode?.(true);
      this.frame();
      if (g && !g.lab?.mv?.active) g.viewOverride = this._ov;
    } else {
      if (g && !g.lab?.mv?.active && g.viewOverride === this._ov) g.viewOverride = null;
      if (g?.U?.uArmoryStudio) g.U.uArmoryStudio.value = 0;
      g?.pipeline?.setArmoryMode?.(false);
      if (this._restoreWorld) {
        g?.world?.debug?.setVisible?.(true);
        this._restoreWorld = false;
      }
      if (this._boss) {
        this._boss.visible = this._restoreBoss ?? true;
        this._boss = null;
        this._restoreBoss = null;
      }
      this._aimYaw = null;
    }
    return this.active;
  }

  /** Jump camera to a named preset ('front' | 'threeQuarter' | 'back' | 'reset') or toggle spin. */
  setPreset(mode) {
    if (mode === 'spin') {
      this.spin = !this.spin;
      return this.spin;
    }
    if (mode === 'front') {
      this.yaw = 0;
      this.pitch = 10;
      this.spin = false;
    } else if (mode === 'threeQuarter') {
      this.yaw = 24;
      this.pitch = 10;
    } else if (mode === 'back') {
      this.yaw = 180;
      this.pitch = 12;
      this.spin = false;
    } else {
      this.yaw = DEFAULTS.yaw;
      this.pitch = DEFAULTS.pitch;
      this.dist = DEFAULTS.dist;
      this.panX = DEFAULTS.panX;
      this.panY = DEFAULTS.panY;
      this.spin = DEFAULTS.spin;
    }
    this.frame();
    return mode;
  }

  /** Keep hero aim pinned ahead while orbiting so his torso never chases UI cursor motion. */
  pinAim() {
    if (!this.active) return;
    const p = this.game?.player?.position;
    const mg = this.game?.mouseGround;
    const y = this._aimYaw;
    if (!p || !mg || typeof mg.set !== 'function' || !Number.isFinite(y + p.x + p.z)) return;
    mg.set(p.x + Math.sin(y) * AIM_DIST, 0, p.z + Math.cos(y) * AIM_DIST);
  }

  /** Compute zero-allocation camera placement centered within the Armory viewport box. */
  frame() {
    const g = this.game;
    if (!this.active || !g || g.lab?.mv?.active) return;
    const p = g.player?.position;
    if (!p || !Number.isFinite(p.x + p.y + p.z)) return;
    if (this.spin) this.yaw = (this.yaw + SPIN_DEG_S * clamp(fin(g.realDt, 0), 0, 0.1)) % 360;

    const ref = Number.isFinite(g.player?.yaw) ? g.player.yaw : Math.PI;
    const h = ref + this.yaw * DEG;
    const pr = this.pitch * DEG;
    const cp = Math.cos(pr), sp = Math.sin(pr);
    const sh = Math.sin(h), ch = Math.cos(h);
    const dx = cp * sh, dz = cp * ch;
    const rx = ch, rz = -sh;
    const ux = -sp * sh, uy = cp, uz = -sp * ch;

    let ndcX = -0.22;
    let ndcY = -0.04;
    let scaleFit = 1;
    const vw = fin(globalThis.innerWidth, 1280) || 1280;
    const vh = fin(globalThis.innerHeight, 720) || 720;
    const cam = g.camera;
    const fov = fin(cam?.fov, 32);
    const aspect = fin(cam?.aspect, vw / vh) || 16 / 9;
    const rect = this.stageEl?.getBoundingClientRect?.();
    if (rect && rect.width > 20 && rect.height > 20) {
      ndcX = ((rect.left + rect.width * 0.5) / vw) * 2 - 1;
      ndcY = 1 - ((rect.top + rect.height * 0.5) / vh) * 2;
      const fovMatch = Math.tan((32 * Math.PI) / 360) / Math.max(0.05, Math.tan((fov * Math.PI) / 360));
      scaleFit = Math.max(0.85, (0.74 * vh) / Math.max(rect.height, 140)) * fovMatch;
    }

    const d = this.dist * scaleFit;
    const hHalf = d * Math.tan((fov * Math.PI) / 360);
    const wHalf = hHalf * aspect;
    const shiftRight = -ndcX * wHalf;
    const shiftUp = -ndcY * hHalf;

    const cx = p.x + this.panX * rx + shiftRight * rx + shiftUp * ux;
    const cy = p.y + this.panY + shiftUp * uy;
    const cz = p.z + this.panX * rz + shiftRight * rz + shiftUp * uz;

    this._ov.target.set(cx, cy, cz);
    this._ov.pos.set(cx + dx * d, cy + sp * d, cz + dz * d);
    this._ov.focus.set(p.x, p.y + 1.0, p.z);
    g.viewOverride = this._ov;
  }
}
