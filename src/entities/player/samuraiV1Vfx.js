import * as THREE from 'three';
import { clamp, damp, wrapAngle } from '../../core/math.js';
import { gi } from '../../render/glyphs.js';
import { FLAG } from '../../render/materials.js';
import { COMMON_GLSL } from '../../render/shaderLib.js';
import { GlyphParticles } from '../../render/particles.js';
import { getBestiarySpec } from '../enemies/openWorld/bestiaryCatalog.js';
import { buildCreatureModel } from '../enemies/openWorld/creatureRig.js';
import { isSamuraiV1Active, KATANA_V1_DIMS } from './gear/samuraiV1.js';

let svSeed = 0x51a9c37f;
const srnd = () => (svSeed = (Math.imul(svSeed, 1664525) + 1013904223) >>> 0) / 4294967296;
const fin = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

export const SAMURAI_V1_ABILITIES = Object.freeze([
  Object.freeze({
    id: 'crimson_horizon',
    slot: 1,
    name: 'Crimson Horizon',
    sigil: '─',
    staminaCost: 26,
    spiritCost: 35,
    cooldown: 5.5,
    range: 14.5,
    width: 1.55,
    damage: 112,
    posture: 68,
    summary: 'Carves a razor-thin cutting line that erupts into a world-space crimson-white slash with jagged lightning edges.',
  }),
  Object.freeze({
    id: 'blood_moon_severance',
    slot: 2,
    name: 'Blood Moon Severance',
    sigil: '◇',
    staminaCost: 30,
    spiritCost: 42,
    cooldown: 7.5,
    range: 7.5,
    width: 4.8,
    damage: 124,
    posture: 76,
    summary: 'Opens an elongated crimson-white energy rift that tears nearby foes apart into circular red glyphs.',
  }),
  Object.freeze({
    id: 'phantom_step',
    slot: 3,
    name: 'Phantom Step',
    sigil: '»',
    staminaCost: 14,
    spiritCost: 16,
    cooldown: 2.8,
    range: 6.8,
    width: 1.6,
    damage: 42,
    posture: 26,
    summary: 'Instant spectral katana dash leaving an ASCII afterimage and evading attacks across open terrain.',
  }),
  Object.freeze({
    id: 'azure_awakening',
    slot: 4,
    name: 'Azure Awakening',
    sigil: '◎',
    staminaCost: 12,
    spiritCost: 30,
    cooldown: 16.0,
    duration: 8.5,
    summary: 'Awakens the pale-blue halo and flame crown, boosting attack cadence (+16%) and katana edge power (+18%).',
  }),
  Object.freeze({
    id: 'crimson_revenants',
    slot: 5,
    name: 'Crimson Revenants',
    sigil: 'oo',
    staminaCost: 28,
    spiritCost: 48,
    cooldown: 22.0,
    duration: 10.5,
    summary: 'Manifests two 3D crimson spectral warriors from a rift to fight beside you before dissolving into red o-glyphs.',
  }),
]);

export const SAMURAI_V1_ABILITY_IDS = Object.freeze(SAMURAI_V1_ABILITIES.map((a) => a.id));

const _vBase = new THREE.Vector3();
const _vTip = new THREE.Vector3();
const _vHead = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vHandR = new THREE.Vector3();
const _vHandL = new THREE.Vector3();
const TRAIL_SAMPLES = 18;

