import * as THREE from 'three';
import { gis } from '../../render/glyphs.js';
import { inCinemaLake } from '../../world/cinemaWater.js';

// Phase 5 — Advanced Combat VFX (`Cinema Grove` ?level=cinema / uCinemaVfx only).
// Completely dormant on campaign levels (`hybrid_classic`).
// Provides pooled animated ground/shockwave ASCII rune seals sampling U.uGlyphAtlas,
// dynamic point-light environmental illumination, projectile tracking lights, grass & reed
// displacement gusts, Moonlit Lake water ripples + splash droplets, selective thermal ground
// scorching, localized post-process screen shockwaves, and elemental weapon trail particles.

let vfxSeed = 0x41c64e6d;
const vrnd = () => (vfxSeed = (Math.imul(vfxSeed, 1664525) + 1013904223) >>> 0) / 4294967296;
const vrange = (a, b) => a + vrnd() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const MAX_SEALS = 8;
const RUNE_GLYPHS = gis('O*+^@:ox');
const TRAIL_GLYPHS = "*+.:'";
const SPLASH_GLYPHS = "o·':~";
const SCORCH_KINDS = new Set(['fire', 'flame', 'blackflame', 'magma', 'dragonfire', 'slam', 'earthshatter', 'blood', 'fireball', 'catchFlame']);

/** Normalize HDR color safely under restrained bloom ceiling so runes remain readable. */
function calmHdr(col, maxPeak = 1.68) {
  const r = Number(col?.[0]) || 0.7;
  const g = Number(col?.[1]) || 1.25;
  const b = Number(col?.[2]) || 1.75;
  const peak = Math.max(r, g, b, 1e-4);
  if (peak <= maxPeak) return [r, g, b];
  const s = maxPeak / peak;
  return [r * s, g * s, b * s];
}

export class CinemaCombatVfx {
  constructor(player) {
    this.player = player;
    this.game = player?.game ?? null;
    this.seals = Array.from({ length: MAX_SEALS }, () => ({
      active: false,
      x: 0, y: 0.08, z: 0,
      radius: 1.4,
      startScale: 0.45,
      endScale: 1.08,
      age: 0,
      life: 0.65,
      rot: 0,
      spin: 1.35,
      innerSpin: -2.1,
      mode: 0, // 0 = casting seal, 1 = expanding shockwave rune ring
      col: [0.65, 1.25, 1.75],
      alpha: 0.92,
    }));
    this._sealCursor = 0;
    this.sealMesh = null;
    this.sealMat = null;
    this.uniforms = null;
    this._iPos = null;
    this._iState = null;
    this._iColor = null;
    this._chargeSealTimer = 0;
    this._trailAcc = 0;
  }

  active() {
    const g = this.game;
    if (!g) return false;
    const u = g.U?.uCinemaVfx;
    if (u && typeof u.value === 'number') return u.value > 0.5;
    return !!g.level?.isCinemaWorld;
  }

  _ensureSeals() {
    if (this.sealMesh || !this.game?.pipeline?.registerParticles) return this.sealMesh;
    const U = this.game.U;
    if (!U?.uGlyphAtlas) return null;

    const base = new THREE.PlaneGeometry(2, 2);
    base.rotateX(-Math.PI * 0.5);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('uv', base.attributes.uv);

    this._iPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SEALS * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this._iState = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SEALS * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this._iColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SEALS * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this._iPos);
    geo.setAttribute('iState', this._iState);
    geo.setAttribute('iColor', this._iColor);
    geo.instanceCount = 0;

    this.uniforms = {
      uGlyphAtlas: U.uGlyphAtlas,
      uDepth: { value: null },
      uRes: U.uResolution,
      uNear: { value: 1 },
      uFar: { value: 200 },
      uSoft: { value: 0.55 },
      uTime: U.uTime,
      uGlyphs: { value: RUNE_GLYPHS },
    };

