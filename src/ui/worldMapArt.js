import {
  OPEN_LANDMARKS, OPEN_PONDS, OPEN_REGIONS, OPEN_WATERWAYS, OPEN_BRIDGES, OPEN_WATERFALLS, OPEN_ROADS,
  mapSvgToWorld, sampleOpenWorld, worldToMapSvg,
} from '../world/openWorldLayout.js';

/**
 * Illustrated Dark-Fantasy + Stippled ASCII Continent Map Painter (`src/ui/worldMapArt.js`).
 *
 * Paints continuous sampled biomes from the real `2400 × 1800 m` Open World generation,
 * dense overlapping mountain cordilleras, forest canopies, autumn groves, bamboo thickets,
 * natural dark-slate rivers & lakes, cobblestone bridges, brick villages, and crisp
 * architectural miniatures matching all 11 authentic Keeper Boss Rush Arenas.
 */

const W = 1000;
const H = 590;

const hash2 = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

function smoothPath(ctx, pts) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) * 0.5;
    const my = (pts[i].y + pts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

function drawRadialGlow(ctx, x, y, r, innerCol, outerCol = 'rgba(0,0,0,0)') {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, innerCol);
  g.addColorStop(1, outerCol);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawMountainPeak(ctx, x, y, w, h, litCol, shadeCol, { snow = false, lava = false, purple = false } = {}) {
  // Base shadow footprint so mountains sit solidly on the earth
  ctx.fillStyle = 'rgba(7, 10, 15, 0.72)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, w * 0.52, Math.max(4, h * 0.14), 0, 0, Math.PI * 2);
  ctx.fill();

  // Left lit rock face
  ctx.fillStyle = litCol;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x - w * 0.55, y);
  ctx.lineTo(x + w * 0.05, y + 2);
  ctx.closePath();
  ctx.fill();

  // Right shadow rock face
  ctx.fillStyle = shadeCol;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w * 0.05, y + 2);
  ctx.lineTo(x + w * 0.56, y);
  ctx.closePath();
  ctx.fill();

  if (snow) {
    ctx.fillStyle = 'rgba(202, 224, 248, 0.74)';
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x - w * 0.24, y - h * 0.54);
    ctx.lineTo(x - w * 0.04, y - h * 0.62);
    ctx.lineTo(x + w * 0.05, y - h * 0.45);
    ctx.closePath();
    ctx.fill();
  } else if (lava) {
    ctx.strokeStyle = 'rgba(255, 112, 38, 0.58)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 1, y - h * 0.85);
    ctx.lineTo(x - w * 0.09, y - h * 0.42);
    ctx.lineTo(x + w * 0.04, y - h * 0.08);
    ctx.stroke();
  } else if (purple) {
    ctx.strokeStyle = 'rgba(182, 128, 255, 0.42)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x - w * 0.22, y - h * 0.45);
    ctx.stroke();
  }

  // Crisp ASCII-style faceted rim & slope ticks
  ctx.strokeStyle = snow ? 'rgba(218, 236, 255, 0.34)' : 'rgba(170, 184, 206, 0.22)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.53, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + w * 0.54, y);
  ctx.stroke();
}

