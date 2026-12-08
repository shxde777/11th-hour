import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLAG } from '../render/materials.js';
import { range } from '../core/rng.js';
import { TAU } from '../core/math.js';
import { prep, carve, paint, mul, STONE, buildBoulder, buildFlagstone } from './forest.js';
import {
  buildCurvedWaterfallGeometry,
  buildOrganicWaterSurfaceGeo,
  createWaterfallFlowMaterial,
  WaterAsciiGlyphSystem,
  WaterfallMistSystem,
} from '../render/water/waterfallSystem.js';
import { GpuRippleSimulation } from '../render/water/rippleSimulation.js';
import { createReflectiveWaterMaterial } from '../render/water/waterMaterial.js';
import { ensureWaterBus } from '../render/water/waterInteraction.js';
import { resolveWaterPreset } from '../render/water/planarReflection.js';
import { LAYER_WATER } from '../render/shaderLib.js';
import { gi } from '../render/glyphs.js';

/**
 * Moonlit Sanctuary Lake + Cliffside Cascading Waterfall for `?level=cinema` (CINEMA V2).
 * Upgraded to use true oblique planar reflection, GPU ping-pong wave heightfield ripples,
 * multi-layer rock-diverting cascades, GPU-instanced falling `'o O ° . · | ~'` ASCII droplets,
 * and horse hoof wake integration.
 */
export const CINEMA_LAKE = Object.freeze({
  x: 1.8,
  z: -10.8,
  rx: 11.4,
  rz: 7.8,
  waterY: 0.14,
});

export const CINEMA_FALL = Object.freeze({
  cliffX: -6.0,
  cliffZ: -19.6,
  lipY: 6.9,
  fallWidth: 3.8,
  spillZ: -17.0,
});

let cwSeed = 0x73b2194f;
const cwrnd = () => (cwSeed = (Math.imul(cwSeed, 1664525) + 1013904223) >>> 0) / 4294967296;

export function lakeRadiusFactor(ang) {
  return 1.0 + 0.13 * Math.sin(ang * 2 + 0.45) - 0.085 * Math.cos(ang * 3 - 0.55) + 0.05 * Math.sin(ang * 5 + 0.8);
}

export function lakeNormRadius(x, z) {
  const dx = (x - CINEMA_LAKE.x) / CINEMA_LAKE.rx;
  const dz = (z - CINEMA_LAKE.z) / CINEMA_LAKE.rz;
  const ang = Math.atan2(dz, dx);
  return Math.hypot(dx, dz) / lakeRadiusFactor(ang);
}

export function inCinemaLake(x, z, margin = 1.0) {
  return lakeNormRadius(x, z) <= margin;
}

function buildShorelineReeds(rng) {
  const parts = [];
  const S = CINEMA_LAKE;
  const bands = [
    [0.10, 0.42, 42],
    [0.64, 1.05, 48],
    [1.82, 2.28, 34],
    [-0.45, -0.05, 36],
  ];
  for (const [a0, a1, n] of bands) {
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * (a1 - a0) + range(rng, -0.03, 0.03);
      const rad = lakeRadiusFactor(a) * range(rng, 0.90, 1.03);
      const rx = S.x + Math.cos(a) * S.rx * rad;
      const rz = S.z + Math.sin(a) * S.rz * rad;
      if (Math.abs(rx - 0.5) < 2.3 && rz > -5.5 && rz < 2.0) continue;
      const clump = 2 + Math.floor(rng() * 3);
      for (let b = 0; b < clump; b++) {
        const h = range(rng, 0.76, 1.44);
        const stalk = prep(new THREE.BoxGeometry(0.055, h, 0.032, 1, 4, 1));
        stalk.translate(0, h * 0.5, 0);
        stalk.rotateZ(range(rng, -0.18, 0.18));
        stalk.rotateY(rng() * TAU);
        stalk.translate(rx + range(rng, -0.22, 0.22), 0.0, rz + range(rng, -0.22, 0.22));
        paint(stalk, {
          col: (_x, py) => {
            const t = Math.min(1, py / Math.max(h, 0.1));
            return [0.035 + 0.055 * t, 0.085 + 0.155 * t, 0.042 + 0.045 * t];
          },
          flag: FLAG.LEAF,
          sway: (_x, py) => Math.pow(Math.max(0, Math.min(1.15, py / Math.max(h, 0.1))), 1.35) * 0.94,
          ao: (_x, py) => 0.42 + 0.58 * Math.min(1, py / Math.max(h, 0.1)),
        });
        parts.push(stalk);
      }
    }
  }
  return parts;
}

