import * as THREE from 'three';
import { gi } from '../glyphs.js';
import { FLAG } from '../materials.js';
import { COMMON_GLSL } from '../shaderLib.js';
import { TAU } from '../../core/math.js';

let skySeed = 0x517cc1b7;
const skrnd = () => (skySeed = (Math.imul(skySeed, 1664525) + 1013904223) >>> 0) / 4294967296;

/**
 * Reference-Accurate ASCII Sky Clouds & Cratered Moon Dome (`AsciiWeatherSky`).
 * Matches Reference Video 01 (`00:03` & `00:07.5` & `00:19`):
 * - Night storm sky quantized into discrete ASCII density characters (' ', '.', ':', '°', 'o', 'O', '0', '8')
 *   drifting across wind vectors with natural dark openings between cloud banks.
 * - Physically mirrored, crater-detailed Full Moon projected along sky moon direction
 *   so PlanarReflectionSystem reflects real-time moving clouds & lunar maria craters directly onto ponds.
 * - Storm lightning flashes illuminating cloud undersides naturally.
 */
export class AsciiWeatherSky {
  constructor(U, {
    radius = 165,
    moonDir = [0.06, 0.76, -0.65],
    moonBrightness = 1.0,
    cloudDensity = 0.62,
    cloudSpeed = 1.0,
    windDir = [0.85, 0.35],
    visible = true,
  } = {}) {
    const cloudChars = [' ', '.', ':', '°', 'o', 'O', '0', '8'].map((c) => gi(c));
    const mDir = new THREE.Vector3(...moonDir).normalize();

    this.uniforms = {
      ...U,
      uCloudG: { value: cloudChars },
      uSkyMoonDir: { value: mDir },
      uMoonRadius: { value: 0.195 }, // angular radius (rad) tuned for crisp pond reflection silhouette
      uMoonBrightness: { value: moonBrightness },
      uCloudDensity: { value: cloudDensity },
      uCloudSpeed: { value: cloudSpeed },
      uWindVec: { value: new THREE.Vector2(...windDir).normalize() },
      uStormFlash: { value: 0.0 },
      uSkyActive: { value: 1.0 },
      uCloudCellScale: { value: 132.0 },
    };

    const geo = new THREE.SphereGeometry(radius, 48, 32);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vLocalDir;
        varying vec3 vWorldPos;
        void main() {
          vLocalDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        ${COMMON_GLSL}
        uniform float uCloudG[8];
        uniform vec3 uSkyMoonDir;
        uniform float uMoonRadius;
        uniform float uMoonBrightness;
        uniform float uCloudDensity;
        uniform float uCloudSpeed;
        uniform vec2 uWindVec;
        uniform float uStormFlash;
        uniform float uSkyActive;
        uniform float uCloudCellScale;
        varying vec3 vLocalDir;
        varying vec3 vWorldPos;

        float fbm2d(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n0 = mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x);
          float n1 = mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x);
          return mix(n0, n1, f.y);
        }

        float fbmOctaves(vec2 p) {
          float s = 0.0;
          float a = 0.52;
          for (int i = 0; i < 4; i++) {
            s += a * fbm2d(p);
            p = p * 2.08 + vec2(13.1, 7.7);
            a *= 0.5;
          }
          return s;
        }

        // Rich cratered lunar highland & dark maria map on local disc coords (u, v in -1..1)
        float lunarAlbedo(vec2 uv) {
          float base = 0.76 + 0.18 * (fbmOctaves(uv * 2.6 + vec2(2.4, 1.1)) - 0.5);
          // Large dark lunar maria (Imbrium, Serenitatis, Tranquillitatis, Oceanus Procellarum silhouettes)
          float m1 = smoothstep(0.46, 0.14, length(uv - vec2(-0.24, 0.20)));
          float m2 = smoothstep(0.38, 0.12, length(uv - vec2(0.22, 0.18)));
          float m3 = smoothstep(0.34, 0.10, length(uv - vec2(0.38, -0.05)));
          float m4 = smoothstep(0.42, 0.14, length(uv - vec2(-0.34, -0.18)));
          float maria = clamp(m1 * 0.62 + m2 * 0.56 + m3 * 0.54 + m4 * 0.45, 0.0, 0.78);
          float fineMaria = fbmOctaves(uv * 7.2 + vec2(5.1, 3.8));
          maria *= (0.72 + 0.42 * fineMaria);
          // Bright Tycho-like ray crater bottom-center
          float tycho = exp(-length(uv - vec2(-0.08, -0.44)) * 7.2);
          float craterField = fbm2d(uv * 16.0);
          return clamp(base * (1.0 - maria) + tycho * 0.34 + (craterField - 0.5) * 0.14, 0.12, 1.0);
        }