    this.sealMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec4 iPos;   // x, y, z, radius
        attribute vec4 iState; // outerRot, innerRot, pulse, mode
        attribute vec4 iColor; // rgb, alpha
        varying vec2 vLocal;
        varying vec4 vState;
        varying vec4 vColor;
        varying float vViewZ;
        void main() {
          vec3 wp = vec3(iPos.x + position.x * iPos.w, iPos.y, iPos.z + position.z * iPos.w);
          vec4 mv = viewMatrix * vec4(wp, 1.0);
          vViewZ = -mv.z;
          gl_Position = projectionMatrix * mv;
          vLocal = position.xz;
          vState = iState;
          vColor = iColor;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlyphAtlas;
        uniform sampler2D uDepth;
        uniform vec2 uRes;
        uniform float uNear;
        uniform float uFar;
        uniform float uSoft;
        uniform float uGlyphs[8];
        varying vec2 vLocal;
        varying vec4 vState;
        varying vec4 vColor;
        varying float vViewZ;

        float linearDepth(float d) {
          float z = d * 2.0 - 1.0;
          return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
        }

        float sampleGlyph(float idx, vec2 uv) {
          vec2 cUv = clamp(uv, 0.04, 0.96);
          float col = mod(idx, 16.0);
          float row = floor(idx / 16.0);
          return texture2D(uGlyphAtlas, vec2((col + cUv.x) / 16.0, (7.0 - row + cUv.y) / 8.0)).a;
        }

        void main() {
          float r = length(vLocal);
          if (r > 0.99) discard;
          float ang = atan(vLocal.y, vLocal.x);
          float mode = vState.w;

          float mask = 0.0;
          // Crisp geometric hairline circles
          float outerR = mode > 0.5 ? 0.90 : 0.94;
          float midR = mode > 0.5 ? 0.72 : 0.70;
          float innerR = mode > 0.5 ? 0.50 : 0.44;
          mask += smoothstep(0.022, 0.005, abs(r - outerR)) * 0.72;
          mask += smoothstep(0.018, 0.004, abs(r - midR)) * 0.52;
          if (mode < 0.5) mask += smoothstep(0.016, 0.004, abs(r - innerR)) * 0.45;

          // Outer animated ASCII rune ring (24 cells)
          float bwOut = mode > 0.5 ? 0.16 : 0.14;
          if (abs(r - (outerR - 0.11)) < bwOut * 0.55) {
            float seg = 24.0;
            float aOut = fract((ang + vState.x) / 6.2831853);
            float cellF = aOut * seg;
            float ci = floor(cellF);
            vec2 guv = vec2(fract(cellF), (r - (outerR - 0.11 - bwOut * 0.5)) / bwOut);
            if (guv.y > 0.04 && guv.y < 0.96) {
              int giIdx = int(mod(ci * 3.0 + floor(vState.z * 2.0), 8.0));
              mask = max(mask, sampleGlyph(uGlyphs[giIdx], guv) * 1.15);
            }
          }

          // Counter-rotating inner ASCII rune ring (16 cells)
          if (mode < 0.5 && abs(r - (innerR + 0.12)) < 0.075) {
            float seg2 = 16.0;
            float aIn = fract((ang + vState.y) / 6.2831853);
            float cell2 = aIn * seg2;
            float ci2 = floor(cell2);
            vec2 guv2 = vec2(fract(cell2), (r - (innerR + 0.045)) / 0.15);
            if (guv2.y > 0.04 && guv2.y < 0.96) {
              int gi2 = int(mod(ci2 * 5.0 + 1.0, 8.0));
              mask = max(mask, sampleGlyph(uGlyphs[gi2], guv2) * 0.95);
            }
          }

          // Cardinal arcane crosshairs (6 spokes for caster seal, 8 rays for shockwave ring)
          float spokes = mode > 0.5 ? 8.0 : 6.0;
          float spAng = abs(sin((ang + vState.y * 0.5) * (spokes * 0.5)));
          float spLine = smoothstep(0.032 / max(r, 0.2), 0.004, spAng) * smoothstep(0.18, 0.35, r) * smoothstep(outerR - 0.04, outerR - 0.16, r);
          mask = max(mask, spLine * (mode > 0.5 ? 0.58 : 0.44));

          if (mask < 0.02) discard;
          float sceneZ = linearDepth(texture2D(uDepth, gl_FragCoord.xy / uRes).r);
          float depthFade = clamp((sceneZ - vViewZ + 0.22) / uSoft, 0.0, 1.0);
          float edgeFade = smoothstep(1.0, 0.92, r);
          float a = clamp(mask * vColor.a * depthFade * edgeFade, 0.0, 1.0);
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor.rgb * a, a);
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      premultipliedAlpha: true,
      blending: THREE.AdditiveBlending,
    });

    this.sealMesh = new THREE.Mesh(geo, this.sealMat);
    this.sealMesh.name = 'cinemaCombatRuneSeals';
    this.sealMesh.frustumCulled = false;
    this.game.pipeline.registerParticles({
      mesh: this.sealMesh,
      uniforms: this.uniforms,
    });
    return this.sealMesh;
  }

  /** Spawn an animated ground-aligned ASCII rune circle or expanding shockwave ring. */
  spawnRuneSeal(x, y, z, {
    radius = 1.65,
    startScale = 0.55,
    endScale = 1.06,
    life = 0.65,
    spin = 1.45,
    innerSpin = -2.2,
    mode = 'seal',
    color = [0.65, 1.35, 1.75],
    alpha = 0.9,
  } = {}) {
    if (!this.active()) return null;
    this._ensureSeals();
    const s = this.seals[this._sealCursor];
    this._sealCursor = (this._sealCursor + 1) % MAX_SEALS;
    s.active = true;
    s.x = Number(x) || 0;
    s.y = Math.max(0.06, Number(y) || 0.08);
    s.z = Number(z) || 0;
    s.radius = Math.max(0.45, Number(radius) || 1.5);
    s.startScale = startScale;
    s.endScale = endScale;
    s.age = 0;
    s.life = Math.max(0.14, Number(life) || 0.65);
    s.rot = vrange(0, Math.PI * 2);
    s.spin = spin;
    s.innerSpin = innerSpin;
    s.mode = mode === 'shock' ? 1 : 0;
    s.col = calmHdr(color, 1.65);
    s.alpha = clamp(Number(alpha) || 0.9, 0.1, 1.0);
    return s;
  }

  /** Coupled spell launch VFX: casting seal, target seal (sky strikes), light, gust, lake ripple. */
  onSpellCast(spellId, sx, sy, sz, aimX, aimY, aimZ, col, sp = null) {
    if (!this.active()) return;
    const g = this.game, p = this.player;
    const hdr = calmHdr(col, 1.68);
    const px = p?.position?.x ?? sx, pz = p?.position?.z ?? sz;

    // 1. Casting rune circle at feet
    this.spawnRuneSeal(px, 0.08, pz, {
      radius: sp?.mode === 'azurRay' || sp?.mode === 'moonOrb' ? 1.95 : 1.48,
      startScale: 0.42,
      endScale: 1.08,
      life: 0.68,
      mode: 'seal',
      color: hdr,
      alpha: 0.92,
    });

    // 2. Sky-strike / distant target rune sigil
    if (sp && (sp.mode === 'skyStorm' || sp.mode === 'skyRain' || spellId === 'honedBolt' || spellId === 'ancientLightning')) {
      this.spawnRuneSeal(aimX, 0.09, aimZ, {
        radius: 2.25,
        startScale: 0.35,
        endScale: 1.25,
        life: 0.62,
        mode: 'shock',
        color: hdr,
        alpha: 0.95,
      });
    }

    // 3. Dynamic environmental light illuminating surrounding grass, trees, and water
    g.lights?.add?.({
      x: sx, y: Math.max(0.65, sy), z: sz,
      color: [hdr[0] * 0.58, hdr[1] * 0.58, hdr[2] * 0.58],
      intensity: 2.35,
      radius: 8.0,
      life: 0.44,
      fade: 0.30,
      flicker: 0.18,
    });

    // 4. Grass & reed displacement gust around caster
    g.world?.gust?.(px, pz, 0.72, 5.5);

    // 5. Shore lake water ripple when casting at waterside
    this._tryWaterRipple(px, pz, 0.85, 4, hdr);
  }

  /** Continuous environmental response from flying spells & crescent sword waves. */
  onProjectileTick(pr, dt) {
    if (!this.active() || !pr) return;
    const g = this.game;

    // Traveling point light lighting meadow grass, trunks & water reflections below bolt
    const hdr = calmHdr(pr.color, 1.65);
    if (!pr._vfxLight || pr._vfxLight.dead) {
      pr._vfxLight = g.lights?.add?.({
        x: pr.x, y: Math.max(0.5, pr.y), z: pr.z,
        color: [hdr[0] * 0.52, hdr[1] * 0.52, hdr[2] * 0.52],
        intensity: pr.heavy ? 2.15 : 1.45,
        radius: pr.heavy ? 7.4 : 5.4,
        life: Math.max(0.15, (pr.maxLife ?? 1.2) - (pr.life ?? 0) + 0.12),
        fade: 0.18,
      }) ?? null;
    } else {
      pr._vfxLight.set?.(pr.x, Math.max(0.45, pr.y), pr.z);
    }

    // Orbiting / trailing magical glyph particles (additive crisp ASCII sparkles)
    const add = g.fx?.add;
    pr._runeT = (pr._runeT ?? 0) - dt;
    if (add?.spawn && pr._runeT <= 0) {
      pr._runeT = pr.heavy ? 0.032 : 0.055;
      const a = (pr.life ?? 0) * 11.0;
      const rOff = (pr.size ?? 0.35) * 0.65;
      add.spawn({
        x: pr.x + Math.cos(a) * rOff,
        y: pr.y + Math.sin(a * 0.7) * rOff * 0.5,
        z: pr.z + Math.sin(a) * rOff,
        vx: -pr.vx * 0.04,
        vy: 0.35,
        vz: -pr.vz * 0.04,
        life: 0.24,
        size: (pr.size ?? 0.35) * 0.72,
        sizeEnd: 0.05,
        glyph: pr.glyphs?.[Math.floor(vrnd() * pr.glyphs.length)] ?? '*',
        color: hdr,
        colorEnd: pr.colorEnd ?? [hdr[0] * 0.25, hdr[1] * 0.25, hdr[2] * 0.25],
        alpha: 0.88,
        alphaEnd: 0,
        spin: 3.0,
      });
    }

    // Skimming flight gusts across grass & lake surface ripples
    pr._envT = (pr._envT ?? 0) - dt;
    if (pr._envT <= 0) {
      pr._envT = 0.09;
      if (pr.y < 2.3) g.world?.gust?.(pr.x, pr.z, pr.heavy ? 0.55 : 0.35, 3.8);
      if (pr.y < 1.8 && inCinemaLake(pr.x, pr.z, 1.03)) {
        g.world?.forest?.water?.emitRipple?.(pr.x, pr.z, g.time ?? 0, pr.heavy ? 0.75 : 0.48);
      }
    }
  }

  /** Full Phase 5 impact reaction: Rune shockwave, light pulse, distortion, grass bend, water splash & ground scorch. */
  onImpactBlast(x, y, z, radius = 2.6, col = [1.4, 0.85, 1.75], kind = 'spell') {
    if (!this.active()) return;
    const g = this.game;
    const rad = Math.max(0.9, Number(radius) || 2.4);
    const hdr = calmHdr(col, 1.68);
    const lowKind = String(kind || 'spell').toLowerCase();

    // 1. Expanding ASCII shockwave rune ring
    this.spawnRuneSeal(x, 0.09, z, {
      radius: rad * 1.18,
      startScale: 0.24,
      endScale: 1.16,
      life: 0.54,
      spin: 2.2,
      innerSpin: -2.8,
      mode: 'shock',
      color: hdr,
      alpha: 0.96,
    });

    // 2. Environmental illumination & color response across meadow, trees & water
    g.lights?.add?.({
      x, y: Math.max(0.75, y), z,
      color: [hdr[0] * 0.75, hdr[1] * 0.75, hdr[2] * 0.75],
      intensity: clamp(1.95 + rad * 0.35, 2.0, 3.4),
      radius: clamp(5.8 + rad * 1.45, 6.2, 11.5),
      life: 0.46,
      fade: 0.32,
      flicker: 0.22,
    });

    // 3. Localized spherical shockwave screen distortion
    g.pipeline?.pushDistortion?.(x, Math.max(0.3, y), z, hdr, clamp(rad * 0.048, 0.12, 0.26), 0.36, clamp(0.008 + rad * 0.0014, 0.009, 0.015));

    // 4. Grass displacement + radial wind gust across reeds & boughs
    g.world?.gust?.(x, z, clamp(0.75 + rad * 0.28, 0.85, 1.85), Math.max(4.5, rad * 2.4));
    g.world?.trail?.press?.(x, z, Math.min(2.65, rad * 0.72));

    // 5. Moonlit Lake water shockwave ripple & spray droplets when hitting near/inside lake
    this._tryWaterRipple(x, z, clamp(0.85 + rad * 0.18, 0.85, 1.45), Math.round(5 + rad * 2), hdr, rad);

    // 6. Selective ground scorching: thermal/earth blasts char & ember, lunar/frost/holy emit cool heat glow only
    const sc = g.world?.scorch;
    if (sc?.burnCircle && !inCinemaLake(x, z, 0.98)) {
      const thermal = SCORCH_KINDS.has(lowKind) || lowKind.includes('fire') || lowKind.includes('flame') || lowKind.includes('burn') || lowKind.includes('earth');
      sc.burnCircle(x, z, Math.min(2.8, rad * 0.72), thermal ? 0.42 : 0.0, thermal ? 0.90 : 0.38);
    }
  }

  /** Elemental trail sparks & brief blade light coupled to weapon swings (`fx.js` trail). */
  onSwingTrail(sw, kind = 'light', crit = false) {
    if (!this.active() || !sw?.a || !sw?.b) return;
    const g = this.game;
    const add = g.fx?.add;
    const enc = (this.player?.cinemaEnchant ?? this.player?.enchantFx)?.currentDef?.();
    const wp = this.player?.weaponFx?._stats?.palette?.trailPal;
    const rawCol = enc && enc.strength > 0 ? enc.runeColor : (wp?.core ?? [0.75, 1.45, 2.25]);
    const hdr = calmHdr(rawCol, 1.55);
    const heavy = kind === 'slam' || kind === 'heavy' || kind === 'cleave' || crit;

    if (add?.spawn) {
      const n = heavy ? 4 : 2;
      for (let i = 0; i < n; i++) {
        const t = (i + 1) / (n + 0.5);
        const mx = sw.a.x + (sw.b.x - sw.a.x) * t;
        const my = sw.a.y + (sw.b.y - sw.a.y) * t;
        const mz = sw.a.z + (sw.b.z - sw.a.z) * t;
        add.spawn({
          x: mx + vrange(-0.08, 0.08),
          y: my + vrange(-0.06, 0.06),
          z: mz + vrange(-0.08, 0.08),
          vx: (sw.b.x - sw.pb.x) * 0.45 + vrange(-0.4, 0.4),
          vy: vrange(0.15, 0.85),
          vz: (sw.b.z - sw.pb.z) * 0.45 + vrange(-0.4, 0.4),
          life: vrange(0.18, 0.32),
          size: heavy ? 0.16 : 0.12,
          sizeEnd: 0.04,
          glyph: TRAIL_GLYPHS[(i + Math.floor(vrnd() * 4)) % TRAIL_GLYPHS.length],
          color: hdr,
          colorEnd: [hdr[0] * 0.3, hdr[1] * 0.3, hdr[2] * 0.3],
          alpha: 0.86,
          alphaEnd: 0,
          drag: 2.6,
        });
      }
    }

    if (heavy && !this._trailAcc) {
      this._trailAcc = 0.09;
      g.lights?.add?.({
        x: sw.b.x, y: Math.max(0.6, sw.b.y), z: sw.b.z,
        color: [hdr[0] * 0.5, hdr[1] * 0.5, hdr[2] * 0.5],
        intensity: 1.75,
        radius: 5.5,
        life: 0.20,
        fade: 0.14,
      });
    }
  }

  _tryWaterRipple(x, z, strength = 0.9, splashCount = 5, tint = [0.65, 0.88, 1.15], reach = 1.5) {
    const g = this.game;
    const water = g?.world?.forest?.water;
    if (!water) return;
    let rx = x, rz = z;
    if (!inCinemaLake(rx, rz, 1.06)) {
      const dx = 1.8 - x, dz = -10.8 - z, dl = Math.hypot(dx, dz) || 1;
      const step = Math.min(dl, Math.max(0.5, reach));
      rx = x + (dx / dl) * step;
      rz = z + (dz / dl) * step;
      if (!inCinemaLake(rx, rz, 1.03)) return;
    }
    water.emitRipple?.(rx, rz, g.time ?? 0, strength);
    const add = g.fx?.add;
    if (add?.spawn && splashCount > 0) {
      const wy = water.waterY ?? 0.14;
      for (let i = 0; i < splashCount; i++) {
        const a = vrange(0, Math.PI * 2);
        const sp = vrange(0.8, 2.2);
        add.spawn({
          x: rx + Math.cos(a) * 0.25,
          y: wy + 0.08,
          z: rz + Math.sin(a) * 0.25,
          vx: Math.cos(a) * sp,
          vy: vrange(1.1, 2.4),
          vz: Math.sin(a) * sp,
          life: vrange(0.32, 0.52),
          size: 0.16,
          sizeEnd: 0.06,
          glyph: SPLASH_GLYPHS[i % SPLASH_GLYPHS.length],
          color: [0.55 + tint[0] * 0.25, 0.85 + tint[1] * 0.22, 1.05 + tint[2] * 0.2],
          colorEnd: [0.22, 0.45, 0.68],
          alpha: 0.78,
          alphaEnd: 0,
          gravity: -9.8,
          drag: 1.4,
        });
      }
    }
  }

  reset() {
    for (const s of this.seals) s.active = false;
    if (this.sealMesh?.geometry) this.sealMesh.geometry.instanceCount = 0;
    this._trailAcc = 0;
    this._chargeSealTimer = 0;
  }

  update(dt) {
    if (!this.active()) {
      if (this.sealMesh?.geometry) this.sealMesh.geometry.instanceCount = 0;
      return;
    }
    const g = this.game, p = this.player;
    if (this._trailAcc > 0) this._trailAcc = Math.max(0, this._trailAcc - dt);

    // Spawn gentle rotating rune circle at boots when holding heavy charge
    if (p?.alive && p.state === 'charge' && (p.chargeK ?? 0) > 0.15) {
      this._chargeSealTimer -= dt;
      if (this._chargeSealTimer <= 0) {
        this._chargeSealTimer = 0.52;
        const enc = (p.cinemaEnchant ?? p.enchantFx)?.currentDef?.();
        const col = enc && enc.strength > 0 ? enc.runeColor : [0.55, 1.25, 1.75];
        this.spawnRuneSeal(p.position.x, 0.08, p.position.z, {
          radius: 1.35 + (p.chargeK ?? 0) * 0.45,
          startScale: 0.65,
          endScale: 1.12,
          life: 0.58,
          mode: 'seal',
          color: col,
          alpha: 0.78,
        });
      }
    } else {
      this._chargeSealTimer = 0;
    }

    if (!this.sealMesh) return;
    let activeCount = 0;
    for (let i = 0; i < MAX_SEALS; i++) {
      const s = this.seals[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        continue;
      }
      const u = s.age / s.life;
      const ease = 1 - Math.pow(1 - u, 2.2);
      const rad = s.radius * (s.startScale + (s.endScale - s.startScale) * ease);
      const fade = u < 0.14 ? u / 0.14 : Math.pow(1 - (u - 0.14) / 0.86, 1.25);

      this._iPos.setXYZW(activeCount, s.x, s.y, s.z, rad);
      this._iState.setXYZW(activeCount, s.rot + s.age * s.spin, -s.rot + s.age * s.innerSpin, s.age * 3.0, s.mode);
      this._iColor.setXYZW(activeCount, s.col[0], s.col[1], s.col[2], s.alpha * fade);
      activeCount++;
    }
    this.sealMesh.geometry.instanceCount = activeCount;
    if (activeCount > 0) {
      this._iPos.needsUpdate = true;
      this._iState.needsUpdate = true;
      this._iColor.needsUpdate = true;
    }
  }

  dispose() {
    if (this.sealMesh) {
      this.sealMesh.parent?.remove?.(this.sealMesh);
      this.sealMesh.geometry?.dispose?.();
      this.sealMat?.dispose?.();
      this.sealMesh = null;
    }
  }
}