export function buildCinemaWater(rng, U, colliders, { stoneGeos, slabGeos, bare }) {
  const S = CINEMA_LAKE;
  const F = CINEMA_FALL;
  const group = new THREE.Group();
  group.name = 'cinemaWater';

  const obstacles = [];
  const cliffCrags = [
    { x: F.cliffX - 3.3, y: 0.0, z: F.cliffZ + 0.1, s: 2.35, sy: 1.60, col: true, wet: 0.65 },
    { x: F.cliffX + 3.2, y: 0.0, z: F.cliffZ + 0.1, s: 2.30, sy: 1.55, col: true, wet: 0.65 },
    { x: F.cliffX - 2.9, y: 3.1, z: F.cliffZ - 0.35, s: 2.25, sy: 1.65, col: false, wet: 0.48 },
    { x: F.cliffX + 2.8, y: 3.1, z: F.cliffZ - 0.35, s: 2.20, sy: 1.60, col: false, wet: 0.48 },
    { x: F.cliffX - 1.4, y: 5.3, z: F.cliffZ - 0.55, s: 2.30, sy: 1.38, col: false, wet: 0.38 },
    { x: F.cliffX + 1.4, y: 5.3, z: F.cliffZ - 0.55, s: 2.30, sy: 1.38, col: false, wet: 0.38 },
    { x: F.cliffX, y: F.lipY + 0.05, z: F.cliffZ - 0.45, s: 2.65, sy: 0.62, col: false, wet: 0.68 },
    { x: F.cliffX, y: 2.6, z: F.cliffZ - 1.45, s: 2.9, sy: 1.5, col: false, wet: 0.85 },
    { x: F.cliffX - 0.9, y: 3.2, z: F.cliffZ + 1.08, s: 0.86, sy: 0.75, col: false, wet: 0.92, obs: true },
    { x: F.cliffX + 1.0, y: 2.0, z: F.cliffZ + 1.45, s: 0.80, sy: 0.70, col: false, wet: 0.92, obs: true },
    { x: F.cliffX - 2.05, y: 0.0, z: F.spillZ + 0.35, s: 1.05, sy: 0.82, col: true, wet: 0.88, obs: true },
    { x: F.cliffX + 2.05, y: 0.0, z: F.spillZ + 0.35, s: 1.02, sy: 0.80, col: true, wet: 0.88, obs: true },
    { x: F.cliffX - 5.2, y: 0.0, z: F.cliffZ + 2.1, s: 1.65, sy: 1.25, col: true, wet: 0.62 },
  ];
  for (const c of cliffCrags) {
    const b = buildBoulder(rng, 0, 0, c.s);
    b.scale(1, c.sy, 1.1);
    b.translate(c.x, c.y, c.z);
    carve(b, { col: mul(STONE, 0.92 - (c.wet ?? 0.5) * 0.42), ao: 0.5, moss: 0.36 });
    stoneGeos.push(b);
    if (c.col) {
      colliders.add(c.x, c.z, c.s * 0.75, 'stone');
      bare.push({ x: c.x, z: c.z, r: c.s * 1.05 });
    }
    if (c.obs) obstacles.push({ x: c.x, y: c.y + c.s * c.sy * 0.35, z: c.z, r: c.s * 0.75 });
  }
  for (const cx of [-2.0, 0.0, 2.0]) colliders.add(F.cliffX + cx, F.cliffZ + 1.1, 1.35, 'stone');

  const shoreCount = 16;
  for (let i = 0; i < shoreCount; i++) {
    const a = 0.25 + (i / (shoreCount - 1)) * (Math.PI - 0.45);
    const rad = lakeRadiusFactor(a);
    const sx = S.x + Math.cos(a) * S.rx * rad * range(rng, 0.95, 1.03);
    const sz = S.z + Math.sin(a) * S.rz * rad * range(rng, 0.95, 1.03);
    if (Math.abs(sx - 0.5) < 1.9 && sz > -5.0) continue;
    if (i % 3 === 0) {
      const boulder = buildBoulder(rng, sx, sz, range(rng, 0.65, 1.05));
      carve(boulder, { col: mul(STONE, 0.52), ao: 0.55, moss: 0.40 });
      stoneGeos.push(boulder);
      colliders.add(sx, sz, 0.62, 'boulder');
      bare.push({ x: sx, z: sz, r: 1.1 });
    } else {
      const slab = buildFlagstone(rng, sx, sz, range(rng, 0.95, 1.55), range(rng, 0.78, 1.22), a + Math.PI * 0.5);
      slab.geo.translate(0, 0.02, 0);
      slabGeos.push(slab.geo);
      bare.push({ x: sx, z: sz, r: 0.95 });
    }
  }

  // Carved underwater stone bed so depth & refraction distort immersed rock pebbles
  const bed = prep(new THREE.CylinderGeometry(S.rx * 1.04, S.rx * 1.08, 0.14, 36));
  bed.scale(1, 1, S.rz / S.rx);
  bed.translate(S.x, -0.34, S.z);
  carve(bed, { col: [0.06, 0.11, 0.14], ao: 0.55, moss: 0.35 });
  slabGeos.push(bed);

  const reedGeos = buildShorelineReeds(rng);
  const reedGeo = reedGeos.length ? mergeGeometries(reedGeos) : null;

  const fallMat = createWaterfallFlowMaterial(U, { layerBias: 1.0, isSecondary: false });
  const secFallMat = createWaterfallFlowMaterial(U, { layerBias: 1.15, isSecondary: true });
  const lakeMat = createReflectiveWaterMaterial(U, {
    waterY: S.waterY,
    spillX: F.cliffX,
    spillZ: F.spillZ,
    flowDir: [0, 1],
    flowSpeed: 1.0,
    distortionScale: 1.0,
    refractEnabled: true,
  });

  const { geo: lakeGeo } = buildOrganicWaterSurfaceGeo({
    x: S.x, z: S.z, waterY: S.waterY, rx: S.rx, rz: S.rz, segs: 64, rings: 12,
  });
  const lakeMesh = new THREE.Mesh(lakeGeo, lakeMat);
  lakeMesh.name = 'cinemaMoonLake';
  lakeMesh.frustumCulled = false;
  lakeMesh.layers.set(LAYER_WATER);

  const fallMesh = new THREE.Mesh(
    buildCurvedWaterfallGeometry({
      x: F.cliffX, zLip: F.cliffZ + 0.55, zBase: F.spillZ, yBottom: S.waterY - 0.02, yTop: F.lipY,
      width: F.fallWidth, cols: 20, rows: 24,
    }),
    fallMat,
  );
  fallMesh.name = 'cinemaWaterfallCurtain';
  fallMesh.frustumCulled = false;

  const sideFallMesh = new THREE.Mesh(
    buildCurvedWaterfallGeometry({
      x: F.cliffX - F.fallWidth * 0.30, zLip: F.cliffZ + 0.65, zBase: F.spillZ + 0.18, yBottom: S.waterY, yTop: F.lipY * 0.86,
      width: F.fallWidth * 0.44, cols: 12, rows: 16,
    }),
    secFallMat,
  );
  sideFallMesh.name = 'cinemaWaterfallSideCascade';
  sideFallMesh.frustumCulled = false;

  const streamGeo = new THREE.PlaneGeometry(F.fallWidth * 0.86, 3.4, 8, 8);
  streamGeo.rotateX(-Math.PI * 0.5);
  streamGeo.translate(F.cliffX, F.lipY - 0.04, F.cliffZ - 1.2);
  const streamMesh = new THREE.Mesh(streamGeo, fallMat);
  streamMesh.name = 'cinemaCliffStream';
  streamMesh.frustumCulled = false;

  group.add(lakeMesh, fallMesh, sideFallMesh, streamMesh);

  let sim = null;
  let asciiSys = null;
  let mistSys = null;
  let registeredBody = null;
  let fallAcc = 0;
  let mistAcc = 0;
  let plungeAcc = 0;
  let rainAcc = 0;
  let rippleSlot = 0;

  const emitRipple = (x, z, time, strength = 0.85) => {
    sim?.emitImpulse?.(x, z, -Math.min(0.4, strength * 0.25), 0.58, 0.22);
    const slots = U.uWaterRipples?.value;
    if (!slots || !slots.length) return;
    slots[rippleSlot % slots.length].set(x, z, time, strength);
    rippleSlot = (rippleSlot + 1) % slots.length;
  };

  return {
    group,
    reedGeo,
    lakeMesh,
    fallMesh,
    lakeMat,
    fallMat,
    waterY: S.waterY,
    emitRipple,
    setup(game) {
      const pipe = game.pipeline;
      const preset = resolveWaterPreset(pipe?.reflectionQuality ?? 'high');
      sim = new GpuRippleSimulation(game.renderer, {
        centerX: S.x,
        centerZ: S.z,
        span: Math.max(S.rx, S.rz) * 2.4,
        gridSize: preset.rippleGridSize || 128,
      });
      asciiSys = new WaterAsciiGlyphSystem(game.U, {
        max: 3800,
        gravity: -10.4,
        waterY: S.waterY,
        obstacles,
      });
      mistSys = new WaterfallMistSystem(game.U, { max: 220, waterY: S.waterY });

      pipe?.registerParticles?.(asciiSys);
      pipe?.registerParticles?.(mistSys);
      if (asciiSys.reflMesh && !asciiSys.reflMesh.parent) group.add(asciiSys.reflMesh);

      if (pipe) {
        pipe.setWaterPlane?.(S.waterY);
        const wr = pipe.uWaterRefl;
        if (wr) {
          lakeMat.uniforms.tRefl = wr.tRefl;
          lakeMat.uniforms.tSceneDepth = wr.tSceneDepth;
          lakeMat.uniforms.tSceneColor = wr.tSceneColor;
          lakeMat.uniforms.uReflMatrix = wr.uReflMatrix;
          lakeMat.uniforms.uReflOn = wr.uReflOn;
          lakeMat.uniforms.uDepthReady = wr.uDepthReady;
          lakeMat.uniforms.uRefractReady = wr.uRefractReady;
          lakeMat.uniforms.uInvViewProj = wr.uInvViewProj;
          lakeMat.uniforms.uNear = wr.uNear;
          lakeMat.uniforms.uFar = wr.uFar;
          lakeMat.uniforms.uRes = wr.uRes;
        }
      }

      lakeMat.uniforms.uSimBounds.value.copy(sim.bounds);
      lakeMat.uniforms.uFloatEnc.value = sim.isFloatEncoded ? 1 : 0;
      lakeMat.uniforms.tHeight.value = sim.texture;

      for (let i = 0; i < 6; i++) {
        asciiSys.emitCascadeStream(F.cliffX, F.lipY - 0.1, F.cliffZ + 0.58, F.fallWidth * 0.9, 1, {
          count: 38,
          heightSpan: (F.lipY - S.waterY) * 0.9,
        });
      }
      for (let m = 0; m < 16; m++) mistSys.emitMist(F.cliffX, F.spillZ + 0.45, F.fallWidth * 0.8, 1);

      const bus = ensureWaterBus(game);
      if (bus) {
        registeredBody = bus.registerBody({
          id: 'cinema_moonlit_lake',
          x: S.x,
          z: S.z,
          rx: S.rx,
          rz: S.rz,
          waterY: S.waterY,
          sim,
          splashSys: asciiSys ? { spawn: (o) => asciiSys.spawnRaw({ ...o, glyphIdx: typeof o.glyph === 'number' ? o.glyph : gi('o') }) } : null,
          containsPoint(wx, wz, margin = 1.0) {
            return inCinemaLake(wx, wz, margin) ? { normR: lakeNormRadius(wx, wz) } : null;
          },
        });
      }

      game.lights?.add?.({
        x: F.cliffX,
        y: 2.0,
        z: F.spillZ + 0.6,
        color: [0.45, 0.76, 1.02],
        intensity: 1.65,
        radius: 10.5,
        flicker: 0.06,
      });
      emitRipple(F.cliffX, F.spillZ, game.time ?? 0, 0.85);
    },
    setVisible(on) {
      group.visible = !!on;
      if (asciiSys?.mesh) asciiSys.mesh.visible = !!on;
      if (mistSys?.mesh) mistSys.mesh.visible = !!on;
      if (registeredBody) registeredBody.visible = !!on;
    },
    update(dt, game) {
      if (!group.visible || !(dt > 0)) return;
      const t = game.time ?? 0;
      const preset = resolveWaterPreset(game.pipeline?.reflectionQuality ?? 'high');

      plungeAcc += dt * 16;
      if (sim?.enabled) {
        while (plungeAcc >= 1) {
          plungeAcc -= 1;
          sim.emitImpulse(F.cliffX + (cwrnd() - 0.5) * (F.fallWidth * 0.68), F.spillZ + (cwrnd() - 0.5) * 0.8, -0.16, 0.58, 0.22);
        }
      }

      if (asciiSys) {
        asciiSys.activeBudgetScale = preset.particleBudgetScale;
        fallAcc += dt * (78 * preset.particleBudgetScale);
        while (fallAcc >= 1) {
          fallAcc -= 1;
          asciiSys.emitCascadeStream(F.cliffX, F.lipY - 0.1, F.cliffZ + 0.58, F.fallWidth * 0.90, 1, { count: 7 });
        }
        asciiSys.update(dt, t, (hx, hz, str) => sim?.emitImpulse?.(hx, hz, -str * 0.42, 0.36, 0.08));
        asciiSys.reflMesh.visible = preset.reflIncludeParticles && asciiSys.count > 0;
      }

      if (mistSys) {
        mistSys.mistScale = preset.mistDensity;
        mistAcc += dt * (10 * preset.mistDensity);
        while (mistAcc >= 1) {
          mistAcc -= 1;
          mistSys.emitMist(F.cliffX, F.spillZ + 0.45, F.fallWidth * 0.78, 1);
        }
        mistSys.update(dt);
      }

      const wet = game.world?.life?.weather?.wet ?? 0;
      lakeMat.uniforms.uRain.value = wet;
      if (wet > 0.12) {
        rainAcc += dt * (3.5 + wet * 10.0);
        while (rainAcc >= 1) {
          rainAcc -= 1;
          const a = cwrnd() * TAU;
          const rFrac = Math.sqrt(cwrnd()) * 0.92;
          const f = lakeRadiusFactor(a);
          const rx = S.x + Math.cos(a) * S.rx * f * rFrac;
          const rz = S.z + Math.sin(a) * S.rz * f * rFrac;
          emitRipple(rx, rz, t, 0.36 + wet * 0.34);
        }
      }

      if (sim) {
        const wantedSize = preset.rippleMode === 'gpu' ? preset.rippleGridSize : 0;
        if (sim.gridSize !== wantedSize) {
          sim.resize(wantedSize);
          lakeMat.uniforms.uSimBounds.value.copy(sim.bounds);
        }
        lakeMat.uniforms.uSimEnabled.value = sim.enabled ? 1 : 0;
        lakeMat.uniforms.uReflEnable.value = preset.planarReflection ? 1 : 0;
        lakeMat.uniforms.uRefractEnable.value = preset.refraction ? 1 : 0;
        if (sim.enabled) {
          sim.step(dt);
          lakeMat.uniforms.tHeight.value = sim.texture;
        }
      }
    },
    dispose(game = null) {
      if (registeredBody) game?.water?.unregisterBody?.(registeredBody);
      lakeMat.dispose();
      fallMat.dispose();
      secFallMat.dispose();
      lakeMesh.geometry.dispose();
      fallMesh.geometry.dispose();
      sideFallMesh.geometry.dispose();
      streamMesh.geometry.dispose();
      sim?.dispose?.();
      asciiSys?.dispose?.();
      mistSys?.dispose?.();
    },
  };
}