function buildSlashPlaneMaterial(U, variant = 'horizon') {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uProgress: { value: 0.0 },
      uIntensity: { value: 1.0 },
      uReducedFlash: { value: 0.0 },
      uBloomGain: { value: 1.0 },
      uVariant: { value: variant === 'rift' ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}
      uniform float uProgress;
      uniform float uIntensity;
      uniform float uReducedFlash;
      uniform float uBloomGain;
      uniform float uVariant;
      varying vec2 vUv;
      varying vec3 vW;

      float hash12f(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash12f(i), hash12f(i + vec2(1.0, 0.0)), f.x),
          mix(hash12f(i + vec2(0.0, 1.0)), hash12f(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 uv = vUv * 2.0 - 1.0; // x along slash length (-1..1), y vertical thickness (-1..1)
        float t = clamp(uProgress, 0.0, 1.0);
        float lenEnv = clamp(1.0 - abs(uv.x) * (uVariant > 0.5 ? 0.96 : 0.88), 0.0, 1.0);

        if (uVariant < 0.5) {
          // Crimson Horizon phases matching Ref Video 01 (0:08-0:11):
          // t 0.00..0.22: razor-thin initial white-hot cutting line along attack direction
          // t 0.22..0.60: delayed violent crimson-white plasma expansion with jagged lightning edges & cool blue-white sparks
          // t 0.60..1.00: collapses back into broken residual glowing sliver & ember trail
          float isLine = 1.0 - smoothstep(0.18, 0.26, t);
          float expand = smoothstep(0.18, 0.34, t) * (1.0 - smoothstep(0.55, 0.88, t));
          float collapse = smoothstep(0.55, 0.88, t) * (1.0 - smoothstep(0.88, 1.0, t));

          float jag = (vnoise(vec2(uv.x * 16.0 - uTime * 12.0, uTime * 7.5)) - 0.5) * 0.34
                    + (vnoise(vec2(uv.x * 38.0 + uTime * 19.0, 3.1)) - 0.5) * 0.16;
          float width = mix(0.016, 0.44 * pow(lenEnv, 0.55), expand) + mix(0.0, 0.025, collapse);
          float dy = abs(uv.y - jag * expand * 0.55);

          float core = exp(-dy * dy / max(0.00018, width * width * 0.14));
          float crimson = exp(-dy / max(0.014, width * 0.68)) * smoothstep(width * 1.65, width * 0.12, dy);
          float crackle = step(0.66, vnoise(vec2(uv.x * 28.0 + uTime * 22.0, dy * 18.0))) * crimson;
          float blueEdge = step(0.76, vnoise(vec2(uv.x * 22.0 - uTime * 14.0, uv.y * 12.0))) * smoothstep(0.45, 0.92, abs(uv.x)) * crimson;

          float flashMul = mix(1.0, 0.48, uReducedFlash);
          vec3 col = vec3(0.0);
          col += vec3(2.35, 2.25, 2.20) * (isLine * exp(-abs(uv.y) * 95.0) * (1.0 - abs(uv.x) * 0.6) * flashMul);
          col += vec3(2.40, 2.30, 2.25) * (core * (expand + collapse * 0.7) * lenEnv * flashMul);
          col += vec3(1.65, 0.14, 0.12) * (crimson * (expand + collapse * 0.45) * lenEnv);
          col += vec3(2.15, 0.42, 0.25) * (crackle * expand * 0.85);
          col += vec3(0.65, 1.25, 2.35) * (blueEdge * expand * 0.85);

          // Break apart into dashed fragments late in fade
          float frag = mix(1.0, smoothstep(0.28, 0.72, vnoise(vec2(uv.x * 24.0, t * 8.0))), collapse);
          float alpha = clamp((core * 0.95 + crimson * 0.85 + isLine * exp(-abs(uv.y) * 90.0)) * lenEnv * frag, 0.0, 1.0);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col * uIntensity * uBloomGain * alpha, ${FLAG.NONE.toFixed(1)});
        } else {
          // Blood Moon Severance lenticular diamond rift matching Ref Video 02 (0:09-0:12)
          float pulse = sin(t * 3.14159265);
          float taperY = max(0.04, pow(max(0.0, 1.0 - abs(uv.x)), 0.78));
          float jag = (vnoise(vec2(uv.x * 14.0, uTime * 10.0)) - 0.5) * 0.24 * pulse;
          float d = abs(uv.y - jag) / taperY;
          float core = exp(-d * d * 18.0) * pulse;
          float crimson = exp(-d * 3.8) * smoothstep(0.96, 0.14, d) * pulse;
          float bolt = step(0.62, vnoise(vec2(uv.x * 26.0 - uTime * 20.0, d * 9.0))) * crimson;
          float flashMul = mix(1.0, 0.50, uReducedFlash);
          vec3 col = vec3(2.45, 2.35, 2.30) * core * flashMul
                   + vec3(1.58, 0.12, 0.14) * crimson * 1.15
                   + vec3(2.25, 0.55, 0.35) * bolt * 0.75;
          float alpha = clamp((core * 0.95 + crimson * 0.90) * lenEnv, 0.0, 1.0);
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col * uIntensity * uBloomGain * alpha, ${FLAG.NONE.toFixed(1)});
        }
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function createSwordTrailMesh(U) {
  const verts = new Float32Array(TRAIL_SAMPLES * 2 * 3);
  const uvs = new Float32Array(TRAIL_SAMPLES * 2 * 2);
  const idx = [];
  for (let i = 0; i < TRAIL_SAMPLES - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, b, c, b, d, c);
  }
  for (let i = 0; i < TRAIL_SAMPLES; i++) {
    const u = i / (TRAIL_SAMPLES - 1);
    uvs[i * 4] = u; uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u; uvs[i * 4 + 3] = 1;
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(verts, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uOpacity: { value: 0 },
      uIntensity: { value: 1.0 },
      uAzure: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uIntensity;
      uniform float uAzure;
      varying vec2 vUv;
      void main() {
        float along = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.65, 1.0, vUv.x));
        float edge = smoothstep(0.02, 0.22, vUv.y) * pow(vUv.y, 1.45);
        vec3 baseCol = mix(vec3(1.55, 0.14, 0.14), vec3(0.42, 1.15, 2.15), uAzure * 0.45);
        vec3 hotEdge = vec3(2.25, 2.05, 1.95);
        vec3 col = mix(baseCol, hotEdge, smoothstep(0.72, 0.98, vUv.y));
        float a = along * edge * uOpacity;
        if (a < 0.015) discard;
        gl_FragColor = vec4(col * uIntensity * a, ${FLAG.NONE.toFixed(1)});
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'samuraiV1SwordTrail';
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, posAttr, geo, mat };
}

export class SamuraiV1System {
  constructor(player) {
    this.player = player;
    this.game = player?.game ?? null;
    this.cooldowns = Object.fromEntries(SAMURAI_V1_ABILITY_IDS.map((id) => [id, 0]));
    this.lastActive = false;

    // VFX Inspector / Testing settings (isolated in Testing or defaults in campaign)
    this.vfxConfig = {
      intensity: 1.0,
      particleDensity: 1.0,
      glyphSize: 1.0,
      trailLength: 1.0,
      trailLifetime: 0.34,
      showRange: false,
      animSpeed: 1.0,
      bloomScale: 1.0,
      cameraShake: true,
      reducedFlash: false,
    };

    this.awakened = { active: false, t: 0, dur: 0 };
    this.revenants = []; // Friendly summoned 3D spectral samurai warriors
    this.slashes = [];   // Active world-space Crimson Horizon / Blood Moon Severance slashes
    this.ghost = { active: false, t: 0, dur: 0.42, mesh: null, mat: null };

    // Aura & Halo Ring + Particle Pools
    this.auraSys = null;
    this.crimsonSys = null;
    this.haloMesh = null;
    this.haloMat = null;
    this.rangeMesh = null;
    this.trail = null;
    this._trailPts = Array.from({ length: TRAIL_SAMPLES }, () => ({
      bx: 0, by: 0, bz: 0, tx: 0, ty: 0, tz: 0, age: 99,
    }));
    this._trailHead = 0;
    this._auraAcc = 0;
    this._bladeAcc = 0;
    this._auraLight = null;
    this._abilityLight = null;
    this._lastCutDir = new THREE.Vector3(0, 0, 1);
  }

  isSetActive() {
    return isSamuraiV1Active(this.player);
  }