        void main() {
          vec3 dir = normalize(vLocalDir);
          if (uSkyActive < 0.5) {
            gl_FragColor = vec4(0.008, 0.012, 0.020, ${FLAG.NONE.toFixed(1)});
            return;
          }

          // Horizon fade & sky UV dome coordinates
          float horiz = smoothstep(-0.06, 0.18, dir.y);
          float domeZ = max(dir.y + 0.18, 0.10);
          vec2 skyPlane = dir.xz / domeZ;

          // Quantize sky onto crisp world/angular ASCII grid matching Reference 01 cloud banks
          vec2 azEl = vec2(atan(dir.x, -dir.z), asin(clamp(dir.y, -1.0, 1.0)));
          vec2 cellSpace = azEl * vec2(uCloudCellScale, uCloudCellScale * 0.85);
          vec2 cell = floor(cellSpace);
          vec2 local = fract(cellSpace);
          vec2 dx = dFdx(cellSpace);
          vec2 dy = dFdy(cellSpace);

          // Sample cloud density per cell center so characters never shear mid-glyph
          vec2 cellDirAzEl = (cell + 0.5) / vec2(uCloudCellScale, uCloudCellScale * 0.85);
          vec3 cellDir = normalize(vec3(
            sin(cellDirAzEl.x) * cos(cellDirAzEl.y),
            sin(cellDirAzEl.y),
            -cos(cellDirAzEl.x) * cos(cellDirAzEl.y)
          ));
          vec2 cellPlane = cellDir.xz / max(cellDir.y + 0.18, 0.10);
          vec2 flow = uWindVec * (uTime * 0.045 * max(uCloudSpeed, 0.05));
          float cNoiseA = fbmOctaves(cellPlane * 0.58 - flow);
          float cNoiseB = fbmOctaves(cellPlane * 1.45 - flow * 1.5 + vec2(4.2, 8.6));
          float cloudVal = cNoiseA * 0.68 + cNoiseB * 0.32;
          float cover = smoothstep(0.72 - uCloudDensity * 0.45, 0.96 - uCloudDensity * 0.25, cloudVal) * horiz;

          // Cratered Moon along uSkyMoonDir
          vec3 mDir = normalize(uSkyMoonDir);
          vec3 mRight = normalize(cross(vec3(0.0, 1.0, 0.0), mDir));
          vec3 mUp = cross(mDir, mRight);
          float mCos = dot(dir, mDir);
          float moonAng = acos(clamp(mCos, -1.0, 1.0));
          float moonHit = 1.0 - smoothstep(uMoonRadius * 0.94, uMoonRadius * 1.02, moonAng);
          float moonHalo = exp(-max(moonAng - uMoonRadius, 0.0) * 6.5) * 0.32;

          vec2 mUv = vec2(dot(dir, mRight), dot(dir, mUp)) / max(uMoonRadius, 0.01);
          vec2 cUv = vec2(dot(cellDir, mRight), dot(cellDir, mUp)) / max(uMoonRadius, 0.01);
          float lunarShade = length(cUv) <= 1.04 ? lunarAlbedo(cUv) : 0.0;
          float moonMask = 1.0 - smoothstep(0.95, 1.02, length(cUv));

          // Combine ASCII cloud glyph mask & Moon ASCII luminance
          float charIdx = uCloudG[int(clamp(floor(cover * 7.49), 0.0, 7.0))];
          if (moonMask > 0.15) {
            float ml = clamp(lunarShade * 0.95, 0.0, 1.0);
            charIdx = uCloudG[int(clamp(floor(ml * 7.8), 1.0, 7.0))];
          }
          float gMask = smoothstep(0.14, 0.54, glyphGrad(charIdx, local, dx, dy));

          // Nocturnal dark obsidian sky base calibrated for HDR+Bloom pipeline + crisp cloud/Moon reflection
          vec3 skyBg = vec3(0.0022, 0.0040, 0.0076);
          vec3 cloudCol = mix(vec3(0.026, 0.042, 0.068), vec3(0.115, 0.155, 0.215), cover) + vec3(0.24, 0.32, 0.46) * uStormFlash;
          vec3 col = mix(skyBg, cloudCol, gMask * smoothstep(0.04, 0.72, cover) * 0.85);

          // Lunar cratered ASCII disc (partially veiled when thick clouds drift directly across!)
          vec3 moonInk = vec3(0.48, 0.56, 0.68) * (lunarShade * uMoonBrightness);
          float cloudVeil = clamp(cover * 0.46, 0.0, 0.58);
          col = mix(col, moonInk * (0.20 + 0.80 * gMask) + skyBg * 0.12, moonMask * (1.0 - cloudVeil));
          col += vec3(0.028, 0.046, 0.082) * moonHalo * uMoonBrightness * (1.0 - cloudVeil * 0.6);

          // Occasional distant lightning vein in upper cloud horizon
          if (uStormFlash > 0.05) {
            float boltLine = exp(-abs(dir.x - sin(dir.y * 28.0 + uTime * 3.0) * 0.03 - 0.14) * 180.0) * smoothstep(0.12, 0.42, dir.y);
            col += vec3(0.95, 1.0, 1.15) * boltLine * uStormFlash * 2.2;
          }

          gl_FragColor = vec4(col, ${FLAG.NONE.toFixed(1)});
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      fog: false,
    });

    this.geometry = geo;
    this.material = mat;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'asciiWeatherSkyDome';
    this.mesh.visible = visible;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -20;

    this._flashT = 0;
    this._nextBolt = 3.5;
  }

  followCamera(pos) {
    if (!pos) return;
    this.mesh.position.set(pos.x, 0, pos.z);
  }

  triggerFlash(strength = 0.85) {
    this._flashT = Math.max(this._flashT, strength);
  }

  update(dt, {
    cloudDensity,
    cloudSpeed,
    moonBrightness,
    windX = 0.85,
    windZ = 0.35,
    stormIntensity = 0,
    cameraPos = null,
  } = {}) {
    if (cameraPos) this.followCamera(cameraPos);
    if (cloudDensity !== undefined) this.uniforms.uCloudDensity.value = cloudDensity;
    if (cloudSpeed !== undefined) this.uniforms.uCloudSpeed.value = cloudSpeed;
    if (moonBrightness !== undefined) this.uniforms.uMoonBrightness.value = moonBrightness;
    const wl = Math.hypot(windX, windZ);
    if (wl > 1e-4) this.uniforms.uWindVec.value.set(windX / wl, windZ / wl);

    if (stormIntensity > 0.45) {
      this._nextBolt -= dt;
      if (this._nextBolt <= 0) {
        this._nextBolt = 3.2 + skrnd() * 5.8;
        this._flashT = 0.55 + stormIntensity * 0.45;
      }
    }
    if (this._flashT > 0.001) {
      this._flashT *= Math.exp(-dt * 7.5);
    } else {
      this._flashT = 0;
    }
    this.uniforms.uStormFlash.value = this._flashT;
  }

  dispose() {
    this.geometry?.dispose?.();
    this.material?.dispose?.();
  }
}

