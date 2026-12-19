import { el } from './dom.js';

/**
 * Functional ASCII Gothic 11th Hour Clock (`src/ui/gothicClock.js`).
 *
 * Reconstructs the antique gold, fractured stone, crimson-accented Roman-numeral clock dial
 * using procedural ASCII glyphs, symbols, and characters over a transparent exterior background.
 * Driven strictly by the active world's in-game clock (`game.dragon.weather` — never OS time).
 */

export const ROMAN_HOUR_NUMERALS = Object.freeze([
  'XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI',
]);

const DIAL_TEXTURE_GLYPHS = '.:·\'~*';
const DIAL_RIM_GLYPHS = ['+', '*', '·', ':', '*', '·'];

/**
 * Compute continuous clockwise angles (in degrees & radians, 0 deg = XII top) from 24h game time.
 * Always deterministic and decoupled from OS wall-clock `Date`.
 */
export function computeGothicClockAngles(hourVal = 22.8) {
  const hRaw = Number.isFinite(Number(hourVal)) ? Number(hourVal) : 22.8;
  const h = ((hRaw % 24) + 24) % 24;
  const hour12 = h % 12;
  const minuteFrac = h % 1;
  const hourDeg = (hour12 / 12) * 360;
  const minuteDeg = minuteFrac * 360;
  return {
    hour: h,
    hour12,
    hourDeg,
    minuteDeg,
    hourRad: (hourDeg * Math.PI) / 180,
    minuteRad: (minuteDeg * Math.PI) / 180,
    isEleventhHour: h >= 23.0 && h < 24.0,
    romanHour: ROMAN_HOUR_NUMERALS[Math.floor(hour12) % 12],
  };
}

/**
 * Read active world clock telemetry directly from the running level/director without using `Date`.
 */
export function readWorldClockState(game) {
  const w = game?.dragon?.weather ?? game?.world?.forest?.openWorld?.weather ?? null;
  const rawHour = Number.isFinite(w?.hour) ? w.hour : 22.8;
  const ang = computeGothicClockAngles(rawHour);
  const hh = String(Math.floor(ang.hour)).padStart(2, '0');
  let mmNum = Math.floor((ang.hour % 1) * 60 + 1e-6);
  let hhAdj = Math.floor(ang.hour);
  if (mmNum >= 60) {
    mmNum = 0;
    hhAdj = (hhAdj + 1) % 24;
  }
  const hourText = w?.hourText ?? `${String(hhAdj).padStart(2, '0')}:${String(mmNum).padStart(2, '0')}`;
  const phaseLabel = w?.phaseLabel ?? (ang.hour >= 5 && ang.hour < 8.5 ? 'DAWN' : ang.hour >= 8.5 && ang.hour < 17 ? 'DAY' : ang.hour >= 17 && ang.hour < 20.5 ? 'DUSK' : 'NIGHT');
  const dayCount = Math.max(1, Math.round(Number(w?.dayCount) || 1));
  return {
    ...ang,
    dayCount,
    phaseLabel,
    hourText: hourText || `${hh}:00`,
    clockPaused: !!w?.clockPaused,
    speed: Number(w?.timeScaleMult) || 1,
    activeEvent: w?.activeEvent?.id ?? null,
    isLive: !!w,
  };
}

export class GothicClock {
  constructor(game, parent) {
    this.game = game;
    this.root = el('div', 'ab-clock-wrap', null, parent);
    this.canvas = el('canvas', 'ab-clock-canvas', null, this.root);
    this.capEl = el('div', 'ab-clock-cap', '22:48 · NIGHT', this.root);

    this._ctx = null;
    this._size = 0;
    this._dpr = 1;
    this._drawT = 0;
    this._lastStateKey = '';

    this.root.dataset.romanNumerals = ROMAN_HOUR_NUMERALS.join(',');
    this.syncGeometry(118);
    this.update(0, true);
  }

  syncGeometry(cssSize = 118) {
    const s = Math.max(64, Math.round(cssSize));
    const dpr = Math.min(2, Math.max(1, Number(globalThis.devicePixelRatio) || 1));
    if (s === this._size && dpr === this._dpr) return;
    this._size = s;
    this._dpr = dpr;
    if (this.canvas) {
      this.canvas.width = Math.round(s * dpr);
      this.canvas.height = Math.round(s * dpr);
      if (this.canvas.style) {
        this.canvas.style.width = `${s}px`;
        this.canvas.style.height = `${s}px`;
      }
      try {
        this._ctx = this.canvas.getContext?.('2d') ?? null;
      } catch {
        this._ctx = null;
      }
    }
  }