  _ensureResources() {
    const g = this.game;
    const U = g?.U;
    if (!g || !U) return false;

    if (!this.auraSys && g.pipeline?.registerParticles) {
      this.auraSys = new GlyphParticles(U, { max: 280, additive: true });
      this.auraSys.mesh.name = 'samuraiV1AzureParticles';
      g.pipeline.registerParticles(this.auraSys);
    }
    if (!this.crimsonSys && g.pipeline?.registerParticles) {
      this.crimsonSys = new GlyphParticles(U, { max: 420, additive: true });
      this.crimsonSys.mesh.name = 'samuraiV1CrimsonParticles';
      g.pipeline.registerParticles(this.crimsonSys);
    }
    if (!this.haloMesh && g.scene) {
      const geo = new THREE.TorusGeometry(0.28, 0.016, 10, 36);
      geo.rotateX(Math.PI * 0.5 - 0.16);
      this.haloMat = new THREE.ShaderMaterial({
        uniforms: { ...U, uPower: { value: 0.8 }, uAwake: { value: 0.0 } },
        vertexShader: /* glsl */ `
          varying vec2 vPos;
          void main() {
            vPos = position.xz;
            gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uPower;
          uniform float uAwake;
          varying vec2 vPos;
          void main() {
            float a = atan(vPos.y, vPos.x);
            float shimmer = 0.80 + 0.20 * sin(a * 6.0 - uTime * 3.8);
            vec3 cBase = mix(vec3(0.75, 1.25, 1.85), vec3(1.15, 1.75, 2.35), uAwake);
            gl_FragColor = vec4(cBase * uPower * shimmer, ${FLAG.NONE.toFixed(1)});
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      this.haloMesh = new THREE.Mesh(geo, this.haloMat);
      this.haloMesh.name = 'samuraiV1AzureHalo';
      this.haloMesh.visible = false;
      this.haloMesh.frustumCulled = false;
      g.scene.add(this.haloMesh);
    }
    if (!this.trail && g.scene) {
      this.trail = createSwordTrailMesh(U);
      g.scene.add(this.trail.mesh);
    }
    return true;
  }

  /** Safely clears incompatible states, halo/aura/FX, and summons whenever equipment changes. */
  onEquipmentChanged() {
    const active = this.isSetActive();
    if (!active) {
      this.awakened.active = false;
      this.awakened.t = 0;
      if (this.haloMesh) this.haloMesh.visible = false;
      if (this.trail?.mesh) this.trail.mesh.visible = false;
      for (const s of this.slashes) {
        s.mesh?.parent?.remove?.(s.mesh);
        s.mesh?.geometry?.dispose?.();
        s.mesh?.material?.dispose?.();
      }
      this.slashes.length = 0;
      for (const r of this.revenants) {
        this._spawnCrimsonDeathGlyphs(r.position.x, r.position.y + 0.9, r.position.z, 26);
        r.rig?.dispose?.();
      }
      this.revenants.length = 0;
      if (this.auraSys) {
        this.auraSys.count = 0;
        if (this.auraSys.geometry) this.auraSys.geometry.instanceCount = 0;
        if (this.auraSys.mesh) this.auraSys.mesh.visible = false;
      }
      if (this._auraLight) this._auraLight.intensity = 0;
      if (this._abilityLight) this._abilityLight.intensity = 0;
    }
    this.lastActive = active;
  }

  getSpeedMultiplier() {
    if (!this.isSetActive()) return 1.0;
    return this.awakened.active ? 1.16 : 1.04;
  }

  getDamageMultiplier() {
    if (!this.isSetActive()) return 1.0;
    return this.awakened.active ? 1.18 : 1.05;
  }

  resetCooldowns() {
    for (const id of SAMURAI_V1_ABILITY_IDS) this.cooldowns[id] = 0;
  }

  /** Crisp azure-white & crimson parry sparks + readiness surge when parrying with Samurai V1 × Katana V1. */
  triggerParryCounter(point, nx = 0, nz = 1, perfect = false) {
    if (!this.isSetActive()) return false;
    this._ensureResources();
    const p = this.player;
    const x = fin(point?.x, fin(p?.position?.x, 0) + nx * 0.6);
    const y = fin(point?.y, fin(p?.position?.y, 0) + 1.25);
    const z = fin(point?.z, fin(p?.position?.z, 0) + nz * 0.6);
    const count = perfect ? 26 : 16;
    const dens = Math.max(0.4, this.vfxConfig.particleDensity);
    const n = Math.round(count * dens);
    if (this.crimsonSys) {
      for (let i = 0; i < n; i++) {
        const sp = 2.6 + srnd() * 5.2;
        const a = srnd() * Math.PI * 2;
        const isAzure = perfect && i < n * 0.45;
        this.crimsonSys.spawn({
          x, y, z,
          vx: Math.cos(a) * sp * 0.65 + nx * 1.8,
          vy: 1.0 + srnd() * 2.8,
          vz: Math.sin(a) * sp * 0.65 + nz * 1.8,
          life: 0.24 + srnd() * 0.22,
          size: (perfect ? 0.17 : 0.13) * this.vfxConfig.glyphSize,
          sizeEnd: 0.02,
          glyph: isAzure ? '*+°o' : '/\\*+:',
          color: isAzure ? [0.95, 1.85, 2.55] : [2.15, 0.36, 0.28],
          colorEnd: isAzure ? [0.22, 0.45, 0.85] : [0.42, 0.04, 0.04],
          alpha: 0.96, alphaEnd: 0, drag: 3.4,
        });
      }
    }
    this._spawnAbilityLight(x, y, z, perfect ? [1.1, 1.75, 2.4] : [1.95, 0.35, 0.26], (perfect ? 2.4 : 1.5) * this.vfxConfig.intensity, 6.5);
    if (p) p.bladeFlare = Math.max(p.bladeFlare ?? 0, perfect ? 1.0 : 0.6);
    return true;
  }

  /** Lightweight world-space katana slash wave triggered on Samurai V1 finisher / heavy swings without consuming ability cooldown. */
  emitComboSlash(kind = 'crimson_horizon') {
    if (!this.isSetActive()) return false;
    this._ensureResources();
    const def = SAMURAI_V1_ABILITIES.find((a) => a.id === kind) ?? SAMURAI_V1_ABILITIES[0];
    if (kind === 'blood_moon_severance') return this._castBloodMoonSeverance(def);
    return this._castCrimsonHorizon(def);
  }

  /** Trigger any of the 5 exclusive Samurai V1 abilities (`testingPreview` allows previewing cooldown-free in Testing). */
  triggerAbility(abilityId, { testingPreview = false } = {}) {
    const p = this.player;
    const g = this.game;
    if (!p?.alive || !this.isSetActive()) return false;
    const def = SAMURAI_V1_ABILITIES.find((a) => a.id === abilityId);
    if (!def) return false;
    const isTesting = !!g?.level?.isTesting || testingPreview;
    if (!isTesting && (this.cooldowns[def.id] ?? 0) > 0) return false;

    this._ensureResources();
    if (!isTesting) this.cooldowns[def.id] = def.cooldown;

    if (def.id === 'crimson_horizon') return this._castCrimsonHorizon(def, isTesting);
    if (def.id === 'blood_moon_severance') return this._castBloodMoonSeverance(def);
    if (def.id === 'phantom_step') return this._castPhantomStep(def);
    if (def.id === 'azure_awakening') return this._castAzureAwakening(def);
    if (def.id === 'crimson_revenants') return this._castCrimsonRevenants(def);
    return false;
  }

  _facingVec() {
    const p = this.player;
    const yaw = fin(p?.yaw, 0);
    return { fx: Math.sin(yaw), fz: Math.cos(yaw), rx: Math.cos(yaw), rz: -Math.sin(yaw), yaw };
  }

  _checkObstacleBlocked(x0, z0, x1, z1) {
    const obs = this.game?.world?.destructibles;
    if (obs?.stop?.(x0, z0, x1, z1, 0.25, 0.35, { by: 'player', y: 1.15 })) return true;
    const ap = this.game?.world?.archPhysics ?? this.game?.dragon?.sandbox?.archPhysics ?? this.game?.dragon?.creator?.archPhysics;
    if (ap?.boxes?.length) {
      const steps = 10;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const sx = x0 + (x1 - x0) * t;
        const sz = z0 + (z1 - z0) * t;
        for (const b of ap.boxes) {
          if (b && b.maxY > 1.2 && Math.abs(sx - b.cx) < b.hx && Math.abs(sz - b.cz) < b.hz) return true;
        }
      }
    }
    return false;
  }

  _collectTargets() {
    const dr = this.game?.dragon;
    const out = [];
    const seen = new Set();
    const spheres = dr?.hurtSpheres;
    if (Array.isArray(spheres)) {
      for (const s of spheres) {
        if (!s || !(s.r > 0)) continue;
        const key = s._mob ?? dr;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ entity: key, x: s.x, y: s.y, z: s.z, r: s.r, sphere: s });
      }
    }
    return out;
  }

  _applyAbilityDamage(target, def, dmg, poise, hitX, hitY, hitZ) {
    const p = this.player;
    const dr = this.game?.dragon;
    const finalDmg = Math.round(dmg * this.getDamageMultiplier());
    if (target.entity && target.entity !== dr && typeof target.entity.takeHit === 'function') {
      const dealt = target.entity.takeHit({
        damage: finalDmg,
        poise,
        part: 'body',
        kind: def.id,
        heavy: true,
        crit: true,
        swing: true,
        point: { x: hitX, y: hitY, z: hitZ },
      });
      if (dealt > 0) dr?.recordHit?.(dealt);
    } else if (dr && typeof dr.takeHit === 'function') {
      const dealt = dr.takeHit({
        damage: finalDmg,
        poise,
        part: target.sphere?.part ?? 'body',
        kind: def.id,
        heavy: true,
        crit: true,
        swing: true,
        point: { x: hitX, y: hitY, z: hitZ },
      });
      if (dealt > 0) {
        p?._emit?.('player:hit', { damage: dealt, kind: def.id });
      }
    }
  }

  _spawnAbilityLight(x, y, z, color, intensity, radius) {
    if (!this.game?.lights?.add) return;
    if (!this._abilityLight) {
      this._abilityLight = this.game.lights.add({ x, y, z, color, intensity: 0, radius: 1, flicker: 0.04 });
    }
    if (this._abilityLight) {
      this._abilityLight.x = x;
      this._abilityLight.y = y;
      this._abilityLight.z = z;
      this._abilityLight.color = color;
      this._abilityLight.intensity = intensity;
      this._abilityLight.radius = radius;
    }
  }

  /** Ability 01 — Crimson Horizon: Razor initial cut line -> delayed crimson-white horizon slash -> shard dissipation. */
  _castCrimsonHorizon(def) {
    const p = this.player;
    const g = this.game;
    const { fx, fz, yaw } = this._facingVec();
    const len = def.range;
    const px = fin(p.position.x, 0), py = fin(p.position.y, 0) + 1.15, pz = fin(p.position.z, 0);

    // Orient plane perpendicular to forward attack ray and spanning wide across horizontal strike
    const cx = px + fx * (len * 0.45);
    const cz = pz + fz * (len * 0.45);
    const planeGeo = new THREE.PlaneGeometry(len, 2.2, 24, 6);
    const mat = buildSlashPlaneMaterial(g.U, 'horizon');
    mat.uniforms.uIntensity.value = this.vfxConfig.intensity;
    mat.uniforms.uReducedFlash.value = this.vfxConfig.reducedFlash ? 1.0 : 0.0;
    mat.uniforms.uBloomGain.value = this.vfxConfig.bloomScale;

    const mesh = new THREE.Mesh(planeGeo, mat);
    mesh.name = 'crimsonHorizonSlash';
    mesh.position.set(cx, py, cz);
    // Align mesh X axis perpendicularly across attack direction so world-space cutting line rotates with yaw!
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = yaw + Math.PI * 0.5;
    mesh.rotation.x = -0.06;
    mesh.frustumCulled = false;
    g.scene?.add?.(mesh);

    this._pushSlash({
      kind: 'crimson_horizon',
      def,
      mesh,
      mat,
      t: 0,
      dur: 1.12 / Math.max(0.4, this.vfxConfig.animSpeed),
      detonated: false,
      x0: px,
      z0: pz,
      fx,
      fz,
      y: py,
      hitSet: new Set(),
      trailAcc: 0,
    });

    // Subtle stance lunge & sword swing VFX synchronization
    p.bladeFlare = Math.max(p.bladeFlare ?? 0, 0.85);
    this._spawnAbilityLight(cx, py + 0.6, cz, [1.85, 0.24, 0.22], 2.2 * this.vfxConfig.intensity, 12);
    g.audio?.play?.('whoosh', { heavy: true });
    return true;
  }

  _pushSlash(entry) {
    while (this.slashes.length >= 6) {
      const old = this.slashes.shift();
      old?.mesh?.parent?.remove?.(old.mesh);
      old?.mesh?.geometry?.dispose?.();
      old?.mat?.dispose?.();
    }
    this.slashes.push(entry);
  }

  /** Ability 02 — Blood Moon Severance: Elongated crimson-white diamond energy rift + circular red glyphs. */
  _castBloodMoonSeverance(def) {
    const p = this.player;
    const g = this.game;
    const { fx, fz, yaw } = this._facingVec();
    const px = fin(p.position.x, 0), py = fin(p.position.y, 0) + 1.25, pz = fin(p.position.z, 0);
    const cx = px + fx * 3.8;
    const cz = pz + fz * 3.8;

    const geo = new THREE.PlaneGeometry(def.range * 1.45, 3.2, 20, 8);
    const mat = buildSlashPlaneMaterial(g.U, 'rift');
    mat.uniforms.uIntensity.value = this.vfxConfig.intensity;
    mat.uniforms.uReducedFlash.value = this.vfxConfig.reducedFlash ? 1.0 : 0.0;
    mat.uniforms.uBloomGain.value = this.vfxConfig.bloomScale;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'bloodMoonSeveranceRift';
    mesh.position.set(cx, py, cz);
    mesh.rotation.y = yaw;
    mesh.frustumCulled = false;
    g.scene?.add?.(mesh);

    this._pushSlash({
      kind: 'blood_moon_severance',
      def,
      mesh,
      mat,
      t: 0,
      dur: 1.05 / Math.max(0.4, this.vfxConfig.animSpeed),
      detonated: false,
      x0: cx,
      z0: cz,
      fx,
      fz,
      y: py,
      hitSet: new Set(),
      trailAcc: 0,
    });
    this._spawnAbilityLight(cx, py + 0.7, cz, [2.1, 0.20, 0.24], 2.5 * this.vfxConfig.intensity, 14);
    if (this.vfxConfig.cameraShake) g.shake?.(0.28);
    return true;
  }

  /** Ability 03 — Phantom Step: High-velocity katana dash + afterimage + terrain collision respect. */
  _castPhantomStep(def) {
    const p = this.player;
    const g = this.game;
    const { fx, fz } = this._facingVec();
    const dirX = p.intent?.len > 0.15 ? p.intent.x : fx;
    const dirZ = p.intent?.len > 0.15 ? p.intent.z : fz;
    const dl = Math.hypot(dirX, dirZ) || 1;
    const ux = dirX / dl, uz = dirZ / dl;

    const ox = fin(p.position.x, 0), oy = fin(p.position.y, 0), oz = fin(p.position.z, 0);
    // Spawn ASCII afterimage glyph cluster at origin spot before dashing
    this._spawnAfterimage(ox, oy, oz);

    const steps = 14;
    const stepD = def.range / steps;
    let curX = ox, curZ = oz;
    for (let i = 0; i < steps; i++) {
      const nx = curX + ux * stepD;
      const nz = curZ + uz * stepD;
      if (this._checkObstacleBlocked(curX, curZ, nx, nz)) break;
      curX = nx;
      curZ = nz;
      p.position.x = curX;
      p.position.z = curZ;
      g.world?.resolve?.(p.position, 0.45, g.CONFIG?.world?.playerBound ?? 31, true, 'hero');
      curX = p.position.x;
      curZ = p.position.z;
      if (i % 2 === 0 && this.crimsonSys) {
        this.crimsonSys.spawn({
          x: curX, y: oy + 0.9 + srnd() * 0.5, z: curZ,
          vx: (srnd() - 0.5) * 0.8, vy: 0.4 + srnd() * 0.8, vz: (srnd() - 0.5) * 0.8,
          life: 0.42, size: 0.20 * this.vfxConfig.glyphSize, sizeEnd: 0.04,
          glyph: 'o*·', color: i % 4 === 0 ? [0.45, 1.25, 2.25] : [1.85, 0.25, 0.22],
          colorEnd: [0.18, 0.04, 0.08], alpha: 0.92, alphaEnd: 0, drag: 2.0,
        });
      }
    }
    p.iframeT = Math.max(fin(p.iframeT, 0), 0.28);

    // Optional dash follow-up cleave on targets near travel corridor
    const targets = this._collectTargets();
    for (const tg of targets) {
      const dx = tg.x - ox, dz = tg.z - oz;
      const proj = clamp(dx * ux + dz * uz, 0, Math.hypot(curX - ox, curZ - oz));
      const cx = ox + ux * proj, cz = oz + uz * proj;
      if (Math.hypot(tg.x - cx, tg.z - cz) <= tg.r + def.width) {
        this._applyAbilityDamage(tg, def, def.damage, def.posture, cx, oy + 1.1, cz);
      }
    }
    return true;
  }

  /** Ability 04 — Azure Awakening: Empowerment enhancing blue crown, halo ring & balanced katana combat stats. */
  _castAzureAwakening(def) {
    this.awakened.active = true;
    this.awakened.t = 0;
    this.awakened.dur = def.duration ?? 8.5;
    const p = this.player;
    const px = fin(p?.position?.x, 0), py = fin(p?.position?.y, 0), pz = fin(p?.position?.z, 0);
    if (this.auraSys) {
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        this.auraSys.spawn({
          x: px + Math.cos(a) * 0.4, y: py + 0.9 + srnd() * 0.9, z: pz + Math.sin(a) * 0.4,
          vx: Math.cos(a) * 2.4, vy: 1.2 + srnd() * 1.6, vz: Math.sin(a) * 2.4,
          life: 0.55, size: 0.22 * this.vfxConfig.glyphSize, sizeEnd: 0.04,
          glyph: 'o°*+', color: [0.65, 1.55, 2.45], colorEnd: [0.16, 0.45, 1.25], alpha: 0.95, alphaEnd: 0, drag: 2.2,
        });
      }
    }
    return true;
  }

  /** Ability 05 — Crimson Revenants: Summons 2 genuine 3D spectral crimson samurai warriors to fight nearby enemies. */
  _castCrimsonRevenants(def) {
    const p = this.player;
    const g = this.game;
    if (!g?.scene || !g?.U) return false;
    // Dispose any prior active summons gracefully
    for (const r of this.revenants) {
      this._spawnCrimsonDeathGlyphs(r.position.x, r.position.y + 0.9, r.position.z, 22);
      r.rig?.dispose?.();
    }
    this.revenants.length = 0;

    // Brief crimson summoning rift at player front
    this._castBloodMoonSeverance({ ...def, damage: 18, posture: 12, range: 3.4, width: 2.4 });

    const { fx, fz, rx, rz, yaw } = this._facingVec();
    const specIds = ['crimson_revenant_v1', 'crimson_guardian_v1'];
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1.45 : 1.45;
      const sx = fin(p.position.x, 0) + fx * 2.1 + rx * side;
      const sz = fin(p.position.z, 0) + fz * 2.1 + rz * side;
      const sy = g.world?.groundHeightAt?.(sx, sz, 0) ?? 0;
      const spec = getBestiarySpec(specIds[i]);
      const rig = buildCreatureModel(g.U, spec);
      rig.root.position.set(sx, sy, sz);
      rig.root.rotation.y = yaw;
      g.scene.add(rig.root);
      this.revenants.push({
        spec,
        rig,
        position: rig.root.position,
        yaw,
        t: 0,
        dur: def.duration ?? 10.5,
        cooldown: 0.35 + i * 0.25,
        atkT: 0,
        dying: false,
      });
      this._spawnCrimsonDeathGlyphs(sx, sy + 0.9, sz, 16);
    }
    return true;
  }

  _spawnAfterimage(x, y, z) {
    if (!this.auraSys) return;
    for (let i = 0; i < 28; i++) {
      const h = (i / 28) * 1.65 + 0.12;
      const ang = i * 1.1;
      const r = h > 1.38 ? 0.14 : 0.26;
      this.auraSys.spawn({
        x: x + Math.cos(ang) * r, y: y + h, z: z + Math.sin(ang) * r,
        vx: (srnd() - 0.5) * 0.35, vy: 0.35 + srnd() * 0.45, vz: (srnd() - 0.5) * 0.35,
        life: 0.45, size: 0.18 * this.vfxConfig.glyphSize, sizeEnd: 0.04,
        glyph: 'csoO*', color: [0.55, 1.35, 2.35], colorEnd: [0.15, 0.35, 0.95], alpha: 0.85, alphaEnd: 0, drag: 1.5,
      });
    }
  }

  _spawnCrimsonDeathGlyphs(x, y, z, count = 32) {
    if (!this.crimsonSys) return;
    const n = Math.max(8, Math.round(count * this.vfxConfig.particleDensity));
    for (let i = 0; i < n; i++) {
      const a = srnd() * Math.PI * 2;
      const sp = 0.55 + srnd() * 2.1;
      this.crimsonSys.spawn({
        x: x + (srnd() - 0.5) * 0.65,
        y: y + (srnd() - 0.5) * 0.85,
        z: z + (srnd() - 0.5) * 0.65,
        vx: Math.cos(a) * sp,
        vy: 0.85 + srnd() * 2.1,
        vz: Math.sin(a) * sp,
        life: 0.55 + srnd() * 0.48,
        size: (0.14 + srnd() * 0.16) * this.vfxConfig.glyphSize,
        sizeEnd: 0.04,
        glyph: 'ooooooOOOO00°°*',
        color: i % 5 === 0 ? [2.15, 0.72, 0.58] : [1.75, 0.16, 0.16],
        colorEnd: [0.35, 0.02, 0.04],
        alpha: 0.95,
        alphaEnd: 0,
        drag: 1.85,
      });
    }
  }

  _updateAuraAndHalo(dt, time) {
    const p = this.player;
    const setOn = this.isSetActive() && !!p?.alive;
    if (!setOn) {
      if (this.haloMesh) this.haloMesh.visible = false;
      if (this._auraLight) this._auraLight.intensity = 0;
      return;
    }

    const r = p.rig;
    if (r?.head) {
      r.head.getWorldPosition(_vHead);
      if (this.haloMesh) {
        this.haloMesh.visible = true;
        this.haloMesh.position.set(_vHead.x, _vHead.y + 0.42 + Math.sin(time * 2.6) * 0.02, _vHead.z);
        this.haloMesh.rotation.y = fin(p.yaw, 0);
        const s = this.awakened.active ? 1.24 + Math.sin(time * 5.0) * 0.04 : 1.0;
        this.haloMesh.scale.setScalar(s);
        this.haloMat.uniforms.uPower.value = (this.awakened.active ? 1.45 : 0.92) * this.vfxConfig.intensity;
        this.haloMat.uniforms.uAwake.value = this.awakened.active ? 1.0 : 0.0;
      }

      // Azure flame-like & circular glyph crown + subtle hand aura particles
      if (this.auraSys) {
        const rate = (this.awakened.active ? 54 : 26) * this.vfxConfig.particleDensity;
        this._auraAcc += dt * rate;
        while (this._auraAcc >= 1) {
          this._auraAcc -= 1;
          const ang = srnd() * Math.PI * 2;
          const rad = 0.09 + srnd() * 0.16;
          this.auraSys.spawn({
            x: _vHead.x + Math.cos(ang) * rad,
            y: _vHead.y + 0.22 + srnd() * 0.14,
            z: _vHead.z + Math.sin(ang) * rad,
            vx: (srnd() - 0.5) * 0.25,
            vy: 0.45 + srnd() * 0.65,
            vz: (srnd() - 0.5) * 0.25,
            life: 0.42 + srnd() * 0.34,
            size: (0.11 + srnd() * 0.09) * this.vfxConfig.glyphSize,
            sizeEnd: 0.03,
            glyph: 'o°*+.:',
            color: srnd() < 0.25 ? [1.25, 1.85, 2.45] : [0.45, 1.15, 2.05],
            colorEnd: [0.12, 0.35, 0.85],
            alpha: this.awakened.active ? 0.95 : 0.78,
            alphaEnd: 0,
            drag: 1.6,
          });
        }
        // Subtle blue energy highlights round the wrists
        if (r.arms?.R?.fore && r.arms?.L?.fore && srnd() < dt * (this.awakened.active ? 18 : 7)) {
          r.arms.R.fore.getWorldPosition(_vHandR);
          r.arms.L.fore.getWorldPosition(_vHandL);
          const hand = srnd() < 0.5 ? _vHandR : _vHandL;
          this.auraSys.spawn({
            x: hand.x + (srnd() - 0.5) * 0.14, y: hand.y - 0.14 + (srnd() - 0.5) * 0.12, z: hand.z + (srnd() - 0.5) * 0.14,
            vx: (srnd() - 0.5) * 0.3, vy: 0.35 + srnd() * 0.45, vz: (srnd() - 0.5) * 0.3,
            life: 0.32, size: 0.12 * this.vfxConfig.glyphSize, sizeEnd: 0.03,
            glyph: 'o*·', color: [0.55, 1.35, 2.25], colorEnd: [0.15, 0.4, 0.9], alpha: 0.72, alphaEnd: 0, drag: 2.0,
          });
        }
      }

      if (this.game?.lights?.add) {
        if (!this._auraLight) {
          this._auraLight = this.game.lights.add({ x: _vHead.x, y: _vHead.y + 0.35, z: _vHead.z, color: [0.35, 0.78, 1.35], intensity: 0, radius: 5.5, flicker: 0.05 });
        }
        if (this._auraLight) {
          this._auraLight.x = _vHead.x;
          this._auraLight.y = _vHead.y + 0.35;
          this._auraLight.z = _vHead.z;
          this._auraLight.intensity = (this.awakened.active ? 1.55 : 0.72) * this.vfxConfig.intensity;
          this._auraLight.radius = this.awakened.active ? 8.2 : 5.4;
        }
      }
    }
  }

  _updateSwordTrail(dt) {
    const tObj = this.trail;
    const p = this.player;
    if (!tObj || !p?.rig?.sword || !this.isSetActive() || !p.alive) {
      if (tObj?.mesh) tObj.mesh.visible = false;
      return;
    }

    const activeSwing = p.state === 'attack' || p.state === 'parry' || p.state === 'charge' || this.slashes.length > 0;
    const pts = this._trailPts;
    for (let i = 0; i < TRAIL_SAMPLES; i++) pts[i].age += dt;

    if (activeSwing) {
      p.rig.sword.updateMatrixWorld?.(true);
      _vBase.set(0, 0, KATANA_V1_DIMS.forte).applyMatrix4(p.rig.sword.matrixWorld);
      _vTip.set(0, 0, KATANA_V1_DIMS.drawnTip).applyMatrix4(p.rig.sword.matrixWorld);
      for (let i = TRAIL_SAMPLES - 1; i > 0; i--) {
        Object.assign(pts[i], pts[i - 1]);
      }
      pts[0].bx = _vBase.x; pts[0].by = _vBase.y; pts[0].bz = _vBase.z;
      pts[0].tx = _vTip.x; pts[0].ty = _vTip.y; pts[0].tz = _vTip.z;
      pts[0].age = 0;

      // Fine trailing crimson blade embers
      if (this.crimsonSys && p.state === 'attack') {
        this._bladeAcc += dt * 42 * this.vfxConfig.particleDensity;
        while (this._bladeAcc >= 1) {
          this._bladeAcc -= 1;
          const u = srnd();
          this.crimsonSys.spawn({
            x: _vBase.x + (_vTip.x - _vBase.x) * u,
            y: _vBase.y + (_vTip.y - _vBase.y) * u,
            z: _vBase.z + (_vTip.z - _vBase.z) * u,
            vx: (srnd() - 0.5) * 1.1, vy: 0.4 + srnd() * 0.9, vz: (srnd() - 0.5) * 1.1,
            life: 0.28 + srnd() * 0.22,
            size: 0.14 * this.vfxConfig.glyphSize, sizeEnd: 0.03,
            glyph: '*+.:', color: [1.95, 0.32, 0.24], colorEnd: [0.45, 0.04, 0.05], alpha: 0.88, alphaEnd: 0, drag: 2.2,
          });
        }
      }
    }

    const maxLife = Math.max(0.08, this.vfxConfig.trailLifetime);
    const anyLive = pts[0].age < maxLife && (pts[0].tx !== 0 || pts[1].tx !== 0);
    if (!anyLive) {
      tObj.mesh.visible = false;
      return;
    }

    const pos = tObj.posAttr.array;
    const usable = Math.max(4, Math.min(TRAIL_SAMPLES, Math.round(TRAIL_SAMPLES * clamp(this.vfxConfig.trailLength, 0.35, 1.0))));
    for (let i = 0; i < TRAIL_SAMPLES; i++) {
      const idx = Math.min(i, usable - 1);
      const s = pts[idx].age < maxLife ? pts[idx] : pts[0];
      pos[i * 6] = s.bx; pos[i * 6 + 1] = s.by; pos[i * 6 + 2] = s.bz;
      pos[i * 6 + 3] = s.tx; pos[i * 6 + 4] = s.ty; pos[i * 6 + 5] = s.tz;
    }
    tObj.posAttr.needsUpdate = true;
    tObj.mat.uniforms.uOpacity.value = clamp(1 - pts[0].age / maxLife, 0, 1) * 0.85;
    tObj.mat.uniforms.uIntensity.value = this.vfxConfig.intensity;
    tObj.mat.uniforms.uAzure.value = this.awakened.active ? 1.0 : 0.0;
    tObj.mesh.visible = true;
  }

  _updateSlashes(dt) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.t += dt;
      const u = clamp(s.t / s.dur, 0, 1);
      s.mat.uniforms.uProgress.value = u;
      s.mat.uniforms.uIntensity.value = this.vfxConfig.intensity;
      s.mat.uniforms.uReducedFlash.value = this.vfxConfig.reducedFlash ? 1.0 : 0.0;
      s.mat.uniforms.uBloomGain.value = this.vfxConfig.bloomScale;

      // Delayed energy explosion & directional hit check during explosive peak!
      if (!s.detonated && u >= (s.kind === 'crimson_horizon' ? 0.25 : 0.16)) {
        s.detonated = true;
        if (s.kind === 'crimson_horizon' && this.vfxConfig.cameraShake) this.game?.shake?.(0.32);
        const targets = this._collectTargets();
        for (const tg of targets) {
          if (s.hitSet.has(tg.entity)) continue;
          if (s.kind === 'crimson_horizon') {
            const dx = tg.x - s.x0, dz = tg.z - s.z0;
            const proj = dx * s.fx + dz * s.fz;
            if (proj < -0.5 || proj > s.def.range + tg.r) continue;
            const perp = Math.abs(dx * -s.fz + dz * s.fx);
            if (perp <= s.def.width + tg.r && !this._checkObstacleBlocked(s.x0, s.z0, tg.x, tg.z)) {
              s.hitSet.add(tg.entity);
              this._applyAbilityDamage(tg, s.def, s.def.damage, s.def.posture, tg.x, s.y, tg.z);
            }
          } else {
            const dist = Math.hypot(tg.x - s.x0, tg.z - s.z0);
            if (dist <= s.def.range * 0.72 + tg.r) {
              s.hitSet.add(tg.entity);
              this._applyAbilityDamage(tg, s.def, s.def.damage, s.def.posture, tg.x, s.y, tg.z);
            }
          }
        }
      }

      // Stream residual particles & circular glyph bursts during eruption/dissipation
      if (this.crimsonSys && u >= 0.20 && u <= 0.92) {
        s.trailAcc += dt * (u < 0.65 ? 65 : 32) * this.vfxConfig.particleDensity;
        while (s.trailAcc >= 1) {
          s.trailAcc -= 1;
          const offL = (srnd() - 0.5) * (s.kind === 'crimson_horizon' ? s.def.range * 0.95 : s.def.range * 1.1);
          const hx = (s.kind === 'crimson_horizon' ? s.x0 + s.fx * (s.def.range * 0.45) : s.x0) + (-s.fz) * 0.1 + s.fx * (srnd() - 0.5) * 1.2 + (-s.fz) * offL * (s.kind === 'crimson_horizon' ? 0 : 0.4) + s.fx * offL * 0.5;
          const hz = (s.kind === 'crimson_horizon' ? s.z0 + s.fz * (s.def.range * 0.45) : s.z0) + s.fz * offL * 0.5 + s.fx * (srnd() - 0.5) * 1.2;
          const isBlueSpark = s.kind === 'crimson_horizon' && srnd() < 0.14;
          this.crimsonSys.spawn({
            x: hx, y: s.y + (srnd() - 0.5) * 0.55, z: hz,
            vx: s.fx * (0.4 + srnd() * 1.5) + (srnd() - 0.5) * 1.8,
            vy: (srnd() - 0.35) * 1.6,
            vz: s.fz * (0.4 + srnd() * 1.5) + (srnd() - 0.5) * 1.8,
            life: 0.45 + srnd() * 0.35,
            size: (0.14 + srnd() * 0.16) * this.vfxConfig.glyphSize,
            sizeEnd: 0.03,
            glyph: s.kind === 'blood_moon_severance' ? 'ooOO°*+.' : '*+o°.:-',
            color: isBlueSpark ? [0.75, 1.55, 2.45] : [2.05, 0.28, 0.22],
            colorEnd: [0.35, 0.03, 0.05],
            alpha: 0.94, alphaEnd: 0, drag: 2.0,
          });
        }
      }

      if (s.t >= s.dur) {
        s.mesh.parent?.remove?.(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.slashes.splice(i, 1);
      }
    }
    if (this._abilityLight) {
      if (this.slashes.length === 0) {
        this._abilityLight.intensity = damp(this._abilityLight.intensity, 0, 8, dt);
      }
    }
  }

  _updateRevenants(dt) {
    if (!this.revenants.length) return;
    const targets = this._collectTargets();
    for (let i = this.revenants.length - 1; i >= 0; i--) {
      const rev = this.revenants[i];
      rev.t += dt;
      if (rev.t >= rev.dur) {
        this._spawnCrimsonDeathGlyphs(rev.position.x, rev.position.y + 0.9, rev.position.z, 38);
        rev.rig.dispose?.();
        this.revenants.splice(i, 1);
        continue;
      }
      // Ambient spectral red circular particles rising around summoned warriors
      if (this.crimsonSys && srnd() < dt * 16 * this.vfxConfig.particleDensity) {
        this.crimsonSys.spawn({
          x: rev.position.x + (srnd() - 0.5) * 0.65,
          y: rev.position.y + 0.25 + srnd() * 1.25,
          z: rev.position.z + (srnd() - 0.5) * 0.65,
          vx: (srnd() - 0.5) * 0.4, vy: 0.7 + srnd() * 0.9, vz: (srnd() - 0.5) * 0.4,
          life: 0.55, size: 0.14 * this.vfxConfig.glyphSize, sizeEnd: 0.04,
          glyph: 'oo°*', color: [1.75, 0.18, 0.18], colorEnd: [0.3, 0.02, 0.04], alpha: 0.85, alphaEnd: 0, drag: 1.4,
        });
      }

      // Find nearest alive target
      let best = null, bestD = Infinity;
      for (const tg of targets) {
        const d = Math.hypot(tg.x - rev.position.x, tg.z - rev.position.z);
        if (d < bestD && (!tg.entity || tg.entity.hp === undefined || tg.entity.hp > 0)) {
          bestD = d;
          best = tg;
        }
      }

      rev.cooldown = Math.max(0, rev.cooldown - dt);
      rev.atkT = Math.max(0, rev.atkT - dt);
      if (best) {
        const wantYaw = Math.atan2(best.x - rev.position.x, best.z - rev.position.z);
        rev.yaw = rev.yaw + wrapAngle(wantYaw - rev.yaw) * clamp(dt * 8, 0, 1);
        rev.rig.root.rotation.y = rev.yaw;
        if (bestD > 2.3 + best.r) {
          const spd = 4.6;
          rev.position.x += Math.sin(rev.yaw) * spd * dt;
          rev.position.z += Math.cos(rev.yaw) * spd * dt;
          this.game?.world?.resolve?.(rev.position, 0.48, 30, true);
        } else if (rev.cooldown <= 0) {
          rev.cooldown = 1.15;
          rev.atkT = 0.36;
          this._applyAbilityDamage(best, SAMURAI_V1_ABILITIES[4], 28, 22, best.x, best.y, best.z);
          this._spawnCrimsonDeathGlyphs(best.x, best.y, best.z, 10);
        }
      }
      // Subtle stride & katana slash animation
      const r = rev.rig;
      if (r.arms?.R?.upper) {
        const sw = rev.atkT > 0 ? Math.sin((1 - rev.atkT / 0.36) * Math.PI) * 1.9 : 0;
        r.arms.R.upper.rotation.set(-0.4 - sw, 0.25 * sw, -0.2);
      }
      if (r.legs?.R?.thigh && r.legs?.L?.thigh) {
        const w = best && bestD > 2.4 ? Math.sin(rev.t * 8.5) * 0.42 : 0;
        r.legs.R.thigh.rotation.x = w;
        r.legs.L.thigh.rotation.x = -w;
      }
    }
  }

  update(dt, time) {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const isNowActive = this.isSetActive();
    if (isNowActive !== this.lastActive) {
      this.onEquipmentChanged();
    }
    if (isNowActive) this._ensureResources();

    for (const id of SAMURAI_V1_ABILITY_IDS) {
      if (this.cooldowns[id] > 0) this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt);
    }
    if (this.awakened.active) {
      this.awakened.t += dt;
      if (this.awakened.t >= this.awakened.dur || !isNowActive) {
        this.awakened.active = false;
      }
    }

    this._updateAuraAndHalo(dt, time);
    this._updateSwordTrail(dt);
    this._updateSlashes(dt);
    this._updateRevenants(dt);
  }

  dispose() {
    this.onEquipmentChanged();
    if (this.haloMesh) {
      this.haloMesh.parent?.remove?.(this.haloMesh);
      this.haloMesh.geometry?.dispose?.();
      this.haloMat?.dispose?.();
      this.haloMesh = null;
    }
    if (this.trail) {
      this.trail.mesh.parent?.remove?.(this.trail.mesh);
      this.trail.geo?.dispose?.();
      this.trail.mat?.dispose?.();
      this.trail = null;
    }
  }
}