const RFIELDS = 14;
// 0 x,1 y,2 z,3 vx,4 vy,5 vz,6 age,7 life,8 size,9 alpha,10 glyph,11 rot,12 stretch,13 kind(0 streak, 1 impact)

/**
 * True 3D World-Space Diagonal ASCII Rain Particle System (`AsciiRainSystem`).
 * Matches Reference Video 01 (`00:03`, `00:11.5`, `00:33.5`):
 * - Crisp diagonal wind-driven '/', '|', '\', '.', "'" rain streaks across 3 world depth layers.
 * - Spawns circular ('o', '°', '·', '.') tiny water-surface splashes & couples localized rain impulses
 *   into any registered GpuRippleSimulation / WaterInteractionBus!
 */
export class AsciiRainSystem {
  constructor(U, {
    max = 2000,
    waterY = 0.05,
    area = [32, 26],
  } = {}) {
    this.max = max;
    this.waterY = waterY;
    this.area = area;
    this.count = 0;
    this.data = new Float32Array(max * RFIELDS);
    this.intensity = 0.0;
    this.windX = 2.6;
    this.windZ = 0.6;
    this.fallSpeed = 16.5;
    this.glyphScale = 1.0;
    this._acc = 0;

    this._streakGlyphs = ['/', '/', '|', "'", '.'].map((c) => gi(c));
    this._splashGlyphs = ['o', '°', '.', '·'].map((c) => gi(c));

    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    geo.setAttribute('uv', base.attributes.uv);

    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.iData = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.iColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this._rPos = { start: 0, count: 0 };
    this._rData = { start: 0, count: 0 };
    this._rColor = { start: 0, count: 0 };

    geo.setAttribute('iPos', this.iPos);
    geo.setAttribute('iData', this.iData);
    geo.setAttribute('iColor', this.iColor);
    geo.instanceCount = 0;
    this.geometry = geo;

    this.uniforms = {
      uGlyphAtlas: U.uGlyphAtlas,
      uCamRight: U.uCamRight,
      uCamUp: U.uCamUp,
      uDepth: { value: null },
      uRes: U.uResolution,
      uNear: { value: 1 },
      uFar: { value: 200 },
      uSoft: { value: 0.32 },
    };

    this.material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec3 iPos;
        attribute vec4 iData;  // size, glyph, rot, stretch
        attribute vec4 iColor; // rgb, alpha
        uniform vec3 uCamRight;
        uniform vec3 uCamUp;
        varying vec2 vUv;
        varying vec4 vCol;
        varying float vGlyph;
        varying float vViewZ;
        void main() {
          float c = cos(iData.z), s = sin(iData.z);
          vec2 p = position.xy;
          p.y *= 1.0 + iData.w;
          vec2 r = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * iData.x;
          vec3 w = iPos + uCamRight * r.x + uCamUp * r.y;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          vViewZ = -mv.z;
          gl_Position = projectionMatrix * mv;
          vUv = uv;
          vCol = iColor;
          vGlyph = iData.y;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGlyphAtlas;
        uniform sampler2D uDepth;
        uniform vec2 uRes;
        uniform float uNear;
        uniform float uFar;
        uniform float uSoft;
        varying vec2 vUv;
        varying vec4 vCol;
        varying float vGlyph;
        varying float vViewZ;
        void main() {
          float col = mod(vGlyph, 16.0);
          float row = floor(vGlyph / 16.0);
          vec2 atlasUv = vec2((col + vUv.x) / 16.0, 1.0 - (row + 1.0 - vUv.y) / 8.0);
          float a = texture2D(uGlyphAtlas, atlasUv).a;
          float gMask = smoothstep(0.18, 0.56, a);
          if (gMask < 0.04) discard;
          float soft = 1.0;
          if (uSoft > 0.001) {
            float sd = texture2D(uDepth, gl_FragCoord.xy / max(uRes, vec2(1.0))).r;
            if (sd < 0.9999) {
              float nz = sd * 2.0 - 1.0;
              float sz = (2.0 * uNear * uFar) / max(uFar + uNear - nz * (uFar - uNear), 1e-4);
              soft = clamp((sz - vViewZ) / max(uSoft, 0.01), 0.0, 1.0);
            }
          }
          float alpha = gMask * vCol.a * soft;
          if (alpha < 0.015) discard;
          gl_FragColor = vec4(vCol.rgb, alpha);
        }
      `,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.name = 'asciiRainParticles';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  _spawnStreak(fx, fz, fy) {
    if (this.count >= this.max) return;
    const i = this.count++;
    const k = i * RFIELDS;
    const d = this.data;
    const wx = this.windX * (0.85 + skrnd() * 0.35);
    const wz = this.windZ * (0.85 + skrnd() * 0.35);
    const vy = -(this.fallSpeed * (0.85 + skrnd() * 0.35));
    const speedRatio = Math.atan2(wx, -vy);
    const rot = -speedRatio * 0.85;
    d[k] = fx + (skrnd() - 0.5) * this.area[0];
    d[k + 1] = fy + 9.0 + skrnd() * 7.5;
    d[k + 2] = fz + (skrnd() - 0.5) * this.area[1] - 2.0;
    d[k + 3] = wx;
    d[k + 4] = vy;
    d[k + 5] = wz;
    d[k + 6] = 0;
    d[k + 7] = 0.85 + skrnd() * 0.45;
    d[k + 8] = (0.14 + skrnd() * 0.09) * this.glyphScale;
    d[k + 9] = 0.34 + skrnd() * 0.36;
    d[k + 10] = this._streakGlyphs[Math.floor(skrnd() * this._streakGlyphs.length)];
    d[k + 11] = rot;
    d[k + 12] = 1.65 + skrnd() * 1.45; // vertical streak elongation matching Ref 01 diagonal rain
    d[k + 13] = 0;
  }

  _spawnSplash(x, y, z) {
    if (this.count >= this.max) return;
    const i = this.count++;
    const k = i * RFIELDS;
    const d = this.data;
    d[k] = x;
    d[k + 1] = y + 0.04;
    d[k + 2] = z;
    d[k + 3] = (skrnd() - 0.5) * 0.65;
    d[k + 4] = 0.65 + skrnd() * 0.85;
    d[k + 5] = (skrnd() - 0.5) * 0.65;
    d[k + 6] = 0;
    d[k + 7] = 0.18 + skrnd() * 0.16;
    d[k + 8] = (0.10 + skrnd() * 0.08) * this.glyphScale;
    d[k + 9] = 0.55 + skrnd() * 0.3;
    d[k + 10] = this._splashGlyphs[Math.floor(skrnd() * this._splashGlyphs.length)];
    d[k + 11] = 0;
    d[k + 12] = 0;
    d[k + 13] = 1;
  }

  update(dt, focus, waterHitCb = null) {
    if (!(dt > 0)) return;
    const safeDt = Math.min(0.04, dt);
    const fx = focus?.x ?? 0;
    const fy = focus?.y ?? 0;
    const fz = focus?.z ?? 0;

    if (this.intensity > 0.02) {
      this._acc += safeDt * (360 * this.intensity);
      let n = Math.min(40, Math.floor(this._acc));
      this._acc -= Math.floor(this._acc);
      while (n-- > 0) this._spawnStreak(fx, fz, fy);
    } else {
      this._acc = 0;
    }

    const d = this.data;
    const groundY = this.waterY;
    let w = 0;
    let splashBudget = 8;
    for (let i = 0; i < this.count; i++) {
      const k = i * RFIELDS;
      const age = d[k + 6] + safeDt;
      const life = d[k + 7];
      if (age >= life) continue;

      let x = d[k] + d[k + 3] * safeDt;
      let y = d[k + 1] + d[k + 4] * safeDt;
      let z = d[k + 2] + d[k + 5] * safeDt;
      const kind = d[k + 13];
      if (kind === 1) d[k + 4] -= 5.8 * safeDt;

      if (kind === 0 && y <= groundY) {
        if (splashBudget > 0 && waterHitCb) {
          if (waterHitCb(x, z)) {
            this._spawnSplash(x, groundY, z);
            splashBudget--;
          }
        }
        continue;
      }

      const b = w * RFIELDS;
      d[b] = x; d[b + 1] = y; d[b + 2] = z;
      d[b + 3] = d[k + 3]; d[b + 4] = d[k + 4]; d[b + 5] = d[k + 5];
      d[b + 6] = age; d[b + 7] = life;
      d[b + 8] = d[k + 8]; d[b + 9] = d[k + 9]; d[b + 10] = d[k + 10];
      d[b + 11] = d[k + 11]; d[b + 12] = d[k + 12]; d[b + 13] = kind;
      w++;
    }
    this.count = w;

    const pArr = this.iPos.array;
    const dArr = this.iData.array;
    const cArr = this.iColor.array;
    for (let i = 0; i < w; i++) {
      const k = i * RFIELDS;
      const t = d[k + 6] / d[k + 7];
      const alpha = d[k + 9] * (d[k + 13] === 1 ? (1 - t) : Math.sin(Math.min(1, t) * Math.PI) * 0.92 + 0.08);
      const i3 = i * 3, i4 = i * 4;
      pArr[i3] = d[k]; pArr[i3 + 1] = d[k + 1]; pArr[i3 + 2] = d[k + 2];
      dArr[i4] = d[k + 8]; dArr[i4 + 1] = d[k + 10]; dArr[i4 + 2] = d[k + 11]; dArr[i4 + 3] = d[k + 12];
      cArr[i4] = 0.72; cArr[i4 + 1] = 0.80; cArr[i4 + 2] = 0.92; cArr[i4 + 3] = alpha;
    }

    this.geometry.instanceCount = w;
    this.mesh.visible = w > 0;
    if (w > 0) {
      this._rPos.count = w * 3;
      this._rData.count = w * 4;
      this._rColor.count = w * 4;
      this.iPos.updateRanges[0] = this._rPos;
      this.iData.updateRanges[0] = this._rData;
      this.iColor.updateRanges[0] = this._rColor;
      this.iPos.needsUpdate = true;
      this.iData.needsUpdate = true;
      this.iColor.needsUpdate = true;
    }
  }

  clear() {
    this.count = 0;
    this._acc = 0;
    this.geometry.instanceCount = 0;
    this.mesh.visible = false;
  }

  dispose() {
    this.geometry?.dispose?.();
    this.material?.dispose?.();
  }
}