  update(dt = 0, force = false) {
    if (Number.isFinite(dt) && dt > 0) this._drawT += dt;
    const g = this.game;
    const show = !!(g?.level?.isOpenWorld || g?.level?.isTesting);
    this.root.classList.toggle('on', show);
    if (!show && !force) return null;

    const touch = !!g?.touch?.active;
    const w = globalThis.innerWidth || 1280;
    const h = globalThis.innerHeight || 720;
    const targetSize = touch ? ((h <= 560 || w <= 560) ? 74 : 96) : 118;
    if (targetSize !== this._size) this.syncGeometry(targetSize);

    const st = readWorldClockState(g);
    this.root.dataset.clockHour = st.hour.toFixed(4);
    this.root.dataset.clockPhase = st.phaseLabel;
    this.root.dataset.hourDeg = st.hourDeg.toFixed(2);
    this.root.dataset.minuteDeg = st.minuteDeg.toFixed(2);
    this.root.dataset.eleventh = st.isEleventhHour ? '1' : '0';
    this.root.classList.toggle('eleventh', st.isEleventhHour);

    const phaseTag = st.isEleventhHour ? '11TH HR' : st.phaseLabel;
    const pauseTag = st.clockPaused ? ' · ❚❚' : '';
    const capText = `${st.hourText} ${phaseTag} · D${st.dayCount}${pauseTag}`;
    if (this.capEl && this.capEl.textContent !== capText) {
      this.capEl.textContent = capText;
    }

    const bucket = `${Math.round(st.minuteDeg * 2)}:${Math.round(st.hourDeg * 2)}:${st.isEleventhHour ? 1 : 0}:${st.activeEvent ?? ''}:${this._size}`;
    if (force || bucket !== this._lastStateKey) {
      this._lastStateKey = bucket;
      this._paint(st);
    }
    return st;
  }

  _paint(st) {
    const ctx = this._ctx;
    if (!ctx) return;
    const S = this._size;
    const dpr = this._dpr;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S); // Transparent outside Gothic bezel

    const cx = S * 0.5;
    const cy = S * 0.5;
    const R = S * 0.45;
    const eleventhGlow = st.isEleventhHour || st.activeEvent === 'red_eclipse';

    // 1. Interior dark fractured stone circular face (strictly clipped inside dial)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.94, 0, Math.PI * 2);
    ctx.clip();

    const dialGrad = ctx.createRadialGradient(cx, cy, R * 0.08, cx, cy, R * 0.96);
    dialGrad.addColorStop(0, eleventhGlow ? 'rgba(30, 14, 18, 0.94)' : 'rgba(18, 20, 26, 0.92)');
    dialGrad.addColorStop(0.72, 'rgba(10, 12, 16, 0.94)');
    dialGrad.addColorStop(1, 'rgba(6, 7, 10, 0.96)');
    ctx.fillStyle = dialGrad;
    ctx.fillRect(0, 0, S, S);

