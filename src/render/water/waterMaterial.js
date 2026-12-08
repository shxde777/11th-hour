import * as THREE from 'three';
import { gis } from '../glyphs.js';
import { COMMON_GLSL, WATER_RIPPLE_SLOTS } from '../shaderLib.js';
import { FLAG } from '../materials.js';

/**
 * Unified Physical + Hybrid-ASCII Reflective Water Material (`src/render/water/waterMaterial.js`).
 * Combines:
 *  - Ping-pong GPU wave heightfield normals & foam (with analytical fallback when disabled / distant)
 *  - Interactive concentric ring slots (`uWaterRipples`) & rain pings
 *  - Oblique-clipped Planar Reflection sampling (`tRefl`) warped by wave slope
 *  - Underwater scene color refraction (`tSceneColor`) & linear depth Beer-Lambert absorption (`tSceneDepth`)
 *  - Soft shoreline feathering & submerged stone foam collars
 *  - Clean `FLAG.NONE (0.0)` pass-through + in-shader micro ASCII glint highlights
 *  - Diagnostic Debug Modes (`0 = Full`, `1 = Reflection`, `2 = Ripple Field`, `3 = Depth/Refraction`, `4 = Normals`)
 */
export function createReflectiveWaterMaterial(U, {
  waterY = 0.05,
  spillX = 0,
  spillZ = -17.5,
  flowDir = [0, 1],
  flowSpeed = 1.0,
  distortionScale = 1.0,
  refractEnabled = true,
  isStream = false,
} = {}) {
  const waveGlyphs = gis(' .,-~o°*');
  const asciiSurfaceGlyphs = gis(' .:-=°oO08');
  const streamGlyphs = gis(' .:2~=°oO0');
  return new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uWaveG: { value: waveGlyphs },
      uSurfG: { value: asciiSurfaceGlyphs },
      uStreamG: { value: streamGlyphs },
      uWaterY: { value: waterY },
      uSpillSpot: { value: new THREE.Vector2(spillX, spillZ) },
      uFlowDir: { value: new THREE.Vector2(flowDir[0], flowDir[1]) },
      uFlowSpeed: { value: flowSpeed },
      uDistortion: { value: distortionScale },
      uRain: { value: 0 },
      uReflEnable: { value: 1 },
      uRefractEnable: { value: refractEnabled ? 1 : 0 },
      uSimEnabled: { value: 1 },
      uDebugMode: { value: 0 }, // 0: Full | 1: Refl | 2: Heightfield | 3: Depth/Refract | 4: Normals
      uFloatEnc: { value: 1 },
      uMistIntensity: { value: 1.0 },
      uReflStrength: { value: 1.0 },
      uRefractStrength: { value: 1.0 },
      uFoamDensity: { value: 1.0 },
      uGlyphScale: { value: 1.0 },
      uAsciiWaterAmount: { value: 1.0 },
      uRoughness: { value: 0.16 },
      tHeight: { value: null },
      uSimBounds: { value: new THREE.Vector4(0, -15.5, 22, 128) },
      uIsStream: { value: isStream ? 1.0 : 0.0 },
      tRefl: { value: null },
      tSceneDepth: { value: null },
      tSceneColor: { value: null },
      uReflMatrix: { value: new THREE.Matrix4() },
      uReflOn: { value: 0 },
      uDepthReady: { value: 0 },
      uRefractReady: { value: 0 },
      uInvViewProj: { value: new THREE.Matrix4() },
      uNear: { value: 1 },
      uFar: { value: 200 },
      uRes: { value: new THREE.Vector2(1280, 720) },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uReflMatrix;
      attribute float aShore;
      varying vec3 vW;
      varying vec4 vReflCoord;
      varying float vShore;
      varying float vViewZ;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vShore = aShore;
        vReflCoord = uReflMatrix * wp;
        vec4 mv = viewMatrix * wp;
        vViewZ = -mv.z;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}
      #define WATER_RIPPLES ${WATER_RIPPLE_SLOTS}
      uniform vec4 uWaterRipples[WATER_RIPPLES];
      uniform vec2 uSpillSpot;
      uniform vec2 uFlowDir;
      uniform float uFlowSpeed;
      uniform float uDistortion;
      uniform float uRain;
      uniform float uReflEnable;
      uniform float uRefractEnable;
      uniform float uSimEnabled;
      uniform float uDebugMode;
      uniform float uFloatEnc;
      uniform float uWaterY;
      uniform float uIsStream;
      uniform float uReflStrength;
      uniform float uRefractStrength;
      uniform float uFoamDensity;
      uniform float uGlyphScale;
      uniform float uAsciiWaterAmount;
      uniform float uRoughness;
      uniform float uWaveG[8];
      uniform float uSurfG[10];
      uniform float uStreamG[10];
      uniform sampler2D tHeight;
      uniform vec4 uSimBounds;
      uniform sampler2D tRefl;
      uniform sampler2D tSceneDepth;
      uniform sampler2D tSceneColor;
      uniform float uReflOn;
      uniform float uDepthReady;
      uniform float uRefractReady;
      uniform float uNear;
      uniform float uFar;
      uniform vec2 uRes;

      varying vec3 vW;
      varying vec4 vReflCoord;
      varying float vShore;
      varying float vViewZ;
      varying vec2 vUv;

      float linSceneDepth(vec2 uv) {
        float z = texture2D(tSceneDepth, clamp(uv, vec2(0.001), vec2(0.999))).r * 2.0 - 1.0;
        return (2.0 * uNear * uFar) / max(uFar + uNear - z * (uFar - uNear), 1e-4);
      }

      float waveNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
          mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      vec2 decodeHeightFoam(vec4 tex) {
        float h = uFloatEnc > 0.5 ? tex.r : (tex.r - 0.5) * 1.7;
        return vec2(h, tex.b);
      }

      // Deterministic driver-safe ASCII water glyph picker (zero dynamic uniform array indexing quirks)
      float pickSurfGlyph(float lvl) {
        if (lvl < 0.16) return uSurfG[1]; // '.'
        if (lvl < 0.28) return uSurfG[2]; // ':'
        if (lvl < 0.42) return uSurfG[3]; // '-'
        if (lvl < 0.54) return uSurfG[4]; // '°'
        if (lvl < 0.72) return uSurfG[5]; // 'o' (dominant calm water glyph)
        if (lvl < 0.85) return uSurfG[6]; // 'O'
        if (lvl < 0.94) return uSurfG[7]; // '0'
        return uSurfG[8];                 // '8'
      }

      float pickStreamGlyph(float lvl) {
        if (lvl < 0.18) return uStreamG[1]; // '.'
        if (lvl < 0.30) return uStreamG[2]; // ':'
        if (lvl < 0.42) return uStreamG[4]; // '~'
        if (lvl < 0.56) return uStreamG[6]; // '°'
        if (lvl < 0.78) return uStreamG[7]; // 'o' (dominant flowing circular glyph)
        if (lvl < 0.90) return uStreamG[8]; // 'O'
        return uStreamG[9];                 // '0'
      }

      float pickWaveGlyph(float lvl) {
        if (lvl < 0.20) return uWaveG[1]; // '.'
        if (lvl < 0.36) return uWaveG[3]; // '-'
        if (lvl < 0.52) return uWaveG[4]; // '~'
        if (lvl < 0.78) return uWaveG[5]; // 'o'
        if (lvl < 0.91) return uWaveG[6]; // '°'
        return uWaveG[7];                 // '*'
      }

      void main() {
        float gScale = max(uGlyphScale, 0.35);
        vec2 cellSize = vec2(0.115, 0.140) * gScale;
        vec2 flowN = length(uFlowDir) > 1e-4 ? normalize(uFlowDir) : vec2(0.0, 1.0);
        float flowAdv = uTime * max(uFlowSpeed, 0.25) * (uIsStream > 0.5 ? 2.15 : 0.14);
        vec2 advPos = vW.xz - flowN * flowAdv;
        vec2 cellPos = advPos / cellSize;
        vec2 cell = floor(cellPos);
        vec2 local = fract(cellPos);
        vec2 dx = dFdx(cellPos);
        vec2 dy = dFdy(cellPos);

        // High-definition world-cell for calm reflections so lunar craters & warrior silhouettes stay crisp
        vec2 staticCellSize = vec2(0.072, 0.088) * gScale;
        vec2 staticPos = vW.xz / staticCellSize;
        vec2 staticCell = floor(staticPos);
        vec2 staticLocal = fract(staticPos);
        vec2 sdx = dFdx(staticPos);
        vec2 sdy = dFdy(staticPos);

        // 1. Sample GPU Ping-Pong Heightfield Domain + Gradient Normals + Churn Foam
        float simH = 0.0;
        float simFoam = 0.0;
        vec2 simGrad = vec2(0.0);
        if (uSimEnabled > 0.5 && uSimBounds.w > 1.5 && uSimBounds.z > 0.5) {
          vec2 simUv = (vW.xz - uSimBounds.xy + uSimBounds.z * 0.5) / uSimBounds.z;
          float inBox = step(0.02, simUv.x) * step(simUv.x, 0.98) * step(0.02, simUv.y) * step(simUv.y, 0.98);
          if (inBox > 0.5) {
            float eps = 1.0 / max(uSimBounds.w, 16.0);
            vec4 sC = texture2D(tHeight, simUv);
            vec4 sL = texture2D(tHeight, simUv - vec2(eps, 0.0));
            vec4 sR = texture2D(tHeight, simUv + vec2(eps, 0.0));
            vec4 sD = texture2D(tHeight, simUv - vec2(0.0, eps));
            vec4 sU = texture2D(tHeight, simUv + vec2(0.0, eps));
            vec2 hfC = decodeHeightFoam(sC);
            simH = hfC.x;
            simFoam = hfC.y;
            float hL = decodeHeightFoam(sL).x;
            float hR = decodeHeightFoam(sR).x;
            float hD = decodeHeightFoam(sD).x;
            float hU = decodeHeightFoam(sU).x;
            float edgeFade = smoothstep(0.02, 0.09, min(min(simUv.x, 1.0 - simUv.x), min(simUv.y, 1.0 - simUv.y)));
            simGrad = vec2(hR - hL, hU - hD) * (3.2 * edgeFade);
            simFoam *= edgeFade;
          }
        }

        // 2. Micro Capillary Wind Ripples + Analytical Plunge Radiations + Optional Stream Drift
        float tMove = uTime * max(uFlowSpeed, 0.25);
        vec2 streamP = vW.xz - uFlowDir * (tMove * (uIsStream > 0.5 ? 2.4 : 0.45));
        float capA = waveNoise(streamP * 1.45 + vec2(tMove * 0.35, -tMove * 0.28));
        float capB = waveNoise(streamP * 3.10 - vec2(tMove * 0.62, tMove * 0.44));
        float capWave = (capA - 0.5) * 0.14 + (capB - 0.5) * 0.09;

        float dSpill = length(vW.xz - uSpillSpot);
        float wFall = sin(dSpill * 5.2 - uTime * 6.4);
        float fallAtten = exp(-dSpill * 0.26);
        float fallWave = fallAtten * (0.5 + 0.5 * wFall);
        vec2 fallDir = (vW.xz - uSpillSpot) / max(dSpill, 0.15);

        vec2 normGrad = simGrad + fallDir * (cos(dSpill * 5.2 - uTime * 6.4) * fallAtten * 0.16)
                      + vec2(capA - 0.5, capB - 0.5) * 0.14;

        // 3. Additive Analytical Ripples (keeps crisp outer ring contours & LOW preset interactive fidelity)
        float ringCrest = 0.0;
        for (int i = 0; i < WATER_RIPPLES; i++) {
          vec4 R = uWaterRipples[i];
          if (R.w <= 0.001) continue;
          float age = uTime - R.z;
          if (age < 0.0 || age > 2.6) continue;
          vec2 delta = vW.xz - R.xy;
          float d = length(delta);
          float front = age * 2.4;
          float diff = d - front;
          float env = exp(-(diff * diff) * 4.4) * exp(-age * 1.15) * R.w * exp(-d * 0.15);
          if (env > 0.015) {
            float wave = sin(diff * 9.2);
            normGrad += (delta / max(d, 0.08)) * wave * env * 0.24;
            ringCrest = max(ringCrest, env * (0.5 + 0.5 * wave));
          }
        }
        normGrad *= max(uDistortion, 0.05);

        // 4. True Linear Underwater Scene Depth & Shoreline / Submerged Boulder Contact
        vec2 fragUv = clamp(gl_FragCoord.xy / max(uRes, vec2(1.0)), vec2(0.001), vec2(0.999));
        float waterThick = (1.0 - vShore) * 0.65;
        if (uDepthReady > 0.5) {
          float sceneD = linSceneDepth(fragUv);
          float dDelta = max(0.0, sceneD - vViewZ);
          waterThick = dDelta;
        }
        float shoreFade = smoothstep(1.0, 0.87, vShore) * smoothstep(0.004, 0.10, waterThick + 0.04 * (1.0 - vShore));
        float boulderContact = smoothstep(0.22, 0.02, waterThick) * smoothstep(0.0, 0.035, waterThick) * smoothstep(0.98, 0.52, vShore);
        float plungeWarp = length(vW.xz - uSpillSpot) + (waveNoise(vW.xz * 1.15 + vec2(0.0, uTime * 1.2)) - 0.5) * 1.35 + (waveNoise(vW.xz * 2.8) - 0.5) * 0.55;
        float plungeFoam = smoothstep(2.55, 0.22, plungeWarp) * (0.48 + 0.52 * waveNoise(vW.xz * 2.5 - vec2(0.0, uTime * 2.0)));
        float totalFoam = clamp((plungeFoam * 0.72 + simFoam * 0.90 + boulderContact * 0.48 + ringCrest * 0.44) * uFoamDensity, 0.0, 1.0);

        // 5. True Underwater Color Refraction (tSceneColor) + Beer-Lambert Depth Absorption (HDR dark obsidian-navy base!)
        vec3 deepBed = vec3(0.0010, 0.0022, 0.0048);
        vec3 shallowBed = vec3(0.0025, 0.0065, 0.0115);
        vec3 refractCol = mix(shallowBed, deepBed, smoothstep(0.05, 0.85, waterThick));
        if (uRefractEnable > 0.5 && uRefractReady > 0.5 && uRefractStrength > 0.01) {
          vec2 refractOffset = normGrad * (0.024 * clamp(waterThick * 1.35, 0.14, 1.0) * uRefractStrength);
          vec2 uvRefr = clamp(fragUv + refractOffset, vec2(0.003), vec2(0.997));
          float refrD = uDepthReady > 0.5 ? linSceneDepth(uvRefr) : (vViewZ + 0.5);
          if (refrD >= vViewZ - 0.04) {
            vec3 rawUnder = texture2D(tSceneColor, uvRefr).rgb;
            vec3 absorb = exp(-max(waterThick, 0.0) * vec3(3.1, 1.85, 1.35));
            refractCol = mix(deepBed, rawUnder * absorb + deepBed * (1.0 - absorb), (uIsStream > 0.5 ? 0.35 : 0.65) * clamp(uRefractStrength, 0.0, 1.35));
          }
        }

        // 6. Real-Time Oblique-Clipped Planar Reflection with Dynamic Wave Normal Distortion
        // Captures mirrored cratered Moon, ASCII clouds, 3D waterfall 'o' drops, trees, grass, rocks, horse & hero
        vec3 reflCol = vec3(0.0020, 0.0040, 0.0072);
        float reflAlpha = 0.0;
        float reflPeak = 0.0;
        float reflSkyMask = 0.0;
        if (uReflEnable > 0.5 && uReflOn > 0.5 && uReflStrength > 0.01) {
          vec2 rUv = vReflCoord.xy / max(vReflCoord.w, 1e-4);
          // Visible ripple distortion slicing directly across reflections
          vec2 warpUv = clamp(rUv + vec2(normGrad.x * 0.145, normGrad.y * 0.175), vec2(0.003), vec2(0.997));
          vec4 rawRefl = texture2D(tRefl, warpUv);
          reflAlpha = rawRefl.a;
          vec3 rc = rawRefl.rgb;
          if (reflAlpha > 0.415 && reflAlpha < 0.555) {
            // Boost hero & warhorse reflection so silhouettes read vividly on dark obsidian mirror
            rc = (rc / (vec3(0.65) + rc)) * 0.72 + vec3(0.030, 0.046, 0.068);
          } else if (reflAlpha < 0.03) {
            // Sky / Cratered Moon / Clouds / Falling 'o' Glyphs: preserve lunar maria contrast & shimmering mist
            rc = rc * 1.15;
            reflSkyMask = 1.0;
          } else {
            // World foliage, cliffs, rocks, boulders, lanterns & architecture: keep green moss/tree/rock detail clearly legible!
            rc = (rc / (vec3(0.32) + rc)) * 0.54;
          }
          reflCol = rc * uReflStrength;
          reflPeak = max(reflCol.r, max(reflCol.g, reflCol.b));
        }

        // 7. Schlick Fresnel Reflectance + Specular Moonlight Highlights
        vec3 N = normalize(vec3(-normGrad.x * (1.0 - uRoughness * 0.35), 1.0, -normGrad.y * (1.0 - uRoughness * 0.35)));
        vec3 V = normalize(uCamPos - vW);
        float cosTheta = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = mix(0.09, 0.94, pow(1.0 - cosTheta, 3.2));
        float reflMix = clamp(mix(0.46, 0.96, pow(1.0 - cosTheta, 1.8)), 0.0, 0.96);
        if (reflAlpha > 0.415 && reflAlpha < 0.555) reflMix = max(reflMix, 0.90);
        if (reflPeak > 0.035) reflMix = max(reflMix, 0.88);

        vec3 H = normalize(normalize(uMoonDir) + V);
        vec3 Rdir = reflect(-V, N);
        float moonSpec = max(pow(max(dot(N, H), 0.0), 160.0), pow(max(dot(Rdir, normalize(uMoonDir)), 0.0), 120.0));
        vec3 plLight = pointLights(vW, N, 0.3) * (0.04 + 0.08 * fresnel);

        // Dark charcoal-navy water base + crisp reflected sky/rocks/foliage/hero/Moon + refraction depth
        vec3 darkPool = vec3(0.0016, 0.0036, 0.0068);
        vec3 baseWater = uReflOn > 0.5 && uReflEnable > 0.5
          ? mix(mix(darkPool, refractCol * 0.72, 0.50), reflCol, reflMix * (1.0 - 0.32 * totalFoam))
          : mix(darkPool, refractCol + vec3(0.005, 0.011, 0.022) * (0.45 + 0.40 * capWave), 0.48);

        // 8. Reference-Accurate Hybrid ASCII Reflections + Moving Circular Surface Glyphs ('o', 'O', '°', '~')
        // Horizontal ASCII scanlines across reflected Moon, waterfall, cliffs, vegetation, player & horse,
        // sheared sideways when dynamic wave ripples propagate through them!
        vec2 reflScanPos = vec2(staticPos.x + normGrad.x * 2.2, staticPos.y * 1.12 + normGrad.y * 1.8);
        vec2 reflCell = floor(reflScanPos);
        vec2 reflLocal = fract(reflScanPos);
        float reflLuma = dot(reflCol, vec3(0.2126, 0.7152, 0.0722));
        float calmJitter = hash12(reflCell * 1.17);
        float reflIntensity = smoothstep(0.014, 0.18, reflLuma);
        float simGradMag = length(simGrad);
        float activeWaveCrest = smoothstep(0.32, 0.84, simGradMag * 0.88 + max(simH, 0.0) * 1.55);
        float plungeZoneFoam = smoothstep(0.28, 0.86, totalFoam);
        float sLevel = clamp(reflIntensity * 0.96 + ringCrest * 0.42 + plungeZoneFoam * 0.62, 0.0, 1.0);
        float sGlyph = pickSurfGlyph(clamp(sLevel + (calmJitter - 0.5) * 0.14, 0.0, 1.0));
        float staticMask = smoothstep(0.18, 0.54, glyphGrad(sGlyph, reflLocal, dFdx(reflScanPos), dFdy(reflScanPos)));
        float staticVis = smoothstep(0.06, 0.34, sLevel);

        // Drifting small circular ASCII characters ('o', '°', 'O', '~', ':') across BOTH river & pool surface!
        float cellRand = hash12(cell * 1.37);
        vec2 streamNoiseP = (cell * cellSize) * vec2(0.95, 0.62);
        float clusterA = waveNoise(streamNoiseP + vec2(0.0, 1.4));
        float clusterB = waveNoise(streamNoiseP * 2.5 - vec2(2.3, 0.9));
        float riverCluster = clamp(clusterA * 0.60 + clusterB * 0.46 + (cellRand - 0.5) * 0.42, 0.0, 1.0);
        float streamBands = uIsStream > 0.5
          ? smoothstep(0.42, 0.90, riverCluster) * 0.94
          : smoothstep(0.58, 0.94, riverCluster) * (0.46 - 0.18 * reflIntensity);
        float flowEnergy = clamp(
          streamBands + plungeZoneFoam * 0.92 + ringCrest * 0.88 + activeWaveCrest * 0.72 + moonSpec * 0.42,
          0.0, 1.0
        );
        // Natural glyph size variation inside pool/stream cells so tiny & medium circular 'o' droplets coexist
        float subSizeScale = 0.76 + 0.48 * hash12(cell + vec2(9.1, 4.7));
        vec2 scaledLocal = clamp((local - 0.5) / subSizeScale + 0.5, 0.02, 0.98);
        float rGlyph = pickStreamGlyph(flowEnergy);
        float flowMask = smoothstep(0.18, 0.54, glyphGrad(rGlyph, scaledLocal, dx / subSizeScale, dy / subSizeScale));

        // Concentric ripple wave-ring accents strictly along expanding horse/player/rain/waterfall wavefronts
        float ringSignal = clamp(ringCrest * 1.45 + activeWaveCrest * 0.96 + plungeZoneFoam * 0.48, 0.0, 1.0);
        float wGlyph = pickWaveGlyph(ringSignal);
        float ringMask = smoothstep(0.18, 0.54, glyphGrad(wGlyph, local, dx, dy));

        // Subtle scanline striping inside reflected imagery (keeps mirrored horizon & silhouettes recognizably ASCII)
        float scanRow = 0.74 + 0.26 * sin(reflLocal.y * 6.28318);
        vec3 darkGap = mix(darkPool, baseWater * 0.56, 0.46);
        vec3 litGlyph = mix(reflCol * 1.18, vec3(0.045, 0.088, 0.138), 0.12) * scanRow * (reflSkyMask > 0.5 ? 1.15 : 1.0);
        vec3 reflAscii = mix(darkGap, litGlyph, clamp(max(staticMask * staticVis, reflIntensity * 0.42), 0.0, 1.0));

        // Crisp silver-blue & seafoam circular surface glyphs over reflections and eddies
        vec3 streamInk = mix(vec3(0.055, 0.115, 0.185), vec3(0.28, 0.38, 0.52), smoothstep(0.35, 0.92, flowEnergy));
        vec3 colAscii = mix(reflAscii, streamInk, flowMask * smoothstep(0.32, 0.86, flowEnergy) * (0.58 + 0.42 * cellRand));
        colAscii = mix(colAscii, vec3(0.24, 0.36, 0.48), ringMask * smoothstep(0.30, 0.80, ringSignal) * 0.92);
        colAscii += uMoonColor * moonSpec * (0.08 + 0.24 * max(staticMask, flowMask)) + plLight;

        vec3 col = mix(baseWater + uMoonColor * moonSpec * 0.35 + plLight, colAscii, clamp(uAsciiWaterAmount, 0.0, 1.0));

        // Soft shore blend into damp dark basalt bank
        vec3 bankWet = vec3(0.0012, 0.0025, 0.0038);
        col = mix(bankWet, col, shoreFade);
        col = applyFog(col, vW);

        // Diagnostic Debug Inspector Overrides
        if (uDebugMode > 0.5 && uDebugMode < 1.5) {
          col = reflCol;
        } else if (uDebugMode >= 1.5 && uDebugMode < 2.5) {
          col = vec3(max(0.0, simH * 3.5), simFoam, max(0.0, -simH * 3.5)) + abs(vec3(simGrad.x, ringCrest, simGrad.y)) * 0.45;
        } else if (uDebugMode >= 2.5 && uDebugMode < 3.5) {
          col = refractCol + vec3(0.0, clamp(waterThick * 0.55, 0.0, 0.65), clamp(boulderContact, 0.0, 0.8));
        } else if (uDebugMode >= 3.5) {
          col = N * 0.5 + 0.5;
        }

        gl_FragColor = vec4(col, ${FLAG.NONE.toFixed(1)});
      }
    `,
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
    depthTest: true,
    depthWrite: true,
  });
}