function drawTreeCluster(ctx, cx, cy, count, radius, kind = 'pine') {
  for (let i = 0; i < count; i++) {
    const a = hash2(cx + i * 1.7, cy) * Math.PI * 2;
    const d = Math.sqrt(hash2(cy * 1.3, cx + i * 3.1)) * radius;
    const tx = cx + Math.cos(a) * d;
    const ty = cy + Math.sin(a) * d * 0.72;
    const sc = 0.72 + hash2(i, cx + cy) * 0.62;

    if (kind === 'bamboo') {
      const h = 13 * sc;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(176, 238, 212, 0.7)' : 'rgba(98, 174, 150, 0.62)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(tx, ty + 1);
      ctx.lineTo(tx + (hash2(i, 7) - 0.5) * 2.2, ty - h);
      ctx.stroke();
      ctx.fillStyle = 'rgba(142, 224, 192, 0.42)';
      ctx.fillRect(tx - 2.6, ty - h, 5.2, 2.8);
    } else if (kind === 'autumn') {
      ctx.fillStyle = 'rgba(32, 18, 12, 0.6)';
      ctx.fillRect(tx - 0.7, ty - 4 * sc, 1.4, 5 * sc);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(222, 106, 36, 0.84)' : 'rgba(248, 162, 52, 0.80)';
      ctx.beginPath();
      ctx.arc(tx, ty - 5 * sc, 4.4 * sc, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'cinder') {
      ctx.strokeStyle = i % 4 === 0 ? 'rgba(235, 96, 40, 0.72)' : 'rgba(58, 46, 42, 0.9)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(tx, ty + 1);
      ctx.lineTo(tx, ty - 8 * sc);
      ctx.lineTo(tx - 2.8 * sc, ty - 11 * sc);
      ctx.moveTo(tx, ty - 6 * sc);
      ctx.lineTo(tx + 2.8 * sc, ty - 10 * sc);
      ctx.stroke();
    } else if (kind === 'willow') {
      ctx.fillStyle = 'rgba(42, 74, 58, 0.78)';
      ctx.beginPath();
      ctx.arc(tx, ty - 4 * sc, 4.5 * sc, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const th = 9.5 * sc;
      ctx.fillStyle = i % 3 === 0 ? '#1b3828' : i % 3 === 1 ? '#12281c' : '#244835';
      ctx.beginPath();
      ctx.moveTo(tx, ty - th);
      ctx.lineTo(tx - 3.8 * sc, ty);
      ctx.lineTo(tx + 3.8 * sc, ty);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(130, 186, 148, 0.25)';
      ctx.beginPath();
      ctx.moveTo(tx, ty - th);
      ctx.lineTo(tx - 3.6 * sc, ty);
      ctx.lineTo(tx - 0.5 * sc, ty);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawBrickCottageIcon(ctx, x, y, scale = 1.0, roofCol = '#472824') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#181416';
  ctx.fillRect(-6, -3, 12, 7);
  ctx.fillStyle = '#6b493c';
  ctx.fillRect(-5.5, -3.5, 11, 6);
  ctx.fillStyle = roofCol;
  ctx.beginPath();
  ctx.moveTo(-7.5, -3.5);
  ctx.lineTo(0, -9.5);
  ctx.lineTo(7.5, -3.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffbf66';
  ctx.fillRect(-1.3, -1.2, 2.6, 3.2);
  ctx.restore();
}

function drawArenaArchitecture(ctx, reg) {
  const { x, y } = worldToMapSvg(reg.x, reg.z);
  ctx.save();
  ctx.translate(x, y);

  // Subtle dark citadel foundation disc so illustrations pop crisply over painted biomes
  drawRadialGlow(ctx, 0, 0, 32, 'rgba(6, 9, 14, 0.62)');

  switch (reg.id) {
    case 'refuge': {
      // Walled Royal Kingdom Citadel + 4 Corner Towers + Brick Cottages + Golden Halo Clock Spire
      ctx.fillStyle = '#1b2230';
      ctx.strokeStyle = '#b4c0d2';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 34, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const [tx, ty] of [[-26, -5], [26, -5], [-24, 9], [24, 9]]) {
        ctx.fillStyle = '#333e54';
        ctx.fillRect(tx - 3.2, ty - 14, 6.4, 15);
        ctx.fillStyle = '#ffd280';
        ctx.fillRect(tx - 1, ty - 11, 2, 2.5);
      }
      drawBrickCottageIcon(ctx, -14, 3, 0.72);
      drawBrickCottageIcon(ctx, 14, 5, 0.72);
      ctx.fillStyle = '#475269';
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.lineTo(-2.5, -24);
      ctx.lineTo(0, -32);
      ctx.lineTo(2.5, -24);
      ctx.lineTo(6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffbe58';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -25, 11.5, 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff3cf';
      ctx.fillRect(-1.2, -31, 2.4, 11);
      break;
    }
    case 'wilds': {
      ctx.fillStyle = '#131d19';
      ctx.beginPath();
      ctx.ellipse(0, 2, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c4cfd9';
      ctx.lineWidth = 2.0;
      for (let i = -3; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(-16 + i * 4.4, 2, 10 - Math.abs(i), Math.PI * 0.9, Math.PI * 1.9);
        ctx.stroke();
      }
      ctx.fillStyle = '#cfd9e2';
      ctx.beginPath();
      ctx.arc(-5, 6, 4.2, 0, Math.PI * 2);
      ctx.fill();
      for (const [gx, gy] of [[9, 0], [16, -4], [20, 6]]) {
        ctx.strokeStyle = '#9aa8b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gx, gy + 5);
        ctx.lineTo(gx, gy - 6);
        ctx.moveTo(gx - 3.2, gy - 2.5);
        ctx.lineTo(gx + 3.2, gy - 2.5);
        ctx.stroke();
      }
      drawBrickCottageIcon(ctx, 13, -10, 0.84, '#44322f');
      break;
    }
    case 'cinderwood': {
      ctx.fillStyle = '#132118';
      ctx.strokeStyle = 'rgba(218, 128, 72, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 2, 23, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Elder Dragon Ribcage + Blazing Cinder Tree + Perched Wyrm Wing Silhouette
      ctx.strokeStyle = '#c7b0a0';
      ctx.lineWidth = 1.8;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(i * 4.8, 0, 9.5, Math.PI * 0.95, Math.PI * 1.95);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ff6b35';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-18, -5);
      ctx.quadraticCurveTo(-25, -22, -10, -24);
      ctx.moveTo(-18, -14);
      ctx.quadraticCurveTo(-5, -20, 0, -10);
      ctx.stroke();
      break;
    }
    case 'fox': {
      ctx.fillStyle = '#241510';
      ctx.beginPath();
      ctx.ellipse(0, 3, 21, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      drawTreeCluster(ctx, -17, -6, 8, 11, 'autumn');
      drawTreeCluster(ctx, 17, -7, 8, 11, 'autumn');
      ctx.strokeStyle = '#e0482b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-16, -2);
      ctx.lineTo(16, -2);
      ctx.moveTo(-13, 3);
      ctx.lineTo(13, 3);
      ctx.moveTo(-9, -2);
      ctx.lineTo(-9, 12);
      ctx.moveTo(9, -2);
      ctx.lineTo(9, 12);
      ctx.stroke();
      drawGlowingDot(ctx, 0, 4, 7, 'rgba(95, 232, 255, 0.9)');
      break;
    }
    case 'grove': {
      ctx.fillStyle = '#122923';
      ctx.beginPath();
      ctx.ellipse(0, 3, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      drawTreeCluster(ctx, -17, 2, 14, 13, 'bamboo');
      drawTreeCluster(ctx, 17, 2, 14, 13, 'bamboo');
      ctx.strokeStyle = '#9fe2c4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 4, 11, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#cffae4';
      ctx.fillRect(-2.5, -5, 5, 7);
      ctx.fillStyle = '#ffd996';
      ctx.fillRect(-1.2, -3, 2.4, 2.4);
      break;
    }
    case 'code': {
      ctx.fillStyle = '#122a2a';
      ctx.strokeStyle = '#62edc0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (const sx of [-18, -11, -4, 4, 11, 18]) {
        const mh = 17 + (Math.abs(sx) < 9 ? 7 : 0);
        ctx.fillStyle = '#192a33';
        ctx.fillRect(sx - 2.4, 2 - mh, 4.8, mh);
        ctx.fillStyle = '#85ffd2';
        ctx.font = '7px monospace';
        ctx.fillText('01', sx - 2.2, 5 - mh * 0.55);
      }
      break;
    }
    case 'ash': {
      ctx.fillStyle = '#261e22';
      ctx.strokeStyle = '#d97642';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-21, -6, 42, 14);
      ctx.strokeRect(-21, -6, 42, 14);
      ctx.fillStyle = '#362a2f';
      ctx.fillRect(-19, -17, 8, 17);
      ctx.fillRect(11, -17, 8, 17);
      ctx.fillStyle = '#cf3b2b';
      ctx.fillRect(-16, -23, 3, 7);
      ctx.fillRect(13, -23, 3, 7);
      drawGlowingDot(ctx, 0, 1, 7, 'rgba(255, 128, 56, 0.78)');
      break;
    }
    case 'ring': {
      drawMountainPeak(ctx, -12, 10, 28, 28, '#3f5a7d', '#1c2b3d', { snow: true });
      drawMountainPeak(ctx, 13, 10, 26, 26, '#3f5a7d', '#1c2b3d', { snow: true });
      ctx.strokeStyle = '#9fd8ff';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, -11, 18, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#c4ebff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-25, -33);
      ctx.lineTo(-14, -23);
      ctx.lineTo(-19, -20);
      ctx.lineTo(-8, -11);
      ctx.stroke();
      break;
    }
    case 'starless': {
      ctx.fillStyle = '#1c0c0e';
      ctx.strokeStyle = '#ff4b36';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 2, 28, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ff7b3b';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.lineTo(Math.cos(a) * 22, 2 + Math.sin(a) * 12);
        ctx.stroke();
      }
      for (const [sx, sh] of [[-22, 15], [-12, 21], [12, 20], [22, 14], [0, 22]]) {
        ctx.fillStyle = '#191117';
        ctx.beginPath();
        ctx.moveTo(sx, -sh);
        ctx.lineTo(sx - 4.5, -2);
        ctx.lineTo(sx + 4.5, -2);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'foundry': {
      ctx.fillStyle = '#1d2a3d';
      ctx.fillRect(-20, -14, 18, 22);
      ctx.fillStyle = '#75bfff';
      ctx.fillRect(-16, -19, 3, 15);
      ctx.fillRect(-10, -21, 3, 17);
      ctx.fillStyle = '#2d2225';
      ctx.fillRect(2, -16, 17, 24);
      ctx.fillStyle = '#47363b';
      ctx.fillRect(5, -27, 4, 12);
      ctx.fillRect(13, -24, 4, 9);
      ctx.fillStyle = '#ff983c';
      ctx.fillRect(6, -12, 8, 8);
      break;
    }
    case 'city': {
      ctx.fillStyle = '#161c26';
      ctx.beginPath();
      ctx.ellipse(0, 3, 24, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9aa8bc';
      ctx.lineWidth = 1.4;
      for (const [bx, bh] of [[-17, 21], [-6, 28], [6, 24], [17, 16]]) {
        ctx.fillStyle = '#1f2836';
        ctx.fillRect(bx - 4, 5 - bh, 8, bh);
        ctx.strokeRect(bx - 4, 5 - bh, 8, bh);
      }
      ctx.strokeStyle = '#ffd36b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -23);
      ctx.lineTo(-6, -33);
      ctx.lineTo(22, -31);
      ctx.stroke();
      break;
    }
    case 'veil': {
      ctx.fillStyle = '#171c29';
      ctx.fillRect(-24, -4, 48, 13);
      ctx.fillStyle = 'rgba(220, 226, 240, 0.78)';
      for (let xw = -16; xw <= 14; xw += 6) ctx.fillRect(xw, 0, 3.5, 5);
      ctx.fillStyle = '#2b3242';
      ctx.fillRect(-20, -15, 40, 4);
      ctx.fillRect(-16, -11, 4, 11);
      ctx.fillRect(12, -11, 4, 11);
      drawGlowingDot(ctx, -18, -15, 4, 'rgba(255, 195, 92, 0.92)');
      drawGlowingDot(ctx, 18, -15, 4, 'rgba(255, 195, 92, 0.92)');
      break;
    }
    case 'interchange': {
      drawGlowingDot(ctx, 0, -11, 24, 'rgba(182, 108, 255, 0.58)');
      ctx.strokeStyle = '#dca2ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -11, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#0c0614';
      ctx.beginPath();
      ctx.arc(0, -11, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d2442';
      ctx.fillRect(-26, 2, 18, 4.5);
      ctx.fillRect(9, 4, 19, 4.5);
      ctx.fillStyle = '#533c7a';
      ctx.fillRect(-25, -23, 11, 5.5);
      ctx.fillRect(16, -25, 12, 6);
      break;
    }
  }
  ctx.restore();
}

function drawGlowingDot(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Renders the complete illustrated & ASCII-hatched 2400 × 1800 m Open World Map artwork
 * onto a `1000 × 590` canvas element, perfectly aligned to SVG overlay coordinates.
 */
export function paintWorldMapCanvas(canvas) {
  if (!canvas) return canvas;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return canvas;

  // 1. Deep Nocturnal Parchment Void Base
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 60, W * 0.5, H * 0.5, 640);
  bg.addColorStop(0, '#101822');
  bg.addColorStop(0.65, '#090e16');
  bg.addColorStop(1, '#04060b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Continuous Biome Terrain Painting sampled directly from sampleOpenWorld(wx, wz)
  const stepX = 14;
  const stepY = 12;
  for (let sy = 44; sy <= H - 42; sy += stepY) {
    for (let sx = 48; sx <= W - 48; sx += stepX) {
      const distEdge = Math.hypot((sx - W * 0.5) / 455, (sy - H * 0.51) / 245);
      if (distEdge > 1.03) continue;
      const w = mapSvgToWorld(sx, sy);
      const s = sampleOpenWorld(w.x, w.z);
      const b = s.biomeKey;
      let col;
      if (b < 0.20) col = 'rgba(22, 46, 32, 0.58)';        // Lush Green Kingdom & Wilds
      else if (b < 0.36) col = 'rgba(20, 50, 52, 0.56)';   // Misty Jade Marsh / Grove / Cathedral
      else if (b < 0.62) col = 'rgba(72, 42, 20, 0.52)';   // Warm Autumn Foxfire Amber
      else if (b < 0.85) col = 'rgba(56, 26, 22, 0.56)';   // Volcanic Ash & Caldera
      else col = 'rgba(34, 46, 68, 0.58)';                 // Snowy Peaks & Void Highlands
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(sx + (hash2(sx, sy) - 0.5) * 6, sy + (hash2(sy, sx) - 0.5) * 6, 15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Regional accent lighting glows (matching Dark Fantasy World Map palette)
  const regionTints = {
    refuge: ['rgba(255, 178, 86, 0.25)', 105],
    wilds: ['rgba(68, 118, 86, 0.20)', 95],
    fox: ['rgba(235, 122, 38, 0.32)', 90],
    cinderwood: ['rgba(182, 68, 32, 0.22)', 88],
    ash: ['rgba(196, 78, 40, 0.24)', 82],
    ring: ['rgba(116, 186, 255, 0.28)', 105],
    starless: ['rgba(255, 76, 36, 0.34)', 115],
    foundry: ['rgba(94, 152, 232, 0.24)', 86],
    city: ['rgba(206, 174, 86, 0.20)', 86],
    veil: ['rgba(74, 134, 168, 0.24)', 88],
    code: ['rgba(58, 204, 158, 0.26)', 86],
    grove: ['rgba(92, 192, 162, 0.24)', 88],
    interchange: ['rgba(154, 78, 242, 0.34)', 108],
  };
  for (const reg of OPEN_REGIONS) {
    const p = worldToMapSvg(reg.x, reg.z);
    const [col, rad] = regionTints[reg.id] || ['rgba(90, 120, 140, 0.16)', 76];
    drawRadialGlow(ctx, p.x, p.y, rad, col);
  }

  // 3. Continuous Mountain Ranges across Northern Horizon, West Alps, Foothills & East Ridges
  const northPeaks = [
    [122, 118, 56, 48, '#2b3d54', '#131c28', { snow: true }],
    [164, 108, 62, 56, '#334863', '#16202e', { snow: true }],
    [206, 102, 58, 58, '#384e6b', '#172332', { snow: true }],
    [248, 98, 64, 62, '#3a5270', '#182433', { snow: true }],
    [295, 112, 64, 54, '#324256', '#151d28', { snow: true }],
    [340, 118, 62, 50, '#2c3242', '#141720', {}],
    [388, 112, 66, 54, '#2e2226', '#170f12', { lava: true }],
    [432, 102, 68, 60, '#361f21', '#180d0f', { lava: true }],
    [474, 96, 62, 64, '#3b2121', '#180c0d', { lava: true }],
    [526, 98, 64, 64, '#3b2121', '#180c0d', { lava: true }],
    [572, 106, 64, 56, '#321e22', '#160d10', { lava: true }],
    [618, 118, 62, 50, '#2a2432', '#13101a', { lava: true }],
    [668, 130, 62, 48, '#283245', '#121824', {}],
    [728, 124, 58, 46, '#272a42', '#111424', { purple: true }],
    [776, 114, 56, 48, '#2b2448', '#141026', { purple: true }],
    // West & East Flanking Mountain Ranges + Midland Passes
    [104, 185, 58, 52, '#273645', '#121922', { snow: true }],
    [94, 245, 62, 56, '#23303a', '#10161c', {}],
    [98, 308, 60, 54, '#242e35', '#10161c', {}],
    [110, 372, 54, 48, '#1e2c26', '#0e1612', {}],
    [892, 255, 60, 54, '#262e3e', '#111620', {}],
    [902, 325, 58, 50, '#232c3b', '#10141c', {}],
    [890, 392, 56, 46, '#212a38', '#10141c', {}],
    // Inner Cordillera ridges between Dominions
    [320, 178, 44, 32, '#292c36', '#13151c', {}],
    [412, 168, 46, 36, '#2d2324', '#161011', { lava: true }],
    [588, 168, 48, 36, '#2d2324', '#161011', { lava: true }],
  ];
  for (const pk of northPeaks) drawMountainPeak(ctx, ...pk);

  // 4. Natural Rivers & Embedded Volcanic Magma Fissures (from OPEN_WATERWAYS)
  for (const w of OPEN_WATERWAYS) {
    const pts = w.pts.map(([wx, wz]) => worldToMapSvg(wx, wz));
    const isLava = w.kind === 'lava';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    smoothPath(ctx, pts);
    ctx.strokeStyle = isLava ? 'rgba(32, 10, 6, 0.85)' : 'rgba(9, 24, 38, 0.88)';
    ctx.lineWidth = isLava ? 6.5 : 8.5;
    ctx.stroke();

    smoothPath(ctx, pts);
    ctx.strokeStyle = isLava ? 'rgba(196, 68, 22, 0.72)' : 'rgba(34, 88, 126, 0.72)';
    ctx.lineWidth = isLava ? 3.2 : 4.4;
    ctx.stroke();

    smoothPath(ctx, pts);
    ctx.strokeStyle = isLava ? 'rgba(255, 168, 72, 0.58)' : 'rgba(128, 188, 224, 0.42)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
  }

  // 5. Shaded Ponds & Lakes (OPEN_PONDS)
  for (const pond of OPEN_PONDS) {
    const p = worldToMapSvg(pond.x, pond.z);
    const rx = Math.max(9, (pond.r / 2400) * 880 * 1.25);
    const ry = Math.max(6, (pond.r / 1800) * 486 * 1.25);
    const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, rx);
    g.addColorStop(0, 'rgba(64, 146, 192, 0.72)');
    g.addColorStop(1, 'rgba(14, 40, 62, 0.86)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(144, 206, 238, 0.42)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  // 6. Subtle Cascading Waterfalls & Real Spine-and-Spur Kingdom Highways
  for (const wf of OPEN_WATERFALLS) {
    const p = worldToMapSvg(wf.x, wf.z);
    const wg = ctx.createLinearGradient(p.x, p.y - wf.h, p.x, p.y + 4);
    wg.addColorStop(0, 'rgba(182, 228, 250, 0.85)');
    wg.addColorStop(1, 'rgba(56, 138, 188, 0.18)');
    ctx.fillStyle = wg;
    ctx.fillRect(p.x - 3.2, p.y - wf.h, 6.4, wf.h + 4);
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const rd of OPEN_ROADS) {
    const rPts = rd.pts.map(([wx, wz]) => worldToMapSvg(wx, wz));
    smoothPath(ctx, rPts);
    ctx.strokeStyle = 'rgba(20, 18, 16, 0.72)';
    ctx.lineWidth = Math.max(2.6, rd.w * 0.65);
    ctx.stroke();
    smoothPath(ctx, rPts);
    ctx.strokeStyle = 'rgba(162, 134, 96, 0.56)';
    ctx.lineWidth = Math.max(1.2, rd.w * 0.32);
    ctx.stroke();
  }

  // 7. Bridges across Waterways (OPEN_BRIDGES)
  for (const b of OPEN_BRIDGES) {
    const p = worldToMapSvg(b.x, b.z);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-b.yaw);
    ctx.fillStyle = b.kind === 'timber' ? '#7a5233' : '#6c778a';
    ctx.strokeStyle = '#d4aa72';
    ctx.lineWidth = 0.9;
    ctx.fillRect(-3.2, -6.0, 6.4, 12);
    ctx.strokeRect(-3.2, -6.0, 6.4, 12);
    ctx.restore();
  }

  // 8. Lush Forests & Woodland Corridors covering Open Valleys
  const pineZones = [
    [155, 380, 18, 28], [235, 385, 24, 34], [285, 455, 20, 30], [320, 268, 22, 28],
    [380, 315, 24, 30], [420, 365, 24, 32], [465, 375, 22, 30], [585, 345, 24, 32],
    [615, 285, 22, 30], [665, 365, 22, 32], [625, 470, 22, 32], [465, 220, 20, 28],
    [560, 230, 22, 30], [160, 235, 22, 28], [250, 220, 22, 28], [820, 355, 18, 26],
  ];
  for (const [fx, fy, cnt, rad] of pineZones) drawTreeCluster(ctx, fx, fy, cnt, rad, 'pine');
  drawTreeCluster(ctx, 198, 348, 18, 26, 'cinder');
  drawTreeCluster(ctx, 295, 340, 18, 24, 'autumn');
  drawTreeCluster(ctx, 350, 448, 18, 24, 'bamboo');
  drawTreeCluster(ctx, 735, 468, 18, 26, 'willow');

  // 9. Frontier Story Landmarks (Brick Villages, Watchfort, Sanctuary, Abbey, Marsh Houses)
  for (const lm of OPEN_LANDMARKS) {
    const p = worldToMapSvg(lm.x, lm.z);
    if (lm.kind === 'village') {
      drawBrickCottageIcon(ctx, p.x - 7, p.y - 2, 0.85);
      drawBrickCottageIcon(ctx, p.x + 7, p.y + 3, 0.78);
    } else if (lm.kind === 'fort') {
      ctx.fillStyle = '#333a47';
      ctx.fillRect(p.x - 10, p.y - 9, 7, 12);
      ctx.fillRect(p.x + 3, p.y - 8, 7, 11);
      ctx.fillRect(p.x - 4, p.y - 4, 8, 7);
    } else if (lm.kind === 'sanctuary') {
      ctx.strokeStyle = '#9fd8ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (lm.kind === 'forest') {
      drawTreeCluster(ctx, p.x, p.y, 20, 24, 'pine');
    } else if (lm.kind === 'ruin') {
      ctx.fillStyle = '#52444a';
      ctx.fillRect(p.x - 6, p.y - 8, 3, 10);
      ctx.fillRect(p.x + 3, p.y - 10, 3, 12);
    }
  }

  // 10. Bespoke Arena Architecture Illustrations at all 13 Territories
  for (const reg of OPEN_REGIONS) {
    drawArenaArchitecture(ctx, reg);
  }

  // 11. Stippled ASCII Hatching Pass (fuses Dark Fantasy artwork with ASCII map identity)
  const glyphs = '.:^~/#*+';
  ctx.font = '8px monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < 720; i++) {
    const gx = 48 + hash2(i, 13.7) * (W - 96);
    const gy = 48 + hash2(29.3, i) * (H - 96);
    const ch = glyphs[Math.floor(hash2(gx, gy) * glyphs.length)];
    ctx.fillStyle = gy < 175
      ? 'rgba(182, 212, 245, 0.13)'
      : gx < 380
        ? 'rgba(245, 178, 120, 0.10)'
        : 'rgba(148, 222, 198, 0.10)';
    ctx.fillText(ch, gx, gy);
  }

  // 12. Cartographic Brass Frame, XI Dial Banner & Crescent Moon
  ctx.strokeStyle = 'rgba(214, 168, 102, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.strokeStyle = 'rgba(214, 168, 102, 0.22)';
  ctx.strokeRect(15, 15, W - 30, H - 30);

  ctx.save();
  ctx.translate(W * 0.5, 32);
  ctx.strokeStyle = 'rgba(240, 184, 106, 0.34)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 10, 32, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = '#f2c785';
  ctx.font = 'bold 10px serif';
  ctx.textAlign = 'center';
  ctx.fillText('XI', 0, -4);
  ctx.fillStyle = '#e8b97c';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('THE ELEVENTH HOUR · CONTINENT', 0, 13);
  ctx.restore();

  drawGlowingDot(ctx, W - 115, 36, 18, 'rgba(255, 156, 82, 0.28)');
  ctx.fillStyle = '#e6aa65';
  ctx.beginPath();
  ctx.arc(W - 115, 36, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#070a10';
  ctx.beginPath();
  ctx.arc(W - 111, 34, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(206, 214, 230, 0.52)';
  ctx.font = '8px monospace';
  ctx.textAlign = 'right';
  ctx.fillText('A WORLD BEFORE ITS FINAL HOUR', W - 26, 28);

  return canvas;
}