    // Subtle ASCII stone grain inside the dial face
    ctx.font = `${Math.max(6, Math.round(S * 0.075))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = Math.max(8, Math.round(S * 0.11));
    for (let gy = cy - R * 0.85; gy <= cy + R * 0.85; gy += step) {
      for (let gx = cx - R * 0.85; gx <= cx + R * 0.85; gx += step) {
        const dist = Math.hypot(gx - cx, gy - cy);
        if (dist > R * 0.86 || dist < R * 0.16) continue;
        const n = Math.sin(gx * 0.41 + gy * 0.73) * 43758.5453;
        const f = n - Math.floor(n);
        if (f < 0.42) continue;
        const ch = DIAL_TEXTURE_GLYPHS[Math.floor(f * DIAL_TEXTURE_GLYPHS.length) % DIAL_TEXTURE_GLYPHS.length];
        ctx.fillStyle = eleventhGlow ? 'rgba(180, 96, 86, 0.18)' : 'rgba(176, 152, 112, 0.15)';
        ctx.fillText(ch, gx, gy);
      }
    }

    // Inner crimson compass crosshairs + inner gothic ring (matching reference)
    ctx.strokeStyle = eleventhGlow ? 'rgba(232, 68, 82, 0.52)' : 'rgba(182, 46, 58, 0.38)';
    ctx.lineWidth = Math.max(0.8, S * 0.012);
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.78, cy);
    ctx.lineTo(cx + R * 0.78, cy);
    ctx.moveTo(cx, cy - R * 0.78);
    ctx.lineTo(cx, cy + R * 0.78);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.43, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 2. Concentric Antique Gold + Scrolled ASCII Outer Gothic Frame
    ctx.strokeStyle = '#9c7838';
    ctx.lineWidth = Math.max(1.2, S * 0.02);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.94, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(229, 190, 109, 0.72)';
    ctx.lineWidth = Math.max(0.8, S * 0.01);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.85, 0, Math.PI * 2);
    ctx.stroke();

    // Scrolled ASCII glyphs around outer gold ring (`+`, `*`, `:`, `·`)
    const ringCount = 24;
    ctx.font = `700 ${Math.max(7, Math.round(S * 0.088))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2 - Math.PI * 0.5;
      const rx = cx + Math.cos(a) * R * 0.985;
      const ry = cy + Math.sin(a) * R * 0.985;
      const isCard = i % 6 === 0;
      const isHourTick = i % 2 === 0;
      if (isCard) {
        // Cardinal ruby gems at XII, III, VI, IX
        ctx.fillStyle = eleventhGlow ? '#ff4658' : '#d63042';
        ctx.fillText('◆', rx, ry);
      } else if (isHourTick) {
        ctx.fillStyle = 'rgba(232, 194, 114, 0.85)';
        ctx.fillText(DIAL_RIM_GLYPHS[i % DIAL_RIM_GLYPHS.length], rx, ry);
      } else {
        ctx.fillStyle = 'rgba(176, 138, 68, 0.58)';
        ctx.fillText('·', rx, ry);
      }
    }

    // 3. Antique Gold Roman Numerals I–XII inside the dial
    const numFontPx = Math.max(7, Math.round(S * 0.088));
    ctx.font = `700 ${numFontPx}px Georgia, "Times New Roman", serif`;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
      const nr = R * 0.67;
      const nx = cx + Math.cos(a) * nr;
      const ny = cy + Math.sin(a) * nr;
      const label = ROMAN_HOUR_NUMERALS[i];
      const highlightXI = eleventhGlow && (i === 11 || i === 0);
      ctx.fillStyle = highlightXI ? '#ffb067' : (i % 3 === 0 ? '#f4cf7e' : '#c99f52');
      ctx.fillText(label, nx, ny);
    }

    // 4. ASCII Character-Crafted Rotating Clock Hands (Minute & Hour strictly from world clock)
    this._drawAsciiHand(ctx, cx, cy, st.minuteRad, R * 0.69, '#ffe4a8', '#b83240', false, S);
    this._drawAsciiHand(ctx, cx, cy, st.hourRad, R * 0.47, '#eab85a', '#df3d4c', true, S);

    // 5. Center Ornate Gold + Crimson Hub (`◈`)
    ctx.font = `700 ${Math.max(8, Math.round(S * 0.12))}px monospace`;
    ctx.fillStyle = eleventhGlow ? '#ff4f5e' : '#d63042';
    ctx.fillText('◆', cx, cy);
    ctx.strokeStyle = '#f2cc78';
    ctx.lineWidth = Math.max(1, S * 0.014);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(2.6, S * 0.036), 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _drawAsciiHand(ctx, cx, cy, angleRad, length, mainColor, accentColor, isHour, size) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angleRad);

    // Fine crimson/gold spine backbone
    ctx.strokeStyle = isHour ? accentColor : 'rgba(244, 206, 132, 0.55)';
    ctx.lineWidth = Math.max(1, size * (isHour ? 0.022 : 0.014));
    ctx.beginPath();
    ctx.moveTo(0, length * 0.16);
    ctx.lineTo(0, -length * 0.88);
    ctx.stroke();

    // ASCII glyph chain along hand axis (pointing straight toward -Y inside rotated frame)
    const gSize = Math.max(6, Math.round(size * (isHour ? 0.105 : 0.088)));
    ctx.font = `700 ${gSize}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const steps = isHour ? 3 : 4;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const yy = -length * f;
      const ch = i === steps ? '▲' : (i === steps - 1 && isHour ? '♦' : (isHour ? '║' : '|'));
      ctx.fillStyle = i === steps ? mainColor : (isHour ? mainColor : '#f7dda0');
      ctx.fillText(ch, 0, yy);
    }
    // Tail counterweight glyph
    ctx.fillStyle = accentColor;
    ctx.fillText('*', 0, length * 0.16);
    ctx.restore();
  }
}
