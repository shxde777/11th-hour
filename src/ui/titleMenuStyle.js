// The new title layouts' styles (?menu=a|b|c; ui/titleMenu.js). Scoped under `.ab-title.gm`: the
// title as before (no parameter) never matches any of it. The colours and the faces are the title's
// and the HUD's own (ui/hudStyle.js: --ab-ink, --ab-dim, --ab-faint, --ab-ember, --ab-gold).

const CSS = `
.ab-title.gm {
  display: flex; flex-direction: column; align-items: stretch; justify-content: flex-start;
  padding: max(16px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
  background:
    radial-gradient(ellipse 90% 80% at 50% 50%, rgba(3, 5, 9, 0.5), rgba(3, 5, 9, 0.86) 85%),
    linear-gradient(180deg, rgba(3, 5, 9, 0.55), rgba(3, 5, 9, 0.35) 40%, rgba(3, 5, 9, 0.8));
}
/* hidden (the game began: TitleScreen.hide adds .off, then .gone): the faded title takes no click (its
   panels set pointer-events back on, so a click in the fight landed on a world's button and travelled:
   the page reloaded into the loader), and it leaves the page once gone (.ab-title.gm's display: flex
   outranked hudStyle's .ab-title.gone) */
.ab-title.gm.off, .ab-title.gm.off * { pointer-events: none !important; }
.ab-title.gm.gone { display: none !important; }
.gm .gm-top { flex: none; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px 16px; }
.gm .gm-logo { font-size: clamp(5.5px, 1.05vw, 11px); line-height: 1.04; filter: drop-shadow(0 0 10px rgba(255, 120, 40, 0.22)); }
.gm .gm-corner { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; pointer-events: auto; }
.gm .gm-head { flex: none; margin: 0 0 12px; font-size: 10px; letter-spacing: 0.34em; color: var(--ab-dim); text-shadow: 0 1px 2px #000; }
.gm .gm-body { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; overflow-x: hidden; overflow-y: auto; pointer-events: auto; scrollbar-width: thin; scrollbar-color: rgba(207, 214, 230, 0.2) transparent; touch-action: pan-y; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
/* the body's content sits in the middle of the free height (and scrolls from its top when too tall) */
.gm .gm-body > :first-child { margin-top: auto; }
.gm .gm-body > :last-child { margin-bottom: auto; }
.gm .gm-foot { flex: none; text-align: center; padding-top: 8px; }
.gm .gm-press { margin: 0; font-size: 11px; }
.gm .ab-credit.gm-credit { position: static; margin-top: 4px; font-size: 9px; }

/* every entry: a world, the rush, WHAT'S NEW, CONTROLS */
.gm .gm-e {
  margin: 0; width: auto; min-height: 36px; padding: 6px 12px; gap: 10px;
  justify-content: flex-start; font-size: 11.5px; letter-spacing: 0.14em; color: var(--ab-dim);
  background: rgba(6, 9, 14, 0.5); border-color: rgba(207, 214, 230, 0.14); text-align: left; white-space: nowrap;
}
.gm-b .gm-card, .gm-c .gm-node { white-space: normal; }
.gm .gm-e .ab-news-badge { font-size: 8.5px; letter-spacing: 0.08em; }
.gm .gm-e .gm-name { color: #c4cbda; }
.gm .gm-e.on .gm-name { color: #f2e7d2; text-shadow: 0 0 8px rgba(255, 138, 61, 0.4); }
.gm .gm-e.sel { border-color: rgba(255, 138, 61, 0.75); background: rgba(255, 138, 61, 0.09); color: #e3e7ef; }
.gm .gm-e.sel .gm-name { color: #fff; }
.gm .gm-e.pad-focus { border-color: var(--ab-ember); background: rgba(255, 138, 61, 0.14); box-shadow: 0 0 0 1px rgba(255, 138, 61, 0.35); }
.gm .gm-n { color: var(--ab-faint); font-variant-numeric: tabular-nums; letter-spacing: 0.06em; }
.gm .gm-g { font-weight: 800; letter-spacing: 0.04em; }
.gm .gm-here { color: var(--ab-ember); font-size: 9px; }
.gm .gm-small { min-height: 30px; padding: 4px 10px; font-size: 10px; }
.gm .gm-sub { color: var(--ab-faint); font-size: 10px; letter-spacing: 0.08em; }
.gm .gm-rush .gm-name { color: #f2e7d2; }
.gm .gr-s { color: #f3dc94; text-shadow: 0 0 6px rgba(216, 184, 106, 0.5); }
.gm .gr-a { color: var(--ab-ember); }
.gm .gr-b { color: #cfd6e6; }
.gm .gr-c { color: var(--ab-dim); }

/* the small fires: the title logo's face (it has the box strokes) */
.gm .gm-fire { margin: 0; font-family: 'Cascadia Mono', Consolas, Menlo, 'DejaVu Sans Mono', 'Liberation Mono', monospace; font-size: 11px; line-height: 1.05; letter-spacing: 0; white-space: pre; color: #5b4a3c; }
.gm .gm-fire.lit { color: #ff9a4a; text-shadow: 0 0 8px rgba(255, 120, 40, 0.55); }
.gm .gm-fire.lit .f0 { color: #ffd9a0; }
.gm .gm-fire.lit .f1 { color: #ffb066; }
.gm .gm-fire.lit .f3 { color: #8a5a36; text-shadow: none; }
.gm .gm-e.sel .gm-fire:not(.lit) { color: #8a6d55; }

/* the detail of the world in focus */
.gm .gm-detail { pointer-events: auto; }
.gm .gm-dt { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.gm .gm-dn { color: var(--ab-faint); font-variant-numeric: tabular-nums; }
.gm .gm-dname { font-size: 15px; font-weight: 700; letter-spacing: 0.2em; color: #f2e7d2; }
.gm .gm-dhere { font-size: 9px; letter-spacing: 0.24em; color: var(--ab-ember); }
.gm .gm-keeper { margin-top: 8px; font-size: 11.5px; letter-spacing: 0.06em; }
.gm .gm-kk { color: var(--ab-faint); letter-spacing: 0.2em; font-size: 9.5px; }
.gm .gm-kn { color: #ebe3d3; font-weight: 700; }
.gm .gm-ke { color: var(--ab-dim); }
.gm .gm-dsub2 { margin-top: 6px; color: var(--ab-dim); font-size: 11px; font-style: italic; letter-spacing: 0.02em; }
.gm .gm-rec { margin-top: 10px; font-size: 11px; color: var(--ab-dim); font-variant-numeric: tabular-nums; }
.gm .gm-rk { color: var(--ab-faint); letter-spacing: 0.2em; font-size: 9.5px; }
.gm .gm-rg { font-weight: 800; }
.gm .gm-rm { color: var(--ab-gold); }
.gm .gm-ru, .gm .gm-rc { color: var(--ab-faint); }
.gm .gm-act { margin: 14px 0 0; width: auto; display: inline-flex; flex-direction: column; align-items: flex-start; gap: 2px; min-height: 40px; padding: 7px 16px; color: #f2e7d2; border-color: rgba(255, 138, 61, 0.55); background: rgba(255, 138, 61, 0.07); letter-spacing: 0.22em; }
.gm .gm-actsub { font-size: 9px; letter-spacing: 0.1em; color: var(--ab-dim); }
.gm .gm-go { margin-top: 8px; font-size: 9.5px; letter-spacing: 0.1em; color: var(--ab-ember); opacity: 0.85; }

/* CONTROLS: the old title's lists, in full, over the menu */
.gm .gm-drawer { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; background: rgba(2, 3, 6, 0.66); pointer-events: auto; z-index: 3; }
.gm .gm-drawer.on { display: flex; }
.gm .gm-dpanel { width: min(560px, calc(100% - 24px)); max-height: calc(100% - 24px); overflow-y: auto; padding: 14px 18px; background: rgba(6, 9, 14, 0.92); touch-action: pan-y; overscroll-behavior: contain; }
.gm .gm-dhead { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 10px; letter-spacing: 0.24em; color: var(--ab-dim); }
.gm .gm-close { width: auto; margin: 0; min-height: 30px; padding: 4px 10px; font-size: 10px; }
.gm .gm-dsub { margin: 12px 0 4px; font-size: 10px; letter-spacing: 0.2em; color: var(--ab-dim); }
.gm .gm-dpanel .ab-legend { justify-content: flex-start; }
.gm.armory-open { background: transparent; }
.gm.armory-open > .gm-top, .gm.armory-open > .gm-body, .gm.armory-open > .gm-foot, .gm.armory-open > .gm-credit { opacity: 0; pointer-events: none; }
.gm .gm-arm-modal, .gm.gm-arm-modal { padding: max(12px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); background: transparent; box-sizing: border-box; }
.gm .gm-arm-shell { width: min(1240px, 100%); height: min(860px, 100%); display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 8px; }
.gm .gm-arm-top { padding: 10px 14px; background: rgba(6, 9, 14, 0.94); border: 1px solid rgba(207, 214, 230, 0.14); clip-path: polygon(var(--gm-cut) 0, 100% 0, 100% calc(100% - var(--gm-cut)), calc(100% - var(--gm-cut)) 100%, 0 100%, 0 var(--gm-cut)); }
.gm .gm-arm-head { margin-bottom: 8px; flex-wrap: wrap; gap: 8px; }
.gm .gm-arm-hleft { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; }
.gm .gm-arm-title { color: #f2e7d2; font-weight: 700; letter-spacing: 0.24em; }
.gm .gm-arm-status { font-size: 9.5px; letter-spacing: 0.14em; color: var(--ab-ember); }
.gm .gm-arm-hacts { display: flex; gap: 6px; }
.gm .gm-arm-tabs { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 8px; }
.gm .gm-arm-tab { width: auto; min-height: 28px; margin: 0; padding: 4px 10px; font-size: 9.5px; letter-spacing: 0.14em; color: #c4cbda; background: rgba(12, 16, 24, 0.72); border-color: rgba(207, 214, 230, 0.16); }
.gm .gm-arm-tab.on { color: #fff; border-color: rgba(255, 138, 61, 0.85); background: rgba(255, 138, 61, 0.16); box-shadow: inset 0 -2px 0 var(--ab-ember); }
.gm .gm-arm-matwrap { border-top: 1px solid rgba(207, 214, 230, 0.1); padding-top: 7px; }
.gm .gm-arm-mhead { margin: 0 0 6px; font-size: 9px; letter-spacing: 0.22em; }
.gm .gm-arm-metals { display: flex; flex-wrap: wrap; gap: 5px; }
.gm .gm-arm-metal { display: inline-flex; align-items: center; gap: 5px; width: auto; min-height: 26px; margin: 0; padding: 3px 8px; font-size: 9.5px; letter-spacing: 0.06em; color: #d5dce9; background: rgba(10, 13, 19, 0.76); border-color: rgba(207, 214, 230, 0.16); }
.gm .gm-arm-metal.on { color: #fff; border-color: rgba(255, 138, 61, 0.85); background: rgba(255, 138, 61, 0.16); }
.gm .gm-arm-metal.locked { opacity: 0.48; cursor: not-allowed; }
.gm .gm-arm-sigil { font-family: 'JetBrains Mono', 'Cascadia Mono', Consolas, monospace; color: var(--ab-gold); font-weight: 700; letter-spacing: 0; }
.gm .gm-arm-metal.on .gm-arm-sigil { color: var(--ab-ember); }
.gm .gm-arm-main { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(300px, 370px); gap: 8px; min-height: 0; }
.gm .gm-arm-stage { position: relative; min-height: 240px; border: 1px solid rgba(207, 214, 230, 0.14); background: transparent; touch-action: none; user-select: none; cursor: grab; overflow: hidden; }
.gm .gm-arm-stage:active { cursor: grabbing; }
.gm .gm-arm-cam { position: absolute; top: 8px; left: 8px; display: flex; flex-wrap: wrap; gap: 5px; z-index: 2; }
.gm .gm-arm-cbtn { min-height: 24px; padding: 3px 8px; font-size: 8.5px; letter-spacing: 0.12em; }
.gm .gm-arm-cbtn.on { color: #fff; background: rgba(255, 138, 61, 0.2); box-shadow: 0 0 0 1px rgba(255, 138, 61, 0.85) inset; }
.gm .gm-arm-camhint { position: absolute; left: 10px; bottom: 8px; right: 10px; font-size: 9px; letter-spacing: 0.08em; color: rgba(207, 214, 230, 0.65); text-shadow: 0 1px 3px #000; pointer-events: none; }
.gm .gm-arm-side { overflow-y: auto; padding: 10px 12px; background: rgba(6, 9, 14, 0.94); border: 1px solid rgba(207, 214, 230, 0.14); touch-action: pan-y; overscroll-behavior: contain; clip-path: polygon(var(--gm-cut) 0, 100% 0, 100% calc(100% - var(--gm-cut)), calc(100% - var(--gm-cut)) 100%, 0 100%, 0 var(--gm-cut)); }
.gm .gm-arm-side .gm-dsub:first-child { margin-top: 0; }
.gm .gm-arm-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-bottom: 6px; }
.gm .gm-arm { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; width: 100%; margin: 0; padding: 8px 10px; text-align: left; }
.gm .gm-arm-name { font-size: 10.5px; letter-spacing: 0.08em; color: #dfe5f2; }
.gm .gm-arm-sub { font-size: 8.5px; letter-spacing: 0.06em; color: var(--ab-dim); line-height: 1.3; }
.gm .gm-arm.on { border-color: transparent; background: linear-gradient(90deg, rgba(255, 138, 61, 0.2), rgba(255, 138, 61, 0.05) 70%); box-shadow: inset 0 0 0 1px rgba(255, 138, 61, 0.75), inset 3px 0 0 var(--ab-ember); }
.gm .gm-arm.on .gm-arm-name { color: #fff; }
.gm .gm-arm.on .gm-arm-sub { color: var(--ab-ember); }
.gm .gm-arm.locked { opacity: 0.56; cursor: not-allowed; }
.gm .gm-arm.passive { border-style: dashed; opacity: 0.88; cursor: default; }
.gm .gm-arm.locked:hover { color: var(--ab-ink); background: linear-gradient(90deg, rgba(207, 214, 230, 0.05), rgba(207, 214, 230, 0.02)); box-shadow: inset 0 0 0 1px rgba(207, 214, 230, 0.16); }
.gm .gm-arm-sum { display: flex; flex-direction: column; gap: 3px; margin-top: 4px; }
.gm .gm-arm-srow { display: flex; justify-content: space-between; align-items: center; gap: 10px; width: 100%; min-height: 26px; margin: 0; padding: 4px 8px; text-align: left; font-size: 9.5px; background: rgba(12, 16, 24, 0.45); border-color: rgba(207, 214, 230, 0.1); }
.gm .gm-arm-srow.on { border-color: rgba(255, 138, 61, 0.65); background: rgba(255, 138, 61, 0.1); }
.gm .gm-arm-sk { color: var(--ab-faint); letter-spacing: 0.14em; font-size: 8.5px; }
.gm .gm-arm-sv { color: #d5dce9; text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.gm .gm-arm-srow.on .gm-arm-sk { color: var(--ab-ember); }

/* ---------- a: the world list ---------- */
.gm-a .gm-head { margin-left: 2px; }
.gm-a .gm-col { min-width: 0; }
.gm-a .gm-a-wrap { display: grid; grid-template-columns: minmax(300px, 400px) minmax(300px, 500px); gap: 18px 44px; justify-content: center; align-items: start; }
.gm-a .gm-list { display: flex; flex-direction: column; gap: 5px; }
.gm-a .gm-list .gm-world { display: flex; }
.gm-a .gm-world .gm-name { flex: 1 1 auto; }
.gm-a .gm-world .gm-g { width: 1.4ch; text-align: right; }
.gm-a .gm-world .gm-here { width: 1ch; }
.gm-a .gm-xlist { display: flex; flex-direction: column; gap: 5px; margin-top: 8px; }
.gm-a .gm-xrow { display: flex; gap: 5px; }
.gm-a .gm-xrow .gm-e { flex: 1 1 0; justify-content: center; }
.gm-a .gm-rush { justify-content: space-between; }
.gm-a .gm-detail { position: sticky; top: 0; padding: 18px 22px 20px; border: 1px solid var(--ab-line); background: rgba(6, 9, 14, 0.7); min-height: 280px; }
.gm-a .gm-fire.big { font-size: 15px; margin-bottom: 12px; }

/* ---------- b: the campfire grid ---------- */
.gm-b .gm-head { text-align: center; }
.gm-b .gm-top { position: relative; }
.gm-b .gm-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 230px)); gap: 10px; justify-content: center; }
.gm-b .gm-card { flex-direction: column; align-items: center; justify-content: flex-start; padding: 10px 10px 9px; gap: 6px; text-align: center; min-height: 150px; }
.gm-b .gm-card .gm-fire { font-size: 12px; }
.gm-b .gm-ctext { display: flex; flex-direction: column; align-items: center; gap: 3px; width: 100%; }
.gm-b .gm-chead { display: flex; justify-content: space-between; width: 100%; }
.gm-b .gm-card .gm-name { font-size: 11px; letter-spacing: 0.12em; line-height: 1.35; }
.gm-b .gm-card .gm-boss { font-size: 10px; letter-spacing: 0.08em; color: var(--ab-dim); }
.gm-b .gm-card .gm-t { font-size: 9.5px; color: var(--ab-faint); font-variant-numeric: tabular-nums; min-height: 1.2em; }
.gm-b .gm-strip { width: min(940px, 100%); margin: 12px auto 0; padding: 10px 16px; border: 1px solid var(--ab-line); background: rgba(6, 9, 14, 0.7); display: grid; grid-template-columns: 1fr auto; column-gap: 20px; align-items: center; }
.gm-b .gm-strip > * { grid-column: 1; }
.gm-b .gm-strip .gm-act { grid-column: 2; grid-row: 1 / span 4; margin: 0; }
.gm-b .gm-strip .gm-keeper { margin-top: 4px; }
.gm-b .gm-strip .gm-dsub2 { margin-top: 3px; }
.gm-b .gm-strip .gm-rec { margin-top: 4px; }
.gm-b .gm-xlist { width: min(940px, 100%); margin: 10px auto 0; }
.gm-b .gm-xlist .gm-rush { width: 100%; justify-content: center; gap: 18px; min-height: 40px; }

/* ---------- c: the sword's path ---------- */
.gm-c .gm-head { text-align: center; }
.gm-c .gm-path { display: flex; justify-content: safe center; overflow-x: auto; scrollbar-width: none; gap: 2px; padding-bottom: 2px; margin: 4px auto 0; width: 100%; max-width: 1320px; }
.gm-c .gm-path::-webkit-scrollbar { display: none; }
.gm-c .gm-node { flex: 1 0 76px; min-width: 76px; max-width: 150px; flex-direction: column; align-items: center; justify-content: flex-start; gap: 3px; padding: 6px 3px 8px; border-color: transparent; background: transparent; text-align: center; }
.gm-c .gm-node.sel { background: rgba(255, 138, 61, 0.07); border-color: rgba(255, 138, 61, 0.45); }
.gm-c .gm-node .gm-fire { font-size: 10px; }
.gm-c .gm-mark { position: relative; display: block; width: 100%; text-align: center; color: var(--ab-faint); font-size: 13px; line-height: 18px; }
.gm-c .gm-mark::before, .gm-c .gm-mark::after { content: ''; position: absolute; top: 50%; border-top: 1px solid rgba(207, 214, 230, 0.22); }
.gm-c .gm-mark::before { left: -5px; right: calc(50% + 10px); }
.gm-c .gm-mark::after { left: calc(50% + 10px); right: -5px; }
.gm-c .gm-node:first-child .gm-mark::before, .gm-c .gm-node:last-child .gm-mark::after { display: none; }
.gm-c .gm-node.on .gm-mark { color: var(--ab-ember); text-shadow: 0 0 8px rgba(255, 138, 61, 0.6); }
.gm-c .gm-node.sel .gm-mark { color: #f2e7d2; }
.gm-c .gm-ntext { display: flex; flex-direction: column; align-items: center; gap: 2px; max-width: 100%; }
.gm-c .gm-node .gm-name { font-size: 10.5px; letter-spacing: 0.07em; line-height: 1.35; overflow-wrap: normal; word-break: keep-all; }
.gm-c .gm-open { width: min(620px, 100%); margin: 12px auto 0; padding: 14px 20px 16px; border: 1px solid var(--ab-line); background: rgba(6, 9, 14, 0.7); }
.gm-c .gm-xlist { width: min(620px, 100%); margin: 10px auto 0; }
.gm-c .gm-xlist .gm-rush { width: 100%; justify-content: center; gap: 18px; }

/* ---------- touch: every target a thumb's size ---------- */
.ab-touch .gm .gm-e { min-height: 44px; }
.ab-touch .gm .gm-small, .ab-touch .gm .gm-close, .ab-touch .gm .gm-act { min-height: 44px; }
.ab-touch .gm-c .gm-node { min-height: 44px; }

/* ---------- a phone on its side (~390 px tall) ---------- */
@media (min-width: 1700px) and (min-height: 900px) {
  .gm .gm-logo { font-size: 13px; }
  .gm .gm-e { font-size: 13px; min-height: 42px; }
  .gm .gm-dname { font-size: 18px; }
  .gm .gm-keeper, .gm .gm-dsub2, .gm .gm-rec { font-size: 13px; }
  .gm-a .gm-a-wrap { grid-template-columns: minmax(340px, 460px) minmax(340px, 600px); }
  .gm-b .gm-grid { grid-template-columns: repeat(4, minmax(0, 270px)); }
  .gm-b .gm-card .gm-fire { font-size: 14px; }
  .gm-b .gm-card .gm-name { font-size: 12.5px; }
  .gm-b .gm-strip, .gm-b .gm-xlist { width: min(1110px, 100%); }
  .gm-c .gm-node .gm-fire { font-size: 12px; }
  .gm-c .gm-node .gm-name { font-size: 12px; }
}
@media (max-height: 500px) {
  .ab-title.gm { padding-top: max(8px, env(safe-area-inset-top)); padding-bottom: max(4px, env(safe-area-inset-bottom)); }
  .gm .gm-logo { font-size: 5.5px; }
  .gm .gm-head { margin: 0 0 6px; font-size: 9px; }
  .gm .gm-e { font-size: 10px; letter-spacing: 0.1em; padding: 4px 9px; }
  .gm .gm-foot { padding-top: 4px; }
  .gm .gm-press { font-size: 10px; }
  .gm .ab-credit.gm-credit { margin-top: 1px; font-size: 8px; }
  .gm .gm-dname { font-size: 12px; }
  .gm .gm-keeper, .gm .gm-dsub2, .gm .gm-rec { font-size: 10px; margin-top: 4px; }
  .gm .gm-act { margin-top: 8px; min-height: 40px; padding: 5px 12px; }
  /* a: the list in two columns beside the detail */
  .gm-a .gm-a-wrap { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 10px 14px; }
  .gm-a .gm-world { letter-spacing: 0.04em; gap: 7px; }
  .gm-a .gm-list { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
  .gm-a .gm-list .gm-world { min-width: 0; }
  .gm-a .gm-world .gm-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gm-a .gm-xlist { grid-column: 1 / -1; flex-direction: row; margin-top: 2px; gap: 4px; }
  .gm-a .gm-xlist .gm-rush { flex: 1.3 1 0; }
  .gm-a .gm-xlist .gm-rush .gm-sub { display: none; }
  .gm-a .gm-xrow { flex: 2 1 0; gap: 4px; }
  .gm-a .gm-detail { min-height: 0; padding: 10px 14px 12px; }
  .gm-a .gm-fire.big { font-size: 9px; margin-bottom: 6px; }
  /* b: cards on their side, the fire beside the name */
  .gm-b .gm-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; }
  .gm-b .gm-card { flex-direction: row; align-items: center; min-height: 58px; padding: 5px 7px; gap: 7px; text-align: left; }
  .gm-b .gm-card .gm-fire { font-size: 7px; flex: none; }
  .gm .gm-arm-modal, .gm.gm-arm-modal { padding: 6px 10px; }
  .gm .gm-arm-shell { gap: 5px; }
  .gm .gm-arm-top { padding: 6px 10px; }
  .gm .gm-arm-head { margin-bottom: 5px; }
  .gm .gm-arm-tabs { gap: 4px; margin-bottom: 5px; }
  .gm .gm-arm-tab { min-height: 24px; padding: 2px 7px; font-size: 8.5px; }
  .gm .gm-arm-matwrap { padding-top: 4px; }
  .gm .gm-arm-mhead { display: none; }
  .gm .gm-arm-metal { min-height: 22px; padding: 2px 6px; font-size: 8.5px; }
  .gm .gm-arm-main { grid-template-columns: minmax(180px, 1fr) minmax(240px, 1fr); }
  .gm .gm-arm-side { padding: 7px 9px; }
  .gm-b .gm-ctext { align-items: flex-start; gap: 1px; min-width: 0; }
  .gm-b .gm-card .gm-name { font-size: 9px; letter-spacing: 0.06em; line-height: 1.25; }
  .gm-b .gm-card .gm-boss { font-size: 9px; }
  .gm-b .gm-card .gm-t { display: none; }
  .gm-b .gm-strip { margin-top: 6px; padding: 5px 10px; }
  .gm-b .gm-strip .gm-dsub2 { display: none; }
  .gm-b .gm-strip .gm-act { margin: 0; }
  .gm-b .gm-xlist { margin-top: 5px; }
  /* c: a shorter path */
  .gm-c .gm-node { padding: 3px 2px 5px; gap: 1px; }
  .gm-c .gm-node .gm-fire { font-size: 6.5px; }
  .gm-c .gm-node .gm-name { font-size: 8.5px; letter-spacing: 0.04em; }
  .gm-c .gm-open { margin-top: 6px; padding: 7px 14px 9px; display: grid; grid-template-columns: 1fr auto; column-gap: 16px; align-items: center; }
  .gm-c .gm-open > * { grid-column: 1; }
  .gm-c .gm-open .gm-act { grid-column: 2; grid-row: 1 / span 4; margin: 0; }
  .gm-c .gm-open .gm-dsub2 { display: none; }
  .gm-c .gm-xlist { margin-top: 5px; }
}

/* ---------- a phone held upright (~390 px wide) ---------- */
@media (max-width: 560px) and (orientation: portrait) {
  .ab-title.gm { padding-left: max(14px, env(safe-area-inset-left)); padding-right: max(14px, env(safe-area-inset-right)); padding-top: max(14px, env(safe-area-inset-top)); }
  .gm .gm-logo { font-size: clamp(4.5px, 1.5vw, 8px); }
  .gm .gm-head { margin: 0 0 8px; font-size: 9px; letter-spacing: 0.26em; }
  .gm .gm-e { font-size: 10.5px; letter-spacing: 0.1em; padding: 5px 10px; }
  .gm .gm-dname { font-size: 13px; letter-spacing: 0.14em; }
  .gm .gm-keeper, .gm .gm-dsub2, .gm .gm-rec { font-size: 10.5px; }
  /* a: the list on top, the detail under it */
  .gm-a .gm-a-wrap { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .gm-a .gm-list { gap: 4px; }
  .gm-a .gm-xlist { flex-direction: row; gap: 4px; margin-top: 4px; }
  .gm-a .gm-xlist .gm-rush { flex: 1 1 0; justify-content: center; }
  .gm-a .gm-xlist .gm-rush .gm-sub, .gm-a .gm-xlist .gm-rush .gm-g { display: none; }
  .gm-a .gm-xrow { flex: 2 1 0; gap: 4px; }
  .gm-a .gm-detail { position: static; min-height: 0; padding: 10px 14px 12px; }
  .gm-a .gm-fire.big { display: none; }
  .gm-a .gm-act { margin-top: 10px; }
  /* b: two columns of cards on their side */
  .gm-b .gm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .gm-b .gm-card { flex-direction: row; align-items: center; min-height: 64px; padding: 6px 8px; gap: 8px; text-align: left; }
  .gm-b .gm-card .gm-fire { font-size: 8px; flex: none; }
  .gm-b .gm-ctext { align-items: flex-start; gap: 1px; min-width: 0; }
  .gm-b .gm-card .gm-name { font-size: 9.5px; letter-spacing: 0.06em; line-height: 1.25; }
  .gm-b .gm-card .gm-boss { font-size: 9.5px; }
  .gm-b .gm-card .gm-t { display: none; }
  .gm-b .gm-strip { grid-template-columns: minmax(0, 1fr); padding: 8px 12px 10px; margin-top: 8px; }
  .gm-b .gm-strip .gm-act { grid-column: 1; grid-row: auto; margin-top: 8px; }
  .gm-b .gm-xlist { margin-top: 6px; }
  .gm .gm-corner .gm-e { padding: 4px 8px; font-size: 9.5px; letter-spacing: 0.08em; }
  /* c: the path runs down the left, each fire a row */
  .gm-c .gm-path { flex-direction: column; align-items: stretch; overflow-x: visible; margin: 0; }
  .gm-c .gm-node { max-width: none; min-width: 0; flex: none; flex-direction: row; align-items: center; justify-content: flex-start; gap: 10px; padding: 0 10px 0 4px; min-height: 44px; text-align: left; }
  .gm-c .gm-node .gm-fire { display: none; }
  .gm-c .gm-mark { width: 22px; flex: none; align-self: stretch; display: flex; align-items: center; justify-content: center; line-height: 1; }
  .gm-c .gm-mark::before, .gm-c .gm-mark::after { top: auto; border-top: 0; border-left: 1px solid rgba(207, 214, 230, 0.22); left: 50%; right: auto; }
  .gm-c .gm-mark::before { top: -6px; bottom: calc(50% + 9px); }
  .gm-c .gm-mark::after { top: calc(50% + 9px); bottom: -6px; }
  .gm-c .gm-ntext { flex-direction: row; align-items: baseline; gap: 10px; flex: 1 1 auto; min-width: 0; }
  .gm-c .gm-node .gm-name { flex: 1 1 auto; font-size: 10.5px; letter-spacing: 0.1em; }
  .gm-c .gm-open { margin-top: 8px; padding: 10px 14px 12px; }
  .gm-c .gm-open .gm-act { margin-top: 10px; }
  .gm-c .gm-xlist { margin-top: 6px; }
  .gm .gm-arm-main { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(210px, 38vh) minmax(0, 1fr); }
  .gm .gm-arm-grid { grid-template-columns: minmax(0, 1fr); }
}

/* ================= the finish (ADR-270): game-menu buttons and panels =================
   Chamfered corners (two cut corners, like a blade's tip), a hairline frame, an ember fill for the
   one thing to press, a gold card for the rush; each answers a hover, a press and the pad's focus. */
.gm { --gm-cut: 9px; --gm-cut2: 6px; }
/* (the menus' cut-corner buttons, hudStyle .ab-btn, are not the worlds' entries: those keep their own frame) */
.gm .gm-e:not(.gm-rush):not(.gm-small) { box-shadow: none; clip-path: none; }
.gm .gm-e.pad-focus:not(.gm-rush):not(.gm-small) { box-shadow: 0 0 0 1px rgba(255, 138, 61, 0.35); }
.gm .gm-e, .gm .gm-act, .gm .gm-close {
  transition: color 0.16s ease, background-color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease, transform 0.08s ease, filter 0.16s ease;
  -webkit-tap-highlight-color: transparent;
}
.gm .gm-e:active, .gm .gm-act:active, .gm .gm-close:active { transform: translateY(1px) scale(0.985); }

/* the panel of the world in focus: a framed slab with an ember rule along its top */
.gm-c .gm-open, .gm-b .gm-strip, .gm-a .gm-detail {
  position: relative;
  border: 1px solid rgba(207, 214, 230, 0.14);
  background: linear-gradient(180deg, rgba(14, 17, 24, 0.86), rgba(6, 8, 12, 0.9));
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.03);
  clip-path: polygon(var(--gm-cut) 0, 100% 0, 100% calc(100% - var(--gm-cut)), calc(100% - var(--gm-cut)) 100%, 0 100%, 0 var(--gm-cut));
}
.gm-c .gm-open::before, .gm-b .gm-strip::before, .gm-a .gm-detail::before {
  content: '';
  position: absolute;
  left: var(--gm-cut);
  right: 30%;
  top: 0;
  height: 1px;
  background: linear-gradient(90deg, rgba(255, 138, 61, 0.85), rgba(255, 138, 61, 0));
  pointer-events: none;
}
.gm .gm-dname { text-shadow: 0 0 14px rgba(255, 138, 61, 0.18); }
.gm .gm-dhere {
  padding: 2px 7px 1px;
  border: 1px solid rgba(255, 138, 61, 0.45);
  background: rgba(255, 138, 61, 0.08);
  letter-spacing: 0.2em;
}

/* the one thing to press: an ember blade of a button */
.gm .gm-act {
  position: relative;
  min-width: 190px;
  min-height: 44px;
  padding: 9px 18px 9px 20px;
  justify-content: center;
  align-items: flex-start;
  border: 0;
  color: #1a0d05;
  font-weight: 800;
  letter-spacing: 0.24em;
  background: linear-gradient(180deg, #ffb070 0%, #ff8a3d 48%, #e0682a 100%);
  box-shadow: 0 0 0 1px rgba(255, 190, 140, 0.35) inset, 0 6px 20px rgba(255, 110, 30, 0.28);
  clip-path: polygon(var(--gm-cut2) 0, 100% 0, 100% calc(100% - var(--gm-cut2)), calc(100% - var(--gm-cut2)) 100%, 0 100%, 0 var(--gm-cut2));
  text-shadow: 0 1px 0 rgba(255, 220, 190, 0.35);
}
.gm .gm-act::after {
  /* a sheen that passes over it on hover */
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, rgba(255, 255, 255, 0) 30%, rgba(255, 245, 230, 0.4) 48%, rgba(255, 255, 255, 0) 62%);
  background-size: 260% 100%;
  background-position: 120% 0;
  pointer-events: none;
}
.gm .gm-act:hover, .gm .gm-act.pad-focus { color: #120801; border: 0; filter: brightness(1.08) saturate(1.05); background: linear-gradient(180deg, #ffc08a 0%, #ff964d 48%, #e8722f 100%); box-shadow: 0 0 0 1px rgba(255, 220, 190, 0.6) inset, 0 8px 26px rgba(255, 120, 40, 0.42); }
.gm .gm-act:hover::after, .gm .gm-act.pad-focus::after { background-position: -20% 0; transition: background-position 0.7s ease; }
.gm .gm-arow { display: flex; align-items: center; justify-content: space-between; gap: 14px; width: 100%; }
.gm .gm-al { white-space: nowrap; }
.gm .gm-chev { display: inline-block; font-size: 1.35em; line-height: 0.8; font-weight: 700; transition: transform 0.18s ease; }
.gm .gm-act:hover .gm-chev, .gm .gm-act.pad-focus .gm-chev, .gm .gm-rush:hover .gm-chev, .gm .gm-rush.sel .gm-chev { transform: translateX(4px); }
.gm .gm-act .gm-actsub { color: rgba(40, 18, 6, 0.72); font-weight: 600; letter-spacing: 0.12em; }
/* TRAVEL (another world): the same blade, cooler, so BEGIN HERE stays the hottest thing on screen */
.gm .gm-act.gm-travel {
  color: #f2e7d2;
  text-shadow: none;
  background: linear-gradient(180deg, rgba(255, 138, 61, 0.2), rgba(255, 138, 61, 0.08));
  box-shadow: 0 0 0 1px rgba(255, 138, 61, 0.6) inset;
}
.gm .gm-act.gm-travel .gm-actsub { color: var(--ab-dim); font-weight: 400; }
.gm .gm-act.gm-travel:hover, .gm .gm-act.gm-travel.pad-focus { color: #fff; background: linear-gradient(180deg, rgba(255, 138, 61, 0.34), rgba(255, 138, 61, 0.14)); box-shadow: 0 0 0 1px rgba(255, 160, 100, 0.9) inset, 0 6px 20px rgba(255, 110, 30, 0.2); }

/* BOSS RUSH: the second button, an ember outline on the dark (the first is the ember fill) */
.gm .gm-e.gm-rush {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  min-height: 44px;
  padding: 8px 16px 8px 20px;
  border: 0;
  color: #f2e7d2;
  background: linear-gradient(180deg, rgba(255, 138, 61, 0.1), rgba(255, 138, 61, 0.03)), rgba(8, 10, 14, 0.86);
  box-shadow: 0 0 0 1px rgba(255, 138, 61, 0.5) inset;
  clip-path: polygon(var(--gm-cut2) 0, 100% 0, 100% calc(100% - var(--gm-cut2)), calc(100% - var(--gm-cut2)) 100%, 0 100%, 0 var(--gm-cut2));
}
.gm .gm-e.gm-rush:hover, .gm .gm-e.gm-rush.sel, .gm .gm-e.gm-rush.pad-focus {
  color: #fff;
  background: linear-gradient(180deg, rgba(255, 138, 61, 0.24), rgba(255, 138, 61, 0.1)), rgba(8, 10, 14, 0.86);
  box-shadow: 0 0 0 1px rgba(255, 170, 110, 0.9) inset, 0 6px 20px rgba(255, 110, 30, 0.18);
}
.gm .gm-remb { display: none; }
.gm .gm-rtx { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; flex: 1 1 auto; min-width: 0; }
.gm .gm-rush .gm-name { color: inherit; font-weight: 800; letter-spacing: 0.24em; }
.gm .gm-rush .gm-sub { color: var(--ab-dim); font-size: 9px; letter-spacing: 0.04em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.gm .gm-rush .gm-g { flex: none; }
.gm .gm-rush .gm-chev { flex: none; color: var(--ab-ember); font-size: 1.35em; }

/* the one panel (c, the sword's path): the world on the left, its button and BOSS RUSH on the right */
.gm-c .gm-open { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 26px; align-items: center; }
.gm-c .gm-open > .gm-info { grid-column: 1; grid-row: 1; min-width: 0; }
.gm-c .gm-open > .gm-acts { grid-column: 2; grid-row: 1; display: flex; flex-direction: column; gap: 8px; width: 232px; }
.gm-c .gm-acts .gm-act { margin: 0; width: 100%; min-width: 0; }
.gm-c .gm-acts .gm-rush { width: 100%; }

/* the small corner buttons (WHAT'S NEW, CONTROLS) and CLOSE: quiet frames that light on a hover */
.gm .gm-e.gm-small, .gm .gm-close {
  border: 0;
  background: rgba(10, 13, 19, 0.62);
  box-shadow: 0 0 0 1px rgba(207, 214, 230, 0.16) inset;
  clip-path: polygon(var(--gm-cut2) 0, 100% 0, 100% calc(100% - var(--gm-cut2)), calc(100% - var(--gm-cut2)) 100%, 0 100%, 0 var(--gm-cut2));
  color: #c4cbda;
  letter-spacing: 0.18em;
}
.gm .gm-e.gm-small:hover, .gm .gm-e.gm-small.sel, .gm .gm-e.gm-small.pad-focus, .gm .gm-close:hover {
  color: #fff;
  background: rgba(255, 138, 61, 0.1);
  box-shadow: 0 0 0 1px rgba(255, 138, 61, 0.65) inset;
}
.gm .gm-e .ab-news-badge.on { padding: 1px 6px; background: var(--ab-ember); color: #1a0d05; font-weight: 800; }

/* the path's fires: a soft ember glow under the one in focus, the current one's mark burning */
.gm-c .gm-node { border-radius: 2px; }
.gm-c .gm-node:hover:not(.sel) { background: rgba(207, 214, 230, 0.04); }
.gm-c .gm-node.sel { background: radial-gradient(ellipse 80% 70% at 50% 40%, rgba(255, 138, 61, 0.14), rgba(255, 138, 61, 0.03)); border-color: rgba(255, 138, 61, 0.5); box-shadow: 0 0 18px rgba(255, 120, 40, 0.12); }
.gm-c .gm-node.on .gm-name { color: #ffe9d2; }

/* PRESS ANY KEY: a slow breath, not a hard blink */
.gm .gm-press { letter-spacing: 0.42em; color: #b9b2a6; }

/* the CONTROLS drawer: the same slab as the detail */
.gm .gm-dpanel {
  border: 1px solid rgba(207, 214, 230, 0.14);
  background: linear-gradient(180deg, rgba(14, 17, 24, 0.96), rgba(6, 8, 12, 0.97));
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.6);
  clip-path: polygon(var(--gm-cut) 0, 100% 0, 100% calc(100% - var(--gm-cut)), calc(100% - var(--gm-cut)) 100%, 0 100%, 0 var(--gm-cut));
}

@media (max-height: 500px) {
  .gm { --gm-cut: 7px; --gm-cut2: 5px; }
  .gm .gm-act { min-width: 150px; min-height: 40px; padding: 7px 14px 7px 16px; }
  .gm .gm-e.gm-rush { min-height: 40px; padding: 5px 12px 5px 16px; gap: 8px; }
  .gm .gm-rush .gm-sub { font-size: 8.5px; }
  .gm-c .gm-open > .gm-acts { width: 200px; gap: 6px; }
}
@media (max-width: 560px) and (orientation: portrait) {
  .gm .gm-act { width: 100%; }
  /* upright: the two buttons side by side under the world */
  .gm-c .gm-open { grid-template-columns: minmax(0, 1fr); }
  .gm-c .gm-open > .gm-acts { grid-column: 1; grid-row: 2; width: auto; flex-direction: row; margin-top: 10px; }
  .gm-c .gm-acts > * { flex: 1 1 0; min-width: 0; }
  .gm-c .gm-acts .gm-rush .gm-sub, .gm-c .gm-acts .gm-act .gm-actsub { display: none; }
  /* upright: the open world's panel rides the bottom of the list, so BEGIN is always on screen */
  .gm-c .gm-open { position: sticky; bottom: 0; z-index: 2; background: linear-gradient(180deg, #0e1118, #06080c); box-shadow: 0 -12px 24px rgba(3, 5, 9, 0.85); }
}

/* ==================== CONQUEROR'S AWAKENING HOME PAGE & WORLD MAP ==================== */
.ab-title.gm.gm-home {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  justify-content: space-between;
  padding: max(22px, env(safe-area-inset-top)) max(32px, env(safe-area-inset-right)) max(22px, env(safe-area-inset-bottom)) max(34px, env(safe-area-inset-left));
  background: #04060a;
  overflow: hidden;
  z-index: 8;
}
.gm-home .gm-diorama {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 0;
}
.gm-home .gm-diorama-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 66% center;
  display: block;
}
.gm-home .gm-diorama-vignette {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(90deg, rgba(4, 6, 10, 0.72) 0%, rgba(4, 6, 10, 0.25) 28%, transparent 55%, rgba(4, 6, 10, 0.18) 100%),
    linear-gradient(180deg, rgba(4, 6, 10, 0.22) 0%, transparent 25%, transparent 80%, rgba(4, 6, 10, 0.45) 100%);
}
.gm-home .gm-home-left {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: clamp(16px, 2.8vh, 30px);
  max-width: 440px;
  padding-top: max(1vh, 6px);
  padding-left: clamp(8px, 2.2vw, 34px);
  margin-top: auto;
  margin-bottom: auto;
  pointer-events: auto;
}
.gm-brand-lockup {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.gm-lockup-svg,
.gm-lockup-img {
  width: min(415px, 84vw);
  height: auto;
  display: block;
  filter: drop-shadow(0 6px 22px rgba(0, 0, 0, 0.9));
}
.gm-sr-logo {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  overflow: hidden !important;
  opacity: 0 !important;
  pointer-events: none !important;
}
.gm-home-nav {
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 1vh, 9px);
  width: min(334px, 82vw);
  padding-left: 16px;
}
.gm .gm-e.gm-hbtn {
  position: relative;
  width: 100%;
  min-height: clamp(36px, 5vh, 41px);
  padding: 0 20px;
  gap: 18px;
  justify-content: flex-start;
  border-radius: 1px;
  background: linear-gradient(90deg, rgba(12, 16, 24, 0.78), rgba(6, 9, 14, 0.62));
  border: 1px solid rgba(205, 212, 224, 0.24);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.48);
  color: #c6cedd;
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.34em;
  transition: border-color 140ms ease, background 140ms ease, box-shadow 140ms ease, color 140ms ease;
}
.gm-hicon {
  width: 17px;
  height: 17px;
  flex: none;
  color: #8f98aa;
  transition: color 140ms ease, filter 140ms ease;
}
.gm-hc {
  position: absolute;
  width: 5px;
  height: 5px;
  pointer-events: none;
  border-color: rgba(212, 220, 232, 0.45);
  border-style: solid;
  border-width: 0;
  transition: border-color 140ms ease;
}
.gm-hc.tl { top: 3px; left: 3px; border-top-width: 1px; border-left-width: 1px; }
.gm-hc.tr { top: 3px; right: 3px; border-top-width: 1px; border-right-width: 1px; }
.gm-hc.bl { bottom: 3px; left: 3px; border-bottom-width: 1px; border-left-width: 1px; }
.gm-hc.br { bottom: 3px; right: 3px; border-bottom-width: 1px; border-right-width: 1px; }
.gm .gm-e.gm-hbtn:hover,
.gm .gm-e.gm-hbtn.sel,
.gm .gm-e.gm-hbtn.pad-focus {
  border-color: #d96b27;
  background: linear-gradient(90deg, rgba(212, 88, 20, 0.36) 0%, rgba(145, 55, 13, 0.22) 66%, rgba(82, 30, 8, 0.14) 100%);
  box-shadow: 0 0 20px rgba(255, 112, 32, 0.26), inset 0 0 14px rgba(255, 120, 35, 0.16);
  color: #fff3e2;
}
.gm .gm-e.gm-hbtn:hover .gm-hicon,
.gm .gm-e.gm-hbtn.sel .gm-hicon,
.gm .gm-e.gm-hbtn.pad-focus .gm-hicon {
  color: #ff9c54;
  filter: drop-shadow(0 0 6px rgba(255, 138, 61, 0.65));
}
.gm .gm-e.gm-hbtn:hover .gm-hc,
.gm .gm-e.gm-hbtn.sel .gm-hc,
.gm .gm-e.gm-hbtn.pad-focus .gm-hc {
  border-color: #ffb875;
}
.gm-home-foot {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 18px;
  padding-top: 8px;
}
.gm-home-ver {
  font-size: 10.5px;
  letter-spacing: 0.22em;
  color: rgba(188, 198, 214, 0.56);
}
.gm-home-hint .gm-press {
  font-size: 10px;
  letter-spacing: 0.34em;
}
.gm-crest-img {
  width: 100%;
  height: auto;
  display: block;
  border-radius: 4px;
  border: 1px solid rgba(255, 138, 61, 0.26);
}

/* Home modals: Load Game, About, Exit */
.gm .gm-load-shell, .gm .gm-about-shell {
  width: min(1020px, calc(100% - 28px));
  max-height: calc(100% - 28px);
}
.gm .gm-exit-shell {
  width: min(480px, calc(100% - 28px));
}
.gm-load-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
  border-bottom: 1px solid rgba(207, 214, 230, 0.12);
  padding-bottom: 10px;
}
.gm-load-pane { display: none; }
.gm-load-pane.on { display: block; }
.gm-save-box {
  padding: 12px 14px;
  margin-bottom: 12px;
  border: 1px solid rgba(255, 138, 61, 0.35);
  background: rgba(255, 138, 61, 0.06);
  color: #f3e4cd;
  font-size: 11.5px;
  letter-spacing: 0.08em;
}
.gm-save-acts {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.gm-save-row2 {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
.gm-load-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.gm-store-crest {
  width: 100%;
  margin-bottom: 12px;
}
.gm-crest-svg {
  width: 100%;
  height: auto;
  display: block;
}
.gm-about-lore {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}
.gm-about-lead {
  color: #ffd39b;
  font-size: 12.5px;
  letter-spacing: 0.08em;
}
.gm-about-p {
  margin: 0;
  color: var(--ab-dim);
  font-size: 11.5px;
  line-height: 1.55;
}
.gm-exit-note {
  min-height: 18px;
  margin: 8px 0;
  color: var(--ab-ember);
  font-size: 10.5px;
}

/* Interactive House ASCII World Map */
.gm-wmap-modal {
  z-index: 60;
}
.gm-wmap-shell {
  width: min(1160px, calc(100vw - 26px));
  max-height: calc(100vh - 26px);
  overflow-y: auto;
  padding: 16px 20px;
}
.gm-wmap-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 12px;
}
.gm-wmap-title {
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.24em;
  color: #f3e4cd;
}
.gm-wmap-note {
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--ab-dim);
}
.gm-wmap-body {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(260px, 0.9fr);
  gap: 14px;
  align-items: start;
}
.gm-wmap-canvas {
  position: relative;
  width: 100%;
  aspect-ratio: 1000 / 590;
  border: 1px solid rgba(207, 214, 230, 0.16);
  background: #06090e;
  overflow: hidden;
  border-radius: 3px;
}
.gm-wmap-art {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.gm-wmap-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.gm-wmap-node { cursor: pointer; outline: none; }
.gm-wmap-node:hover .gm-wmap-label, .gm-wmap-node.sel .gm-wmap-label { fill: #ffffff; }
.gm-wmap-node.sel .gm-wmap-badge { fill: #ffd298; }
.gm-wmap-side {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  max-height: 74vh;
  overflow-y: auto;
  border: 1px solid rgba(207, 214, 230, 0.15);
  background: rgba(8, 11, 17, 0.92);
}
.gm-wmap-sbadges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.gm-wmap-tag {
  padding: 2px 7px;
  font-size: 9px;
  letter-spacing: 0.14em;
  border: 1px solid rgba(207, 214, 230, 0.2);
  color: var(--ab-dim);
}
.gm-wmap-tag.hub { border-color: rgba(255, 138, 61, 0.55); color: #ffb372; }
.gm-wmap-tag.cur { border-color: rgba(255, 196, 107, 0.65); color: #ffe0a8; }
.gm-wmap-tag.clr { border-color: rgba(130, 224, 150, 0.55); color: #95efb0; }
.gm-wmap-sname {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: #f4e8d4;
}
.gm-wmap-skeeper {
  font-size: 11px;
  color: #ffb87a;
}
.gm-wmap-sascii {
  margin: 2px 0;
  padding: 6px 8px;
  background: rgba(0, 0, 0, 0.45);
  border-left: 2px solid var(--ab-ember);
  color: #cfd6e6;
  font-size: 11px;
  white-space: pre-wrap;
}
.gm-wmap-sdesign {
  font-size: 11px;
  line-height: 1.5;
  color: var(--ab-dim);
}
.gm-wmap-srec {
  font-size: 10.5px;
  color: #b7c2d6;
  padding-top: 4px;
  border-top: 1px solid rgba(207, 214, 230, 0.1);
}
.gm-wmap-sacts {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 4px;
}
.gm-wmap-btn {
  width: 100%;
  min-height: 36px;
  padding: 7px 12px;
  font-size: 10.5px;
  letter-spacing: 0.16em;
  text-align: left;
  cursor: pointer;
}
.gm-wmap-legend {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid rgba(207, 214, 230, 0.1);
  font-size: 9.5px;
  line-height: 1.6;
  color: var(--ab-faint);
}

/* Testing Grounds Story NPC Dialogue Modal */
.gm-npc-dlg {
  z-index: 62;
}
.gm-npc-shell {
  width: min(640px, calc(100vw - 26px));
  max-height: calc(100vh - 28px);
  overflow-y: auto;
  padding: 18px 20px;
}
.gm-npc-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  border-bottom: 1px solid rgba(255, 138, 61, 0.25);
  padding-bottom: 10px;
  margin-bottom: 12px;
}
.gm-npc-title {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.2em;
  color: #f4e6cf;
}
.gm-npc-role {
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--ab-ember);
  margin-top: 3px;
}
.gm-npc-quote {
  font-size: 12px;
  line-height: 1.6;
  color: #dce2ee;
  padding: 10px 12px;
  background: rgba(255, 138, 61, 0.06);
  border-left: 2px solid var(--ab-ember);
  margin-bottom: 12px;
}
.gm-npc-lore {
  font-size: 11px;
  line-height: 1.55;
  color: var(--ab-dim);
  margin-bottom: 14px;
}
.gm-npc-acts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.gm-npc-msg {
  min-height: 18px;
  margin-top: 10px;
  font-size: 10.5px;
  color: #95efb0;
}

/* Platform Startup Selector (PC, Controller, Mobile) */
.gm-home-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; justify-content: flex-start; }
.gm-home-device {
  width: auto !important;
  min-height: 0 !important;
  margin: 0 !important;
  display: inline-flex;
  pointer-events: auto;
  background: rgba(12, 16, 24, 0.84);
  border: 1px solid rgba(255, 138, 61, 0.35);
  color: #f4d3a1;
  font-family: inherit;
  font-size: 9.5px;
  letter-spacing: 0.14em;
  padding: 5px 12px;
  cursor: pointer;
}
.gm-home-device:hover { border-color: var(--ab-ember); color: #fff; }
.gm-device-prompt { z-index: 70; }
.gm-dev-shell { width: min(840px, calc(100vw - 24px)); padding: 20px 22px; }
.gm-dev-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.gm-dev-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 6px;
  padding: 14px;
  background: linear-gradient(180deg, rgba(16, 22, 34, 0.92), rgba(8, 11, 18, 0.95));
  border: 1px solid rgba(207, 214, 230, 0.25);
  color: #dfe6f4;
  cursor: pointer;
}
.gm-dev-card:hover, .gm-dev-card.active {
  border-color: var(--ab-ember);
  background: linear-gradient(180deg, rgba(58, 28, 14, 0.85), rgba(14, 16, 24, 0.95));
}
.gm-dev-k { font-size: 9px; letter-spacing: 0.18em; color: var(--ab-ember); font-weight: 700; }
.gm-dev-t { font-size: 13px; letter-spacing: 0.12em; color: #fff; font-weight: 700; }
.gm-dev-d { font-size: 10.5px; line-height: 1.45; color: #9ea9bf; }
@media (max-width: 720px) {
  .gm-dev-grid { grid-template-columns: minmax(0, 1fr); }
}

@media (max-width: 820px) {
  .gm-wmap-body { grid-template-columns: minmax(0, 1fr); }
  .ab-title.gm.gm-home { padding: 18px 18px 14px; }
}

/* Mobile landscape (~390px tall): compact brand lockup + 2-col nav so all 7 actions & footer fit cleanly */
@media (max-height: 500px) {
  .ab-title.gm.gm-home {
    padding: max(10px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(18px, env(safe-area-inset-left));
  }
  .gm-home .gm-home-left {
    gap: 10px;
    max-width: min(460px, 64vw);
    padding-top: 0;
    padding-left: 4px;
  }
  .gm-lockup-svg,
  .gm-lockup-img {
    width: min(230px, 34vw);
  }
  .gm-home-nav {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px 8px;
    width: min(430px, 58vw);
    padding-left: 0;
  }
  .gm .gm-e.gm-hbtn {
    min-height: 30px;
    padding: 0 12px;
    gap: 10px;
    font-size: 11px;
    letter-spacing: 0.2em;
  }
  .gm .gm-e.gm-hbtn:first-child {
    grid-column: span 2;
  }
  .gm-hicon {
    width: 14px;
    height: 14px;
  }
  .gm-home-foot {
    padding-top: 4px;
    gap: 4px 12px;
  }
  .gm-home-ver {
    font-size: 9px;
  }
  .gm-home-device {
    padding: 3px 8px;
    font-size: 9px;
  }
}
`;

export function injectTitleMenuStyle() {
  if (typeof document === 'undefined' || document.getElementById?.('gm-style')) return;
  const style = document.createElement('style');
  style.id = 'gm-style';
  style.textContent = CSS;
  document.head?.appendChild(style);
}
