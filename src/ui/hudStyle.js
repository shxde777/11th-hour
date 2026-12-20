import { TELL_STYLE } from '../combat/rules.js';

// HUD stylesheet, injected from JS so the module owns its look (style.css stays foundation-only).
// An ASCII overlay (ADR-098): monospace text drawn straight on the game. In play nothing has a
// panel: the meters are rows of characters (ui/glyphBar.js), the big words block letters
// (ui/blockText.js). Menus and the desktop log keep thin 1px borders and translucent dark panels.
// Tell colours come from TELL_STYLE (src/combat/rules.js) so HUD, FX and the Lab agree.

/** '#rrggbb' -> 'rgba(r, g, b, a)'. */
function rgba(hex, a) {
  const h = String(hex).replace('#', '');
  const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
  const n = parseInt(full, 16) || 0;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
const BLUE = TELL_STYLE.blue.css;
const RED = TELL_STYLE.red.css;
const FLARE_BLUE = TELL_STYLE.blue.css; // the blue flare's edge (a parry moment, ADR-118)
const WHITE = TELL_STYLE.normal.css;
const CYAN = '#7ff6ff';
// text drawn on the game with no panel behind it: a dark halo keeps it readable over lit ground
const SHADOW = '0 0 3px #000, 0 1px 2px #000';

const CSS = `
.ab-root {
  --ab-ink: #cfd6e6;
  --ab-dim: #7d879c;
  --ab-faint: #4f586b;
  --ab-ember: #ff8a3d;
  --ab-blood: #b3261e;
  --ab-gold: #d8b86a;
  --ab-line: rgba(207, 214, 230, 0.18);
  --ab-panel: rgba(6, 9, 14, 0.72);
  --ab-mono: 'JetBrains Mono', 'Cascadia Mono', Consolas, 'Courier New', monospace;
  position: absolute;
  inset: 0;
  overflow: hidden;
  overflow: clip;
  pointer-events: none;
  font-family: var(--ab-mono);
  font-size: 11px;
  line-height: 1.35;
  color: var(--ab-ink);
  letter-spacing: 0.02em;
  -webkit-font-smoothing: antialiased;
}
.ab-root * { box-sizing: border-box; }
.ab-panel {
  background: var(--ab-panel);
  border: 1px solid var(--ab-line);
}
.ab-play { transition: opacity 0.9s ease; }
.ab-root[data-state='title'] .ab-play { opacity: 0; }
.ab-root[data-state='dead'] .ab-play { opacity: 0.28; }

.ab-key {
  display: inline-block;
  min-width: 15px;
  padding: 0 4px;
  margin: 0 1px;
  border: 1px solid rgba(207, 214, 230, 0.38);
  border-radius: 2px;
  background: rgba(207, 214, 230, 0.05);
  color: #e8ecf5;
  font-size: 10px;
  line-height: 13px;
  text-align: center;
  letter-spacing: 0;
}

/* ---------- text meters (ui/glyphBar.js): a run of fill, the piece just lost, the empty rest ---------- */
.ab-gbar {
  display: inline-block;
  position: relative;
  flex: none;
  white-space: pre;
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0;
  text-shadow: ${SHADOW};
}
.ab-gbar .e { color: rgba(150, 160, 182, 0.72); font-weight: 400; }
/* a meter's ends: [ and ] (not the posture, which grows from its middle) */
.ab-gbar:not(.post)::before { content: '['; color: #8f99ad; font-weight: 400; }
.ab-gbar:not(.post)::after { content: ']'; color: #8f99ad; font-weight: 400; }
.ab-gbar .tick { position: absolute; top: 0; font-style: normal; transform: translateX(-50%); color: #fff2e0; }
.ab-gbar.hp .f { color: #e8584a; text-shadow: 0 0 7px rgba(232, 88, 74, 0.45), ${SHADOW}; }
.ab-gbar.hp .c { color: #ffe1cf; }
.ab-gbar.hp.low .f { animation: ab-pulse 0.9s ease-in-out infinite; }
.ab-gbar.guard .f { color: #dfe7f5; }
.ab-gbar.guard .c { color: #ffc078; }
.ab-gbar.guard.low .f { color: #ff9a5a; }
.ab-gbar.guard.open { animation: ab-guard-open 0.6s ease-out; }
@keyframes ab-guard-open { 20% { filter: brightness(2.2) drop-shadow(0 0 6px #ff6a3d); } }
.ab-gbar.crit .f { color: ${CYAN}; text-shadow: 0 0 7px ${rgba(CYAN, 0.8)}, ${SHADOW}; }
.ab-gbar.spirit .f { color: #8ee8ff; text-shadow: 0 0 6px ${rgba(CYAN, 0.45)}, ${SHADOW}; }
.ab-gbar.spirit .c { color: #e2f7ff; }
.ab-gbar.spirit.ready .f { color: #c7f7ff; text-shadow: 0 0 9px ${rgba(CYAN, 0.9)}, ${SHADOW}; }
.ab-gbar.spirit.cast { animation: ab-crit-glow 0.4s ease-out; }
.ab-tech { font-size: 0.82em; letter-spacing: 0.1em; color: #8f9bb3; white-space: nowrap; }
.ab-tech.ready { color: #9ff0ff; text-shadow: 0 0 6px ${rgba(CYAN, 0.65)}, ${SHADOW}; }
.ab-tech.ab-sub.ready { color: #ffd9a0; text-shadow: 0 0 6px rgba(255, 178, 92, 0.65), ${SHADOW}; }
.ab-tech.off { display: none; }
.ab-gbar.boss .f { color: #d8463a; text-shadow: 0 0 8px rgba(216, 70, 58, 0.5), ${SHADOW}; }
.ab-gbar.boss .c { color: #f0d29a; }
.ab-boss.p2 .ab-gbar.boss .f { color: #ff9a45; text-shadow: 0 0 9px rgba(255, 138, 61, 0.6), ${SHADOW}; }
.ab-boss.p3 .ab-gbar.boss .f { color: #fff0c4; text-shadow: 0 0 10px rgba(255, 210, 140, 0.75), ${SHADOW}; }
.ab-gbar.post { font-size: 0.82em; }
.ab-gbar.post .f { color: #e9cc7a; }
.ab-gbar.post .e { color: rgba(216, 184, 106, 0.3); }
.ab-gbar.post.hot .f { color: #fff1b8; text-shadow: 0 0 9px rgba(255, 196, 90, 0.92), ${SHADOW}; animation: ab-pulse 0.65s ease-in-out infinite; }
.ab-gbar.post.hit .f { color: #fff6dc; }
.ab-gbar.post.break { animation: ab-post-break 0.7s ease-out; }
.ab-boss.broken .ab-gbar.post .f { animation: ab-pulse 0.5s ease-in-out infinite; }
@keyframes ab-pulse { 50% { filter: brightness(1.55); } }
@keyframes ab-post-break { 0%, 100% { filter: none; } 25% { filter: brightness(2.4) drop-shadow(0 0 8px rgba(255, 196, 90, 0.9)); } }

/* ---------- the player's rows (top-left): no panel, text on the game ---------- */
.ab-pf {
  position: absolute;
  left: max(14px, env(safe-area-inset-left, 0px));
  top: max(12px, env(safe-area-inset-top, 0px));
  font-size: 13px;
  text-shadow: ${SHADOW};
  z-index: 2;
}
.ab-row { display: flex; align-items: center; gap: 1ch; line-height: 1.3; }
/* the hero's name (?heroName=a|b; ui/hud.js): small and quiet, lowercase like the boss's name is upper */
.ab-hero-name { font-size: 0.78em; font-weight: 700; letter-spacing: 0.32em; color: #aab3c6; opacity: 0.85; line-height: 1.2; margin-bottom: 1px; }
.ab-hero-name.inl { margin: 0 -1.5ch 0 0; }
.ab-row .lbl { width: 2ch; font-weight: 700; color: #aab3c6; }
.ab-row .val { width: 9ch; white-space: nowrap; color: var(--ab-ink); font-variant-numeric: tabular-nums; }
/* a narrow touch screen (ui/hud.js _fit): shorter meters, the HP number alone */
.ab-compact .ab-row .val { width: 4ch; }
.ab-pf-foot { display: flex; align-items: center; gap: 3ch; margin-top: 2px; }
.ab-pips { display: inline-block; letter-spacing: 0.14em; font-size: 0.85em; }
.ab-pips .full { color: var(--ab-gold); text-shadow: 0 0 6px rgba(216, 184, 106, 0.45); }
.ab-pips .empty { color: #4a5263; }
.ab-pips.flash { animation: ab-shake 0.4s ease-out; }
@keyframes ab-shake {
  20% { transform: translateX(-2px); color: #ff8a3d; }
  40% { transform: translateX(2px); }
  60% { transform: translateX(-1px); }
}
.ab-lock {
  letter-spacing: 0.14em;
  color: var(--ab-ember);
  opacity: 0;
  transition: opacity 0.18s;
}
.ab-lock.on { opacity: 1; }
/* crit window (after a Ghostep): a hidden row that lights up cyan */
.ab-crit { opacity: 0; transition: opacity 0.12s; }
.ab-crit.on { opacity: 1; }
.ab-crit .clbl { font-weight: 700; letter-spacing: 0.12em; color: ${CYAN}; white-space: nowrap; }
.ab-crit.on .clbl { animation: ab-crit-glow 0.5s ease-in-out infinite alternate; }
@keyframes ab-crit-glow {
  from { text-shadow: 0 0 3px ${rgba(CYAN, 0.5)}; }
  to { text-shadow: 0 0 9px ${rgba(CYAN, 1)}, 0 0 2px #fff; }
}
/* the streak of perfect dodges: a pip for every blow the next flurry strikes, the count beside them */
.ab-streak { opacity: 0; transition: opacity 0.2s; }
.ab-streak.on { opacity: 1; }
.ab-streak .slbl { font-weight: 700; letter-spacing: 0.12em; color: #cfe9ff; white-space: nowrap; }
.ab-streak .spips { flex: none; font-size: 0.85em; letter-spacing: 0.2em; white-space: nowrap; }
.ab-streak .spips .full { color: ${CYAN}; text-shadow: 0 0 6px ${rgba(CYAN, 0.9)}; }
.ab-streak .spips .empty { color: #3d4658; }
.ab-streak.hot .spips .full { color: #ffe09a; text-shadow: 0 0 7px rgba(255, 196, 90, 0.95); }
.ab-streak .sval {
  width: 30px;
  text-align: right;
  font-size: 12px;
  font-weight: 800;
  font-style: italic;
  color: #fff;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 0 8px ${rgba(CYAN, 0.95)};
  transform-origin: 100% 50%;
}
.ab-streak.up .sval { animation: ab-streak-up 0.4s cubic-bezier(0.2, 1.4, 0.4, 1); }
.ab-streak.up .spips .full { animation: ab-crit-glow 0.4s ease-out; }
.ab-streak.lost { animation: ab-streak-lost 0.7s ease-out; }
@keyframes ab-streak-up {
  0% { transform: scale(2.2); color: #fff; }
  100% { transform: scale(1); }
}
@keyframes ab-streak-lost {
  0% { opacity: 1; filter: grayscale(1) brightness(1.5); transform: translateX(-3px); }
  15% { transform: translateX(3px); }
  30% { transform: translateX(-2px); }
  100% { opacity: 0; filter: grayscale(1); transform: none; }
}

/* ---------- top-right world map prompt & waypoint badge (replaces radar canvas) ---------- */
.ab-map {
  position: absolute;
  right: max(12px, env(safe-area-inset-right, 0px));
  top: max(12px, env(safe-area-inset-top, 0px));
  text-align: right;
  opacity: 0.88;
  z-index: 3;
  display: flex; flex-direction: column; align-items: flex-end; gap: 3px;
}
.ab-map-zone {
  display: block; font-size: 10px; font-weight: 700; letter-spacing: 0.12em;
  color: #f2dec0; text-shadow: 0 1px 2px #000;
}
.ab-map-btn {
  pointer-events: auto; cursor: pointer;
  padding: 4px 10px; font-size: 10px; font-family: inherit; letter-spacing: 0.1em;
  color: #ffb478; background: rgba(6, 9, 14, 0.78); border: 1px solid rgba(255, 148, 74, 0.36);
}
.ab-map-btn:hover { background: rgba(34, 22, 14, 0.92); border-color: #ff9c54; }
.ab-map-way {
  display: none; font-size: 10px; letter-spacing: 0.06em; color: #7ae2ff;
  background: rgba(6, 9, 14, 0.72); border: 1px solid rgba(122, 226, 255, 0.32); padding: 3px 8px;
}
.ab-map-way.on { display: block; }
.ab-map canvas { display: none; }
.ab-clock-wrap, .ab-map-foot, .ab-quests-box { display: none; }

/* Open World & Testing Grounds: Circular ASCII Gothic Clock + Live ASCII Minimap + Quests [Y] */
.ab-root.has-world-hud .ab-map {
  flex-direction: row;
  align-items: flex-start;
  gap: 10px;
  text-align: left;
  opacity: 0.96;
}
.ab-root.has-world-hud .ab-clock-wrap {
  display: none;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  background: transparent;
  pointer-events: none;
}
.ab-root.has-world-hud .ab-clock-wrap.on { display: flex; }
.ab-root.has-world-hud .ab-clock-canvas {
  display: block;
  background: transparent;
}
.ab-clock-cap {
  padding: 2px 7px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
  font-variant-numeric: tabular-nums;
  color: #e2c179;
  background: rgba(8, 10, 15, 0.78);
  border: 1px solid rgba(206, 166, 92, 0.34);
  white-space: nowrap;
}
.ab-clock-wrap.eleventh .ab-clock-cap {
  color: #ff9c70;
  border-color: rgba(232, 68, 82, 0.65);
  box-shadow: 0 0 10px rgba(214, 48, 66, 0.25);
}

.ab-map-col {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
}
.ab-root.has-world-hud .ab-map-col {
  width: 184px;
  align-items: stretch;
}
.ab-root.has-world-hud .ab-map-box {
  background: rgba(7, 10, 15, 0.88);
  border: 1px solid rgba(206, 166, 92, 0.32);
  padding: 6px 7px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
}
.ab-map-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.ab-root.has-world-hud .ab-map-zone {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #efe7d8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.ab-root.has-world-hud .ab-map-btn {
  width: auto;
  margin: 0;
  padding: 1px 6px;
  font-size: 8.5px;
  flex-shrink: 0;
  white-space: nowrap;
  clip-path: none;
  box-shadow: none;
}
.ab-root.has-world-hud .ab-map-canvas {
  display: block;
  width: 168px;
  height: 104px;
  background: #090c12;
  border: 1px solid rgba(207, 214, 230, 0.14);
}
.ab-root.has-world-hud .ab-map-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 9px;
  color: #9faabe;
}
.ab-map-line.coords, .ab-map-line.players {
  margin-top: 0;
  font-size: 9px;
  color: #a4b0c5;
}
.ab-root.has-world-hud .ab-quests-box {
  display: none;
  flex-direction: column;
  background: rgba(7, 10, 15, 0.88);
  border: 1px solid rgba(206, 166, 92, 0.28);
  padding: 5px 7px;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.5);
  pointer-events: auto;
}
.ab-root.has-world-hud .ab-quests-box.on { display: flex; }
.ab-quests-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin: 0;
  padding: 1px 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
  font-family: var(--ab-mono);
  clip-path: none;
  box-shadow: none;
}
.ab-quests-title {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: #efb85c;
}
.ab-quests-badge {
  font-size: 9px;
  color: #aeb8c9;
  border: 1px solid rgba(207, 214, 230, 0.24);
  padding: 0 4px;
}
.ab-quests-body {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 5px;
  padding-top: 4px;
  border-top: 1px solid rgba(207, 214, 230, 0.12);
}
.ab-quests-box.collapsed .ab-quests-body { display: none; }
.ab-q-item { display: flex; flex-direction: column; gap: 1px; }
.ab-q-title {
  font-size: 9.5px;
  font-weight: 700;
  color: #e8b058;
  letter-spacing: 0.03em;
}
.ab-q-step {
  font-size: 9px;
  line-height: 1.3;
  color: #dbe2ef;
}
.ab-q-step.done {
  color: #748092;
}

.ab-root.has-world-hud .ab-sbx-toggle {
  top: 158px;
  right: 206px;
}
.ab-root.has-world-hud .ab-sbx {
  top: 190px;
}
.ab-map-line { font-size: 9px; color: var(--ab-dim); margin-top: 1px; font-variant-numeric: tabular-nums; }
.ab-map-line.fps { color: #9fd18b; display: none; }
.ab-map-line.fps.on { display: block; }
/* the boss rush's line under the disc (ADR-179): the fight's number and the rush's time */
.ab-map-line.rush { display: none; color: #d9dfec; letter-spacing: 0.08em; font-size: 10px; }
.ab-map-line.rush.on { display: block; }
.ab-map-line.split { display: none; font-size: 9.5px; letter-spacing: 0.06em; }
.ab-map-line.split.on { display: block; }
.ab-map-line.split.ahead { color: #8fd18b; }
.ab-map-line.split.behind { color: #ff7a5c; }

/* ---------- log (bottom-left) ---------- */
.ab-log {
  position: absolute;
  left: max(14px, env(safe-area-inset-left, 0px));
  bottom: max(14px, env(safe-area-inset-bottom, 0px));
  width: 330px;
  padding-bottom: 6px;
  z-index: 2;
}
.ab-tabs { display: flex; border-bottom: 1px solid var(--ab-line); pointer-events: auto; }
.ab-root[data-state='title'] .ab-tabs { pointer-events: none; }
.ab-tab {
  padding: 3px 9px;
  font-size: 10px;
  color: var(--ab-dim);
  cursor: pointer;
  border-right: 1px solid var(--ab-line);
}
.ab-tab:hover { color: var(--ab-ink); }
.ab-tab.on { color: #eef1f8; background: rgba(207, 214, 230, 0.07); }
.ab-lines {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: 118px;
  padding: 5px 9px 0;
}
.ab-ln {
  font-size: 11px;
  line-height: 15px;
  padding: 0.5px 0;
  word-break: break-word;
  animation: ab-in 0.25s ease-out, ab-age 1.4s ease 12s forwards;
}
.ab-ln .ts { color: var(--ab-faint); margin-right: 6px; }
.ab-ln .cnt { color: var(--ab-dim); margin-left: 6px; }
.ab-ln.ch-system { color: var(--ab-dim); }
.ab-ln.ch-combat { color: var(--ab-ink); }
.ab-ln.ch-combat b { color: #f4d7a6; font-weight: 700; }
.ab-ln.ch-warn { color: var(--ab-ember); }
.ab-ln.ch-warn b { font-weight: 700; }
.ab-ln.ch-lore { color: var(--ab-gold); }
@keyframes ab-in { from { opacity: 0; transform: translateX(-6px); } }
@keyframes ab-age { to { opacity: 0.32; } }

/* ---------- boss bar (bottom-centre) ---------- */
/* the boss's rows: top centre (between the player's rows and the minimap) */
.ab-boss {
  position: absolute;
  left: 50%;
  top: 14px;
  font-size: clamp(10px, 1.15vw, 15px);
  text-align: center;
  white-space: nowrap;
  transform: translateX(-50%);
  opacity: 0;
  transition: opacity 1.1s ease;
  z-index: 3;
}
.ab-boss.on { opacity: 1; }
.ab-boss-head { display: flex; justify-content: center; align-items: flex-end; gap: 2ch; margin-bottom: 1px; }
.ab-boss-name {
  font-weight: 700;
  font-size: 0.86em;
  letter-spacing: 0.3em;
  color: #ebe3d3;
  text-shadow: 0 1px 2px #000, 0 0 10px rgba(0, 0, 0, 0.9);
  white-space: nowrap;
}
.ab-boss-lives { display: inline-flex; gap: 7px; margin: 0 auto 3px 14px; align-self: center; }
.ab-boss-lives .life {
  width: 7px; height: 7px; transform: rotate(45deg);
  background: #ff3b2f; box-shadow: 0 0 7px rgba(255, 70, 50, 0.8);
  transition: background 0.4s, box-shadow 0.4s;
}
.ab-boss-lives .life.gone { background: transparent; box-shadow: inset 0 0 0 1px rgba(207, 214, 230, 0.3); }
/* a foe's streak of guards: pips after his name; lit and pulsing once his flurry may come */
.ab-boss-streak {
  margin: 0 0 3px 12px;
  align-self: center;
  font-size: 9px;
  letter-spacing: 0.22em;
  color: #d98c78;
  opacity: 0;
  transition: opacity 0.2s;
}
.ab-boss-streak.on { opacity: 0.9; }
.ab-boss-streak.ready { color: #ff5a44; text-shadow: 0 0 8px rgba(255, 74, 58, 0.95); animation: ab-foe-streak 0.45s ease-in-out infinite alternate; }
@keyframes ab-foe-streak {
  from { opacity: 0.65; }
  to { opacity: 1; }
}
/* the flurry's screen cut: a line of light thrown across the whole frame, gone in a fifth of a second */
.ab-slash {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 170vmax;
  height: 2px;
  margin: -1px 0 0 -85vmax;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0), #ffffff 28%, #e6f8ff 50%, #ffffff 72%, rgba(255, 255, 255, 0));
  box-shadow: 0 0 12px 2px ${rgba(CYAN, 0.7)};
  opacity: 0;
  pointer-events: none;
  z-index: 3;
  transform: rotate(var(--a, 0deg)) scaleX(0);
}
.ab-slash.big { height: 5px; margin-top: -2px; box-shadow: 0 0 26px 6px ${rgba(CYAN, 0.85)}; }
.ab-slash.go { animation: ab-slash 0.2s cubic-bezier(0.1, 0.9, 0.2, 1); }
.ab-slash.big.go { animation-duration: 0.3s; }
@keyframes ab-slash {
  0% { opacity: 0.85; transform: rotate(var(--a, 0deg)) scaleX(0.04); }
  30% { opacity: 0.85; transform: rotate(var(--a, 0deg)) scaleX(1); }
  100% { opacity: 0; transform: rotate(var(--a, 0deg)) scaleX(1) scaleY(0.15); }
}
.ab-boss-dmg {
  font-size: 0.86em;
  color: #f4e8d0;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 2px #000, 0 0 8px rgba(0, 0, 0, 0.9);
  opacity: 0;
  transition: opacity 0.5s ease;
}
.ab-boss-dmg.on { opacity: 1; transition: opacity 0.06s; }
.ab-boss.p2 .ab-boss-name { color: #ffd2a4; }
/* a long name on a short line (ui/hud.js _fit) */
.ab-boss.tight .ab-boss-name { letter-spacing: 0.08em; }
.ab-boss.tight .ab-boss-head { gap: 1ch; }
.ab-boss.tight .ab-boss-lives { gap: 5px; margin-left: 6px; }
/* posture: a run of '=' under the HP meter that grows from its middle toward a break */
.ab-boss-post { position: relative; display: flex; justify-content: center; margin-top: 1px; }
.ab-broken {
  position: absolute;
  left: 50%;
  top: 100%;
  margin-top: 3px;
  transform: translateX(-50%);
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.4em;
  padding-left: 0.4em;
  color: #ffe09a;
  text-shadow: 0 0 8px rgba(255, 200, 90, 0.9), 0 1px 2px #000;
  opacity: 0;
  transition: opacity 0.15s;
}
.ab-boss.broken .ab-broken { opacity: 1; animation: ab-pulse 0.5s ease-in-out infinite; }

/* ---------- interaction prompt ---------- */
.ab-prompt {
  position: absolute;
  left: 50%;
  bottom: 94px;
  transform: translateX(-50%);
  padding: 5px 14px;
  font-size: 12px;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.25s ease;
  z-index: 3;
}
.ab-prompt.on { opacity: 1; }
/* victory: the boss bar is gone and the record panel sits below centre, so drop "[R] Fight again" */
.ab-root[data-state='victory'] .ab-prompt { bottom: 40px; }

/* ---------- world-anchored name tags ---------- */
.ab-tags { position: absolute; inset: 0; overflow: hidden; z-index: 1; }
.ab-tag { position: absolute; left: 0; top: 0; visibility: hidden; will-change: transform; }
.ab-tag.on { visibility: visible; }
.ab-tag > span {
  display: block;
  transform: translate(-50%, -100%);
  font-size: 11px;
  white-space: nowrap;
  color: #f4f6fb;
  text-shadow: 0 0 2px #000, 0 1px 2px #000, 0 0 7px rgba(0, 0, 0, 0.9);
}
.ab-tag.foe > span { color: #ffd6c8; }
.ab-tag.npc > span { color: #ffdca8; letter-spacing: 0.06em; font-size: 10px; }
.ab-tag.npc .sub { color: #ff9c54; font-size: 9px; letter-spacing: 0.14em; }
.ab-tag .sub {
  display: none;
  margin-top: 2px;
  font-size: 9px;
  letter-spacing: 0.04em;
  color: #f08a78;
}
.ab-tag .sub.on { display: block; }

/* ---------- screen-edge cues: red (dodge-only timing flash) / cyan (Ghostep) ---------- */
.ab-edges { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
.ab-edge { position: absolute; opacity: 0; will-change: opacity; }
.ab-edge.l { left: 0; top: 0; bottom: 0; width: 16vw; background: linear-gradient(90deg, ${rgba(RED, 0.55)}, ${rgba(RED, 0)}); }
.ab-edge.r { right: 0; top: 0; bottom: 0; width: 16vw; background: linear-gradient(270deg, ${rgba(RED, 0.55)}, ${rgba(RED, 0)}); }
.ab-edge.t { left: 0; right: 0; top: 0; height: 16vh; background: linear-gradient(180deg, ${rgba(RED, 0.5)}, ${rgba(RED, 0)}); }
.ab-edge.b { left: 0; right: 0; bottom: 0; height: 16vh; background: linear-gradient(0deg, ${rgba(RED, 0.5)}, ${rgba(RED, 0)}); }
/* the flare's other colours (ADR-118): blue = a parry moment, black = a charged blow (the edges go dark, wider) */
.ab-edges.blue .ab-edge.l { background: linear-gradient(90deg, ${rgba(FLARE_BLUE, 0.55)}, ${rgba(FLARE_BLUE, 0)}); }
.ab-edges.blue .ab-edge.r { background: linear-gradient(270deg, ${rgba(FLARE_BLUE, 0.55)}, ${rgba(FLARE_BLUE, 0)}); }
.ab-edges.blue .ab-edge.t { background: linear-gradient(180deg, ${rgba(FLARE_BLUE, 0.5)}, ${rgba(FLARE_BLUE, 0)}); }
.ab-edges.blue .ab-edge.b { background: linear-gradient(0deg, ${rgba(FLARE_BLUE, 0.5)}, ${rgba(FLARE_BLUE, 0)}); }
.ab-edges.black .ab-edge.l { width: 30vw; background: linear-gradient(90deg, rgba(0, 0, 0, 0.92), rgba(0, 0, 0, 0)); }
.ab-edges.black .ab-edge.r { width: 30vw; background: linear-gradient(270deg, rgba(0, 0, 0, 0.92), rgba(0, 0, 0, 0)); }
.ab-edges.black .ab-edge.t { height: 30vh; background: linear-gradient(180deg, rgba(0, 0, 0, 0.92), rgba(0, 0, 0, 0)); }
.ab-edges.black .ab-edge.b { height: 30vh; background: linear-gradient(0deg, rgba(0, 0, 0, 0.92), rgba(0, 0, 0, 0)); }
.ab-edge-cool {
  position: absolute;
  inset: 0;
  opacity: 0;
  box-shadow: inset 0 0 18vh ${rgba(CYAN, 0.45)};
  background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0) 55%, ${rgba('#2a6f8a', 0.25)});
  will-change: opacity;
}

/* ---------- call-outs over the player + damage numbers ---------- */
/* Fixed pixel sizes, the owner's pick (ADR-184): they no longer grow with the window width
   (a 1920-wide window drew DEFLECT at 22px and the flurry's counter at 34px). */
.ab-calls { position: absolute; inset: 0; overflow: hidden; z-index: 2; }
.ab-call, .ab-num {
  position: absolute;
  left: 0;
  top: 0;
  visibility: hidden;
  transform-origin: 0 0;
  will-change: transform, opacity;
}
.ab-call.on, .ab-num.on { visibility: visible; }
.ab-call > .t, .ab-num > .t {
  position: relative;
  display: block;
  transform: translate(-50%, -100%);
  white-space: nowrap;
  font-weight: 800;
  text-shadow: 0 0 2px #000, 0 1px 2px #000;
}
.ab-call > .t { font-size: 11px; letter-spacing: 0.2em; padding-left: 0.2em; }
.ab-call > .streak {
  position: absolute;
  left: -70px;
  width: 140px;
  top: -11px;
  height: 2px;
  transform: scaleX(0);
  background: linear-gradient(90deg, ${rgba(CYAN, 0)}, ${rgba(CYAN, 0.95)} 45%, #ffffff 50%, ${rgba(CYAN, 0.95)} 55%, ${rgba(CYAN, 0)});
  box-shadow: 0 0 8px ${rgba(CYAN, 0.9)};
}
.ab-call.k-parry > .t { color: #fff6e6; text-shadow: 0 0 10px rgba(255, 226, 170, 0.95), 0 0 2px #000, 0 1px 2px #000; }
.ab-call.k-return > .t { color: #ffd98a; font-size: 12px; text-shadow: 0 0 12px rgba(255, 196, 90, 1), 0 0 24px rgba(255, 150, 40, 0.6), 0 0 2px #000; }
.ab-call.k-danger > .t { color: #ffd6c8; font-size: 12px; text-shadow: 0 0 12px rgba(255, 96, 40, 1), 0 0 24px rgba(255, 60, 20, 0.6), 0 0 2px #000; }
.ab-call.k-deflect > .t { color: #e8f4ff; font-size: 12px; text-shadow: 0 0 12px ${rgba(BLUE, 1)}, 0 0 24px ${rgba(BLUE, 0.6)}, 0 0 2px #000; }
.ab-call.k-ghostep > .t { color: ${CYAN}; font-size: 12px; font-style: italic; text-shadow: 0 0 12px ${rgba(CYAN, 1)}, -8px 0 10px ${rgba(CYAN, 0.45)}, 0 0 2px #000; }
.ab-call.k-gbreak > .t { color: #ff6a55; text-shadow: 0 0 10px ${rgba(RED, 0.95)}, 0 0 2px #000, 0 1px 2px #000; }
.ab-call.k-block > .t { color: #b9c3d8; font-size: 9px; font-weight: 700; letter-spacing: 0.3em; }
.ab-call.k-heal > .t { color: #74f5a8; font-size: 11px; text-shadow: 0 0 10px rgba(80, 235, 140, 0.85), 0 0 2px #000; }
.ab-call.k-exp > .t { color: #ffd97d; font-size: 10px; letter-spacing: 0.14em; text-shadow: 0 0 10px rgba(255, 200, 75, 0.85), 0 0 2px #000; }
.ab-num > .t { font-size: 10px; color: #f2e9d8; font-variant-numeric: tabular-nums; }
.ab-num.k-heavy > .t { font-size: 11px; color: #ffd08a; }
.ab-num.k-crit > .t { font-size: 12px; color: ${CYAN}; text-shadow: 0 0 9px ${rgba(CYAN, 0.95)}, 0 0 2px #000, 0 1px 2px #000; }
/* a flurry's cut counter over its target */
.ab-num.k-count > .t {
  font-size: 15px;
  font-style: italic;
  letter-spacing: 0.04em;
  color: #fff;
  text-shadow: 0 0 12px ${rgba(CYAN, 1)}, 0 0 26px ${rgba(CYAN, 0.6)}, 0 0 2px #000, 0 1px 3px #000;
}

/* ---------- the streak counter beside the hero (ui/streakCounter.js; the streak pass's 'counter') ----------
   a small number that pops, holds and fades; its style steps up with the streak's tier (t0 .. t5):
   plain and dim, then a thin underline, then thin strokes either side. Lines, not light. */
.ab-sc { position: absolute; left: 0; top: 0; visibility: hidden; transform-origin: 0 0; will-change: transform, opacity; }
.ab-sc.on { visibility: visible; }
.ab-sc > .b { position: relative; display: flex; flex-direction: column; align-items: center; transform: translate(-100%, -50%); }
.ab-sc.sr > .b { transform: translate(0, -50%); }
.ab-sc .row { display: flex; align-items: center; gap: 5px; }
.ab-sc .n {
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.02em;
  white-space: nowrap;
  color: #aab4c6;
  font-variant-numeric: tabular-nums;
  text-shadow: ${SHADOW};
}
.ab-sc .g { display: inline-block; }
.ab-sc .d { color: #9aa6ba; font-size: 11px; font-weight: 700; line-height: 1; text-shadow: ${SHADOW}; }
.ab-sc .k { position: absolute; left: -15%; right: -15%; top: 50%; height: 1px; margin-top: -1px; transform: scaleX(0); display: none; }
.ab-sc .u { display: none; }
.ab-sc .w { display: none; margin-top: 3px; font-size: 8.5px; font-weight: 700; letter-spacing: 0.3em; padding-left: 0.3em; color: #d7c08a; white-space: nowrap; text-shadow: ${SHADOW}; }
.ab-sc.word .w { display: block; }
.ab-sc.t2 .n, .ab-sc.t3 .n { font-size: 15px; color: #e2eaf6; }
.ab-sc.t4 .n { font-size: 16px; color: #f4f8ff; text-shadow: 0 0 5px ${rgba(CYAN, 0.3)}, ${SHADOW}; }
.ab-sc.t5 .n { font-size: 17px; color: #ffe9b8; text-shadow: 0 0 5px rgba(255, 196, 90, 0.3), ${SHADOW}; }
/* look 'lines' (drawn): an underline from tier 2, two strokes either side from tier 4 */
.ab-sc-lines.t2 .u, .ab-sc-lines.t3 .u { display: block; width: 2.4em; height: 1px; margin-top: 3px; background: linear-gradient(90deg, ${rgba(CYAN, 0)}, ${rgba(CYAN, 0.75)} 50%, ${rgba(CYAN, 0)}); font-size: 15px; }
.ab-sc-lines.t4 .d, .ab-sc-lines.t5 .d { display: block; width: 12px; height: 1px; background: linear-gradient(90deg, ${rgba(CYAN, 0)}, ${rgba(CYAN, 0.85)}); }
.ab-sc-lines.t4 .d.r, .ab-sc-lines.t5 .d.r { background: linear-gradient(270deg, ${rgba(CYAN, 0)}, ${rgba(CYAN, 0.85)}); }
.ab-sc-lines.t5 .d { width: 18px; background: linear-gradient(90deg, rgba(255, 224, 154, 0), rgba(255, 224, 154, 0.9)); }
.ab-sc-lines.t5 .d.r { background: linear-gradient(270deg, rgba(255, 224, 154, 0), rgba(255, 224, 154, 0.9)); }
/* look 'ticks': a dot under the number for every tier reached */
.ab-sc-ticks .u { display: block; margin-top: 1px; font-size: 10px; line-height: 0.8; letter-spacing: 0.18em; padding-left: 0.18em; color: ${CYAN}; text-shadow: ${SHADOW}; }
.ab-sc-ticks.t5 .u { color: #ffe09a; }
/* a lost streak: grey, struck through, the digits parting as it falls */
.ab-sc.lost .n { color: #8b93a3; text-shadow: ${SHADOW}; }
.ab-sc.lost .k { display: block; background: #c4594a; box-shadow: 0 1px 1px #000; transform-origin: 0 50%; }
.ab-sc.lost.t4 .n, .ab-sc.lost.t5 .n { color: #a2a9b6; }

/* ---------- small mid-screen banner (POSTURE BROKEN) ---------- */
.ab-mini {
  position: absolute;
  left: 50%;
  top: 34%;
  display: flex;
  flex-direction: column;
  align-items: center;
  transform: translateX(-50%);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  z-index: 4;
}
.ab-mini.on { visibility: visible; }
.ab-mini .txt {
  display: flex;
  align-items: center;
  gap: 14px;
  font-weight: 700;
  font-size: clamp(15px, 1.4vw, 23px);
  letter-spacing: 0.32em;
  padding-left: 0.32em;
  color: #ffe09a;
  white-space: nowrap;
  text-shadow: 0 0 14px rgba(255, 196, 90, 0.75), 0 1px 3px #000;
}
.ab-mini .txt::before,
.ab-mini .txt::after { content: ''; width: 70px; height: 1px; background: linear-gradient(90deg, rgba(255, 224, 154, 0), rgba(255, 224, 154, 0.85)); }
.ab-mini .txt::after { background: linear-gradient(270deg, rgba(255, 224, 154, 0), rgba(255, 224, 154, 0.85)); }
.ab-mini .sub { margin-top: 4px; font-size: 10px; letter-spacing: 0.3em; color: #d7c08a; text-shadow: 0 1px 2px #000; }
/* a long streak's flurry (the streak pass's 'tiers'): never bigger, only a rule more. Tier 4: a thin
   rule under the line beneath; tier 5: longer side rules and a thin rule over the name as well */
.ab-mini.t4 .sub::after, .ab-mini.t5 .sub::after {
  content: '';
  display: block;
  width: 60%;
  height: 1px;
  margin: 5px auto 0;
  background: linear-gradient(90deg, rgba(255, 224, 154, 0), rgba(255, 224, 154, 0.7) 50%, rgba(255, 224, 154, 0));
}
.ab-mini.t5 .txt::before, .ab-mini.t5 .txt::after { width: 110px; }
.ab-mini .over { display: none; width: 70%; height: 1px; margin-bottom: 5px; background: linear-gradient(90deg, rgba(255, 224, 154, 0), rgba(255, 224, 154, 0.55) 50%, rgba(255, 224, 154, 0)); }
.ab-mini.t5 .over { display: block; }
.ab-reticle > span {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin: -10px 0 0 -10px;
  font-size: 15px;
  line-height: 1;
  color: #ffd2a8;
  text-shadow: 0 0 4px rgba(255, 138, 61, 0.7), 0 0 2px #000;
  /* centred by the negative margin; the base tag translate must not leak into the spin keyframes */
  transform: none;
  animation: ab-spin 5s linear infinite;
}
/* (its opacity is written by ui/nameTags.js: shown faintly when the lock is taken, then gone) */
.ab-reticle { opacity: 0; }
@keyframes ab-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

/* ---------- centre banners ---------- */
.ab-banner {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  opacity: 0;
  visibility: hidden;
  z-index: 5;
}
.ab-banner .band {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 160px;
  transform: translateY(-50%);
  background: linear-gradient(180deg, rgba(0, 0, 0, 0), rgba(0, 0, 0, 0.74) 30%, rgba(0, 0, 0, 0.74) 70%, rgba(0, 0, 0, 0));
}
.ab-banner .txt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 22px;
  white-space: nowrap;
  will-change: transform;
}
/* the big words are block letters built from characters (ui/blockText.js; ui/banner.js sizes them
   to the screen); the plain text stays in the DOM, unseen */
.ab-banner .txt .t { display: none; }
.ab-banner .blk {
  margin: 0;
  font-family: 'Cascadia Mono', Consolas, Menlo, 'DejaVu Sans Mono', 'Liberation Mono', monospace;
  font-weight: 400;
  line-height: 1.04;
  letter-spacing: 0;
  white-space: pre;
}
.ab-banner .sub {
  position: absolute;
  left: 0;
  right: 0;
  text-align: center;
  top: 50%;
  margin-top: 54px;
  font-size: 12px;
  letter-spacing: 0.32em;
  color: #b9b2a6;
  white-space: nowrap;
}
.ab-banner .sub.blink { animation: ab-blink 1.8s ease-in-out infinite; }
/* the death screen's recap: the killing move, then what struck him; small lines under the hint */
.ab-banner .recap {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  margin-top: 88px;
  display: none;
  text-align: center;
  font-family: 'Cascadia Mono', Consolas, Menlo, 'DejaVu Sans Mono', 'Liberation Mono', monospace;
  font-size: 11px;
  line-height: 17px;
  letter-spacing: 0.08em;
  color: #8f897e;
  white-space: nowrap;
  text-shadow: 0 0 6px #000, 0 0 2px #000;
}
.ab-banner .recap.on { display: block; }
.ab-banner .recap .first { color: #d9a39d; letter-spacing: 0.22em; margin-bottom: 5px; }
.ab-banner.k-death .txt {
  color: #b3261e;
  text-shadow: 0 0 26px rgba(130, 10, 6, 0.55);
}
.ab-banner.k-victory .txt {
  color: var(--ab-gold);
  text-shadow: 0 0 22px rgba(216, 184, 106, 0.35);
}
.ab-banner.k-bonfire .txt {
  color: #ffc27a;
  text-shadow: 0 0 20px rgba(255, 138, 61, 0.5);
}
/* a phase call comes in the middle of a fight: small, and above the fighters, not on them */
.ab-banner.k-phase { top: 21%; }
.ab-banner.k-phase .band { display: none; }
.ab-banner.k-phase .txt {
  color: var(--ab-ember);
  text-shadow: 0 0 12px rgba(255, 90, 20, 0.6);
}
.ab-banner.k-area { top: 27%; }
.ab-banner.k-area .band { display: none; }
.ab-banner.k-area .txt {
  color: #ece5d6;
  text-shadow: 0 0 10px rgba(0, 0, 0, 0.9), 0 1px 2px #000;
}
.ab-banner.k-area .sub { margin-top: 26px; font-size: 11px; color: #9a9384; }

/* ---------- victory record ---------- */
.ab-stats {
  position: absolute;
  left: 50%;
  top: calc(50% + 84px);
  width: 300px;
  padding: 9px 14px 10px;
  transform: translateX(-50%);
  opacity: 0;
  transition: opacity 1.2s ease;
  z-index: 6;
}
.ab-stats.on { opacity: 1; }
.ab-stats-title { text-align: center; font-size: 10px; letter-spacing: 0.3em; color: var(--ab-gold); margin-bottom: 6px; }
.ab-stats .row { display: flex; justify-content: space-between; font-size: 11px; line-height: 17px; }
.ab-stats .row .k { color: var(--ab-dim); }
.ab-stats .row .v { color: #eef1f8; font-variant-numeric: tabular-nums; }
/* the run's grade over the record (ADR-179; ?gradeLook=, ui/recordLooks.js): block letters, the time to
   the hundredth, the marks, NEW BEST, the best before */
.ab-rec-head { text-align: center; margin-bottom: 6px; }
.ab-rec-head:empty { display: none; }
.ab-grade-big {
  margin: 0 auto 4px;
  font-family: 'Cascadia Mono', Consolas, Menlo, 'DejaVu Sans Mono', 'Liberation Mono', monospace;
  font-size: 13px;
  line-height: 1.02;
  white-space: pre;
  display: inline-block;
  text-align: left;
}
.ab-grade-big.gr-s { color: #f3dc94; text-shadow: 0 0 10px rgba(216, 184, 106, 0.55); }
.ab-grade-big.gr-a { color: var(--ab-ember); text-shadow: 0 0 9px rgba(255, 138, 61, 0.45); }
.ab-grade-big.gr-b { color: #cfd6e6; text-shadow: 0 0 6px rgba(207, 214, 230, 0.3); }
.ab-grade-big.gr-c { color: var(--ab-dim); }
.ab-rec-time { font-size: 15px; letter-spacing: 0.08em; color: #eef1f8; font-variant-numeric: tabular-nums; }
.ab-rec-new { margin-left: 10px; font-size: 10px; letter-spacing: 0.22em; color: var(--ab-ember); text-shadow: 0 0 8px rgba(255, 138, 61, 0.5); }
.ab-rec-marks { margin-top: 3px; font-size: 9.5px; letter-spacing: 0.2em; color: var(--ab-gold); min-height: 1px; }
.ab-rec-prev { margin-top: 3px; font-size: 9.5px; letter-spacing: 0.08em; color: var(--ab-dim); font-variant-numeric: tabular-nums; }
.ab-rec-note { margin-top: 4px; font-size: 9.5px; letter-spacing: 0.08em; color: #c98a7a; }
.ab-rec-row { display: flex; align-items: center; justify-content: center; gap: 14px; }
.ab-rec-head.g-b .ab-rec-side { text-align: left; }
.ab-rec-head.g-b .ab-grade-big { margin: 0; }
.ab-rec-head.g-c .ab-grade-big { font-size: 11px; margin: 0; }
.ab-rec-head.g-c .ab-rec-side { text-align: left; }
.ab-rec-head.g-c .ab-rec-time { font-size: 17px; }
/* with a grade: the grade on the left, the rows beside it in two columns (no taller than the rows were) */
/* (centred by margins, not left: 50% + a shift: a box at left: 50% may only grow to half the screen,
   and its right column spilled past the border; the panel takes its rows' width, at most the screen's,
   and a label too long for what is left is cut short with an ellipsis, never drawn outside) */
.ab-stats.has-head { left: 0; right: 0; margin: 0 auto; transform: none; width: max-content; max-width: 94vw; box-sizing: border-box; display: flex; align-items: center; gap: 22px; padding: 10px 18px 11px; }
.ab-stats.has-head .ab-rec-head { flex: 0 0 auto; margin: 0; }
.ab-stats.has-head .ab-rec-rows { flex: 1 1 auto; min-width: 0; }
.ab-stats.has-head .ab-stats-body { display: grid; grid-template-columns: repeat(2, minmax(0, auto)); column-gap: 22px; }
.ab-stats.has-head .row { gap: 12px; white-space: nowrap; min-width: 0; }
.ab-stats.has-head .row .k { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ab-stats.has-head .row .v { flex: 0 0 auto; }

/* ---------- help + hint ---------- */
.ab-help {
  position: absolute;
  right: 14px;
  top: 262px;
  width: 252px;
  padding: 8px 12px 10px;
  opacity: 0;
  transform: translateX(10px);
  transition: opacity 0.2s ease, transform 0.2s ease;
  z-index: 10; /* above the title overlay and the pause dimmer (H works on every screen) */
}
.ab-help.on { opacity: 1; transform: none; }
.ab-help-title { display: flex; justify-content: space-between; font-size: 10px; letter-spacing: 0.2em; color: var(--ab-dim); margin-bottom: 7px; }
.ab-hint { position: absolute; right: 14px; bottom: 12px; font-size: 10px; color: var(--ab-faint); z-index: 2; }
.ab-hint .ab-key { color: var(--ab-dim); border-color: rgba(207, 214, 230, 0.2); }
.ab-ctrls { display: grid; grid-template-columns: auto 1fr; gap: 3px 12px; text-align: left; font-size: 10.5px; }
.ab-ctrls .k { text-align: right; white-space: nowrap; }
.ab-ctrls .a { color: var(--ab-dim); line-height: 15px; }
.ab-help-sub { margin: 9px 0 3px; font-size: 10px; letter-spacing: 0.2em; color: var(--ab-dim); }
.ab-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 14px; margin-top: 8px; font-size: 10.5px; color: var(--ab-dim); }
.ab-help .ab-legend { justify-content: flex-start; margin-top: 2px; }
.ab-legend .it { white-space: nowrap; }
.ab-legend b { font-weight: 800; }
.ab-legend .n b { color: #ffffff; text-shadow: 0 0 5px ${rgba(WHITE, 0.9)}, 0 0 10px ${rgba(WHITE, 0.5)}; }
.ab-legend .r b { color: ${RED}; text-shadow: 0 0 6px ${rgba(RED, 0.8)}; }
.ab-legend.title { margin-top: 12px; font-size: 11px; text-shadow: 0 1px 2px #000; }
.ab-legend .hint { color: ${CYAN}; opacity: 0.8; }

/* ---------- title ---------- */
.ab-title {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding-top: 15vh;
  background:
    radial-gradient(ellipse 72% 58% at 50% 58%, rgba(3, 5, 9, 0.2), rgba(3, 5, 9, 0.84) 82%),
    linear-gradient(180deg, rgba(3, 5, 9, 0.5), rgba(3, 5, 9, 0) 28%, rgba(3, 5, 9, 0) 58%, rgba(3, 5, 9, 0.88));
  transition: opacity 1.1s ease;
  z-index: 8;
}
.ab-title.off { opacity: 0; }
.ab-title.gone { display: none; }
.ab-logo {
  margin: 0;
  font-family: 'Cascadia Mono', Consolas, Menlo, 'DejaVu Sans Mono', 'Liberation Mono', monospace;
  font-size: clamp(6px, 1.55vw, 22px);
  line-height: 1.04;
  letter-spacing: 0;
  white-space: pre;
  background: linear-gradient(180deg, #f6f1e7 0%, #ddd6c6 38%, #ff9a4a 74%, #a3231a 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 0 16px rgba(255, 120, 40, 0.28));
}
.ab-title-rule {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 14px;
  color: var(--ab-ember);
  font-size: 10px;
}
.ab-title-rule::before,
.ab-title-rule::after { content: ''; width: 120px; height: 1px; background: linear-gradient(90deg, rgba(207, 214, 230, 0), rgba(207, 214, 230, 0.45)); }
.ab-title-rule::after { background: linear-gradient(270deg, rgba(207, 214, 230, 0), rgba(207, 214, 230, 0.45)); }
.ab-title-sub { margin-top: 12px; font-size: 12px; letter-spacing: 0.28em; color: #d9dfec; text-shadow: 0 1px 3px #000; }
/* the stage picker (levels/index.js): the current stage lit, another one reloads into it */
.ab-stage { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 16px; pointer-events: auto; }
.ab-stage .ab-btn { display: inline-flex; justify-content: center; width: auto; min-height: 0; margin: 0; font-size: 10.5px; letter-spacing: 0.16em; padding: 6px 12px; color: var(--ab-dim); border-color: rgba(207, 214, 230, 0.18); }
.ab-stage .ab-btn.on { color: #f2e7d2; border-color: var(--ab-ember); text-shadow: 0 0 8px rgba(255, 138, 61, 0.45); cursor: default; }
/* each stage's best (ADR-179; ?recLook=, ui/recordLooks.js) and the BOSS RUSH entry */
.ab-stage .ab-btn { flex-direction: column; align-items: center; }
.ab-stage .ab-stage-best { display: block; margin-top: 3px; font-size: 9px; letter-spacing: 0.08em; color: var(--ab-faint); font-variant-numeric: tabular-nums; }
.ab-stage .ab-stage-best .g { margin-right: 6px; font-weight: 800; }
.ab-stage .ab-btn.has-best .ab-stage-best { color: var(--ab-dim); }
.ab-stage .ab-stage-grade { margin-left: 8px; font-weight: 800; }
.ab-stage .ab-stage-time { display: block; margin-top: 2px; font-size: 9px; letter-spacing: 0.06em; color: var(--ab-dim); font-variant-numeric: tabular-nums; }
.ab-stage .gr-s { color: #f3dc94; text-shadow: 0 0 6px rgba(216, 184, 106, 0.5); }
.ab-stage .gr-a { color: var(--ab-ember); }
.ab-stage .gr-b { color: #cfd6e6; }
.ab-stage .gr-c { color: var(--ab-dim); }
.ab-stage .ab-rush-btn { color: #f2e7d2; border-color: rgba(216, 184, 106, 0.5); }
.ab-stage-shared { margin-top: 9px; min-height: 14px; font-size: 10px; letter-spacing: 0.12em; color: var(--ab-dim); text-shadow: 0 1px 2px #000; font-variant-numeric: tabular-nums; }
.ab-stage-shared .n { color: #d9dfec; }
.ab-stage-shared .g { font-weight: 800; }
.ab-stage-shared .m { color: var(--ab-gold); }
.ab-stage-shared .u, .ab-stage-shared .c { color: var(--ab-faint); }
.ab-stage-shared .gr-s { color: #f3dc94; } .ab-stage-shared .gr-a { color: var(--ab-ember); } .ab-stage-shared .gr-b { color: #cfd6e6; }
.ab-press {
  margin-top: 34px;
  font-size: 12px;
  letter-spacing: 0.42em;
  padding-left: 0.42em;
  color: #f2e7d2;
  text-shadow: 0 0 10px rgba(255, 138, 61, 0.4);
  animation: ab-blink 1.8s ease-in-out infinite;
}
.ab-title-ctrl {
  margin-top: 26px;
  max-width: min(780px, 92vw);
  text-align: center;
  font-size: 10.5px;
  line-height: 22px;
  color: var(--ab-dim);
  text-shadow: 0 1px 2px #000;
}
.ab-title-ctrl .item { white-space: nowrap; margin: 0 7px; }
.ab-credit {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 14px;
  text-align: center;
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--ab-faint);
}
@keyframes ab-blink { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }

/* ---------- pause ---------- */
.ab-pause {
  position: absolute;
  inset: 0;
  display: none;
  align-items: center;
  justify-content: center;
  background: rgba(2, 3, 6, 0.58);
  z-index: 9;
}
.ab-pause.on { display: flex; }
.ab-pause-panel {
  width: min(390px, calc(100vw - 24px)); max-height: calc(100vh - 28px); overflow-y: auto; scrollbar-width: thin;
  padding: 16px 20px 14px; text-align: center; pointer-events: auto;
}
.ab-pause-title {
  font-weight: 700;
  font-size: 18px;
  letter-spacing: 0.45em;
  padding-left: 0.45em;
  color: #ebe3d3;
  margin-bottom: 10px;
}
.ab-pause-quick { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 6px 0; }
.ab-pause-quick .ab-pause-tile { flex-direction: column; justify-content: center; gap: 2px; margin: 0; padding: 6px 6px; font-size: 9.5px; letter-spacing: 0.1em; }
.ab-pause-tile .n { color: var(--ab-dim); }
.ab-pause-tile .v { color: var(--ab-gold); font-size: 10px; }
.ab-pause-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin: 6px 0; }
.ab-pause-grid .ab-pause-card { margin: 0; padding: 7px 10px; font-size: 10.5px; letter-spacing: 0.11em; }
.ab-pause-more-btn { margin: 6px 0 2px; padding: 6px 10px; font-size: 10px; color: var(--ab-dim); }
.ab-pause-more { display: none; margin-top: 6px; }
.ab-pause-more.on { display: block; }
.ab-pause-quit { margin-top: 8px; margin-bottom: 0; }
.ab-btn {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  margin: 6px 0;
  padding: 7px 10px;
  font: inherit;
  font-size: 11px;
  letter-spacing: 0.16em;
  color: var(--ab-ink);
  background: rgba(207, 214, 230, 0.04);
  border: 1px solid var(--ab-line);
  cursor: pointer;
  pointer-events: auto;
  outline: none;
}
.ab-btn:hover { color: #fff; border-color: rgba(255, 138, 61, 0.6); background: rgba(255, 138, 61, 0.08); }
.ab-btn.primary { color: #fff; }
/* QUIT TO TITLE asks once more before it leaves the fight */
.ab-btn.confirm { color: #fff; border-color: var(--ab-ember); background: rgba(255, 138, 61, 0.12); }
.ab-btn.confirm .v { color: var(--ab-ember); }
.ab-btn .v { color: var(--ab-gold); }
.ab-sep { height: 1px; margin: 14px 0 12px; background: var(--ab-line); }
/* the finish (ADR-270): the menus' buttons and the pause panel in the title menu's cut-corner look.
   A button: a hairline frame, two corners cut, an ember edge and a warm wash from the left on a
   hover or the pad's focus, a small press. */
.ab-btn {
  border-color: transparent;
  box-shadow: inset 0 0 0 1px rgba(207, 214, 230, 0.16);
  background: linear-gradient(90deg, rgba(207, 214, 230, 0.05), rgba(207, 214, 230, 0.02));
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  transition: color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease, transform 0.08s ease;
  -webkit-tap-highlight-color: transparent;
}
.ab-btn:hover, .ab-btn.pad-focus {
  color: #fff;
  border-color: transparent;
  background: linear-gradient(90deg, rgba(255, 138, 61, 0.2), rgba(255, 138, 61, 0.05) 70%);
  box-shadow: inset 0 0 0 1px rgba(255, 138, 61, 0.6), inset 3px 0 0 var(--ab-ember);
}
.ab-btn:active { transform: translateY(1px); }
.ab-btn.confirm { border-color: transparent; box-shadow: inset 0 0 0 1px var(--ab-ember), inset 3px 0 0 var(--ab-ember); }
.ab-pause-panel {
  position: relative;
  border: 1px solid rgba(207, 214, 230, 0.14);
  background: linear-gradient(180deg, rgba(14, 17, 24, 0.95), rgba(6, 8, 12, 0.96));
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.6);
  clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
}
.ab-pause-panel::before {
  content: '';
  position: absolute;
  left: 10px;
  right: 35%;
  top: 0;
  height: 1px;
  background: linear-gradient(90deg, rgba(255, 138, 61, 0.85), rgba(255, 138, 61, 0));
  pointer-events: none;
}

/* ---------- gamepad in use (src/ui/gamepad.js adds html.gcd-pad / html.gcd-pad-pref) ---------- */
html:not(.gcd-pad):not(.gcd-pad-pref) .pad-only { display: none !important; }
html.gcd-pad .kb-only, html.gcd-pad .tp-only,
html.gcd-pad-pref .kb-only, html.gcd-pad-pref .tp-only { display: none !important; }
.ab-touch:not(.ab-pad) .ab-nontouch { display: none !important; }
.ab-btn.pad-focus { color: #fff; border-color: var(--ab-ember); background: rgba(255, 138, 61, 0.12); box-shadow: 0 0 0 1px rgba(255, 138, 61, 0.35); }
.ab-stage .ab-btn.pad-focus { color: #f2e7d2; border-color: var(--ab-ember); }

/* ---------- the CONTROLS (remap) panel: src/ui/remap.js ---------- */
.ab-pause.remap .ab-pause-panel { display: none; }
.ab-remap { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(2, 3, 6, 0.58); z-index: 10; }
.ab-remap.on { display: flex; }
.ab-remap-panel { width: min(470px, calc(100% - 24px)); max-height: calc(100% - 24px); overflow-y: auto; padding: 18px 22px 14px; text-align: center; pointer-events: auto; }
.ab-remap-tabs { display: flex; gap: 8px; margin-bottom: 8px; }
.ab-remap-tabs .ab-btn { justify-content: center; margin: 0; color: var(--ab-dim); }
.ab-remap-tabs .ab-btn.on { color: #fff; border-color: var(--ab-ember); }
.ab-remap-list .ab-btn { margin: 3px 0; padding: 5px 10px; font-size: 10.5px; }
.ab-remap-list .ab-btn .n { color: var(--ab-dim); }
.ab-remap-list .ab-btn .v { color: var(--ab-gold); letter-spacing: 0.08em; }
.ab-remap-list .ab-btn.wait { border-color: var(--ab-ember); background: rgba(255, 138, 61, 0.1); }
.ab-remap-list .ab-btn.wait .v { color: #fff; animation: ab-blink 1.2s ease-in-out infinite; }
.ab-remap-hint { margin: 8px 0 4px; min-height: 14px; font-size: 10px; color: var(--ab-faint); letter-spacing: 0.06em; }
.ab-remap-hint.warn { color: var(--ab-ember); }
.ab-remap-foot { display: flex; gap: 8px; }
.ab-remap-foot .ab-btn { justify-content: center; margin: 4px 0 0; }
.ab-remap-foot .ab-btn.dim { opacity: 0.45; }

/* ---------- WHAT'S NEW: src/ui/changelogPanel.js (title + pause menu) ---------- */
.ab-pause.news .ab-pause-panel { display: none; }
.ab-news { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(2, 3, 6, 0.72); z-index: 45; pointer-events: auto; } /* over the touch controls' pause peek (z 40) */
.ab-news.on { display: flex; }
.ab-news-panel { width: min(560px, calc(100% - 24px)); max-height: calc(100% - 24px); display: flex; flex-direction: column; padding: 16px 20px 12px; pointer-events: auto; background: rgba(6, 9, 14, 0.9); }
.ab-news-head { text-align: center; }
.ab-news-head .ab-pause-title { margin-bottom: 2px; }
.ab-news-ver { font-size: 10px; letter-spacing: 0.2em; color: var(--ab-faint); margin-bottom: 10px; }
.ab-news-list { scrollbar-width: thin; scrollbar-color: rgba(207, 214, 230, 0.25) transparent; flex: 1 1 auto; min-height: 0; overflow-y: auto; text-align: left; padding-right: 6px; touch-action: pan-y; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
.ab-news-rel { margin-bottom: 14px; }
.ab-news-relhead { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 1px solid var(--ab-line); padding-bottom: 3px; margin-bottom: 6px; }
.ab-news-relhead .v { color: var(--ab-ember); font-weight: 700; letter-spacing: 0.22em; }
.ab-news-relhead .d { color: var(--ab-faint); font-size: 10px; letter-spacing: 0.1em; }
.ab-news-sum { color: var(--ab-dim); font-size: 10.5px; margin-bottom: 8px; }
.ab-news-entry { margin: 0 0 9px; padding-left: 8px; border-left: 1px solid rgba(207, 214, 230, 0.1); }
.ab-news-entry.unseen { border-left-color: var(--ab-ember); }
.ab-news-title { display: flex; gap: 8px; align-items: baseline; color: #ebe3d3; font-size: 11px; letter-spacing: 0.04em; }
.ab-news-title .n { flex: 1 1 auto; }
.ab-news-title .d { color: var(--ab-faint); font-size: 10px; white-space: nowrap; }
.ab-news-title .new { display: none; color: #0b0d12; background: var(--ab-ember); font-size: 9px; font-weight: 700; letter-spacing: 0.12em; padding: 0 4px; }
.ab-news-entry.unseen .ab-news-title .new { display: inline-block; }
.ab-news-notes { margin: 3px 0 0; padding: 0; list-style: none; color: var(--ab-dim); font-size: 10.5px; line-height: 1.45; }
.ab-news-notes li { position: relative; padding-left: 12px; }
.ab-news-notes li::before { content: '-'; position: absolute; left: 0; color: var(--ab-faint); }
.ab-news-foot { display: flex; margin-top: 8px; }
.ab-news-foot .ab-btn { justify-content: center; margin: 0; }
/* the title's WHAT'S NEW & SETTINGS buttons and the badges that count the unread entries */
.ab-news-row { position: absolute; top: 14px; right: 16px; margin: 0; display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.ab-touch .ab-news-row { top: max(8px, env(safe-area-inset-top)); right: max(10px, env(safe-area-inset-right)); }
.ab-touch .ab-news-row .ab-btn { min-height: 32px; }
.ab-news-btn { gap: 8px; }
.ab-news-badge { display: none; color: #0b0d12; background: var(--ab-ember); font-size: 9px; font-weight: 700; letter-spacing: 0.12em; padding: 0 5px; }
.ab-news-badge.on { display: inline-block; animation: ab-blink 1.8s ease-in-out infinite; }
.ab-btn.has-new .v { color: var(--ab-ember); }

/* ---------- SETTINGS & SAVE: src/ui/settingsPanel.js (title + pause menu) ---------- */
.ab-pause.settings .ab-pause-panel { display: none; }
.ab-settings { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(2, 3, 6, 0.7); z-index: 46; pointer-events: auto; }
.ab-settings.on { display: flex; }
.ab-settings-panel { width: min(460px, calc(100% - 24px)); max-height: calc(100% - 24px); overflow-y: auto; scrollbar-width: thin; padding: 16px 20px 14px; text-align: center; pointer-events: auto; background: rgba(6, 9, 14, 0.94); border: 1px solid rgba(207, 214, 230, 0.14); }
.ab-settings-tabs { margin-bottom: 8px; }
.ab-settings-tabs .ab-btn { font-size: 10px; letter-spacing: 0.13em; padding: 5px 8px; }
.ab-settings-pane { display: none; }
.ab-settings-pane.on { display: block; }
.ab-settings-save { margin-top: 6px; flex-wrap: wrap; }
.ab-vol-ctrl { display: inline-flex; align-items: center; gap: 6px; }
.ab-vol-ctrl .v { min-width: 40px; text-align: center; }
.ab-vol-btn {
  display: inline-flex; align-items: center; justify-content: center;
  width: 20px; height: 18px; border: 1px solid rgba(207, 214, 230, 0.25);
  background: rgba(207, 214, 230, 0.08); color: var(--ab-ink); font-weight: 700;
  cursor: pointer; user-select: none;
}
.ab-vol-btn:hover { border-color: var(--ab-ember); color: #fff; background: rgba(255, 138, 61, 0.2); }
.ab-settings-tray { display: none; margin-top: 8px; text-align: left; }
.ab-settings-tray.on { display: block; }
.ab-settings-io { width: 100%; box-sizing: border-box; min-height: 88px; resize: vertical; background: rgba(4, 6, 10, 0.9); color: var(--ab-ink); border: 1px solid rgba(207, 214, 230, 0.2); padding: 7px 9px; font: 10.5px/1.4 'Cascadia Mono', Consolas, monospace; outline: none; }
.ab-settings-io:focus { border-color: var(--ab-ember); }
.ab-settings-iobar { margin-top: 5px; }

/* ---------- touch devices (src/ui/touch.js adds .ab-touch; desktop never gets it) ---------- */
.ab-root:not(.ab-touch) .tp-only { display: none !important; }
.ab-touch .kb-only { display: none !important; }
.ab-touch .ab-log, .ab-touch .ab-help { display: none; }
/* the interaction prompt is a tap target ("[E] Rest" → TAP › Rest at bonfire) */
.ab-touch .ab-prompt { bottom: 40px; z-index: 7; padding: 9px 16px; border-color: rgba(255, 138, 61, 0.55); }
.ab-touch .ab-prompt.on { pointer-events: auto; touch-action: none; }
.ab-touch .ab-prompt .ab-key { display: none; }
.ab-touch .ab-prompt::before { content: 'TAP \\203A  '; color: var(--ab-ember); letter-spacing: 0.14em; }
.ab-touch .ab-pause-panel { max-height: calc(100% - 16px); overflow-y: auto; touch-action: pan-y; overscroll-behavior: contain; }
.ab-touch .ab-btn { min-height: 38px; }
/* phones in landscape (~360-430 px tall): scale the panels down, keep the thumbs' corners free */
@media (max-height: 560px) {
  .ab-touch { font-size: 10px; }
  .ab-touch .ab-pf { left: 8px; top: 6px; font-size: 10px; }
  .ab-touch .ab-boss { top: 6px; font-size: 10px; }
  .ab-touch .ab-banner .band { height: 112px; }
  .ab-touch .ab-banner .sub { margin-top: 40px; font-size: 10px; }
  .ab-touch .ab-banner.k-area { top: 22%; }
  .ab-touch .ab-banner.k-area .sub { margin-top: 20px; }
  .ab-touch .ab-banner.k-victory { top: 24%; }
  .ab-touch .ab-stats { top: calc(24% + 44px); padding: 6px 12px 7px; }
  .ab-touch .ab-stats .row { line-height: 15px; font-size: 10px; }
  .ab-touch .ab-stats.has-head { gap: 16px; padding: 7px 14px 8px; }
  .ab-touch .ab-grade-big { font-size: 10px; }
  .ab-touch .ab-rec-head.g-c .ab-grade-big { font-size: 8.5px; }
  .ab-touch .ab-stats.has-head .ab-stats-body { column-gap: 16px; }
  .ab-touch .ab-stats.has-head .row { font-size: 9.5px; }
  .ab-touch[data-state='victory'] .ab-prompt { bottom: 10px; }
  .ab-touch .ab-mini { top: 22%; }
  .ab-touch .ab-title { padding-top: 0; }
  .ab-touch .ab-logo { font-size: clamp(5px, 1.45vw, 15px); }
  .ab-touch .ab-title-rule { margin-top: 8px; }
  /* the stage picker with each best (ADR-179): tighter buttons, so eight levels and the rush keep to two rows */
  .ab-touch .ab-stage { gap: 6px; margin-top: 10px; }
  .ab-touch .ab-stage .ab-btn { min-height: 0; margin: 0; font-size: 9.5px; letter-spacing: 0.1em; padding: 4px 8px; }
  .ab-touch .ab-stage .ab-stage-time, .ab-touch .ab-stage .ab-stage-best { margin-top: 1px; font-size: 8.5px; }
  .ab-touch .ab-title-sub { margin-top: 6px; font-size: 10px; }
  .ab-touch .ab-press { margin-top: 16px; }
  .ab-touch .ab-title-ctrl { margin-top: 10px; font-size: 9.5px; line-height: 17px; }
  .ab-touch .ab-legend.title { margin-top: 6px; font-size: 9.5px; }
  .ab-touch .ab-credit { bottom: 5px; font-size: 9px; }
  /* above the floating LAB toggle (bottom centre, 36 px) when the Lab is in the page */
  .ab-touch .ab-pause { align-items: flex-start; padding-top: 6px; }
  .ab-touch .ab-pause-panel { width: min(420px, 92vw); max-height: calc(100% - 54px); padding: 10px 16px 12px; }
  .ab-touch .ab-pause-title { font-size: 16px; margin-bottom: 6px; }
  .ab-touch .ab-btn { margin: 5px 0; padding: 0 10px; }
  .ab-touch .ab-sep { margin: 9px 0 8px; }
  .ab-touch .ab-ctrls { font-size: 10px; }
}
/* phones, either way up: keep top-right clock, compact minimap & collapsed Quests [Y] below Lock/Pause */
@media (max-height: 560px), (max-width: 560px) {
  .ab-touch .ab-map { right: 6px; top: 6px; opacity: 0.5; }
  .ab-touch .ab-map canvas { width: 40px; height: 40px; }
  .ab-touch .ab-map-line.fps { font-size: 8px; margin-top: 1px; }
  .ab-touch.has-world-hud .ab-map,
  .ab-root.ab-touch.has-world-hud .ab-map {
    right: 6px;
    top: calc(48px * var(--tc-f, 1));
    gap: 6px;
    opacity: 0.92;
  }
  .ab-root.ab-touch.has-world-hud .ab-map-col { width: 118px; gap: 4px; }
  .ab-root.ab-touch.has-world-hud .ab-map-box { padding: 4px 5px; gap: 2px; }
  .ab-root.ab-touch.has-world-hud .ab-map-zone { font-size: 8.5px; }
  .ab-root.ab-touch.has-world-hud .ab-map-btn { font-size: 7.5px; padding: 1px 4px; }
  .ab-root.ab-touch.has-world-hud .ab-map-canvas { width: 104px; height: 62px; }
  .ab-root.ab-touch.has-world-hud .ab-map-foot { font-size: 7.5px; }
  .ab-root.ab-touch.has-world-hud .ab-clock-canvas { width: 74px; height: 74px; }
  .ab-root.ab-touch.has-world-hud .ab-clock-cap { font-size: 7.5px; padding: 1px 4px; }
  .ab-root.ab-touch.has-world-hud .ab-quests-box { padding: 3px 5px; }
  .ab-root.ab-touch.has-world-hud .ab-quests-title { font-size: 8.5px; }
  .ab-root.ab-touch.has-world-hud .ab-sbx-toggle {
    top: 6px;
    right: calc(144px * var(--tc-f, 1));
    min-height: 24px;
    padding: 3px 7px;
    font-size: 8.5px;
  }
}
@media (min-height: 561px) and (min-width: 561px) {
  .ab-root.ab-touch.has-world-hud .ab-map {
    top: 60px;
    right: 12px;
  }
  .ab-root.ab-touch.has-world-hud .ab-sbx-toggle {
    top: 12px;
    right: 196px;
  }
}
/* a phone held upright (~360-430 px wide): the frame and the boss bar at the top, the prompt and
   the banners above the thumbs, the menus as wide as the screen */
@media (max-width: 560px) and (orientation: portrait) {
  .ab-touch { font-size: 10px; }
  .ab-touch .ab-pf { left: 6px; top: 6px; font-size: 10px; }
  .ab-touch .ab-boss { top: 78px; font-size: 10px; }
  .ab-touch .ab-boss-name { letter-spacing: 0.16em; }
  .ab-touch .ab-prompt { bottom: 47%; }
  .ab-touch .ab-banner .band { height: 112px; }
  .ab-touch .ab-banner .sub { margin-top: 40px; font-size: 10px; }
  .ab-touch .ab-banner.k-area { top: 24%; }
  .ab-touch .ab-banner.k-area .sub { margin-top: 20px; }
  .ab-touch .ab-banner.k-victory { top: 18%; }
  .ab-touch .ab-banner .sub { white-space: normal; padding: 0 14px; line-height: 1.5; }
  .ab-touch .ab-stats { top: calc(18% + 44px); padding: 6px 12px 7px; max-width: 92vw; }
  .ab-touch .ab-stats .row { line-height: 15px; font-size: 10px; }
  /* upright: the grade over the rows; the prompt below the panel (no fight on the record screen) */
  .ab-touch .ab-stats.has-head { flex-direction: column; gap: 8px; width: 92vw; top: calc(18% + 80px); }
  .ab-touch .ab-stats.has-head .ab-rec-rows { width: 100%; }
  .ab-touch .ab-stats.has-head .ab-stats-body { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 12px; }
  .ab-touch .ab-stats.has-head .row { font-size: 9.5px; gap: 6px; }
  .ab-touch[data-state='victory'] .ab-prompt { bottom: 14%; }
  .ab-touch .ab-mini { top: 24%; }
  /* a long flurry name (HUNDREDFOLD / THOUSANDFOLD FLASH) keeps to the width: shorter side rules */
  .ab-touch .ab-mini.long .txt { gap: 8px; }
  .ab-touch .ab-mini.long .txt::before, .ab-touch .ab-mini.long .txt::after { width: 22px; }
  .ab-touch .ab-logo { font-size: clamp(4.5px, 1.8vw, 10px); }
  .ab-touch .ab-title-sub { font-size: 10px; }
  .ab-touch .ab-title-ctrl { font-size: 9.5px; line-height: 17px; max-width: 94vw; }
  .ab-touch .ab-legend.title { font-size: 9.5px; max-width: 94vw; }
  .ab-touch .ab-credit { bottom: 5px; font-size: 9px; }
  /* the menu keeps to the upper part: the pad shows below it while PAD POSITION / PAD SIZE are stepped */
  .ab-touch .ab-pause { align-items: flex-start; padding-top: 50px; }
  .ab-touch .ab-pause-panel { width: 94vw; max-height: 50%; padding: 10px 14px 12px; }
  .ab-touch .ab-pause-title { font-size: 16px; margin-bottom: 6px; }
  .ab-touch .ab-btn { margin: 5px 0; padding: 0 10px; }
  .ab-touch .ab-ctrls { font-size: 10px; }
}

/* ---------- Testing Grounds Sandbox drawer & Title button ---------- */
.ab-test-btn { border-color: rgba(127, 246, 255, 0.38); color: #bfeef4; }
.ab-test-btn:hover { border-color: rgba(127, 246, 255, 0.78); color: #fff; }
.ab-foundry-btn { border-color: rgba(255, 166, 92, 0.42); color: #ffd9b8; }
.ab-foundry-btn:hover { border-color: rgba(255, 166, 92, 0.85); color: #fff; }
.ab-sbx-toggle {
  position: absolute;
  right: 12px;
  top: 108px;
  z-index: 6;
  width: auto;
  min-height: 26px;
  margin: 0;
  padding: 4px 10px;
  font-family: var(--ab-mono);
  font-size: 10px;
  letter-spacing: 0.14em;
  color: #bfeef4;
  background: rgba(6, 9, 14, 0.84);
  border: 1px solid rgba(127, 246, 255, 0.42);
  cursor: pointer;
  pointer-events: auto;
}
.ab-sbx-toggle.on, .ab-sbx-toggle:hover {
  color: #fff;
  border-color: rgba(255, 138, 61, 0.85);
  background: rgba(255, 138, 61, 0.16);
}
.ab-root[data-state='title'] .ab-sbx-toggle,
.ab-root[data-state='title'] .ab-sbx { display: none !important; }
.ab-sbx {
  display: none;
  flex-direction: column;
  position: absolute;
  right: 12px;
  top: 140px;
  width: min(340px, calc(100vw - 24px));
  max-height: calc(100vh - 156px);
  z-index: 7;
  pointer-events: auto;
  background: rgba(6, 9, 14, 0.92);
}
.ab-sbx.on { display: flex; }
.ab-sbx-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--ab-line);
}
.ab-sbx-title { font-size: 10px; letter-spacing: 0.18em; color: #f2e7d2; font-weight: 700; }
.ab-sbx-close {
  width: auto; min-height: 22px; margin: 0; padding: 2px 8px; font-size: 9px; letter-spacing: 0.12em;
  color: var(--ab-dim); background: rgba(207, 214, 230, 0.05); border: 1px solid var(--ab-line); cursor: pointer;
}
.ab-sbx-body {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  scrollbar-width: thin;
}
.ab-sbx-sec { display: flex; flex-direction: column; gap: 5px; }
.ab-sbx-stitle { font-size: 9px; letter-spacing: 0.2em; color: var(--ab-dim); border-bottom: 1px solid rgba(207, 214, 230, 0.09); padding-bottom: 3px; }
.ab-sbx-sub { font-size: 8.5px; letter-spacing: 0.16em; color: var(--ab-faint); margin-top: 3px; }
.ab-sbx-filters { display: flex; flex-wrap: wrap; gap: 3px; margin: 2px 0 4px; }
.ab-sbx-filter {
  width: auto !important; flex: 0 0 auto; display: inline-flex; align-items: center; min-height: 0; margin: 0;
  background: rgba(16, 15, 22, 0.78); color: var(--ab-faint);
  border: 1px solid rgba(255,255,255,0.10); border-radius: 3px;
  padding: 2px 6px; font-family: var(--ab-mono); font-size: 8.5px; letter-spacing: 0.08em; cursor: pointer;
}
.ab-sbx-filter.on { color: #ffe7b8; border-color: rgba(212, 168, 83, 0.75); background: rgba(212, 168, 83, 0.16); }
.ab-sbx-btn[hidden] { display: none !important; }
.ab-sbx-scroll { max-height: 220px; overflow-y: auto; padding-right: 3px; scrollbar-width: thin; }
.ab-sbx-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
.ab-sbx-grid.cols3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ab-sbx-btn {
  width: 100%;
  min-height: 24px;
  margin: 0;
  padding: 3px 6px;
  font-family: var(--ab-mono);
  font-size: 9px;
  letter-spacing: 0.06em;
  color: #cdd5e3;
  background: rgba(12, 16, 24, 0.78);
  border: 1px solid rgba(207, 214, 230, 0.16);
  text-align: center;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ab-sbx-btn:hover { color: #fff; border-color: rgba(207, 214, 230, 0.42); }
.ab-sbx-btn.on { color: #fff; border-color: rgba(255, 138, 61, 0.85); background: rgba(255, 138, 61, 0.18); }
.ab-sbx-btn.warn { border-color: rgba(220, 82, 70, 0.42); color: #f0b6b1; }
.ab-sbx-btn.warn:hover { border-color: rgba(220, 82, 70, 0.85); color: #fff; }
.ab-sbx-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
.ab-sbx-stat { display: flex; flex-direction: column; padding: 3px 6px; background: rgba(12, 16, 24, 0.65); border: 1px solid rgba(207, 214, 230, 0.1); }
.ab-sbx-stat .k { font-size: 8px; letter-spacing: 0.12em; color: var(--ab-faint); }
.ab-sbx-stat .v { font-size: 9.5px; color: #eaf1fc; font-variant-numeric: tabular-nums; }
.ab-exp-badge {
  background: rgba(14, 18, 28, 0.72); border: 1px solid rgba(207, 214, 230, 0.22);
  color: #cfd6e6; font: inherit; font-size: 9px; letter-spacing: 0.1em; padding: 1px 6px;
  cursor: pointer; pointer-events: auto;
}
.ab-exp-badge.has-pts { border-color: rgba(255, 198, 92, 0.85); color: #ffd97d; box-shadow: 0 0 8px rgba(255, 185, 65, 0.25); }
.ab-mount-badge {
  background: rgba(16, 26, 36, 0.72); border: 1px solid rgba(110, 210, 255, 0.4);
  color: #8ee3ff; font: inherit; font-size: 9px; letter-spacing: 0.1em; padding: 1px 6px; display: none;
}
.ab-mount-badge.on { display: inline-block; }
.ab-wep-badge {
  display: none; font-size: 9px; letter-spacing: 0.12em; color: #b7c3d8;
  padding: 1px 6px; border: 1px solid rgba(207, 214, 230, 0.16); background: rgba(10, 14, 22, 0.62);
}
.ab-wep-badge.on { display: inline-block; }
.ab-char-wrap {
  position: fixed; inset: 0; z-index: 48; display: none; align-items: center; justify-content: center;
  background: rgba(4, 6, 11, 0.76); pointer-events: auto;
}
.ab-char-wrap.on { display: flex; }
.ab-char {
  width: min(900px, calc(100vw - 28px)); max-height: min(86vh, 720px); overflow-y: auto;
  padding: 14px 16px; display: flex; flex-direction: column; gap: 10px;
}
.ab-char-head { display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(207, 214, 230, 0.16); padding-bottom: 8px; }
.ab-char-title { font-size: 12px; letter-spacing: 0.2em; color: #ffd97d; font-weight: 700; }
.ab-char-sum { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
.ab-sbx-stat.hi { border-color: rgba(255, 198, 92, 0.65); }
.ab-sbx-stat.hi .v { color: #ffd97d; }
.ab-char-cols { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 12px; }
@media (max-width: 780px) { .ab-char-cols { grid-template-columns: 1fr; } .ab-char-sum { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.ab-char-attrs { display: flex; flex-direction: column; gap: 6px; margin-top: 6px; }
.ab-char-attr { background: rgba(12, 16, 24, 0.7); border: 1px solid rgba(207, 214, 230, 0.14); padding: 6px 8px; }
.ab-char-attr-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.ab-char-attr-top .k { font-size: 10px; color: #eaf1fc; font-weight: 700; letter-spacing: 0.12em; }
.ab-char-attr-r { display: flex; align-items: center; gap: 6px; }
.ab-char-attr-r .v { font-size: 12px; color: #ffd97d; min-width: 24px; text-align: right; font-variant-numeric: tabular-nums; }
.ab-plus { padding: 2px 8px; font-weight: 700; }
.ab-plus:disabled { opacity: 0.35; cursor: default; }
.ab-char-attr .d { font-size: 9px; color: var(--ab-dim); margin-top: 3px; }
.ab-char-cstats { margin-top: 8px; padding: 6px 8px; font-size: 9.5px; color: #b7d2ff; background: rgba(10, 15, 24, 0.78); border: 1px solid rgba(110, 175, 255, 0.22); }
.ab-char-branches { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-top: 6px; }
@media (max-width: 700px) { .ab-char-branches { grid-template-columns: 1fr; } }
.ab-char-branch { display: flex; flex-direction: column; gap: 6px; }
.ab-char-btitle { font-size: 9.5px; letter-spacing: 0.16em; color: #ffd97d; border-bottom: 1px solid rgba(255, 198, 92, 0.22); padding-bottom: 4px; }
.ab-char-node {
  text-align: left; background: rgba(12, 16, 24, 0.78); border: 1px solid rgba(207, 214, 230, 0.16);
  padding: 7px 8px; cursor: pointer; display: flex; flex-direction: column; gap: 4px; color: #cfd6e6;
}
.ab-char-node.ready { border-color: rgba(255, 198, 92, 0.7); background: rgba(34, 26, 12, 0.65); }
.ab-char-node.owned { border-color: rgba(110, 230, 160, 0.8); background: rgba(14, 34, 24, 0.72); color: #eefef5; }
.ab-char-node:disabled:not(.owned) { opacity: 0.55; cursor: default; }
.ab-char-ntop { display: flex; justify-content: space-between; gap: 4px; font-size: 10px; font-weight: 700; }
.ab-char-ntop .s { font-size: 8.5px; letter-spacing: 0.08em; color: #ffd97d; }
.ab-char-node.owned .ab-char-ntop .s { color: #7af5b2; }
.ab-char-node .d { font-size: 9px; color: var(--ab-dim); line-height: 1.35; }
.ab-char-link { text-align: center; font-size: 9px; line-height: 8px; color: rgba(207, 214, 230, 0.25); user-select: none; }
.ab-char-link.ready { color: rgba(255, 198, 92, 0.78); }
.ab-char-link.owned { color: rgba(110, 230, 160, 0.9); text-shadow: 0 0 6px rgba(110, 230, 160, 0.45); }
.ab-char-foot { display: flex; gap: 8px; flex-wrap: wrap; border-top: 1px solid rgba(207, 214, 230, 0.12); padding-top: 8px; }
/* two key cells per action (not the moves): the label, the first key, the second, its × */
.ab-remap-two { display: grid; grid-template-columns: minmax(0, 1fr) 92px 92px 18px; gap: 6px; align-items: center; margin: 3px 0; font-size: 10.5px; text-align: left; }
.ab-remap-two .n { color: var(--ab-dim); padding-left: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ab-remap-list .ab-remap-cell { margin: 0; justify-content: center; padding: 5px 4px; }
.ab-remap-list .ab-remap-cell .v { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ab-remap-list .ab-remap-cell.empty .v { color: var(--ab-faint); }
.ab-remap-list .ab-remap-x { visibility: hidden; justify-content: center; margin: 0; box-shadow: none; background: none; border: 0; padding: 0; color: var(--ab-faint); font: inherit; font-size: 13px; cursor: pointer; pointer-events: auto; }
.ab-remap-list .ab-remap-x.on { visibility: visible; }
.ab-remap-list .ab-remap-x:hover { color: var(--ab-ember); }
/* the MOVES panel (src/ui/moveList.js): the boss's moves met so far, each with its tell */
.ab-moves .ab-remap-panel { width: min(520px, calc(100% - 24px)); }
.ab-moves-sub { margin: -4px 0 10px; font-size: 10px; letter-spacing: 0.14em; color: var(--ab-dim); }
.ab-moves-list { text-align: left; }
.ab-moves-row { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.3fr) auto; gap: 10px; align-items: baseline; padding: 5px 4px; border-bottom: 1px solid rgba(207, 214, 230, 0.08); font-size: 10.5px; }
.ab-moves-row .nm { color: #f2e7d2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ab-moves-row .tl b { letter-spacing: 0.12em; font-weight: 600; }
.ab-moves-row .tl .an { color: var(--ab-dim); }
.ab-moves-row .tl.n b { color: #f2ead8; }
.ab-moves-row .tl.b b { color: #5fb4ff; }
.ab-moves-row .tl.r b { color: #ff4a3a; }
.ab-moves-row .tl.k b { color: #9aa0ad; text-shadow: 0 0 1px #000; }
.ab-moves-row .st { color: var(--ab-faint); font-size: 9.5px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ab-moves-none { padding: 14px 0; color: var(--ab-faint); font-size: 10px; text-align: center; letter-spacing: 0.08em; }
/* SETTINGS -> hud size: the corner panels scale (game/prefs.js applyPrefs sets --ab-hud on the root) */
.ab-pf, .ab-boss, .ab-log, .ab-map { zoom: var(--ab-hud, 1); }
/* SETTINGS -> tell labels (colour-blind): the flare's answer in words by the attacker (src/ui/tells.js) */
.ab-tell-label { position: absolute; left: 0; top: 0; display: none; pointer-events: none; transform: translate(-50%, -50%); padding: 3px 9px; font-size: 13px; font-weight: 700; letter-spacing: 0.2em; color: #fff; background: rgba(0, 0, 0, 0.72); border: 2px solid #fff; white-space: nowrap; z-index: 4; }
.ab-root.tell-labels .ab-tell-label { display: block; }
.ab-tell-label.r { border-style: solid; }
.ab-tell-label.b { border-style: dashed; }
.ab-tell-label.k { border-style: double; border-width: 4px; }
/* 11th Hour Glyph Studio (Phase 2, isolated to Cinema Grove ?level=cinema) */
.ab-gs-launch {
  position: absolute; right: 112px; top: 108px; z-index: 6;
  width: auto; min-height: 26px; margin: 0; padding: 4px 10px;
  font-family: var(--ab-mono); font-size: 10px; letter-spacing: 0.14em;
  color: #f3d9a8; background: rgba(6, 9, 14, 0.84);
  border: 1px solid rgba(255, 198, 92, 0.48); cursor: pointer; pointer-events: auto;
  white-space: nowrap;
}
.ab-gs-launch:hover, .ab-gs-launch.on { color: #fff; border-color: rgba(255, 198, 92, 0.92); background: rgba(255, 166, 61, 0.2); }
.ab-root[data-state='title'] .ab-gs-launch,
.ab-root[data-state='title'] .ab-gs-modal { display: none !important; }
.ab-gs-modal {
  display: none; position: fixed; top: 18px; left: 18px; width: calc(100vw - 36px); height: calc(100vh - 36px); z-index: 25;
  background: rgba(6, 9, 14, 0.96); border: 1px solid rgba(207, 214, 230, 0.25);
  box-shadow: 0 22px 60px rgba(0, 0, 0, 0.78);
  flex-direction: column; pointer-events: auto; font-family: var(--ab-mono); color: #dce4f0;
}
.ab-gs-modal.on { display: flex; }
.ab-gs-head {
  display: flex; justify-content: space-between; align-items: center; padding: 9px 14px;
  border-bottom: 1px solid rgba(207, 214, 230, 0.14); background: rgba(12, 16, 24, 0.85);
}
.ab-gs-head .t { font-size: 11px; font-weight: 700; letter-spacing: 0.2em; color: #ffe2a8; }
.ab-gs-grid {
  flex: 1; min-height: 0; display: grid;
  grid-template-columns: 270px minmax(360px, 1fr) 290px; gap: 12px; padding: 12px 14px; overflow: hidden;
}
.ab-gs-col {
  display: flex; flex-direction: column; gap: 8px; overflow-y: auto;
  background: rgba(10, 14, 20, 0.72); border: 1px solid rgba(207, 214, 230, 0.12); padding: 10px;
}
.ab-gs-stage {
  display: flex; flex-direction: column; align-items: center; justify-content: flex-start; gap: 8px;
  background: rgba(5, 8, 12, 0.92); border: 1px solid rgba(207, 214, 230, 0.14); padding: 10px; overflow: auto;
}
.ab-gs-canvas {
  border: 1px solid rgba(127, 246, 255, 0.24); background: #04070b;
  cursor: crosshair; max-width: 100%; height: auto; image-rendering: pixelated;
}
.ab-gs-range { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 9px; color: var(--ab-dim); }
.ab-gs-range input[type='range'] { width: 130px; accent-color: #ff9c4a; }
.ab-gs-swatch {
  width: 22px; height: 22px; border: 1px solid rgba(255, 255, 255, 0.28); cursor: pointer; padding: 0;
}
.ab-gs-swatch.on { outline: 2px solid #ffe08a; }
.ab-gs-code {
  width: 100%; min-height: 110px; resize: vertical; background: #04070b; color: #a7d8b8;
  border: 1px solid rgba(207, 214, 230, 0.15); font-family: var(--ab-mono); font-size: 9px; padding: 6px;
}
@media (max-width: 980px) {
  .ab-gs-grid { grid-template-columns: 1fr; overflow-y: auto; }
}
/* Subtitles (S6) & Credits Tray (S2) & Bonfire Realms Hub (M2/M3) */
.ab-subtitles {
  position: absolute; left: 50%; bottom: max(54px, calc(48px + env(safe-area-inset-bottom, 0px)));
  transform: translateX(-50%); z-index: 4; max-width: min(84vw, 660px);
  padding: 5px 12px; font-size: 11px; letter-spacing: 0.05em; text-align: center;
  color: #f3eee2; background: rgba(6, 9, 14, 0.84); border: 1px solid rgba(255, 224, 154, 0.25);
  text-shadow: 0 1px 2px #000; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity 0.18s ease;
}
.ab-root.subtitles-on .ab-subtitles.on { opacity: 1; visibility: visible; }
.ab-subtitles.ab-quest.on {
  top: max(10px, env(safe-area-inset-top, 10px)); bottom: auto;
  left: auto; right: max(195px, 16vw); transform: none; max-width: 440px;
  opacity: 0.92; visibility: visible; color: #ffcf9e;
  border-color: rgba(255, 148, 74, 0.34); letter-spacing: 0.1em; font-size: 11px;
}
.ab-touch .ab-subtitles.ab-quest.on {
  left: 50%; right: auto; transform: translateX(-50%); top: 4px; max-width: 48vw; font-size: 9px; padding: 3px 8px;
}
.ab-credits-box {
  margin: 0; max-height: 170px; overflow-y: auto; padding: 8px 10px;
  font-family: var(--ab-mono); font-size: 10px; line-height: 1.45; white-space: pre-wrap;
  color: var(--ab-ink); background: rgba(4, 7, 11, 0.9); border: 1px solid var(--ab-line);
}
.ab-realms-panel { width: min(92vw, 640px); }
.ab-realms-sum { font-size: 10px; letter-spacing: 0.14em; color: var(--ab-gold); margin-bottom: 8px; }
.ab-realms-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; max-height: 56vh; overflow-y: auto; padding-right: 4px; }
.ab-realm-card {
  display: flex; flex-direction: column; align-items: stretch; gap: 2px; padding: 8px 10px; text-align: left;
  background: rgba(12, 16, 24, 0.78); border: 1px solid var(--ab-line); color: var(--ab-ink); cursor: pointer;
}
.ab-realm-card:hover { border-color: rgba(255, 198, 92, 0.72); background: rgba(255, 138, 61, 0.1); }
.ab-realm-card.current { border-color: var(--ab-ember); background: rgba(255, 138, 61, 0.14); }
.ab-realm-card.cleared .ab-realm-grade { color: #9fd18b; }
.ab-realm-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-weight: 700; font-size: 10.5px; letter-spacing: 0.08em; }
.ab-realm-grade { font-size: 9.5px; color: var(--ab-dim); white-space: nowrap; }
.ab-realm-boss { font-size: 9.5px; color: var(--ab-dim); }
.ab-realm-rew { font-size: 9.5px; color: var(--ab-gold); }

/* ---------- Co-op Party Chat, HUD Badge & Online Panel ---------- */
.ab-ln.ch-party { color: #7dd3fc; }
.ab-ln.ch-general { color: #d8dee9; }
.ab-chat-bar {
  display: flex; align-items: center; gap: 4px; margin-top: 5px; padding-top: 4px;
  border-top: 1px solid var(--ab-line); pointer-events: auto;
}
.ab-root[data-state='title'] .ab-chat-bar { display: none; }
.ab-chat-in {
  flex: 1 1 auto; min-width: 0; background: rgba(6, 9, 14, 0.85); color: var(--ab-ink);
  border: 1px solid rgba(207, 214, 230, 0.22); padding: 2px 6px;
  font: 10px/1.3 'Cascadia Mono', Consolas, monospace; outline: none;
}
.ab-chat-in:focus { border-color: #7dd3fc; }
.ab-chat-send {
  background: rgba(18, 24, 34, 0.9); color: #7dd3fc; border: 1px solid rgba(125, 211, 252, 0.4);
  padding: 2px 7px; font: 9px/1.3 'Cascadia Mono', Consolas, monospace; letter-spacing: 0.12em; cursor: pointer;
}
.ab-coop-badge {
  background: rgba(10, 16, 26, 0.78); color: #9ec5df; border: 1px solid rgba(125, 211, 252, 0.28);
  padding: 1px 6px; font: 9.5px/1.3 'Cascadia Mono', Consolas, monospace; letter-spacing: 0.1em;
  cursor: pointer; pointer-events: auto;
}
.ab-coop-badge.on { color: #7dd3fc; border-color: rgba(125, 211, 252, 0.72); background: rgba(14, 42, 62, 0.75); }
.ab-coop {
  position: absolute; inset: 0; display: none; align-items: center; justify-content: center;
  background: rgba(2, 4, 8, 0.78); z-index: 56; pointer-events: auto;
}
.ab-coop.on { display: flex; }
.ab-coop-panel {
  width: min(640px, calc(100vw - 24px)); max-height: calc(100vh - 28px); overflow-y: auto;
  padding: 16px 20px; background: rgba(6, 9, 14, 0.95); border: 1px solid rgba(125, 211, 252, 0.35);
  display: flex; flex-direction: column; gap: 10px;
}
.ab-coop-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; border-bottom: 1px solid var(--ab-line); padding-bottom: 6px; flex-wrap: wrap; }
.ab-coop-title { color: #7dd3fc; font-weight: 700; font-size: 12px; letter-spacing: 0.18em; }
.ab-coop-tabs { margin-bottom: 0; }
.ab-coop-tabs .ab-btn { flex: 1 1 0; font-size: 10px; letter-spacing: 0.12em; padding: 5px 8px; }
.ab-coop-tabs .ab-btn.on { color: #fff; border-color: #7dd3fc; background: rgba(125, 211, 252, 0.12); }
.ab-coop-help-pill { color: #7dd3fc; border-color: rgba(125, 211, 252, 0.45); }
.ab-coop-pane { display: none; flex-direction: column; gap: 8px; }
.ab-coop-pane.on { display: flex; }
.ab-coop-help-card {
  display: flex; flex-direction: column; gap: 4px; padding: 9px 11px;
  background: rgba(10, 15, 24, 0.88); border: 1px solid rgba(125, 211, 252, 0.22);
}
.ab-coop-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.ab-coop-grid { display: grid; grid-template-columns: 1fr 1.6fr; gap: 8px; }
.ab-coop-panel .ab-btn { width: auto; min-height: 26px; margin: 0; padding: 3px 10px; font-size: 10px; }
.ab-coop-acts { display: flex; gap: 6px; flex-wrap: wrap; }
.ab-coop-in {
  flex: 1 1 auto; min-width: 120px; background: rgba(8, 12, 18, 0.92); color: var(--ab-ink);
  border: 1px solid rgba(207, 214, 230, 0.25); padding: 4px 8px; font: 11px/1.3 'Cascadia Mono', Consolas, monospace; outline: none;
}
.ab-coop-in:focus { border-color: #7dd3fc; }
.ab-coop-pinrow { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
@media (max-width: 560px) { .ab-coop-pinrow { grid-template-columns: 1fr; } }
.ab-coop-chk {
  display: flex; align-items: center; gap: 7px; font-size: 9.5px; letter-spacing: 0.08em;
  color: var(--ab-ink); cursor: pointer; user-select: none;
}
.ab-coop-chk input { accent-color: #ff8a3d; cursor: pointer; }
.ab-coop-pinprompt {
  display: none; padding: 6px 9px; font-size: 10px; line-height: 1.4;
  background: rgba(56, 36, 12, 0.72); border: 1px solid rgba(255, 138, 61, 0.55); color: #ffd7b3;
}
.ab-coop-pinprompt.on { display: block; }
.ab-coop-pinprompt.err { background: rgba(68, 16, 18, 0.78); border-color: #f87171; color: #fecaca; }
.ab-coop-advbtn { align-self: flex-start; font-size: 9px !important; color: var(--ab-dim) !important; }
.ab-coop-adv { display: none; }
.ab-coop-adv.on { display: block; }
.ab-coop-launch { width: 100% !important; justify-content: center; margin-top: 2px !important; font-weight: 700; }
.ab-coop-launch.locked { opacity: 0.62; cursor: not-allowed; color: #fcd34d !important; border-color: rgba(252, 211, 77, 0.35) !important; }
.ab-coop-lbl { font-size: 9.5px; letter-spacing: 0.15em; color: var(--ab-gold); font-weight: 700; }
.ab-coop-sec { border-top: 1px solid var(--ab-line); padding-top: 8px; display: flex; flex-direction: column; gap: 6px; }
.ab-coop-sectop { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.ab-coop-scale {
  padding: 6px 9px; background: rgba(14, 26, 38, 0.72); border: 1px solid rgba(125, 211, 252, 0.28);
  font-size: 10px; line-height: 1.45; color: #bfe8ff;
}
.ab-coop-roster, .ab-coop-lb { display: flex; flex-direction: column; gap: 3px; max-height: 120px; overflow-y: auto; }
.ab-coop-member, .ab-coop-lbrow {
  font-size: 10.5px; color: var(--ab-ink); padding: 2px 6px; background: rgba(255, 255, 255, 0.03);
}
.ab-coop-lbrow.muted { color: var(--ab-dim); }
.ab-coop-invite {
  font-size: 9.5px; color: #9ec5df; background: rgba(8, 14, 22, 0.85);
  border: 1px dashed rgba(125, 211, 252, 0.25); padding: 4px 8px; word-break: break-all;
}
.ab-coop-guide {
  display: flex; flex-direction: column; gap: 3px; padding: 7px 9px;
  background: rgba(12, 16, 24, 0.85); border: 1px solid var(--ab-line);
}
.ab-coop-step { font-size: 9.5px; line-height: 1.4; color: var(--ab-dim); }

/* ---------- Reticle lock-on ring & cinema mode ---------- */
.ab-reticle.lock-ring-on > span {
  width: 28px;
  height: 28px;
  margin: -14px 0 0 -14px;
  border: 1px solid rgba(255, 168, 102, 0.72);
  border-radius: 50%;
  box-shadow: 0 0 8px rgba(255, 138, 61, 0.45), inset 0 0 6px rgba(127, 246, 255, 0.25);
  color: #ffe3ba;
}

.ab-root.cinema-hud .ab-feed,
.ab-root.cinema-hud .ab-quest,
.ab-root.cinema-hud .ab-keys,
.ab-root.cinema-hud .ab-tags .ab-tag:not(.ab-reticle) {
  opacity: 0.14;
  transition: opacity 0.25s ease;
}
.ab-root.cinema-hud .ab-player { opacity: 0.76; }

.ab-bf-stats {
  margin-top: 8px;
  padding: 6px 10px;
  background: rgba(255, 138, 61, 0.07);
  border: 1px solid rgba(255, 138, 61, 0.25);
  font-size: 10.5px;
  color: #ffdcb6;
}
`;

export function injectHudStyle() {
  if (document.getElementById('ab-hud-style')) return;
  const style = document.createElement('style');
  style.id = 'ab-hud-style';
  style.textContent = CSS;
  document.head.appendChild(style);
}
