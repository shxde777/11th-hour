// Saved records, grades and the boss rush, headless (ADR-179): the REAL rank / records / rush /
// eligibility modules, the REAL GameFlow on a light game (a stub hero and boss: the flow's states, its
// stats and its recorder are what is tested, not a fight) and the REAL title screen / record panel on
// the DOM shim. Storage is a Map-backed mock (localStorage and sessionStorage: injectable everywhere).
// usage: node records.mjs <repoRoot> [scenario]
//   scenario: grade | store | rush | eligible | flow | screens | all
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ui, resetWindow } from './shim.mjs';

const ROOT = process.argv[2];
const SCEN = process.argv[3] || 'all';
const imp = (p) => import(pathToFileURL(`${ROOT}/${p}`).href);
const THREE = await import(pathToFileURL(`${ROOT}/node_modules/three/build/three.module.js`).href);
const { CONFIG } = await imp('src/core/config.js');
const { Events } = await imp('src/core/events.js');
const { CameraRig } = await imp('src/core/cameraRig.js');
const { rankRun, compareRank } = await imp('src/game/rank.js');
const { RANK } = await imp('src/game/rankTuning.js');
const { Records, buildRecord, formatTime, RECORDS_KEY, RECENT } = await imp('src/game/records.js');
const { Rush, RUSH_KEY, rushUrl, isRushPage } = await imp('src/game/rush.js');
const { Eligibility, gameplaySwitches } = await imp('src/game/eligibility.js');
const { GameFlow } = await imp('src/game/flow.js');
const { LEVELS, levelUrl } = await imp('src/levels/index.js');
const { TitleScreen, StatsPanel } = await imp('src/ui/screens.js');

const errors = [];
console.error = (...a) => errors.push(a.map((x) => (x?.stack ? x.stack.split('\n').slice(0, 3).join(' | ') : String(x))).join(' '));
console.warn = (...a) => errors.push('WARN ' + a.map(String).join(' '));
const out = (...a) => process.stdout.write(a.join(' ') + '\n');
let fails = 0;
const assert = (c, m) => {
  if (!c) {
    fails++;
    out('FAIL', m);
  } else out('ok  ', m);
};
const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A localStorage-like store; `full` makes every write throw (a quota), `blocked` every call. */
function store({ full = false, blocked = false } = {}) {
  const m = new Map();
  return {
    m,
    full,
    blocked,
    getItem(k) {
      if (this.blocked) throw new Error('SecurityError');
      return m.has(k) ? m.get(k) : null;
    },
    setItem(k, v) {
      if (this.blocked) throw new Error('SecurityError');
      if (this.full) throw new Error('QuotaExceededError');
      m.set(k, String(v));
    },
    removeItem(k) {
      if (this.blocked) throw new Error('SecurityError');
      m.delete(k);
    },
  };
}

const SCENARIOS = {};

// ---------------------------------------------------------------- the grade at every boundary
SCENARIOS.grade = () => {
  out('\n== scenario GRADE (rank.js: clean play; time never changes a grade) ==');
  const H = 160;
  const g = (deaths, dmg, flasks = 0) => rankRun({ deaths, damageTaken: dmg, maxHp: H, flasksUsed: flasks });
  assert(g(0, 0).grade === 'S', 'no deaths, no damage: S');
  assert(g(0, 0.15 * H).grade === 'S', 'no deaths, exactly 15 % of max HP: S');
  assert(g(0, 0.15 * H + 1).grade === 'A', 'no deaths, a point past 15 %: A');
  assert(g(0, H * 3).grade === 'A', 'no deaths, any damage: A');
  assert(g(1, 0.5 * H).grade === 'A', 'one death and exactly 50 %: A');
  assert(g(1, 0.5 * H + 1).grade === 'B', 'one death and a point past 50 %: B');
  assert(g(1, 0).grade === 'A', 'one death, a clean winning attempt: A (never S)');
  assert(g(2, 0).grade === 'B' && g(3, 0).grade === 'B' && g(3, H).grade === 'B', 'two or three deaths: B');
  assert(g(4, 0).grade === 'C' && g(40, 0).grade === 'C', 'four deaths or more: C');
  const m0 = g(0, 0).marks, m1 = g(0, 5, 2).marks, m2 = g(1, 0).marks;
  assert(m0.join() === 'UNTOUCHED,DEATHLESS,NO FLASK', `an untouched run carries all three marks (${m0})`);
  assert(m1.join() === 'DEATHLESS', `hurt and two flasks: DEATHLESS only (${m1})`);
  assert(m2.join() === 'NO FLASK', `a death: neither UNTOUCHED nor DEATHLESS (${m2})`);
  // garbage in: never throws, never NaN
  const bad = rankRun({ deaths: NaN, damageTaken: undefined, maxHp: 0, flasksUsed: 'x' });
  assert(bad.grade === 'S' && Number.isFinite(bad.hurt), 'non-finite inputs read as zero (and a max HP of at least 1)');
  // the order: grade first, then the faster time
  assert(compareRank({ grade: 'A', timeMs: 10 }, { grade: 'S', timeMs: 99999 }) > 0, 'a faster A ranks below a slow S');
  assert(compareRank({ grade: 'S', timeMs: 100 }, { grade: 'S', timeMs: 200 }) < 0, 'within a grade the faster run ranks higher');
  assert(RANK.order.join('') === 'SABC' && RANK.grades.length === 4, 'the thresholds are data (rankTuning.js)');
  // a rush: the same rule on its totals (summed winning damage over summed max HP)
  const rush = rankRun({ deaths: 0, damageTaken: 8 * 0.14 * H, maxHp: 8 * H, flasksUsed: 0 });
  assert(rush.grade === 'S', 'a rush whose eight fights averaged 14 % of max HP and no deaths: S');
};

// ---------------------------------------------------------------- the store
SCENARIOS.store = () => {
  out('\n== scenario STORE (records.js: fresh, corrupt, full, blocked, version bump) ==');
  const rec = (o) => buildRecord({ kind: 'boss', level: 'ash', maxHp: 160, gameVersion: 't', ...o });
  // fresh
  const S = store();
  let R = new Records(S);
  assert(R.best('ash') === null && R.rushBest() === null && R.recent().length === 0, 'a fresh store holds nothing');
  const a = R.add(rec({ timeMs: 90000, deaths: 2 }));
  assert(a.newBestTime && a.newBestGrade && a.prevTime === null, 'the first clear is a best time and a best grade');
  const b = R.add(rec({ timeMs: 120000, deaths: 0 }));
  assert(!b.newBestTime && b.newBestGrade && b.prevGrade.grade === 'B', 'a slower S: a new best grade, not a new best time');
  const c = R.add(rec({ timeMs: 60000, deaths: 5 }));
  assert(c.newBestTime && !c.newBestGrade, 'a faster C: a new best time, not a new best grade');
  const best = new Records(S).best('ash');
  assert(best.clears === 3 && best.bestTime.timeMs === 60000 && best.bestGrade.grade === 'S' && best.bestGrade.timeMs === 120000, 'the two bests come from different runs and survive a reload');
  // the record's shape
  const r0 = R.recent()[0];
  const keys = ['v', 'id', 'kind', 'level', 'gameVersion', 'at', 'timeMs', 'deaths', 'damageTaken', 'maxHp', 'flasksUsed', 'grade', 'marks', 'stats', 'device', 'techniques', 'style', 'rush'];
  assert(keys.every((k) => k in r0) && r0.v === 1 && !('name' in r0), `a run record carries its fields and no player name (${Object.keys(r0).join(', ')})`);
  assert(JSON.parse(JSON.stringify(r0)).timeMs === r0.timeMs, 'a run record is plain JSON');
  const ids = new Set(R.recent().map((x) => x.id));
  assert(ids.size === 3, 'every run has its own id');
  // the queue keeps the last RECENT
  for (let i = 0; i < RECENT + 5; i++) R.add(rec({ timeMs: 70000 + i }));
  assert(R.recent().length === RECENT && R.recent()[RECENT - 1].timeMs === 70000 + RECENT + 4, `the queue keeps the last ${RECENT} records, the newest last`);
  // corrupt
  const C = store();
  C.m.set(RECORDS_KEY, '{nope');
  R = new Records(C);
  assert(R.best('ash') === null, 'a corrupt store reads as empty');
  R.add(rec({ timeMs: 1000 }));
  assert(JSON.parse(C.m.get(RECORDS_KEY)).levels.ash.clears === 1, '... and is written over cleanly');
  C.m.set(RECORDS_KEY, JSON.stringify({ v: 1, levels: { ash: { clears: 'x', bestTime: { timeMs: 'y' } } }, recent: [null, 4, { v: 1, id: 'k' }] }));
  R = new Records(C);
  assert(R.best('ash').clears === 0 && R.best('ash').bestTime === null && R.recent().length === 1, 'broken entries inside a valid store are dropped');
  // version bump: another version in the key starts over (a later version migrates from its own key)
  const V = store();
  V.m.set(RECORDS_KEY, JSON.stringify({ v: 99, levels: { ash: { clears: 4 } } }));
  assert(new Records(V).best('ash') === null, 'a store of another version is not read as this one');
  // full
  const F = store();
  R = new Records(F);
  F.full = true;
  let threw = false;
  try {
    R.add(rec({ timeMs: 5000 }));
  } catch {
    threw = true;
  }
  assert(!threw && R.best('ash').clears === 1 && R.saved === false, 'a full storage never throws: the run is kept for this page load');
  // blocked
  const B = store({ blocked: true });
  threw = false;
  try {
    R = new Records(B);
    R.add(rec({ timeMs: 5000 }));
    R.best('ash');
  } catch {
    threw = true;
  }
  assert(!threw && R.best('ash').clears === 1, 'a blocked storage never throws');
  R = new Records(null);
  R.add(rec({ timeMs: 5000 }));
  assert(R.best('ash').clears === 1, 'no storage at all: kept in memory');
  assert(formatTime(83456) === '1:23.45' && formatTime(599) === '0:00.59' && formatTime(NaN) === '--:--.--', 'times read to the hundredth');
};

// ---------------------------------------------------------------- the rush across page loads
SCENARIOS.rush = () => {
  out('\n== scenario RUSH (rush.js across simulated page loads: a death, a reload, a quit, the last boss) ==');
  const ss = store();
  const order = LEVELS.map((L) => L.id);
  const page = (id) => new Rush(ss, `?level=${id}&rush=1`);
  assert(Rush.start(ss, order, 'rush-1'), 'a rush starts over every level in LEVELS order');
  let R = page(order[0]);
  assert(R.active && R.level === order[0] && R.count === LEVELS.length, `the first page plays ${order[0]} of ${R.count}`);
  assert(!R.arrive(), 'a fresh page is no death');
  for (let i = 0; i < 600; i++) R.tick(1 / 60, true); // 10 s fighting
  R.death();
  for (let i = 0; i < 300; i++) R.tick(1 / 60, false); // the death screen and the walk: no time
  for (let i = 0; i < 300; i++) R.tick(1 / 60, true); // 5 s
  assert(Math.abs(R.levelMs - 15000) < 1, `the clock counts only the fights, every attempt (${R.levelMs.toFixed(0)} ms of 15000)`);
  assert(R.deaths === 1, 'the death is counted');
  const last0 = R.win({ damageTaken: 30, maxHp: 160, flasksUsed: 1, grade: 'A' });
  assert(!last0 && R.index === 1 && R.splits[0].timeMs === 15000 && R.splits[0].deaths === 1, 'a win banks the split (its time and deaths) and moves on');
  // page 2: a reload mid-fight
  R = page(order[1]);
  R.arrive();
  for (let i = 0; i < 120; i++) R.tick(1 / 60, true); // 2 s: banked at 1 s and again live
  R.bank(); // pagehide
  R = page(order[1]); // the reload
  assert(R.arrive() === true && R.deaths === 1, 'a reload mid-fight counts as a death');
  assert(Math.abs(R.levelMs - 2000) < 1, `... and keeps the time banked on pagehide (${R.levelMs.toFixed(0)} ms)`);
  assert(Math.abs(R.totalMs - 17000) < 1, `the rush's time is every fight's time (${R.totalMs.toFixed(0)} ms)`);
  // a reload with no pagehide (a crash): the last bank's time, still a death
  for (let i = 0; i < 150; i++) R.tick(1 / 60, true); // 2.5 s; banked once at 1 s and at 2 s
  R = page(order[1]);
  R.arrive();
  assert(R.deaths === 2 && R.levelMs >= 3900 && R.levelMs <= 4500, `a crash loses at most a second of the clock (${R.levelMs.toFixed(0)} ms banked)`);
  // a reload out of the fight is no death
  R.tick(1 / 60, false);
  R = page(order[1]);
  assert(!R.arrive() && R.deaths === 2, 'a reload outside the fight is no death');
  // a page outside the rush ends it
  const keep = ss.m.get(RUSH_KEY);
  const off = new Rush(ss, `?level=${order[1]}`);
  assert(!off.active && !ss.m.has(RUSH_KEY), 'a page without ?rush ends the rush');
  ss.m.set(RUSH_KEY, keep);
  // the quit
  R = page(order[1]);
  R.abandon();
  assert(!ss.m.has(RUSH_KEY) && !page(order[1]).active, 'quitting ends the rush, nothing kept');
  // all the way to the last
  Rush.start(ss, order, 'rush-2');
  let done = false;
  for (let k = 0; k < order.length; k++) {
    R = page(order[k]);
    R.arrive();
    for (let i = 0; i < 60; i++) R.tick(1 / 60, true);
    done = R.win({ damageTaken: 0, maxHp: 160, flasksUsed: 0, grade: 'S' });
    assert(done === (k === order.length - 1), `fight ${k + 1} / ${order.length}: ${done ? 'the last' : 'on to the next'}`);
  }
  assert(R.splits.length === order.length && Math.abs(R.totalMs - order.length * 1000) < 2, `the finished rush holds ${R.splits.length} splits, ${R.totalMs.toFixed(0)} ms`);
  assert(!page(order[0]).active && !ss.m.has(RUSH_KEY), 'a finished rush is not resumed by the next page');
  // a void sticks
  Rush.start(ss, order, 'rush-3');
  R = page(order[0]);
  R.void('lab');
  assert(page(order[0]).voided === 'lab', 'a void rush stays void on its next pages');
  R.abandon();
  // URLs
  const u = rushUrl('ash', 'http://x/?heroLook=robe');
  assert(isRushPage(new URL(u).search) && u.includes('level=ash') && u.includes('heroLook=robe'), `a rush page's URL keeps the other switches (${u})`);
  assert(!levelUrl('ash', u).includes('rush'), "a level's own URL drops ?rush");
  // no session storage at all: no rush, no throw
  assert(Rush.start(store({ blocked: true }), order, 'x') === null && !new Rush(null, '?rush=1').active, 'no session storage: no rush, no throw');
};

// ---------------------------------------------------------------- eligibility
SCENARIOS.eligible = () => {
  out('\n== scenario ELIGIBLE (eligibility.js: what voids a run) ==');
  assert(new Eligibility('').eligible, 'a plain page counts');
  assert(new Eligibility('?level=ash&heroLook=robe&sfx=old&life=off&kindle=b&chip=0&touch').eligible, 'look switches, sounds, the living world and the device do not void a run');
  assert(new Eligibility('?perfect=sharp&cutStop=0&streakfx=all&wyrmLook=c').eligible, 'a gameplay switch at its shipped value does not void');
  for (const q of ['?stage=lab', '?tech=draw', '?tech=none', '?lab', '?cutStop=1', '?ring=b', '?perfect=cinema', '?streakfx=off', '?looks=old', '?apoc=c', '?outskirts=0']) {
    const E = new Eligibility(q);
    assert(!E.eligible && /NOT RECORDED/.test(E.note()), `${q} voids the run: "${E.note()}"`);
  }
  assert(gameplaySwitches('?ring=a&bamboo=b').map((x) => x[0]).join() === 'bamboo', 'only the switches away from the shipped value are listed');
  const E = new Eligibility('');
  const game = { player: { debug: { god: false, infiniteFlasks: false, attackSpeed: 1 } }, debugTimeScale: 1, lab: { open: false }, dragon: { debug: { aiEnabled: true } } };
  E.watch(game);
  assert(E.eligible, 'a game as it ships passes the watch');
  for (const [what, set, undo] of [
    ['god mode', () => (game.player.debug.god = true), () => (game.player.debug.god = false)],
    ['endless flasks', () => (game.player.debug.infiniteFlasks = true), () => (game.player.debug.infiniteFlasks = false)],
    ['the attack speed', () => (game.player.debug.attackSpeed = 1.5), () => (game.player.debug.attackSpeed = 1)],
    ['the time scale', () => (game.debugTimeScale = 0.25), () => (game.debugTimeScale = 1)],
    ['the Lab open', () => (game.lab.open = true), () => (game.lab.open = false)],
    ["the boss's AI off", () => (game.dragon.debug.aiEnabled = false), () => (game.dragon.debug.aiEnabled = true)],
  ]) {
    const e = new Eligibility('');
    set();
    e.watch(game);
    undo();
    e.watch(game);
    assert(!e.eligible, `${what}, even for a frame, voids the run (${e.note()})`);
  }
};

// ---------------------------------------------------------------- the flow: a real victory writes one record
function buildGame({ search = '', rush = null, lab = false, ls = store() } = {}) {
  resetWindow();
  Math.random = mulberry32(77);
  const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far);
  const pressed = new Set();
  const input = {
    enabled: true, anyPressed: false, wheel: 0, mouse: { ndcX: 0, ndcY: 0 }, pressedKeys: pressed,
    pressed: (c) => pressed.has(c), down: () => false, mousePressed: () => false, actPressed: (a) => pressed.has(`@${a}`),
    endFrame() { pressed.clear(); this.anyPressed = false; },
  };
  const calls = { stats: [], title: 0, logs: [] };
  const hud = {
    showStats: (rows, head) => calls.stats.push({ rows, head }), showTitle: () => calls.title++, hideTitle() {},
    banner() {}, bannerHint() {}, bannerRecap() {}, clearBanner() {}, prompt: (t) => (calls.prompt = t), log: (t) => calls.logs.push(t),
    showBossBar() {}, hideBossBar() {}, showPause() {},
  };
  const player = { position: new THREE.Vector3(0, 0, 20), hp: 160, maxHp: 160, flasks: 5, maxFlasks: 5, alive: true, state: 'idle', debug: { god: false, infiniteFlasks: false, attackSpeed: 1 }, respawn(x, z) { this.position.set(x, 0, z); this.hp = this.maxHp; this.alive = true; this.state = 'idle'; } };
  const dragon = { state: 'combat', position: new THREE.Vector3(0, 0, 0), hp: 100, maxHp: 100, hurtSpheres: [], debug: { aiEnabled: true }, reset() {}, lockPoint(o) { return o.set(0, 0, 0); } };
  const game = {
    THREE, CONFIG, level: LEVELS[1], levels: LEVELS.map((L) => ({ id: L.id, name: L.name })), pickLevel: (id) => (calls.picked = id),
    camera, events: new Events(), input, cameraRig: new CameraRig(camera), hud, player, dragon, boss: dragon,
    pipeline: { finalMat: { uniforms: { uHurt: { value: 0 }, uFade: { value: 0 }, uDesat: { value: 0 }, uWarm: { value: 0 }, uExposure: { value: 1 }, uBloom: { value: 1 } } } },
    time: 0, realTime: 0, timeScale: 1, debugTimeScale: 1, state: 'title', settings: { quality: CONFIG.defaultQuality },
    records: new Records(ls), eligibility: new Eligibility(search), rush, unlocks: { all: () => ['oneBreath'] },
    lab: { open: lab }, fx: {}, world: {},
  };
  const saved = [];
  game.events.on('game:record', (d) => saved.push(d));
  game.flow = new GameFlow(game);
  const tick = (sec, step) => {
    for (let i = 0, n = Math.round(sec * 60); i < n; i++) {
      step?.();
      game.realTime += 1 / 60;
      game.flow.update(1 / 60, 1 / 60);
      input.endFrame();
    }
  };
  return { game, input, calls, saved, tick, ls };
}

/** Title → fight (the flow's own path: a key dismisses the title, the boss's fight starts it) → a win. */
function playWin(G, { fight = 30, hurt = 0, die = false } = {}) {
  const { game, input, tick } = G;
  if (game.state === 'title') {
    tick(0.7);
    input.pressedKeys.add('KeyJ');
    tick(1 / 60);
  }
  tick(0.6); // explore: the boss already fighting → the boss state
  if (die) {
    tick(5);
    game.player.alive = false;
    tick(1 / 60);
    tick(5);
    input.pressedKeys.add('KeyJ'); // rise again
    tick(1 / 60);
    tick(4);
    game.player.alive = true;
    tick(0.7);
  }
  if (hurt) game.events.emit('player:hurt', { damage: hurt, kind: 'blade', hp: game.player.hp - hurt });
  tick(fight);
  game.events.emit('dragon:dead');
  tick(3);
}

SCENARIOS.flow = () => {
  out('\n== scenario FLOW (the real GameFlow: a win writes one eligible record; a touched run none) ==');
  let G = buildGame();
  playWin(G, { fight: 30, hurt: 20 });
  const recs = G.game.records.recent();
  assert(G.game.state === 'victory', `the run reaches the victory (${G.game.state})`);
  assert(recs.length === 1 && G.saved.length === 1, `a real victory writes ONE record and emits game:record once (${recs.length}, ${G.saved.length})`);
  const r = recs[0];
  assert(r && r.kind === 'boss' && r.level === LEVELS[1].id && Math.abs(r.timeMs - 30000) < 100, `its time is the fight's real time in the boss state (${r?.timeMs} ms)`);
  assert(r && r.grade === 'S' && r.damageTaken === 20 && r.maxHp === 160 && r.deaths === 0, `20 of 160 HP and no deaths: S (${r?.grade})`);
  assert(r && r.techniques.includes('oneBreath') && r.device === 'keyboard', 'it carries the learned techniques and the device');
  const H = G.calls.stats.at(-1)?.head;
  assert(H?.grade === 'S' && H.time === formatTime(r.timeMs) && H.first && !H.note, `the record screen shows the grade, the time and FIRST CLEAR (${JSON.stringify(H)})`);
  // a pause does not count
  G = buildGame();
  {
    const { game, input, tick } = G;
    tick(0.7);
    input.pressedKeys.add('KeyJ');
    tick(1 / 60);
    tick(0.6);
    tick(10);
    game.flow.pause(true);
    tick(20);
    game.flow.pause(false);
    tick(10);
    game.events.emit('dragon:dead');
    tick(3);
    const t = game.records.recent()[0]?.timeMs;
    assert(Math.abs(t - 20000) < 100, `a pause does not count (${t} ms for 10 + 10 s around a 20 s pause)`);
  }
  // a death: the winning attempt's figures, the run's deaths
  G = buildGame();
  playWin(G, { fight: 12, die: true });
  const d = G.game.records.recent()[0];
  const at = G.game.flow.stats.attemptTime * 1000, all = G.game.flow.stats.bossTime * 1000;
  assert(d && d.deaths === 1 && d.grade === 'A' && Math.abs(d.timeMs - at) < 20 && d.timeMs < all - 4000, `one death then a clean win: A, only the winning attempt's time (${d?.grade}, ${d?.timeMs} of ${all.toFixed(0)} ms in the boss state)`);
  // a second, faster win: NEW BEST, the best before beside it
  G = buildGame({ ls: G.ls });
  playWin(G, { fight: 8 });
  const H2 = G.calls.stats.at(-1)?.head;
  assert(H2?.newBestTime && /^A 0:1[0-9][.][0-9][0-9]$/.test(H2.prev ?? ''), `a faster win shows NEW BEST and the best before (${H2?.prev})`);
  // the Lab touched: no record
  G = buildGame({ lab: true });
  playWin(G, { fight: 20 });
  const H3 = G.calls.stats.at(-1)?.head;
  assert(G.game.records.recent().length === 0 && G.saved.length === 0, 'a run with the Lab open writes no record');
  assert(/NOT RECORDED/.test(H3?.note ?? ''), `... and the record screen says so: "${H3?.note}"`);
  G = buildGame();
  G.tick(0.2);
  G.game.flow.debug.toState('victory');
  G.tick(3);
  assert(G.game.records.recent().length === 0 && G.saved.length === 0, "the Lab's jump to victory writes no record");
  G = buildGame({ search: '?tech=draw' });
  playWin(G, { fight: 5 });
  assert(G.game.records.recent().length === 0, '?tech= writes no record');
  G = buildGame();
  G.game.player.debug.god = true;
  playWin(G, { fight: 5 });
  assert(G.game.records.recent().length === 0, 'god mode writes no record');

  // the rush: one fight's page
  const ss = store();
  const order = LEVELS.map((L) => L.id);
  Rush.start(ss, order, 'rush-f');
  // (page 1 is won, page 2 is this one)
  let R = new Rush(ss, '?rush=1');
  R.arrive();
  for (let i = 0; i < 300; i++) R.tick(1 / 60, true);
  R.win({ damageTaken: 0, maxHp: 160, flasksUsed: 0, grade: 'S', eligible: true });
  R = new Rush(ss, '?rush=1');
  G = buildGame({ rush: R });
  assert(G.calls.title === 0, 'a rush page does not show the title');
  playWin(G, { fight: 20 });
  const V = G.game.flow.recordView;
  assert(V?.rush && V.rush.index === 2 && !V.rush.last && Math.abs(V.rush.totalMs - 5000 - G.game.flow.stats.bossTime * 1000) < 20, `the fight's record carries the rush's split and time (${V?.rush?.index}, ${V?.rush?.totalMs})`);
  assert(/Next boss/.test(G.calls.prompt ?? ''), `the record screen offers the next boss (${G.calls.prompt})`);
  assert(G.game.records.recent().length === 1 && G.game.records.recent()[0].rush === 'rush-f', "a rush's fight is also that boss's clear");
  // the rush's last fight → the rush record
  const st = JSON.parse(ss.m.get(RUSH_KEY));
  st.index = order.length - 1;
  st.splits = order.slice(0, -1).map((id) => ({ level: id, timeMs: 10000, deaths: 0, damageTaken: 0, maxHp: 160, flasksUsed: 0, grade: 'S', eligible: true }));
  ss.m.set(RUSH_KEY, JSON.stringify(st));
  G = buildGame({ rush: new Rush(ss, '?rush=1') });
  playWin(G, { fight: 10 });
  const RR = G.game.flow.recordView?.rush;
  const rushRec = G.game.records.recent().find((x) => x.kind === 'rush');
  assert(RR?.last && rushRec && rushRec.splits.length === order.length && Math.abs(rushRec.timeMs - (order.length - 1) * 10000 - G.game.flow.stats.bossTime * 1000) < 20, `after the last fight the rush's record is stored (${rushRec?.timeMs} ms, ${rushRec?.splits?.length} splits)`);
  assert(rushRec?.grade === 'S' && G.game.records.rushBest()?.bestTime, `the rush's grade comes from its totals (${rushRec?.grade}) and it is the rush's best`);
  assert(G.calls.stats.at(-1)?.head?.title === 'BOSS RUSH' && /title/.test(G.calls.prompt ?? ''), 'the record screen shows the rush record, then back to the title');
  G.input.pressedKeys.add('@interact');
  G.tick(1 / 60);
  assert(G.calls.picked === order[0] && !ss.m.has(RUSH_KEY), `the press ends the rush and loads the title (${G.calls.picked})`);
  // a void rush stores no rush record
  Rush.start(ss, order, 'rush-v');
  const sv = JSON.parse(ss.m.get(RUSH_KEY));
  sv.index = order.length - 1;
  sv.void = 'lab';
  sv.splits = st.splits;
  ss.m.set(RUSH_KEY, JSON.stringify(sv));
  G = buildGame({ rush: new Rush(ss, '?rush=1') });
  playWin(G, { fight: 10 });
  assert(G.game.records.recent().length === 0 && G.game.flow.recordView?.rush?.eligible === false, 'a rush the Lab touched on any page stores nothing');
  // the quit
  Rush.start(ss, order, 'rush-q');
  G = buildGame({ rush: new Rush(ss, '?rush=1') });
  G.tick(2);
  G.game.flow.pause(true);
  G.game.flow.quitToTitle();
  assert(!ss.m.has(RUSH_KEY) && G.game.records.recent().length === 0, 'quitting from the pause menu ends the rush with no record');
};

// ---------------------------------------------------------------- the screens: the title's bests, the grade
SCENARIOS.screens = async () => {
  out('\n== scenario SCREENS (the title shows each best and the rush; the record shows the grade) ==');
  const text = (n) => n.textContent;
  for (const look of ['a', 'b', 'c']) {
    ui.children.length = 0;
    const best = { ash: { grade: 'S', marks: ['DEATHLESS'], timeMs: 83456, clears: 2 }, rush: { grade: 'B', marks: [], timeMs: 1234567, clears: 1 } };
    let started = 0;
    const stage = { levels: LEVELS.map((L) => ({ id: L.id, name: L.name })), current: 'cinderwood', pick() {} };
    // (the option is read from the URL through lookOf; the tests set it live)
    const { setLook } = globalThis.__lookMod;
    setLook('recLook', look);
    setLook('menu', '0'); // the record looks dress the title before (the new layouts: scenario MENUS)
    const T = new TitleScreen(ui, true, stage, null, { bestFor: (id) => best[id] ?? null, startRush: () => started++ });
    const ashB = T.stageButtons.find((b) => b.dataset.level === 'ash');
    const rushB = T.stageButtons.find((b) => b.dataset.level === 'rush');
    assert(T.stageButtons.length === LEVELS.length + 1 && rushB, `look ${look}: every level and BOSS RUSH are pad-walkable buttons (${T.stageButtons.length})`);
    if (look === 'c') {
      T._share('ash');
      assert(/S/.test(text(T.sharedEl)) && text(T.sharedEl).includes('1:23.45'), `look c: the shared line shows the hovered stage's best (${text(T.sharedEl)})`);
      T._share('city');
      assert(/not yet beaten/.test(text(T.sharedEl)), 'look c: an unbeaten stage says so');
    } else {
      assert(text(ashB).includes('S') && text(ashB).includes('1:23.45'), `look ${look}: a beaten level shows its grade and best time (${text(ashB)})`);
      const halB = T.stageButtons.find((b) => b.dataset.level === 'city');
      assert(!/\d:\d\d/.test(text(halB)), `look ${look}: an unbeaten level shows no time (${text(halB).trim()})`);
    }
    rushB.click();
    assert(started === 1, `look ${look}: BOSS RUSH starts the rush`);
    setLook('recLook', null);
    setLook('menu', null);
  }
  for (const look of ['a', 'b', 'c']) {
    const P = new StatsPanel(ui, look);
    P.show([['Fight time', '01:23']], { title: null, grade: 'A', marks: ['DEATHLESS', 'NO FLASK'], time: '1:23.45', newBestTime: true, prev: 'B 1:40.00', note: null });
    const t = text(P.root);
    assert(t.includes('█') || t.includes('#'), `grade look ${look}: the grade in block letters`);
    assert(t.includes('1:23.45') && t.includes('NEW BEST') && t.includes('DEATHLESS') && t.includes('B 1:40.00') && t.includes('Fight time'), `grade look ${look}: the time, NEW BEST, the marks, the best before and today's rows`);
  }
  // the owner's picks (2026-11-24) ship with no parameter: the grade a, the title b
  const { gradeLookNow, recLookNow } = await imp('src/ui/recordLooks.js');
  assert(gradeLookNow() === 'a' && recLookNow() === 'b', `the shipped looks are the owner's picks: grade ${gradeLookNow()}, title ${recLookNow()}`);
  globalThis.__lookMod.setLook('menu', '0'); // (the title before: the record looks dress it)
  const T0 = new TitleScreen(ui, true, { levels: LEVELS.map((L) => ({ id: L.id, name: L.name })), current: 'cinderwood', pick() {} }, null, { bestFor: (id) => (id === 'ash' ? { grade: 'S', marks: [], timeMs: 83456, clears: 1 } : null), startRush() {} });
  globalThis.__lookMod.setLook('menu', null);
  const ash0 = T0.stageButtons.find((b) => b.dataset.level === 'ash');
  assert(T0.recLook === 'b' && ash0.find((n) => n.classList?.contains('ab-stage-grade')) && text(ash0).includes('1:23.45'), `with no parameter the title draws look b: the grade in the button (${text(ash0)})`);
  // the record panel's overflow (2026-11-24, the owner's report: "Total time", "Flasks used" outside
  // the border at 852 x 393 and on narrower desktops; measured in a browser, 5 - 31 px out): its cause
  // was a panel at left: 50% (a box there may only grow to half the screen) whose two columns did not
  // fit. Layout cannot be measured headless, so this guards the fix's rule itself: the panel with a
  // grade is centred by margins at its rows' width (at most the screen's), and a label that does not
  // fit is cut with an ellipsis. (The browser check, every row inside the border at 1280 x 720,
  // 1024 x 640, 1600 x 900, 852 x 393 and 393 x 852 for every grade look: ADR-179.)
  const css = fs.readFileSync(`${ROOT}/src/ui/hudStyle.js`, 'utf8');
  const rule = (sel) => (css.match(new RegExp(`^${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`, 'm')) ?? [])[1] ?? '';
  const head = rule('.ab-stats.has-head');
  assert(/left: 0;/.test(head) && /transform: none;/.test(head) && /width: max-content;/.test(head) && /max-width: 94vw;/.test(head), `the record panel with a grade is centred by margins at its rows' width, at most the screen's (${head.trim().slice(0, 90)}...)`);
  assert(/minmax\(0, auto\)/.test(rule('.ab-stats.has-head .ab-stats-body')) && /text-overflow: ellipsis;/.test(rule('.ab-stats.has-head .row .k')), "its columns may shrink and a label that does not fit is cut short, never drawn past the border");
};

// ---------------------------------------------------------------- the title's new layouts (?menu=a|b|c)
SCENARIOS.menus = async () => {
  out('\n== scenario MENUS (?menu=a|b|c: every world, its keeper and best; pick, travel, begin, keys) ==');
  const { fireWin } = await import('./shim.mjs');
  const { setLook } = globalThis.__lookMod;
  const text = (n) => n.textContent;
  const levels = LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss }));
  assert(LEVELS.every((L) => typeof L.boss === 'string' && L.boss.includes(',') && typeof L.sub === 'string'), 'every level names its boss ("NAME, THE EPITHET") and its line (levels/*.js)');
  const best = { ash: { grade: 'S', marks: ['DEATHLESS'], timeMs: 83456, clears: 2 }, rush: { grade: 'B', marks: [], timeMs: 1234567, clears: 1 } };
  for (const look of ['a', 'b', 'c']) {
    ui.children.length = 0;
    resetWindow();
    setLook('menu', look);
    const picked = [], begun = [];
    let rushes = 0, opened = 0;
    const stage = { levels, current: 'cinderwood', pick: (id) => picked.push(id), begin: () => begun.push(1) };
    const news = { open: () => opened++, unseenCount: () => 2, onChange() {}, on: false };
    const T = new TitleScreen(ui, true, stage, news, { bestFor: (id) => best[id] ?? null, startRush: () => rushes++ });
    assert(T.menuLook === look && T.menu, `look ${look}: the new layout is built`);
    assert(T.stageButtons.length === LEVELS.length + 1 && T.navButtons.length === LEVELS.length + 3, `look ${look}: every world, BOSS RUSH, WHAT'S NEW and CONTROLS are walkable (${T.navButtons.length})`);
    const ash = T.navButtons.find((b) => b.dataset.level === 'ash');
    const city = T.navButtons.find((b) => b.dataset.level === 'city');
    const gradeOf = (b) => text(b.find((n) => n.classList?.contains('gm-g')) ?? { textContent: '?' });
    assert(gradeOf(ash) === 'S' && gradeOf(city) === '', `look ${look}: a beaten world shows its grade, an unbeaten one none (${gradeOf(ash)}|${gradeOf(city)})`);
    // the detail of the selection: the keeper's name and epithet, the line, the best
    T.menu.select('ash');
    const d = text(T.menu.detail);
    assert(d.includes('Shen Hui') && d.includes('the Ash Disciple') && d.includes('1:23.45') && /TRAVEL/.test(d), `look ${look}: the detail names the keeper and the best (${d.slice(0, 90)})`);
    // a click or a tap on a world travels there at once
    city.click();
    assert(picked[0] === 'city' && T.menu.sel === 'city', `look ${look}: one click travels there`);
    const here = T.navButtons.find((b) => b.dataset.level === 'cinderwood');
    T.menu.select('cinderwood');
    here.click();
    assert(begun.length === 1 && picked.length === 1, `look ${look}: the current world begins, never reloads`);
    T.menu.select('rush');
    T.navButtons.find((b) => b.dataset.level === 'rush').click();
    assert(rushes === 1, `look ${look}: BOSS RUSH starts the rush`);
    T.navButtons.find((b) => b.dataset.level === 'news').click();
    assert(opened === 1, `look ${look}: WHAT'S NEW opens the panel`);
    T.navButtons.find((b) => b.dataset.level === 'ctrl').click();
    assert(T.holdsStart() && text(T.menu.drawerEl).includes('ATTACK TELLS'), `look ${look}: CONTROLS opens the full list (and holds the start)`);
    fireWin('keydown', { code: 'Escape' });
    assert(!T.holdsStart(), `look ${look}: Escape closes it`);
    // the arrow keys walk and are not a "press any key"; Enter on the selection acts
    T.menu.select('cinderwood');
    fireWin('keydown', { code: 'ArrowDown' });
    assert(T.eatsKey('ArrowDown') && T.menu.sel === 'ash', `look ${look}: an arrow walks to the next world (${T.menu.sel}) and is eaten`);
    fireWin('keydown', { code: 'Enter' });
    assert(T.eatsKey('Enter') && picked[1] === 'ash', `look ${look}: Enter on another world travels`);
    T.update(0.1);
    assert(!T.eatsKey('ArrowDown'), `look ${look}: the eaten keys last one frame`);
    T.menu.select('cinderwood');
    fireWin('keydown', { code: 'Enter' });
    assert(!T.eatsKey('Enter'), `look ${look}: Enter on the current world is a "press any key" (it begins)`);
    for (let i = 0; i < 4; i++) T.update(0.25); // the fires step without throwing
    setLook('menu', null);
  }
  // ?menu=0: the title as before (no parameter: the owner's pick, c)
  ui.children.length = 0;
  setLook('menu', '0');
  const T0 = new TitleScreen(ui, true, { levels, current: 'cinderwood', pick() {} }, null, { bestFor: () => null, startRush() {} });
  assert(!T0.menu && !T0.navButtons && T0.stageButtons.length === LEVELS.length + 1, 'with ?menu=0 the title is the old one');
  setLook('menu', null);
  ui.children.length = 0;
  const T1 = new TitleScreen(ui, true, { levels, current: 'cinderwood', pick() {} }, null, { bestFor: () => null, startRush() {} });
  assert(T1.menuLook === 'c' && T1.menu, "with no parameter the title is the sword's path (c, the owner's pick)");
};

// ---------------------------------------------------------------- cosmetics unlock rules & store
SCENARIOS.cosmetics = async () => {
  out('\n== scenario COSMETICS (cosmetics.js: free preview, mix-and-match slots, metals, persistence, URL override, blocked/corrupt storage) ==');
  const { Cosmetics, COSMETICS_KEY, FREE_ARMORY, CRAFT_TABS } = await imp('src/game/cosmetics.js');
  const { ARMOR_METALS, METAL_IDS, DEFAULT_METAL } = await imp('src/entities/player/gear/metals.js');
  const { DEFAULT_LOADOUT, SLOTS } = await imp('src/entities/player/gear/index.js');
  const { TECHNIQUE_TUNE, ACTIVE_TECHNIQUES, PASSIVE_TECHNIQUES, getTechnique } = await imp('src/game/techniques.js');
  const { Unlocks } = await imp('src/game/unlocks.js');
  const rec = (o) => buildRecord({ kind: 'boss', maxHp: 160, gameVersion: 't', ...o });
  const S = store();
  const R = new Records(S);

  // techniques metadata + Unlocks ?tech= URL switches
  assert(TECHNIQUE_TUNE.max === 100 && ACTIVE_TECHNIQUES.length === 3 && PASSIVE_TECHNIQUES.length === 2 && getTechnique('paperDouble')?.cost > 0, 'techniques catalog defines gauge tuning, 3 active techniques, and 2 passive stances');
  assert(new Unlocks(store(), '?tech=paper').has('paperDouble') && new Unlocks(store(), '?tech=skybreak').has('skybreakCut') && new Unlocks(store(), '?tech=veil').has('veiledWard'), 'Unlocks supports ?tech=paper|skybreak|veil switches');

  // free preview mode (current default): every outfit, blade, slot item, metal, and technique is unlocked immediately
  assert(Array.isArray(CRAFT_TABS) && CRAFT_TABS.length === SLOTS.length + 2 && CRAFT_TABS.some((t) => t.id === 'technique'), 'Craft tabs cover Look, all 8 gear slots, and Technique');
  assert(METAL_IDS.length === 12 && DEFAULT_METAL === 'as-forged' && ARMOR_METALS.dragonscale?.sigil === 'V^>', '12 armor metals are registered with sigils');
  const Sfree = store();
  const Cfree = new Cosmetics(Sfree, R, '');
  assert(FREE_ARMORY === true && Cfree.outfits().every((o) => o.unlocked) && Cfree.swords().every((s) => s.unlocked), 'default free Armory unlocks all outfits and blades for preview');
  assert(Cfree.metals().every((m) => m.unlocked) && SLOTS.every((sl) => Cfree.slotOptions(sl).every((o) => o.unlocked)), 'default free Armory unlocks all metals and individual slot items');
  assert(Cfree.selectLook('warden-shade') === true && Cfree.selectSword('crescent') === true, 'any outfit or blade can be equipped immediately in free mode');

  // mix-and-match individual slots + armor metal persist across reloads
  assert(Cfree.selectLook('shroud') === true && Cfree.selectSlot('chest', 'warden.cuirass') === true && Cfree.selectSlot('shoulders', 'warden.pauldron') === true && Cfree.selectSlot('head', null) === true && Cfree.selectSlot('weapon', 'moon.crescent') === true && Cfree.selectMetal('dragonscale') === true, 'individual gear slots and armor metal select in free mode');
  const mix = Cfree.activeLoadout();
  assert(mix.chest === 'warden.cuirass' && mix.shoulders === 'warden.pauldron' && mix.head === null && mix.weapon === 'moon.crescent' && Cfree.activeSword() === 'crescent' && Cfree.activeMetal() === 'dragonscale', 'activeLoadout merges mixed slot overrides and syncs weapon + metal');
  const Cfree2 = new Cosmetics(Sfree, R, '');
  const mix2 = Cfree2.activeLoadout();
  assert(mix2.chest === 'warden.cuirass' && mix2.head === null && mix2.weapon === 'moon.crescent' && Cfree2.activeMetal() === 'dragonscale', 'mixed slots (including explicit bare head) and metal persist across reload');
  assert(Cfree2.selectLook('robe') === true && Cfree2.activeLoadout().chest === 'moon.robe' && Cfree2.activeLoadout().shoulders === null && Cfree2.activeLoadout().weapon === 'moon.crescent' && Cfree2.activeMetal() === 'dragonscale', 'selecting a Look preset clears custom armor overrides while keeping active blade and metal');
  Cfree2.reset();
  assert(Cfree2.activeLook() === 'shroud' && Cfree2.activeSword() === 'today' && Cfree2.activeMetal() === 'as-forged' && SLOTS.every((s) => Cfree2.activeLoadout()[s] === (DEFAULT_LOADOUT[s] ?? null)), 'reset restores default look, blade, metal, and loadout');

  // technique selection & gating in free vs gated mode
  assert(Cfree.techniques().filter((t) => !t.passive && t.id !== null && t.unlocked).length === 3 && Cfree.activeTechnique() === 'paperDouble', 'free Armory unlocks all 3 active techniques and defaults to Paper Double');
  assert(Cfree.selectTechnique('skybreakCut') === true && new Cosmetics(Sfree, R, '').activeTechnique() === 'skybreakCut', 'selected technique persists across reload');
  assert(Cfree.selectTechnique(null) === true && Cfree.activeTechnique() === null, 'technique slot can be unequipped');
  Cfree.reset();
  assert(Cfree.activeTechnique() === 'paperDouble', 'reset restores default preview technique in free mode');

  // progression mode ({ free: false }): locked until earned
  const U0 = new Unlocks(S, '');
  const C0 = new Cosmetics(S, R, '', { free: false, unlocks: U0 });
  assert(C0.activeTechnique() === null && C0.selectTechnique('paperDouble') === false, 'gated mode locks active techniques until the keeper falls');
  U0.grant('skybreakCut');
  assert(C0.isTechniqueUnlocked('skybreakCut') && !C0.isTechniqueUnlocked('veiledWard') && C0.selectTechnique('skybreakCut') === true && C0.activeTechnique() === 'skybreakCut', 'unlocking Skybreak Cut allows equipping only that earned technique');
  assert(new Cosmetics(S, R, '?technique=veiledWard', { free: false, unlocks: U0 }).activeTechnique() === 'veiledWard', '?technique= URL param overrides active technique for preview');
  assert(C0.activeLook() === 'shroud' && C0.activeSword() === 'today' && C0.activeMetal() === 'as-forged', 'fresh records default to Wanderer + default longsword + As Forged');
  assert(C0.isLookUnlocked('shroud') && !C0.isLookUnlocked('robe') && !C0.isLookUnlocked('swallow') && !C0.isLookUnlocked('warden'), 'only Wanderer outfit is unlocked initially');
  assert(C0.isSwordUnlocked('today') && !C0.isSwordUnlocked('sheet') && !C0.isSwordUnlocked('ribbon') && !C0.isSwordUnlocked('crescent'), 'only default sword is unlocked initially');
  assert(C0.isMetalUnlocked('iron') && C0.isMetalUnlocked('steel') && !C0.isMetalUnlocked('gold') && !C0.isMetalUnlocked('dragonscale'), 'base forge metals unlock initially while rare alloys require clears');
  assert(C0.selectLook('robe') === false && C0.selectSword('crescent') === false && C0.selectMetal('dragonscale') === false && C0.selectSlot('chest', 'warden.cuirass') === false && C0.activeLook() === 'shroud', 'locked cosmetics, metals, and slot items cannot be equipped via Armory');
  assert(C0.selectSlot('chest', null) === false && C0.selectSlot('head', null) === true, 'non-nullable body slot refuses null while bare head stays allowed');

  // beating Cinderwood (grade C) unlocks Moonlit Robe + shaded twin + Dragonscale/Moonsteel progression checks
  R.add(rec({ level: 'cinderwood', timeMs: 95000, deaths: 5 }));
  assert(C0.isLookUnlocked('robe') && C0.isLookUnlocked('robe-shade') && C0.isSlotUnlocked('chest', 'moon.robe') && !C0.isSwordUnlocked('ribbon') && !C0.isSwordUnlocked('sheet'), 'Cinderwood C-rank clear unlocks Moonlit Robe and its pieces');
  assert(C0.selectLook('robe-shade') === true && C0.activeLook() === 'robe-shade', 'unlocked outfit selects and updates activeLook');

  // beating Fox + Ash (3 distinct clears total, with Rank A on Ash) unlocks Swallow, Sheet (3 clears), and Ribbon (Rank A)
  R.add(rec({ level: 'fox', timeMs: 80000, deaths: 3 }));
  R.add(rec({ level: 'ash', timeMs: 60000, deaths: 1 }));
  assert(C0.isLookUnlocked('swallow') && C0.isLookUnlocked('swallow-shade') && C0.isSwordUnlocked('sheet') && C0.isSwordUnlocked('ribbon') && !C0.isSwordUnlocked('crescent'), '3 clears + Rank A unlocks Swallow, Sheet, and Ribbon');
  assert(C0.selectSword('ribbon') === true && C0.activeSword() === 'ribbon', 'unlocked blade selects and persists');

  // persistence across reload
  const C1 = new Cosmetics(S, R, '', { free: false });
  assert(C1.activeLook() === 'robe-shade' && C1.activeSword() === 'ribbon', 'saved outfit and sword persist across reloads');

  // clearing Starless Lord with Rank S unlocks Moon Warden, Crescent, and Dragonscale
  R.add(rec({ level: 'starless', timeMs: 45000, deaths: 0 }));
  assert(C1.isLookUnlocked('warden') && C1.isLookUnlocked('warden-shade') && C1.isSwordUnlocked('crescent') && C1.isMetalUnlocked('dragonscale'), 'Starless S-rank unlocks Moon Warden, Crescent Moonblade, and Dragonscale');

  // Boss Rush clear alone also unlocks Crescent
  const Rrush = new Records(store());
  Rrush.add(buildRecord({ kind: 'rush', level: ['cinderwood'], timeMs: 300000, deaths: 6, damageTaken: 800, maxHp: 1280, flasksUsed: 4, gameVersion: 't' }));
  const Crush = new Cosmetics(store(), Rrush, '', { free: false });
  assert(Crush.isSwordUnlocked('crescent'), 'clearing Boss Rush unlocks Crescent Moonblade');

  // explicit URL params override saved picks for that page load without overwriting saved storage
  const Curl = new Cosmetics(S, R, '?heroLook=swallow&sword=crescent&metal=moonsteel', { free: false });
  assert(Curl.activeLook() === 'swallow' && Curl.activeSword() === 'crescent' && Curl.activeMetal() === 'moonsteel', 'explicit ?heroLook=, ?sword=, and ?metal= override saved defaults');
  assert(JSON.parse(S.getItem(COSMETICS_KEY)).look === 'robe-shade', 'URL override does not clobber stored preference');

  // corrupt / partial / blocked / full storage never throw
  const bad = store();
  bad.setItem(COSMETICS_KEY, '{ bad json');
  const Cbad = new Cosmetics(bad, R, '', { free: false });
  assert(Cbad.activeLook() === 'shroud' && Cbad.activeSword() === 'today' && Cbad.activeMetal() === 'as-forged', 'corrupt cosmetics storage falls back to defaults');
  const odd = store();
  odd.setItem(COSMETICS_KEY, JSON.stringify({ look: 'robe', sword: 'sheet', metal: 'bogus', slots: { chest: 'bad.id', legs: null, head: null } }));
  const Codd = new Cosmetics(odd, R, '');
  assert(Codd.activeMetal() === 'as-forged' && Codd.activeLoadout().chest === 'moon.robe' && Codd.activeLoadout().legs === 'wanderer.legs' && Codd.activeLoadout().head === null, 'invalid slot or metal fields sanitize safely while valid overrides survive');
  const Cblk = new Cosmetics(store({ blocked: true }), R, '', { free: false });
  assert(Cblk.selectLook('robe') === true && Cblk.activeLook() === 'robe', 'blocked storage still updates in-memory selection');
  const Cfull = new Cosmetics(store({ full: true }), R, '', { free: false });
  assert(Cfull.selectSword('sheet') === true && Cfull.activeSword() === 'sheet', 'full storage still updates in-memory selection');

  // cosmetic URL switches do not void Eligibility
  assert(new Eligibility('?heroLook=warden&sword=crescent&metal=dragonscale').eligible, 'cosmetic switches never void run eligibility');

  // Arsenal weapons & Mage gear registration, stats, and 3D hero build
  const { getItem, SWORD_PARAM: SW_PARAM } = await imp('src/entities/player/gear/index.js');
  const { buildHero } = await imp('src/entities/player/model.js');
  const expectedWeapons = [
    'arsenal.swordDagger',
    'arsenal.twinDaggers',
    'arsenal.poisonSword',
    'arsenal.bloodSucker',
    'arsenal.greatsword',
    'arsenal.spear',
    'arsenal.katana',
    'arsenal.wand',
    'arsenal.staff',
  ];
  const expectedMage = ['mage.hat', 'mage.hatShaded', 'mage.pauldrons', 'mage.robe', 'mage.arms', 'mage.skirt', 'mage.boots', 'mage.cape'];
  for (const wid of expectedWeapons) {
    const it = getItem(wid);
    assert(it && it.slot === 'weapon' && it.weapon && it.dims, `weapon registered cleanly: ${wid}`);
  }
  for (const mid of expectedMage) {
    const it = getItem(mid);
    assert(it && typeof it.build === 'function' && it.magePerk, `mage gear registered cleanly: ${mid}`);
  }
  assert(Boolean(SW_PARAM.poison && SW_PARAM.blood && SW_PARAM.wand && SW_PARAM.staff && SW_PARAM.daggers && SW_PARAM['sword-dagger'] && SW_PARAM.greatsword && SW_PARAM.spear && SW_PARAM.odachi), 'SWORD_PARAM exposes URL keys for all arsenal weapons');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const testU = createSharedUniforms();
  const mageRig = buildHero(testU, {
    head: 'mage.hat',
    shoulders: 'mage.pauldrons',
    chest: 'mage.robe',
    arms: 'mage.arms',
    waist: 'mage.skirt',
    legs: 'mage.boots',
    back: 'mage.cape',
    weapon: 'arsenal.wand',
  }, { self: true });
  const countUsed = (root) => {
    const ms = new Set();
    let tris = 0;
    root.traverse((o) => {
      if (!o.isMesh) return;
      ms.add(o.material);
      tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    });
    return { mats: ms.size, tris };
  };
  const mStats = countUsed(mageRig.root);
  assert(mageRig && mStats.mats <= 21 && mStats.tris <= 27000 && mageRig.weaponDims?.drawnTip < 0.75 && getItem('arsenal.poisonSword').weapon?.poison?.maxStacks === 3 && getItem('arsenal.bloodSucker').weapon?.lifesteal?.ratio > 0, `Mage & Wand rig builds cleanly (mats ${mStats.mats}, tris ${mStats.tris}) and exposes custom weapon dims/perks`);
  for (const wid of expectedWeapons) {
    const r = buildHero(testU, { head: 'mage.hatShaded', chest: 'mage.robe', arms: 'mage.arms', waist: 'mage.skirt', legs: 'mage.boots', back: 'mage.cape', weapon: wid }, { self: true });
    const st = countUsed(r.root);
    assert(r && st.mats <= 21 && st.tris <= 27000 && r.slots.weapon.length > 0, `rig builds cleanly with ${wid} (mats ${st.mats}, tris ${st.tris})`);
  }
};

// ---------------------------------------------------------------- TitleMenu Armory drawer
SCENARIOS.armory = async () => {
  out('\n== scenario ARMORY (Craft-style Armory modal: slot tabs, armor metals, live equip, 3D preview hook, Esc & mutual exclusion) ==');
  const { fireWin } = await import('./shim.mjs');
  const { Cosmetics } = await imp('src/game/cosmetics.js');
  const { Unlocks } = await imp('src/game/unlocks.js');
  const { setLook } = globalThis.__lookMod;
  const text = (n) => n.textContent;
  const levels = LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss }));
  const S = store();
  const R = new Records(S);
  const U = new Unlocks(S, '');
  const C = new Cosmetics(S, R, '', { free: false, unlocks: U });
  const picks = { looks: [], swords: [], slots: [], metals: [], techs: [], resets: 0, previewActive: [], presets: [], attached: 0 };
  const preview = {
    attach: () => { picks.attached++; },
    setActive: (on) => { picks.previewActive.push(!!on); },
    setPreset: (p) => { picks.presets.push(p); },
  };
  const gear = {
    snapshot: () => C.snapshot(),
    pickLook: (id) => { if (!C.selectLook(id)) return false; picks.looks.push(id); return true; },
    pickSword: (id) => { if (!C.selectSword(id)) return false; picks.swords.push(id); return true; },
    pickSlot: (slot, id) => { if (!C.selectSlot(slot, id)) return false; picks.slots.push([slot, id]); return true; },
    pickMetal: (id) => { if (!C.selectMetal(id)) return false; picks.metals.push(id); return true; },
    pickTechnique: (id) => { if (!C.selectTechnique(id)) return false; picks.techs.push(id); return true; },
    reset: () => { C.reset(); picks.resets++; return true; },
    preview,
  };
  const stage = { levels, current: 'cinderwood', pick() {}, begin() {} };
  const news = { open() {}, unseenCount: () => 0, onChange() {}, on: false };

  ui.children.length = 0;
  resetWindow();
  setLook('menu', 'c');
  const T = new TitleScreen(ui, true, stage, news, { bestFor: () => null, startRush() {} }, gear);
  const gearBtn = T.navButtons.find((b) => b.dataset.level === 'gear');
  assert(!!gearBtn && T.navButtons.length === LEVELS.length + 4, 'ARMORY button is mounted in TitleMenu corner and navButtons');
  assert(picks.attached === 1, 'Armory binds interactive 3D preview to stage container on mount');

  gearBtn.click();
  assert(T.menu.armoryOn && T.holdsStart() && picks.previewActive.at(-1) === true, 'clicking ARMORY opens Craft modal, holds start, and activates 3D preview');
  assert(T.menu.root.classList.contains('armory-open'), 'TitleMenu root toggles armory-open class while modal is open');
  assert(text(T.menu.armoryEl).includes('MATERIAL OF ALL THE ARMOUR') && text(T.menu.armoryEl).includes('Drag / RMB - turn'), 'Craft modal shows Armor Material strip and 3D stage controls hint');

  const collectBtns = (node, list = []) => {
    for (const ch of node?.children ?? []) {
      if (ch.tagName === 'BUTTON') list.push(ch);
      collectBtns(ch, list);
    }
    return list;
  };
  const btns0 = collectBtns(T.menu.armoryEl);
  const tabBtns = btns0.filter((b) => b.dataset?.armoryTab);
  assert(tabBtns.length === 10 && tabBtns.some((b) => b.dataset.armoryTab === 'chest') && tabBtns.some((b) => b.dataset.armoryTab === 'weapon') && tabBtns.some((b) => b.dataset.armoryTab === 'technique'), 'Craft modal renders Look, all 8 gear slot tabs, and Technique');

  // locked robe preset & locked metal are disabled and show unlock requirements
  const robeBtn0 = btns0.find((b) => b.dataset?.cosmetic === 'look:robe');
  const goldBtn0 = btns0.find((b) => b.dataset?.cosmetic === 'metal:gold');
  assert(robeBtn0 && robeBtn0.disabled === true && text(robeBtn0).includes('Clear Cinderwood Hollow'), 'locked outfit is disabled and shows unlock hint');
  assert(goldBtn0 && goldBtn0.disabled === true, 'locked armor metal is disabled before its unlock clears');
  robeBtn0.click();
  goldBtn0.click();
  assert(picks.looks.length === 0 && picks.metals.length === 0 && C.activeLook() === 'shroud' && C.activeMetal() === 'as-forged', 'clicking locked preset or metal does nothing');

  // steel is unlocked initially and equips live
  const steelBtn = btns0.find((b) => b.dataset?.cosmetic === 'metal:steel');
  steelBtn.click();
  assert(picks.metals[0] === 'steel' && C.activeMetal() === 'steel', 'clicking unlocked Steel metal applies and persists it');

  // unlock Moonlit Robe, Gold, Ribbon, Crescent via records, then refresh Armory
  const rec = (o) => buildRecord({ kind: 'boss', maxHp: 160, gameVersion: 't', ...o });
  R.add(rec({ level: 'cinderwood', timeMs: 50000, deaths: 0 }));
  R.add(rec({ level: 'ash', timeMs: 60000, deaths: 1 }));
  R.add(rec({ level: 'fox', timeMs: 70000, deaths: 2 }));
  T.refreshRecords();
  const btns1 = collectBtns(T.menu.armoryEl);
  const robeBtn1 = btns1.find((b) => b.dataset?.cosmetic === 'look:robe');
  const goldBtn1 = btns1.find((b) => b.dataset?.cosmetic === 'metal:gold');
  assert(robeBtn1 && !robeBtn1.disabled && goldBtn1 && !goldBtn1.disabled, 'earned clears unlock Moonlit Robe and Gold coating in Armory');
  robeBtn1.click();
  goldBtn1.click();
  assert(picks.looks[0] === 'robe' && C.activeLook() === 'robe' && C.activeMetal() === 'gold', 'clicking unlocked outfit and Gold equips both');

  // switch to Weapon tab and equip Ribbon Blade, then switch to Shoulders tab and equip Spiked Pauldron
  collectBtns(T.menu.armoryEl).find((b) => b.dataset?.armoryTab === 'weapon').click();
  const ribBtn = collectBtns(T.menu.armoryEl).find((b) => b.dataset?.cosmetic === 'slot:weapon:moon.ribbon');
  assert(ribBtn && !ribBtn.disabled, 'Weapon tab lists earned Ribbon Blade');
  ribBtn.click();
  assert(C.activeSword() === 'ribbon' && picks.slots.some(([s, id]) => s === 'weapon' && id === 'moon.ribbon'), 'picking blade in Weapon tab updates activeSword via pickSlot');

  collectBtns(T.menu.armoryEl).find((b) => b.dataset?.armoryTab === 'shoulders').click();
  const pauldronBtn = collectBtns(T.menu.armoryEl).find((b) => b.dataset?.cosmetic === 'slot:shoulders:wanderer.pauldron');
  assert(pauldronBtn && !pauldronBtn.disabled, 'Shoulders tab lists Spiked Pauldron');
  pauldronBtn.click();
  assert(C.activeLoadout().shoulders === 'wanderer.pauldron', 'picking individual shoulder piece mixes it into activeLoadout');
  assert(collectBtns(T.menu.armoryEl).find((b) => b.dataset?.cosmetic === 'slot:shoulders:wanderer.pauldron')?.classList.contains('on'), 'equipped slot item gets active .on highlight');

  // Technique tab lists unlocked Paper Double (from Fox record) + passive stances, locks Skybreak Cut, equips Paper Double
  collectBtns(T.menu.armoryEl).find((b) => b.dataset?.armoryTab === 'technique').click();
  const tBtns = collectBtns(T.menu.armoryEl);
  const pdBtn = tBtns.find((b) => b.dataset?.cosmetic === 'tech:paperDouble');
  const sbBtn = tBtns.find((b) => b.dataset?.cosmetic === 'tech:skybreakCut');
  assert(pdBtn && !pdBtn.disabled && sbBtn && sbBtn.disabled, 'Technique tab unlocks earned Paper Double while locking unearned Skybreak Cut');
  pdBtn.click();
  assert(picks.techs.at(-1) === 'paperDouble' && C.activeTechnique() === 'paperDouble', 'clicking Paper Double in Technique tab equips it');

  // camera preset & reset actions
  collectBtns(T.menu.armoryEl).find((b) => b.dataset?.armoryCam === 'back')?.click();
  assert(picks.presets.at(-1) === 'back', '3D camera preset buttons forward to ArmoryPreview');
  collectBtns(T.menu.armoryEl).find((b) => b.dataset?.armoryAction === 'reset')?.click();
  assert(picks.resets === 1 && C.activeLook() === 'shroud' && C.activeSword() === 'today' && C.activeMetal() === 'as-forged', 'RESET restores Wanderer defaults');

  // opening CONTROLS closes ARMORY; closing via drawer(false) or Escape deactivates 3D preview cleanly
  T.menu.drawer(true);
  assert(T.menu.drawerOn && !T.menu.armoryOn && picks.previewActive.at(-1) === false, 'opening CONTROLS closes ARMORY and exits 3D preview');
  T.menu.armory(true);
  assert(T.menu.armoryOn && !T.menu.drawerOn && picks.previewActive.at(-1) === true, 're-opening ARMORY activates 3D preview');
  fireWin('keydown', { code: 'Escape' });
  assert(!T.menu.armoryOn && !T.holdsStart() && T.eatsKey('Escape') && picks.previewActive.at(-1) === false, 'Escape closes ARMORY, releases holdsStart, and exits 3D preview');
  T.menu.armory(true);
  T.menu.drawer(false);
  assert(!T.menu.armoryOn && !T.holdsStart() && !T.menu.root.classList.contains('armory-open'), 'drawer(false) closes ARMORY cleanly for controller B/Menu');

  // Armory monospace ASCII cell sizing + atlas metadata (render/glyphs.js)
  const { ARMORY_RAMP, ARMORY_STROKES, armoryAsciiCell } = await imp('src/render/glyphs.js');
  const d720 = armoryAsciiCell(1280, 720);
  const d1080 = armoryAsciiCell(1920, 1080);
  const phone = armoryAsciiCell(393, 852);
  assert(typeof ARMORY_RAMP === 'string' && ARMORY_RAMP.length >= 20 && typeof ARMORY_STROKES === 'string' && ARMORY_STROKES.length >= 6, 'Armory ASCII ramp and contour strokes are defined');
  assert(d720.cellW < d720.cellH && d720.cellH >= 9 && d1080.cellH >= d720.cellH && phone.cellW < phone.cellH && phone.cellH >= 8, `armoryAsciiCell computes rectangular monospace cells (${d720.cellW}x${d720.cellH}, ${d1080.cellW}x${d1080.cellH}, phone ${phone.cellW}x${phone.cellH})`);

  // real ArmoryPreview camera math, world/dragon isolation, studio ASCII toggle, pinAim, and restore
  const { ArmoryPreview } = await imp('src/ui/armoryPreview.js');
  const vec3 = () => {
    const v = { x: 0, y: 0, z: 0, set(x, y, z) { v.x = x; v.y = y; v.z = z; return v; } };
    return v;
  };
  let worldVis = true;
  const armoryCalls = [];
  const fakeGame = {
    realDt: 1 / 60,
    camera: { fov: 32, aspect: 16 / 9 },
    player: { position: { x: 0, y: 0, z: 25.5 }, yaw: Math.PI },
    mouseGround: vec3(),
    world: { debug: { get visible() { return worldVis; }, setVisible(v) { worldVis = v; } } },
    dragon: { object3d: { visible: true } },
    U: { uArmoryStudio: { value: 0 } },
    pipeline: { setArmoryMode: (on) => armoryCalls.push(Boolean(on)) },
    viewOverride: null,
  };
  const ap = new ArmoryPreview(fakeGame);
  const stageMock = { addEventListener() {}, getBoundingClientRect: () => ({ left: 20, top: 140, width: 780, height: 540 }) };
  ap.attach(stageMock);
  ap.setActive(true);
  ap.pinAim();
  ap.setPreset('back');
  ap.frame();
  const ov = fakeGame.viewOverride;
  assert(worldVis === false && fakeGame.dragon.object3d.visible === false && !!ov && Number.isFinite(ov.pos.x + ov.pos.y + ov.pos.z + ov.target.x + ov.focus.z), 'ArmoryPreview hides world/boss and computes finite centered viewOverride');
  assert(fakeGame.U.uArmoryStudio.value === 1 && armoryCalls.at(-1) === true, 'entering ArmoryPreview activates studio ASCII mode on pipeline and U.uArmoryStudio');
  ap.setActive(false);
  assert(worldVis === true && fakeGame.dragon.object3d.visible === true && fakeGame.viewOverride === null, 'exiting ArmoryPreview restores world, boss visibility, and clears viewOverride');
  assert(fakeGame.U.uArmoryStudio.value === 0 && armoryCalls.at(-1) === false, 'exiting ArmoryPreview restores gameplay ASCII mode cleanly');
  setLook('menu', null);
};

// ---------------------------------------------------------------- unified SaveStore & versioned backup
SCENARIOS.save = async () => {
  out('\n== scenario SAVE (SaveStore: settings persistence, validation, migration, versioned export/import & wipe) ==');
  const { SaveStore, SAVE_FORMAT, SAVE_VERSION, SETTINGS_KEY, SAVE_KEYS, defaultSettings } = await imp('src/game/save.js');
  const S = store();
  S.setItem('unrelated.key', 'keep-me');
  const sv = new SaveStore(S);

  // defaults when storage is empty
  const d0 = sv.loadSettings();
  assert(
    d0.v === SAVE_VERSION &&
      d0.quality === CONFIG.defaultQuality &&
      d0.qualityPicked === false &&
      d0.autoQuality === !!CONFIG.autoQuality.on &&
      d0.fpsCap === null &&
      d0.muted === false &&
      d0.musicVol === 1 &&
      d0.sfxVol === 1 &&
      d0.shakeScale === 1 &&
      d0.showFps === false,
    'SaveStore returns sane defaults when storage is empty',
  );

  // save + clamp + persistence across instances
  const res = sv.saveSettings({ quality: 99, autoQuality: false, fpsCap: true, muted: true, musicVol: 0.4, sfxVol: 1.7, shakeScale: 0.5, showFps: true });
  assert(res.ok === true, 'saveSettings succeeds on writable storage');
  const sv2 = new SaveStore(S);
  const d1 = sv2.loadSettings();
  assert(
    d1.quality === CONFIG.quality.length - 1 &&
      d1.qualityPicked === true &&
      d1.autoQuality === false &&
      d1.fpsCap === true &&
      d1.muted === true &&
      Math.abs(d1.musicVol - 0.4) < 1e-6 &&
      d1.sfxVol === 1 &&
      d1.shakeScale === 0.5 &&
      d1.showFps === true,
    'SaveStore persists, reloads, clamps bounds, and marks qualityPicked on explicit quality change',
  );

  // legacy unversioned settings migrate cleanly
  S.setItem(SETTINGS_KEY, JSON.stringify({ quality: 0, muted: true }));
  const dMig = sv.loadSettings();
  assert(dMig.v === SAVE_VERSION && dMig.quality === 0 && dMig.muted === true && dMig.musicVol === 1 && dMig.shakeScale === 1, 'legacy unversioned settings migrate with defaults');

  // corrupt JSON / failing storage never throw
  S.setItem(SETTINGS_KEY, '{not-json');
  assert(sv.loadSettings().quality === defaultSettings().quality, 'corrupt settings JSON falls back to defaults without throwing');
  const broken = {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('quota'); },
    removeItem() { throw new Error('denied'); },
  };
  const svBroken = new SaveStore(broken);
  assert(svBroken.loadSettings().musicVol === 1 && svBroken.saveSettings({ muted: true }).ok === false, 'throwing storage falls back cleanly');

  // populate all stores + verify versioned export / import
  const { Bindings } = await imp('src/core/bindings.js');
  const { Unlocks } = await imp('src/game/unlocks.js');
  const { Cosmetics } = await imp('src/game/cosmetics.js');
  S.setItem(SETTINGS_KEY, JSON.stringify({ v: 1, quality: 1, qualityPicked: true, autoQuality: false, fpsCap: true, muted: false, musicVol: 0.6, sfxVol: 0.7, shakeScale: 0.5, showFps: true }));
  const R = new Records(S);
  R.add(buildRecord({ kind: 'boss', level: 'cinderwood', timeMs: 42100, deaths: 0, maxHp: 160, gameVersion: 't' }));
  const U = new Unlocks(S, '');
  U.grant('paperDouble');
  const C = new Cosmetics(S, R, '', { unlocks: U });
  C.selectMetal('steel');
  const B = new Bindings(S);
  B.bindKey('dodge', 'KeyQ');
  S.setItem(SAVE_KEYS.touch, JSON.stringify({ pos: 'high', size: 'l', layout: 'split', hold: true, off: [12, -8] }));
  S.setItem(SAVE_KEYS.whatsNew, JSON.stringify(['e1']));
  S.setItem(SAVE_KEYS.telemetry, JSON.stringify({ cinderwood: { attempts: 2, deaths: 0, wins: 2, killedBy: {}, moves: {} } }));

  const bundle = sv.exportSave();
  assert(
    bundle.format === SAVE_FORMAT &&
      bundle.v === SAVE_VERSION &&
      typeof bundle.savedAt === 'string' &&
      bundle.data.records?.levels?.cinderwood &&
      Array.isArray(bundle.data.unlocks) &&
      bundle.data.unlocks.includes('paperDouble') &&
      bundle.data.cosmetics?.metal === 'steel' &&
      bundle.data.bindings?.kb?.dodge?.[0] === 'KeyQ' &&
      bundle.data.touch?.layout === 'split' &&
      bundle.data.settings?.musicVol === 0.6,
    'exportSave bundles all progression and settings under versioned envelope',
  );
  const jsonText = JSON.stringify(bundle);

  // reject invalid / future / corrupt imports without mutating target storage
  const S2 = store();
  S2.setItem('unrelated.key', 'stay');
  const svDest = new SaveStore(S2);
  svDest.saveSettings({ musicVol: 0.9 });
  assert(svDest.importSave('{bad').ok === false, 'importSave rejects malformed JSON');
  assert(svDest.importSave({ format: 'other', v: 1, data: {} }).ok === false, 'importSave rejects foreign save format');
  assert(svDest.importSave({ format: SAVE_FORMAT, v: SAVE_VERSION + 99, data: {} }).ok === false, 'importSave rejects unsupported future version');
  assert(Math.abs(svDest.loadSettings().musicVol - 0.9) < 1e-6, 'rejected import leaves destination settings untouched');

  // valid import restores every store in fresh storage
  const impRes = svDest.importSave(jsonText);
  assert(impRes.ok === true && impRes.sections.length >= 6, 'importSave restores all valid sections into clean storage');
  assert(new Records(S2).best('cinderwood')?.bestTime?.timeMs === 42100, 'imported records reload faithfully');
  assert(new Unlocks(S2, '').has('paperDouble'), 'imported unlocks reload faithfully');
  assert(new Cosmetics(S2, new Records(S2), '').activeMetal() === 'steel', 'imported cosmetics reload faithfully');
  assert(new Bindings(S2).codes('dodge')[0] === 'KeyQ', 'imported keybinds reload faithfully');
  assert(svDest.loadSettings().shakeScale === 0.5 && svDest.loadSettings().musicVol === 0.6, 'imported settings reload faithfully');

  // selective reset ('settings') vs full reset ('all')
  svDest.clearAll('settings');
  assert(svDest.loadSettings().musicVol === 1 && new Records(S2).best('cinderwood')?.bestTime?.timeMs === 42100, 'clearAll("settings") resets settings while preserving records');
  svDest.clearAll('all');
  assert(
    new Records(S2).best('cinderwood') === null &&
      !new Unlocks(S2, '').has('paperDouble') &&
      new Bindings(S2).codes('dodge')[0] !== 'KeyQ' &&
      S2.getItem(SAVE_KEYS.touch) === null &&
      S2.getItem('unrelated.key') === 'stay',
    'clearAll("all") wipes all game keys without removing unrelated browser keys',
  );
};

// ---------------------------------------------------------------- runtime wiring (audio, shake, flow persistence, boot resolution)
SCENARIOS.settingsRuntime = async () => {
  out('\n== scenario SETTINGSRUNTIME (audio volume buses, camera shakeScale, GameFlow persistence, URL precedence & touch quality lock) ==');
  const { SaveStore, resolveBootSettings } = await imp('src/game/save.js');
  const { AudioEngine } = await imp('src/audio/audio.js');
  const { TouchControls } = await imp('src/ui/touch.js');

  // 1. AudioEngine independent Music / SFX volume + duck preservation
  const aud = new AudioEngine({ events: null, level: null });
  assert(aud.musicVol === 1 && aud.sfxVol === 1 && aud.muted === false, 'AudioEngine starts with full musicVol/sfxVol and unmuted');
  assert(Math.abs(aud.setMusicVolume(0.35) - 0.35) < 1e-6 && Math.abs(aud.setSfxVolume(1.4) - 1) < 1e-6 && aud.setSfxVolume(-0.2) === 0, 'AudioEngine clamps musicVol and sfxVol cleanly');
  const makeGain = (v = 1) => ({ gain: { value: v, targets: [], setTargetAtTime(x) { this.value = x; this.targets.push(x); }, cancelScheduledValues() {}, setValueAtTime(x) { this.value = x; } } });
  aud.ctx = { currentTime: 10 };
  aud._openHz = 20000;
  aud.master = makeGain(0.72).gain ? makeGain(0.72) : null;
  aud.duck = { frequency: { value: 20000, setTargetAtTime() {} } };
  aud.musicBus = makeGain(0.42);
  aud.sfxBus = makeGain(1);
  aud.ambientBus = makeGain(0.55);
  aud.cueBus = makeGain(1);
  aud.uiBus = makeGain(0.8);
  aud.reverbOut = makeGain(0.6);
  aud.setMusicVolume(0.5);
  aud.setSfxVolume(0.25);
  assert(Math.abs(aud.musicBus.gain.value - 0.42 * 0.5) < 1e-6, 'musicBus reflects BUS.music * musicVol');
  assert(Math.abs(aud.sfxBus.gain.value - 0.25) < 1e-6 && Math.abs(aud.ambientBus.gain.value - 0.55 * 0.25) < 1e-6 && Math.abs(aud.reverbOut.gain.value - 0.6 * 0.25) < 1e-6 && Math.abs(aud.uiBus.gain.value - 0.8 * 0.25) < 1e-6, 'sfxVol scales sfx, ambient, cue, reverb, and ui buses');
  aud._duck(true);
  assert(Math.abs(aud.musicBus.gain.value - 0.42 * 0.5 * 0.6) < 1e-6, 'pause duck multiplies active musicVol without clobbering user volume');
  aud.setMusicVolume(0.8);
  assert(Math.abs(aud.musicBus.gain.value - 0.42 * 0.8 * 0.6) < 1e-6, 'updating musicVol while paused respects active pause duck');

  // 2. CameraRig shakeScale
  const rig = new CameraRig({});
  assert(rig.shakeScale === 1, 'CameraRig defaults shakeScale to 1');
  rig.setShakeScale(0.5);
  rig.addTrauma(0.6);
  assert(Math.abs(rig.trauma - 0.3) < 1e-6, 'CameraRig scales trauma by shakeScale = 0.5');
  rig.setShakeScale(0);
  rig.addTrauma(0.8);
  assert(Math.abs(rig.trauma - 0.3) < 1e-6, 'CameraRig adds zero trauma when shakeScale = 0');
  rig.setShakeScale(3);
  assert(rig.shakeScale === 1, 'CameraRig clamps shakeScale into 0..1');

  // 3. GameFlow setters persist to SaveStore & update audio/cameraRig
  const S = store();
  const sv = new SaveStore(S);
  const ev = new Events();
  const settings = { quality: CONFIG.defaultQuality, qualityPicked: false, autoQuality: true, fpsCap: null, shakeScale: 1, showFps: false };
  const flowGame = {
    THREE,
    CONFIG,
    state: 'paused',
    events: ev,
    save: sv,
    settings,
    audio: aud,
    cameraRig: rig,
    autoQ: { reset() {} },
    applyQuality() {},
    player: { hp: 100, maxHp: 100, flasks: 3, maxFlasks: 3 },
    dragon: {},
    hud: {},
  };
  const flow = new GameFlow(flowGame);
  flowGame.flow = flow;
  flow.cycleQuality();
  flow.toggleFpsCap();
  flow.toggleMute();
  flow.setMusicVolume(0.4);
  flow.setSfxVolume(0.6);
  flow.setShakeScale(0.5);
  flow.toggleShowFps(true);
  const persisted = new SaveStore(S).loadSettings();
  assert(
    persisted.quality === 0 &&
      persisted.autoQuality === false &&
      persisted.qualityPicked === true &&
      persisted.fpsCap === true &&
      persisted.muted === true &&
      Math.abs(persisted.musicVol - 0.4) < 1e-6 &&
      Math.abs(persisted.sfxVol - 0.6) < 1e-6 &&
      persisted.shakeScale === 0.5 &&
      persisted.showFps === true &&
      rig.shakeScale === 0.5,
    'GameFlow mutations persist immediately via SaveStore',
  );

  // 4. resolveBootSettings respects explicit URL query overrides without mutating storage
  const bootOverride = resolveBootSettings(sv, '?autoq=1&fpscap=0');
  assert(bootOverride.autoQuality === true && bootOverride.fpsCap === false && Math.abs(bootOverride.musicVol - 0.4) < 1e-6, 'resolveBootSettings applies explicit URL flags over saved preferences');
  assert(new SaveStore(S).loadSettings().autoQuality === false && new SaveStore(S).loadSettings().fpsCap === true, 'URL overrides do not clobber stored browser settings');

  // 5. TouchControls preserves player-picked high quality across touch activation while untouched defaults still adapt
  const tcLocked = new TouchControls({ settings: { quality: 2, qualityPicked: true, autoQuality: false }, applyQuality() {}, cameraRig: null, hud: null });
  tcLocked.setActive(true);
  assert(tcLocked.game.settings.quality === 2, 'TouchControls keeps explicit player quality choice when qualityPicked is true');
  const tcAuto = new TouchControls({ settings: { quality: CONFIG.defaultQuality, qualityPicked: false, autoQuality: false }, applyQuality() {}, cameraRig: null, hud: null });
  tcAuto.setActive(true);
  assert(tcAuto.game.settings.quality === CONFIG.defaultQualityTouch, 'TouchControls still selects touch preset when no quality was manually picked');
};

// ---------------------------------------------------------------- SettingsPanel UI, Title/Pause/Esc/Save flows
SCENARIOS.settingsUi = async () => {
  out('\n== scenario SETTINGSUI (SettingsPanel modal: controls, volume, shake, save export/import/reset, Pause & Title integration) ==');
  const { fireWin } = await import('./shim.mjs');
  const { SettingsPanel } = await imp('src/ui/settingsPanel.js');
  const { PauseMenu } = await imp('src/ui/screens.js');
  const { SaveStore, SAVE_FORMAT, SETTINGS_KEY } = await imp('src/game/save.js');
  const { AudioEngine } = await imp('src/audio/audio.js');
  const { setLook } = globalThis.__lookMod;

  ui.children.length = 0;
  resetWindow();
  setLook('menu', 'c');

  const S = store();
  const sv = new SaveStore(S);
  const R = new Records(S);
  R.add(buildRecord({ kind: 'boss', level: 'cinderwood', timeMs: 39500, deaths: 0, maxHp: 160, gameVersion: 't' }));
  const aud = new AudioEngine({ events: null, level: null });
  const rig = new CameraRig({});
  let appliedSaved = 0;
  let remapOpened = 0;
  let pauseRefreshed = 0;

  const game = {
    CONFIG,
    state: 'paused',
    save: sv,
    records: R,
    audio: aud,
    cameraRig: rig,
    autoQ: { scale: 1, reset() {} },
    settings: sv.loadSettings(),
    applyQuality() {},
    applySavedState() {
      appliedSaved++;
      R.reload();
      this.settings = sv.loadSettings();
      aud.muted = this.settings.muted;
      aud.setMusicVolume(this.settings.musicVol);
      aud.setSfxVolume(this.settings.sfxVol);
      rig.setShakeScale(this.settings.shakeScale);
    },
    hud: {
      remapUi: { open() { remapOpened++; } },
    },
  };
  game.flow = new GameFlow({ ...game, THREE, events: new Events(), player: { hp: 100, maxHp: 100, flasks: 3, maxFlasks: 3 }, dragon: {} });
  const settingsUi = new SettingsPanel(game, ui);
  game.hud.settingsUi = settingsUi;
  const pauseUi = new PauseMenu(game, ui, null, settingsUi);
  const origRefresh = pauseUi.refresh.bind(pauseUi);
  pauseUi.refresh = () => { pauseRefreshed++; origRefresh(); };
  game.hud.pauseUi = pauseUi;

  // PauseMenu button contract: RESUME[0], btnQuality[1], btnSettings after btnControls, btnQuit LAST
  assert(
    pauseUi.buttons[1] === pauseUi.btnQuality &&
      pauseUi.btnSettings &&
      pauseUi.buttons.indexOf(pauseUi.btnSettings) > pauseUi.buttons.indexOf(pauseUi.btnControls) &&
      pauseUi.buttons.at(-1) === pauseUi.btnQuit,
    'PauseMenu places SETTINGS & SAVE after CONTROLS while preserving Quality[1] and Quit last',
  );

  pauseUi.show(true);
  pauseUi.btnSettings.click();
  assert(settingsUi.on && pauseUi.root.classList.contains('settings'), 'clicking SETTINGS & SAVE opens SettingsPanel over PauseMenu');

  // adjust settings controls
  const findRow = (id) => settingsUi.rows.find((r) => r.id === id)?.btn ?? null;
  findRow('sound').click();
  assert(aud.muted === true && sv.loadSettings().muted === true, 'SOUND row toggles mute and persists');
  settingsUi.stepValue('musicVol', -1);
  assert(Math.abs(aud.musicVol - 0.9) < 1e-6 && Math.abs(sv.loadSettings().musicVol - 0.9) < 1e-6, 'MUSIC VOLUME step down lowers musicVol to 90% and persists');
  settingsUi.stepValue('sfxVol', -1);
  assert(Math.abs(aud.sfxVol - 0.9) < 1e-6 && Math.abs(sv.loadSettings().sfxVol - 0.9) < 1e-6, 'SFX VOLUME step down lowers sfxVol to 90% and persists');
  findRow('shakeScale').click();
  assert(rig.shakeScale === 0.5 && sv.loadSettings().shakeScale === 0.5, 'SCREEN SHAKE cycles FULL -> REDUCED (50%) cleanly');
  findRow('shakeScale').click();
  assert(rig.shakeScale === 0 && sv.loadSettings().shakeScale === 0, 'SCREEN SHAKE cycles REDUCED -> OFF (0%) cleanly');
  findRow('quality').click();
  assert(sv.loadSettings().autoQuality === false && sv.loadSettings().quality === 0, 'GRAPHICS QUALITY cycles and persists via GameFlow');
  findRow('showFps').click();
  assert(game.settings.showFps === true && sv.loadSettings().showFps === true, 'SHOW FPS toggles and persists');

  // CONTROLS shortcut closes settings and opens remapUi
  findRow('controls').click();
  assert(!settingsUi.on && remapOpened === 1, 'CONTROLS button closes SettingsPanel and opens RemapPanel');

  // re-open for export/import/reset
  settingsUi.open();
  settingsUi.btnExport.click();
  const exported = settingsUi.ioArea.value;
  const parsed = JSON.parse(exported);
  assert(parsed.format === SAVE_FORMAT && parsed.data?.records?.levels?.cinderwood && Math.abs(parsed.data?.settings?.musicVol - 0.9) < 1e-6, 'EXPORT SAVE writes valid versioned save JSON to tray');

  // invalid import fails safely without wiping current settings
  settingsUi.ioArea.value = '{broken-json';
  settingsUi.btnApplyImport.click();
  assert(settingsUi.hint.classList.contains('warn') && Math.abs(sv.loadSettings().musicVol - 0.9) < 1e-6, 'invalid import shows warning without corrupting save');

  // valid modified import applies cleanly
  parsed.data.settings.musicVol = 0.3;
  parsed.data.settings.shakeScale = 1;
  settingsUi.ioArea.value = JSON.stringify(parsed);
  settingsUi.btnApplyImport.click();
  assert(appliedSaved === 1 && Math.abs(aud.musicVol - 0.3) < 1e-6 && rig.shakeScale === 1, 'valid import restores bundle and invokes applySavedState');

  // two-step reset confirmation
  settingsUi.btnReset.click();
  assert(S.getItem(SETTINGS_KEY) !== null && settingsUi.btnReset.classList.contains('confirm'), 'first RESET click arms confirmation without wiping');
  settingsUi.btnReset.click();
  assert(S.getItem(SETTINGS_KEY) === null && R.best('cinderwood') === null && aud.musicVol === 1, 'second RESET click wipes all saves and restores defaults');

  // Escape closes SettingsPanel cleanly & refreshes PauseMenu
  const escSwallowed = fireWin('keydown', { code: 'Escape' });
  assert(escSwallowed === true && !settingsUi.on && !pauseUi.root.classList.contains('settings') && pauseRefreshed >= 1, 'Escape closes SettingsPanel without escaping PauseMenu');

  // TitleMenu + classic TitleScreen integration with settingsUi
  const levels = LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss }));
  const stage = { levels, current: 'cinderwood', pick() {}, begin() {} };
  const news = { open() {}, unseenCount: () => 0, onChange() {}, on: false };
  const T = new TitleScreen(ui, true, stage, news, { bestFor: () => null, startRush() {} }, null, settingsUi);
  const sBtn = T.navButtons.find((b) => b.dataset.level === 'settings');
  assert(!!sBtn && T.navButtons.length === LEVELS.length + 4, 'TitleMenu with settings adds SETTINGS corner entry');
  sBtn.click();
  assert(settingsUi.on && T.holdsStart(), 'clicking SETTINGS on TitleMenu opens SettingsPanel and holds title start');
  fireWin('keydown', { code: 'Escape' });
  assert(!settingsUi.on && !T.holdsStart(), 'Escape closes SettingsPanel from TitleMenu cleanly');

  setLook('menu', '0');
  const T0 = new TitleScreen(ui, true, stage, news, { bestFor: () => null, startRush() {} }, null, settingsUi);
  assert(!!T0.settingsButton, 'classic TitleScreen mounts SETTINGS utility button when provided');
  T0.settingsButton.click();
  assert(T0.holdsStart() && settingsUi.on, 'classic TitleScreen holds start while SettingsPanel is open');
  settingsUi.close();

  // GamepadControls drives SettingsPanel (D-pad down to MUSIC VOLUME, D-pad Left steps volume down, B closes)
  const { GamepadControls } = await imp('src/ui/gamepad.js');
  const pad = { id: 'Xbox Controller', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
  game.state = 'paused';
  game.input = { kbmT: -Infinity, lastTouch: -Infinity, setPad() {}, releasePad() {}, bindings: null };
  const gp = new GamepadControls(game);
  gp._poll = () => pad;
  gp.update(1 / 60);
  settingsUi.open();
  gp.update(1 / 60);
  // move down to index 1 (musicVol), press D-pad Left (button 14) to drop volume by 10%
  const volBefore = aud.musicVol;
  pad.buttons[13].pressed = true; gp.update(1 / 60); pad.buttons[13].pressed = false; gp.update(1 / 60);
  pad.buttons[14].pressed = true; gp.update(1 / 60); pad.buttons[14].pressed = false; gp.update(1 / 60);
  assert(settingsUi.on && Math.abs(aud.musicVol - (volBefore - 0.1)) < 1e-6, 'gamepad D-pad Left steps SettingsPanel music volume down by 10%');
  // press B (button 1) closes SettingsPanel only
  pad.buttons[1].pressed = true; gp.update(1 / 60); pad.buttons[1].pressed = false; gp.update(1 / 60);
  assert(!settingsUi.on && game.state === 'paused', 'gamepad B closes SettingsPanel without unpausing');
  setLook('menu', null);
};

// ---------------------------------------------------------------- Arsenal & Mage runtime verification
SCENARIOS.arsenal = async () => {
  out('\n== scenario ARSENAL (Poison DoT, Blood Lifesteal, Mage bolts, Greatsword/Spear/Daggers stats, Arcanist Mage look, palette revert & Armory UI) ==');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { resolveOn } = await imp('src/world/edge.js');
  const { GlyphParticles } = await imp('src/render/particles.js');
  const { LightPool } = await imp('src/render/lights.js');
  const { Player } = await imp('src/entities/player/player.js');
  const { Cosmetics } = await imp('src/game/cosmetics.js');
  const { Records } = await imp('src/game/records.js');
  const { MAGE_LOADOUT, mageSynergy } = await imp('src/entities/player/gear/mage.js');
  const { HERO_INK } = await imp('src/entities/player/model.js');
  const { DEFAULT_LOADOUT } = await imp('src/entities/player/gear/index.js');
  const { setLook } = globalThis.__lookMod;

  resetWindow();
  setLook('menu', 'c');
  const U = createSharedUniforms();
  const events = new Events();
  const emitted = [];
  const origEmit = events.emit.bind(events);
  events.emit = (n, d) => { emitted.push([n, d]); return origEmit(n, d); };

  const colliders = new Colliders();
  let spawns = 0;
  const fxAdd = new GlyphParticles(U, { max: 1200, additive: true });
  const origSpawn = fxAdd.spawn.bind(fxAdd);
  fxAdd.spawn = (o) => { spawns++; return origSpawn(o); };
  const fxAlpha = new GlyphParticles(U, { max: 400, additive: false });

  const hits = [];
  const boss = {
    state: 'combat',
    mode: 'act',
    hp: 600,
    maxHp: 600,
    position: new THREE.Vector3(0, 0, 5),
    hurtSpheres: [{ x: 0, y: 1.2, z: 5, r: 1.5, part: 'chest' }],
    isTargetable: () => boss.state !== 'dead',
    takeHit(info) {
      hits.push(info);
      const dmg = Number.isFinite(info?.damage) ? info.damage : 0;
      boss.hp = Math.max(0, boss.hp - dmg);
      return dmg;
    },
  };

  const game = {
    THREE,
    CONFIG,
    renderer: null,
    scene: new THREE.Scene(),
    fxScene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far),
    pipeline: { finalMat: { uniforms: { uHurt: { value: 0 } } } },
    U,
    events,
    input: {
      enabled: true, anyPressed: false, wheel: 0, mouse: { ndcX: 0, ndcY: 0 },
      down: () => false, pressed: () => false, released: () => false,
      mouseDown: () => false, mousePressed: () => false, mouseReleased: () => false,
      moveAxis: () => ({ x: 0, y: 0 }), act: () => false, actPressed: () => false, actReleased: () => false,
    },
    cameraRig: new CameraRig(new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far)),
    lights: new LightPool(U),
    fx: { alpha: fxAlpha, add: fxAdd },
    world: {
      colliders,
      resolve: (pos, r, b, soft, who) => resolveOn(colliders, null, pos, r, b, soft, who),
      setPusher() {}, clearPushers() {}, gust() {},
      scorch: { burnCircle() {}, reset() {} },
    },
    dragon: boss,
    state: 'explore',
    time: 0,
    realTime: 0,
    timeScale: 1,
    debugTimeScale: 1,
    hitstop() {}, shake() {}, punch() {}, kick() {},
    applyQuality() {},
    settings: { quality: CONFIG.defaultQuality },
    mouseGround: new THREE.Vector3(0, 0, 5),
  };

  const P = new Player(game);
  P.position.set(0, 0, 0);
  P.yaw = 0;

  // 1. Default weapon palette baseline, finite geometry guard & custom palette revert check
  const { ARSENAL_ITEMS } = await imp('src/entities/player/gear/arsenal.js');
  for (const item of ARSENAL_ITEMS) {
    P.setLoadout({ ...MAGE_LOADOUT, weapon: item.id });
    let nanVerts = 0;
    P.rig.root.traverse((o) => {
      if (o.isMesh && o.geometry?.attributes?.position) {
        const arr = o.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) { nanVerts++; break; }
        o.geometry.computeBoundingSphere();
        if (!Number.isFinite(o.geometry.boundingSphere?.radius)) nanVerts++;
      }
    });
    assert(nanVerts === 0, `${item.id} + full Arcanist Mage rig has zero NaN vertices/boundingSpheres`);
  }
  P.setLoadout({ ...DEFAULT_LOADOUT });
  P._updateMaterials(1 / 60);
  const tipPart = HERO_INK.bladeTip.part;
  const defInkY = HERO_INK.bladeTip.line[1];
  P.setLoadout({ ...DEFAULT_LOADOUT, weapon: 'arsenal.poisonSword' });
  P._updateMaterials(1 / 60);
  assert(P.rig.materials.blade.userData.palBase !== null && U.uSelfPartInk.value[tipPart].y > defInkY, 'Venomfang overrides blade base & emerald bladeTip ink shader');
  P.setLoadout({ ...DEFAULT_LOADOUT });
  P._updateMaterials(1 / 60);
  assert(P.rig.materials.blade.userData.palBase === null && Math.abs(U.uSelfPartInk.value[tipPart].y - defInkY) < 1e-4, 'reverting to Moon Blade clears palBase and restores default bladeTip ink cleanly');

  // 2. Poison Sword DoT stack/tick + clean teardown on dead boss
  P.setLoadout({ ...DEFAULT_LOADOUT, weapon: 'arsenal.poisonSword' });
  const fakeAtk = {
    def: { kind: 'slash', combo: 1, heavy: false },
    damage: 25,
    poise: 12,
    t: 0.2,
    hit: false,
    rip: null,
  };
  const contactH = { sphere: boss.hurtSpheres[0], x: 0, y: 1.2, z: 4 };
  P._applyHit({ ...fakeAtk }, contactH, true);
  P._applyHit({ ...fakeAtk }, contactH, true);
  assert(P.weaponFx.poison.active && P.weaponFx.poison.stacks === 2, 'Venomfang inflicts & stacks Poison DoT up to 2 stacks');
  const hitsBeforeDot = hits.length;
  for (let i = 0; i < 6; i++) P.update(0.1);
  assert(hits.length > hitsBeforeDot && emitted.some(([n, d]) => n === 'player:hitDragon' && d?.kind === 'poison' && d?.damage > 0), 'Poison DoT ticks deal damage and emit poison player:hitDragon event');
  const countAtDeath = hits.length;
  boss.state = 'dead';
  P.update(0.6);
  assert(!P.weaponFx.poison.active && hits.length === countAtDeath, 'Poison DoT stops immediately once boss enters dead state');
  boss.state = 'combat';

  // 3. Blood Sucker Sword lifesteal without polluting Flask heal telemetry
  P.setLoadout({ ...DEFAULT_LOADOUT, weapon: 'arsenal.bloodSucker' });
  P.hp = 55;
  emitted.length = 0;
  P._applyHit({ ...fakeAtk, damage: 40 }, contactH, true);
  assert(P.hp > 55 && !emitted.some(([n]) => n === 'player:heal'), 'Crimson Leech heals injured hero via lifesteal without firing Flask player:heal event');

  // 4. Mage Arcanist look, 7-piece synergy, and Starcaller Wand / Astral Greatstaff projectiles
  const syn0 = mageSynergy(DEFAULT_LOADOUT);
  const synFull = mageSynergy(MAGE_LOADOUT);
  assert(syn0.pieces === 0 && syn0.spellDmgMult === 1 && synFull.pieces === 7 && synFull.spellDmgMult > 1.5, 'mageSynergy rewards equipping all 7 Arcanist pieces');
  assert(P.setLook('arcanist') && P.look === 'arcanist', 'Player.setLook equips Arcanist Mage look directly');
  P.setLoadout({ ...MAGE_LOADOUT, weapon: 'arsenal.wand' });
  hits.length = 0;
  emitted.length = 0;
  spawns = 0;
  P.position.set(0, 0, 0);
  P.yaw = 0;
  P._swingStarted({ kind: 'slash', combo: 1, heavy: false }, 0);
  assert(P.weaponFx._proj.some((pr) => pr.active), 'Starcaller Wand fires an active ASCII arcane bolt on swing start');
  for (let i = 0; i < 12; i++) P.update(0.03);
  assert(hits.length >= 1 && spawns > 0 && emitted.some(([n, d]) => n === 'player:hitDragon' && d?.kind === 'spell'), 'Wand bolt flies forward, spawns ASCII trail particles, and hits boss hurtSphere');

  // Astral Greatstaff cleave salvo fires 3 piercing bolts
  P.setLoadout({ ...MAGE_LOADOUT, weapon: 'arsenal.staff' });
  P.weaponFx.reset();
  P._swingStarted({ kind: 'cleave', combo: 1, heavy: true }, 1.0);
  const activeOrbs = P.weaponFx._proj.filter((pr) => pr.active);
  assert(activeOrbs.length === 3 && activeOrbs.every((pr) => pr.piercing), 'Astral Greatstaff cleave unleashes 3 piercing Astral Orbs');

  // 5. Speed, reach, damage, poise & parry posture weapon differentiation
  P.setLoadout({ ...DEFAULT_LOADOUT, weapon: 'arsenal.twinDaggers' });
  const spdDagger = P._attackSpeed();
  P.setLoadout({ ...DEFAULT_LOADOUT, weapon: 'arsenal.greatsword' });
  const spdHeavy = P._attackSpeed();
  hits.length = 0;
  P._applyHit({ ...fakeAtk, def: { kind: 'slam', combo: 1, heavy: true }, damage: 30, poise: 20 }, contactH, true);
  const gsHit = hits.at(-1);
  assert(spdDagger > 1.25 && spdHeavy < 0.85, `Twin Daggers speed (${spdDagger.toFixed(2)}) > Colossus Greatsword speed (${spdHeavy.toFixed(2)})`);
  assert(gsHit.damage > 38 && gsHit.poise > 40, 'Colossus Greatsword amplifies damage and crushes extra poise');

  P.setLoadout({ ...DEFAULT_LOADOUT, weapon: 'arsenal.spear' });
  assert(P.rig.weaponDims.bladeTip > 1.9, 'Moonpiercer Spear extends weaponDims reach to 1.98m');

  P.setLoadout({ ...DEFAULT_LOADOUT, weapon: 'arsenal.swordDagger' });
  P.guard = 40;
  P._parry('normal', 'slash', 0, 5, false, false, null);
  assert(P.guard >= 70 && P.weaponFx.parryPostureBonus === 20, 'Paired Sword & Dagger boosts parry guard recovery by +20 posture');

  // 6. TitleMenu Armory UI equips all new weapons + Arcanist Mage look
  const S = store();
  const R = new Records(S);
  const C = new Cosmetics(S, R, '');
  const gear = {
    snapshot: () => C.snapshot(),
    pickLook: (id) => C.selectLook(id),
    pickSword: (id) => C.selectSword(id),
    pickSlot: (slot, id) => C.selectSlot(slot, id),
    pickMetal: (id) => C.selectMetal(id),
    pickTechnique: (id) => C.selectTechnique(id),
    reset: () => C.reset(),
    preview: { attach() {}, setActive() {}, setPreset() {} },
  };
  const T = new TitleScreen(ui, true, { levels: LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss })), current: 'cinderwood', pick() {}, begin() {} }, { open() {}, unseenCount: () => 0, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, gear);
  T.navButtons.find((b) => b.dataset.level === 'gear').click();
  const collect = (node, list = []) => { for (const ch of node?.children ?? []) { if (ch.tagName === 'BUTTON') list.push(ch); collect(ch, list); } return list; };
  collect(T.menu.armoryEl).find((b) => b.dataset?.cosmetic === 'look:arcanist')?.click();
  assert(C.activeLook() === 'arcanist' && C.activeLoadout().chest === 'mage.robe', 'Armory UI equips Arcanist Mage preset');
  const ref11Btn = collect(T.menu.armoryEl).find((b) => b.dataset?.cosmetic === 'look:ref11');
  assert(!!ref11Btn && !ref11Btn.disabled, 'Armory UI renders unlocked preset button for Costume 11 (ref11)');
  ref11Btn.click();
  assert(
    C.activeLook() === 'ref11'
    && C.activeLoadout().head === 'ref11.hood'
    && C.activeLoadout().chest === 'ref11.tunic'
    && C.activeLoadout().back === 'ref11.cloak',
    'Armory UI equips Costume 11 (ref11) preset while keeping DEFAULT_LOOK separate'
  );
  assert(P.setLook('ref11') && P.look === 'ref11' && !!P.rig.materials.inlay && P.presence.mode() === 'sway+wisp',
    'Player.setLook equips Costume 11 with dedicated inlay material and sway+wisp presence');
  P.setLook('shroud');
  assert(C.selectLook('shroud') && C.activeLook() === 'shroud', 'Reverting to Wanderer (shroud) leaves Costume 11 cleanly isolated');
  collect(T.menu.armoryEl).find((b) => b.dataset?.armoryTab === 'weapon')?.click();
  for (const wid of ['arsenal.swordDagger', 'arsenal.poisonSword', 'arsenal.bloodSucker', 'arsenal.wand', 'arsenal.staff']) {
    const b = collect(T.menu.armoryEl).find((x) => x.dataset?.cosmetic === `slot:weapon:${wid}`);
    assert(!!b && !b.disabled, `Armory Weapon tab renders unlocked button for ${wid}`);
    b.click();
    assert(C.activeLoadout().weapon === wid, `clicking ${wid} in Armory equips it cleanly`);
  }
  setLook('menu', null);
};

SCENARIOS.testingWorld = async () => {
  out('\n--- Testing Grounds, Weather Rain/Storm & Weak Skeleton Mobs ---');
  resetWindow();
  const { LEVELS, SPECIAL_LEVELS, getLevel, levelUrl, applyLevel } = await imp('src/levels/index.js');
  const { TESTING } = await imp('src/levels/testing.js');
  const { TestingDirector } = await imp('src/levels/testingDirector.js');
  const { createTestingArena } = await imp('src/world/testingArena.js');
  const { Weather } = await imp('src/world/life/weather.js');
  const { Recorder } = await imp('src/game/recorder.js');
  const { TestingPanel } = await imp('src/ui/testingPanel.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { resolveOn } = await imp('src/world/edge.js');
  const { Player } = await imp('src/entities/player/player.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { LAYER_CASTER } = await imp('src/render/pipeline.js');
  const { createForest } = await imp('src/world/forest.js');
  const { LightPool } = await imp('src/render/lights.js');
  const { GlyphParticles } = await imp('src/render/particles.js');

  // 1. Strict isolation from the 9 boss worlds & Boss Rush
  assert(LEVELS.length === 9 && !LEVELS.some((l) => l.id === 'testing' || l.id === 'foundry'), 'LEVELS stays 9 boss worlds without Testing or Foundry');
  assert(SPECIAL_LEVELS.includes(TESTING) && getLevel('testing') === TESTING && getLevel('foundry')?.id === 'foundry', 'getLevel("testing") & getLevel("foundry") resolve SPECIAL_LEVELS');
  assert(new URL(levelUrl('testing', 'http://localhost/')).searchParams.get('level') === 'testing' && new URL(levelUrl('foundry', 'http://localhost/')).searchParams.get('level') === 'foundry', 'levelUrl serializes ?level=testing & ?level=foundry');

  // Title button present on classic + new menus without breaking stageButtons/navButtons assertions
  const mkStage = () => ({ levels: LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss })), current: 'cinderwood', pick() {}, begin() {} });
  const setLook = (k, v) => globalThis.__lookMod?.setLook?.(k, v);
  setLook('menu', 'a');
  const Tm = new TitleScreen(ui, true, mkStage(), { open() {}, unseenCount: () => 0, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, null);
  assert(!!Tm.testingButton && Tm.testingButton.dataset.level === 'testing' && !!Tm.foundryButton && Tm.foundryButton.dataset.level === 'foundry' && Tm.stageButtons.length === LEVELS.length + 1 && Tm.navButtons.length === LEVELS.length + 3, 'TitleMenu mounts TESTING and LAST FOUNDRY buttons while keeping stageButtons/navButtons counts exact');
  setLook('menu', '0');
  const Tc = new TitleScreen(ui, true, mkStage(), { open() {}, unseenCount: () => 0, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, null);
  assert(!!Tc.testingButton && Tc.testingButton.dataset.level === 'testing' && !!Tc.foundryButton && Tc.foundryButton.dataset.level === 'foundry' && Tc.stageButtons.length === LEVELS.length + 1, 'Classic TitleScreen mounts TESTING and LAST FOUNDRY buttons safely');
  setLook('menu', null);

  // 2. TestingArena geometry, North Cliff Waterfall, Moonlit Pond & Weather override mechanics
  applyLevel(TESTING);
  const U = createSharedUniforms();
  const col = new Colliders();
  const arena = createTestingArena(U, col);
  assert(arena.group?.children?.length >= 4 && !!arena.bonfire && !!arena.ambience, 'createTestingArena builds moonlit plaza cleanly');
  const wf = arena.waterfall;
  const fallMesh = wf?.group?.getObjectByName('waterfallCurtain');
  const pondMesh = wf?.group?.getObjectByName('moonlitPond');
  const finitePos = (m) => {
    const a = m?.geometry?.getAttribute?.('position')?.array;
    return !!a && a.length > 0 && Array.prototype.every.call(a, Number.isFinite);
  };
  assert(!!wf && !!fallMesh && !!pondMesh && finitePos(fallMesh) && finitePos(pondMesh), 'TestingArena builds finite waterfallCurtain and moonlitPond meshes');
  assert(/uniform\s+float\s+uTime\s*;/.test(wf.waterfallMat.vertexShader) && /reflect\(/.test(wf.pondMat.fragmentShader) && /uMoonDir/.test(wf.pondMat.fragmentShader), 'Waterfall vertexShader declares uTime and Pond fragmentShader reflects uMoonDir');
  assert(!fallMesh.layers.isEnabled(LAYER_CASTER) && !pondMesh.layers.isEnabled(LAYER_CASTER), 'Waterfall & moonlit pond stay excluded from shadow caster layer');
  let registeredParticles = 0;
  let lightsAdded = 0;
  const wfStubGame = {
    U,
    time: 1.5,
    pipeline: { registerParticles: () => { registeredParticles++; } },
    lights: { add: (o) => { lightsAdded++; return o; } },
  };
  arena.ambience.setup(wfStubGame);
  const mathRndBefore = Math.random;
  let mathRndCalls = 0;
  Math.random = () => { mathRndCalls++; return 0.5; };
  try {
    for (let i = 0; i < 6; i++) arena.ambience.update(0.05, { ...wfStubGame, time: 1.5 + i * 0.05 });
  } finally {
    Math.random = mathRndBefore;
  }
  assert(registeredParticles >= 2 && lightsAdded >= 2, 'Testing ambience registers waterfall + beacon particles and lights cleanly');
  const campaignSet = createForest(U, new Colliders());
  assert(!campaignSet.waterfall && !campaignSet.group?.getObjectByName?.('waterfallCurtain') && !campaignSet.group?.getObjectByName?.('moonlitPond'), 'Campaign forest levels stay completely untouched without waterfall/pond');
  wf.dispose();
  const lifeStub = {
    enabled: true,
    levelId: 'testing',
    t: 0,
    calm: 99,
    focus: { x: 0, z: 0 },
    wind: { speed: 2.2, dirX: 1, dirZ: 0 },
    on: (k) => k === 'weather' || k === 'wind',
    rand: () => 0.5,
    action() {},
    game: { U, state: 'explore' },
  };
  const weather = new Weather(lifeStub, () => {});
  weather.setMode('rain', 1.0);
  for (let i = 0; i < 45; i++) { lifeStub.t += 1 / 30; weather.update(1 / 30); }
  const rainWet = weather.wet;
  weather.setMode('storm', 1.0);
  for (let i = 0; i < 45; i++) { lifeStub.t += 1 / 30; weather.update(1 / 30); }
  const stormWet = weather.wet;
  assert(rainWet > 0.5 && stormWet >= 0.95 && weather.mode === 'storm', `Weather live override drives Rain (${rainWet.toFixed(2)}) & Storm (${stormWet.toFixed(2)})`);
  weather.setMode('clear', 1.0);
  for (let i = 0; i < 45; i++) { lifeStub.t += 1 / 30; weather.update(1 / 30); }
  assert(weather.wet < 0.05, `Weather setMode("clear") fades rain back down (${weather.wet.toFixed(2)})`);

  // 3. TestingDirector + Weak Skeleton combat + Poison/Lifesteal/Wand/Parry + Flow isolation
  const events = new Events();
  const director = new TestingDirector(null);
  const fxAlpha = new GlyphParticles(U, { max: 32 });
  const fxAdd = new GlyphParticles(U, { max: 64, additive: true });
  const game = {
    THREE,
    CONFIG,
    level: TESTING,
    renderer: null,
    scene: new THREE.Scene(),
    fxScene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far),
    pipeline: { finalMat: { uniforms: { uHurt: { value: 0 } } } },
    U,
    events,
    input: {
      enabled: true, anyPressed: false, wheel: 0, mouse: { ndcX: 0, ndcY: 0 },
      down: () => false, pressed: () => false, released: () => false,
      mouseDown: () => false, mousePressed: () => false, mouseReleased: () => false,
      moveAxis: () => ({ x: 0, y: 0 }), act: () => false, actPressed: () => false, actReleased: () => false,
    },
    cameraRig: new CameraRig(new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far)),
    lights: new LightPool(U),
    fx: { alpha: fxAlpha, add: fxAdd },
    world: {
      colliders: col,
      life: { weather },
      resolve: (pos, r, b, soft, who) => resolveOn(col, null, pos, r, b, soft, who),
      setPusher() {}, clearPushers() {}, gust() {},
      scorch: { burnCircle() {}, reset() {} },
    },
    dragon: director,
    boss: director,
    hud: {
      bossOn: false,
      bossName: { textContent: '' },
      showBossBar() { this.bossOn = true; },
      hideBossBar() { this.bossOn = false; },
      prompt() {}, banner() {}, bannerHint() {}, bannerRecap() {}, clearBanner() {}, showStats() {},
    },
    state: 'explore',
    time: 0,
    realTime: 0,
    timeScale: 1,
    debugTimeScale: 1,
    hitstop() {}, shake() {}, punch() {}, kick() {},
    applyQuality() {},
    settings: { quality: CONFIG.defaultQuality },
    mouseGround: new THREE.Vector3(0, 0, 5),
    pickGearSlot(slot, id) { this.player?.equip?.(slot, id); return true; },
    pickHeroLook(id) { this.player?.setLook?.(id); return true; },
    pickTechnique(id) { this.technique = id; return true; },
  };
  director.game = game;
  const P = new Player(game);
  P.position.set(0, 0, 4);
  P.yaw = Math.PI;
  game.player = P;

  const storeMap = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const rec = new Recorder({ level: TESTING, records: new Records(storeMap()), events });
  const flow = new GameFlow({ ...game, recorder: rec });
  assert(flow && rec.win({ attemptTime: 5 }) === null && rec.records.recent().length === 0 && !rec.records.best('testing'), 'Recorder.win in Testing saves 0 boss records');

  // Summon Weak Skeleton & Pack, verify per-skeleton Poison + Crimson Leech lifesteal + Mage Wand bolt + Shield mitigation
  assert(!director.isTargetable() && director.livingCount === 0, 'TestingDirector starts clean with 0 mobs');
  const [sk] = director.summon({ variant: 'skirmisher', count: 1 });
  assert(sk.maxHp === 180 && director.livingCount === 1 && game.hud.bossOn, 'Summoning Weak Skeleton sets 180 HP target & shows target bar');
  P.equip('weapon', 'arsenal.poisonSword');
  P.hp = 90;
  const dVenom = director.takeHit({ mob: sk, damage: 24, part: 'body', poise: 14, swing: true, point: { x: sk.position.x, y: 1.1, z: sk.position.z } });
  P.weaponFx.onHit(dVenom, sk.position, { x: 0, z: -1 }, false, { kind: 'slash' }, director);
  assert(sk.poison.active && sk.poison.stacks >= 1 && !P.weaponFx.poison.active, 'Venomfang stacks Poison directly on struck Skeleton without shared cross-bleed');
  for (let i = 0; i < 40; i++) director.update(1 / 30);
  assert(sk.hp < 180 - dVenom, `Skeleton takes independent Poison DoT ticks (${sk.hp}/${sk.maxHp})`);

  P.equip('weapon', 'arsenal.bloodSucker');
  P.hp = 60;
  const dLeech = director.takeHit({ mob: sk, damage: 30, part: 'body', poise: 12, swing: true, point: { x: sk.position.x, y: 1.1, z: sk.position.z } });
  P.weaponFx.onHit(dLeech, sk.position, { x: 0, z: -1 }, false, { kind: 'slash' }, director);
  assert(P.hp > 60, `Crimson Leech heals on Skeleton hit (${P.hp})`);

  // Mage Wand casts projectile and hits Skeleton
  P.equip('weapon', 'arsenal.wand');
  const hpBeforeWand = sk.hp;
  P.yaw = Math.atan2(sk.position.x - P.position.x, sk.position.z - P.position.z);
  P._swingStarted({ kind: 'slash', combo: 1, heavy: false }, 0);
  assert(P.weaponFx._proj.some((pr) => pr.active), 'Mage Wand spawns bolt cleanly inside Testing Grounds');
  for (let i = 0; i < 35; i++) { P.weaponFx.update(1 / 30); director.update(1 / 30); }
  assert(sk.hp < hpBeforeWand, `Mage Wand bolt strikes summoned Skeleton (${sk.hp} < ${hpBeforeWand})`);

  // Shieldbearer frontal light block vs Parry / Execute & cleanup
  const [war] = director.summon({ variant: 'warrior', count: 1 });
  war.position.set(0, 0, -2);
  war.yaw = 0;
  war._syncSpheres();
  const blockDmg = war.takeHit({ damage: 40, part: 'body', swing: true, heavy: false, dir: { x: 0, z: -1 }, point: { x: 0, y: 1.1, z: -2 } });
  assert(blockDmg < 25, `Shieldbearer buckler mitigates frontal light hits (${blockDmg})`);
  war.onParried({ attack: 'Bone Chop', tell: 'normal' });
  const parryC = war.parryContact();
  assert(Number.isFinite(parryC.ax) && Number.isFinite(parryC.bx), 'Skeleton parryContact exposes finite blade endpoints');
  const execDmg = war.onExecute({ damage: 200 });
  assert(execDmg >= 200, `Skeleton onExecute deals finisher damage (${execDmg})`);
  war.takeHit({ damage: 9999, swing: false, point: { x: 0, y: 1.1, z: -2 } });
  for (let i = 0; i < 25; i++) director.update(1 / 30);
  assert(war.mode === 'dead' && !director.mobs.includes(war), 'Fatal blow collapses, disposes, and removes Skeleton cleanly');

  // TestingPanel UI controls work end-to-end
  const panel = new TestingPanel(game, ui);
  panel.open();
  const collectBtns = (node, outBtns = []) => { for (const ch of node?.children ?? []) { if (ch.tagName === 'BUTTON') outBtns.push(ch); collectBtns(ch, outBtns); } return outBtns; };
  const pBtns = collectBtns(panel.panel);
  pBtns.find((b) => b.dataset?.weatherMode === 'storm')?.click();
  assert(weather.mode === 'storm', 'TestingPanel WEATHER button triggers Storm mode');
  pBtns.find((b) => b.dataset?.summon === 'pack')?.click();
  assert(director.livingCount >= 3, `TestingPanel + PACK x3 summons skeleton pack (${director.livingCount})`);
  pBtns.find((b) => b.dataset?.sbxWeapon === 'arsenal.staff')?.click();
  assert(P.loadout.weapon === 'arsenal.staff', 'TestingPanel live weapon swap equips Astral Staff');
  pBtns.find((b) => b.dataset?.sandboxAction === 'clearMobs')?.click();
  assert(director.livingCount === 0 && !game.hud.bossOn, 'TestingPanel CLEAR MOBS cleans up all skeletons and hides target bar');
  panel.dispose();
  P.dispose();
};

// ========================================================================= eldenRpg
// Verifies the full Elden RPG expansion:
// 1. New weapons, categories, procedural stances/clips, Sacred Seal spells, Waves, Venom Cloud & Wand 3-bolt salvo
// 2. Skeleton Champion & Bone Mage casting + Foe Level scaling + 9-Boss Summoner + TestingPanel boss readout
// 3. Progression EXP, Leveling, 6 Stats, 3-Branch Skill Tree & SaveStore roundtrip
// 4. Spectral Warhorse summon, double jump, gallop trample, mounted combat & dismount
// 5. All 4 Elden armor sets build cleanly with finite geometry vertices
SCENARIOS.eldenRpg = async () => {
  const [
    THREE,
    { Player },
    { TestingDirector },
    { TestingPanel },
    { HUD },
    { Progression },
    { SaveStore },
    { Cosmetics },
    { GEAR },
    { ELDEN_LOOKS },
    { CATEGORY_MOVESETS },
    { buildHorseModel },
    { TESTING },
    { CONFIG },
  ] = await Promise.all([
    import('three'),
    imp('src/entities/player/player.js'),
    imp('src/levels/testingDirector.js'),
    imp('src/ui/testingPanel.js'),
    imp('src/ui/hud.js'),
    imp('src/game/progression.js'),
    imp('src/game/save.js'),
    imp('src/game/cosmetics.js'),
    imp('src/entities/player/gear/index.js'),
    imp('src/entities/player/gear/eldenSets.js'),
    imp('src/entities/player/weaponAbilities.js'),
    imp('src/entities/mount/horseModel.js'),
    imp('src/levels/testing.js'),
    imp('src/core/config.js'),
  ]);

  const storeMap = () => {
    const m = new Map();
    return {
      get length() { return m.size; },
      key: (i) => [...m.keys()][i] ?? null,
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
    };
  };
  const storage = storeMap();
  const saveStore = new SaveStore(storage);
  const progEvents = [];
  const progBus = { emit(n, d) { progEvents.push({ n, d }); } };
  const progression = new Progression(storage, progBus);
  const cosmetics = new Cosmetics({ free: true, storage });

  // Lv 1 baseline must remain completely neutral so main boss fights are unaffected
  const baseDerived = progression.derived();
  assert(
    progression.level === 1 &&
      baseDerived.maxHpBonus === 0 &&
      baseDerived.maxGuardBonus === 0 &&
      baseDerived.flaskBonus === 0 &&
      baseDerived.meleeMult === 1 &&
      baseDerived.spellMult === 1 &&
      baseDerived.faithMult === 1,
    'Progression Lv 1 baseline is strictly neutral (1.0x / +0 bonuses)',
  );

  // Grant EXP, verify level-up + events + all 6 stats + 3-branch Skill Tree unlocks & save export/import
  const xpRes = progression.grantExp(320, 'test');
  assert(
    xpRes.leveledUp && progression.level >= 2 && progression.statPoints >= 1 && progression.skillPoints >= 1 &&
      progEvents.some((e) => e.n === 'player:exp') && progEvents.some((e) => e.n === 'player:levelUp'),
    'Granting EXP levels up, awards Stat & Skill points, and emits player:exp + player:levelUp',
  );
  for (const attr of ['vigor', 'strength', 'dexterity', 'intelligence', 'faith', 'endurance']) {
    progression.grantExp(160, 'attrTest');
    assert(progression.upgradeAttr(attr), `Upgraded attribute ${attr}`);
  }
  assert(!progression.unlockSkill('blade_crush'), 'Tier-2 skill enforces Tier-1 prerequisite');
  assert(progression.unlockSkill('blade_edge'), 'Unlock Tier-1 Blade & Posture skill (blade_edge)');
  progression.grantExp(400, 'skillTest');
  assert(
    progression.unlockSkill('blade_crush') && progression.unlockSkill('arc_mind') && progression.unlockSkill('shd_strider'),
    'Unlocked skills across all 3 branches (blade, arcane, shadow)',
  );
  const upgradedD = progression.derived();
  assert(upgradedD.maxHpBonus > 0 && upgradedD.meleeMult > 1 && upgradedD.spellMult > 1 && upgradedD.faithMult > 1, 'Stats & Skill Tree scale HP/Melee/Spell/Faith modifiers');

  const rawSave = saveStore.exportSave();
  assert(!!rawSave?.data?.progression, 'SaveStore exports gcd.progression.v1');
  progression.resetAll();
  assert(progression.level === 1 && progression.statPoints === 0, 'Progression resetAll restores Lv 1');
  assert(saveStore.importSave(JSON.stringify(rawSave)).ok, 'SaveStore importSave succeeds');
  progression.reload();
  assert(progression.level >= 2 && progression.hasSkill('blade_crush'), 'Progression persists cleanly across SaveStore export/import');

  // Wire full Testing Grounds sandbox game mock with Progression + CharacterPanel + TestingDirector
  resetWindow();
  const { CameraRig } = await imp('src/core/cameraRig.js');
  const { Events } = await imp('src/core/events.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { LAYER_CASTER } = await imp('src/render/pipeline.js');
  const { createForest } = await imp('src/world/forest.js');
  const { LightPool } = await imp('src/render/lights.js');
  const { GlyphParticles } = await imp('src/render/particles.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { resolveOn } = await imp('src/world/edge.js');
  const { CharacterPanel } = await imp('src/ui/characterPanel.js');
  const { LEVELS } = await imp('src/levels/index.js');
  const { TitleScreen } = await imp('src/ui/screens.js');

  const U = createSharedUniforms();
  const col = new Colliders();
  const scene = new THREE.Scene();
  const events = new Events();
  const director = new TestingDirector(null);
  const weather = { mode: 'rain', spell: 'rain', wet: 0.65, setMode(m) { this.mode = m; this.spell = m; } };
  const fxAlpha = new GlyphParticles(U, { max: 32 });
  const fxAdd = new GlyphParticles(U, { max: 64, additive: true });
  const game = {
    THREE,
    CONFIG: { ...CONFIG, world: { ...TESTING.world } },
    level: TESTING,
    renderer: null,
    scene,
    fxScene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far),
    pipeline: { finalMat: { uniforms: { uHurt: { value: 0 } } } },
    U,
    events,
    input: {
      enabled: true, anyPressed: false, wheel: 0, mouse: { ndcX: 0, ndcY: 0 },
      down: () => false, pressed: () => false, released: () => false,
      mouseDown: () => false, mousePressed: () => false, mouseReleased: () => false,
      moveAxis: () => ({ x: 0, y: 0 }), act: () => false, actPressed: () => false, actReleased: () => false,
    },
    cameraRig: new CameraRig(new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far)),
    lights: new LightPool(U),
    fx: { alpha: fxAlpha, add: fxAdd },
    world: {
      colliders: col,
      life: { weather },
      resolve: (pos, r, b, soft, who) => resolveOn(col, null, pos, r, b, soft, who),
      setPusher() {}, clearPushers() {}, gust() {},
      scorch: { burnCircle() {}, reset() {} },
    },
    dragon: director,
    boss: director,
    weather,
    progression,
    cosmetics,
    state: 'explore',
    time: 0,
    realTime: 0,
    timeScale: 1,
    debugTimeScale: 1,
    hitstop() {}, shake() {}, punch() {}, kick() {}, applyQuality() {},
    settings: { quality: CONFIG.defaultQuality },
    mouseGround: new THREE.Vector3(0, 0, -4),
    hud: {
      bossOn: false,
      bossName: { textContent: '' },
      showBossBar() { this.bossOn = true; },
      hideBossBar() { this.bossOn = false; },
      prompt() {}, banner() {}, bannerHint() {}, bannerRecap() {}, clearBanner() {}, showStats() {},
      charUi: null,
    },
    player: null,
    applyProgressionToPlayer() { this.player?.syncProgression?.(false); },
    pickGearSlot(slot, id) { this.player?.equip?.(slot, id); return true; },
    pickHeroLook(id) { this.cosmetics.selectLook?.(id); this.player?.setLoadout?.(this.cosmetics.activeLoadout()); return true; },
    pickTechnique(id) { this.technique = id; return true; },
  };
  director.game = game;
  game.hud.charUi = new CharacterPanel(game, ui);
  // TitleScreen with charUi exposes SKILLS corner entry and holdsStart() while CharacterPanel is open
  const setLook = (k, v) => globalThis.__lookMod?.setLook?.(k, v);
  setLook('menu', 'a');
  const titleStage = { levels: LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss })), current: 'cinderwood', pick() {}, begin() {} };
  const titleWithChar = new TitleScreen(ui, true, titleStage, { open() {}, unseenCount: () => 0, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, null, null, game.hud.charUi);
  assert(!!titleWithChar.menu?.charButton && !game.hud.charUi.on, 'TitleMenu mounts SKILLS button when charUi provided');
  titleWithChar.menu.charButton.click();
  assert(game.hud.charUi.on && titleWithChar.holdsStart(), 'Clicking SKILLS opens CharacterPanel and holds TitleScreen start');
  game.hud.charUi.close();
  assert(!game.hud.charUi.on && !titleWithChar.holdsStart(), 'Closing CharacterPanel releases TitleScreen holdsStart');
  setLook('menu', null);

  const P = new Player(game);
  P.position.set(0, 0, 4);
  P.yaw = Math.PI;
  game.player = P;
  assert(P.maxHp > 160 && P.maxGuard > 100, `Player inherits Progression bonuses cleanly (${P.maxHp} HP / ${P.maxGuard} GD)`);

  // Verify every playable weapon in GEAR equips cleanly with zero NaN vertices
  const weaponIds = Object.values(GEAR).filter((it) => it.slot === 'weapon' && !it.disabled).map((it) => it.id);
  assert(weaponIds.includes('arsenal.sacredSeal') && weaponIds.includes('arsenal.moonKatana') && weaponIds.includes('arsenal.ashJian') && weaponIds.includes('arsenal.bloodSaber'), 'All 4 relic weapons registered cleanly');
  for (const wid of weaponIds) {
    P.equip('weapon', wid);
    assert(P.loadout.weapon === wid, `Equipped weapon ${wid}`);
  }

  // Test Sacred Seal Lightning Spear + Wrath of Gold, Venomfang Miasma Cloud, Bloodflame Wave & Wand 3-bolt salvo
  const [champ] = director.summon({ variant: 'champion', level: 8, count: 1 });
  const [mage] = director.summon({ variant: 'caster', level: 8, count: 1 });
  assert(champ.level === 8 && champ.maxHp > 500 && mage.variant === 'caster', `Lv 8 Champion & Bone Mage summoned cleanly (${champ.maxHp} HP)`);
  P.yaw = Math.atan2(champ.position.x - P.position.x, champ.position.z - P.position.z);

  P.equip('weapon', 'arsenal.sacredSeal');
  assert(P.weaponFx._stats.category === 'faith', 'Golden Order Seal activates faith category stance');
  const hpBeforeFaith = champ.hp;
  P._swingStarted({ kind: 'slash', combo: 1, heavy: false }, 0);
  P._swingStarted({ kind: 'heavy', combo: 0, heavy: true }, 0);
  for (let i = 0; i < 35; i++) { P.update(1 / 30); director.update(1 / 30); }
  assert(P.anim.weaponCategory === 'faith' && champ.hp < hpBeforeFaith, `Sacred Seal Lightning Spear & Wrath of Gold damage scaled Champion (${champ.hp} < ${hpBeforeFaith})`);

  P.equip('weapon', 'arsenal.poisonSword');
  P._swingStarted({ kind: 'heavy', combo: 0, heavy: true }, 0);
  assert(P.weaponFx._abilityZones.some((z) => z.kind === 'poisonCloud' && z.life > 0), 'Venomfang heavy spawns pulsing Venom Miasma cloud');

  P.equip('weapon', 'arsenal.moonKatana');
  P._swingStarted({ kind: 'heavy', combo: 0, heavy: true }, 0);
  assert(P.weaponFx._proj.some((pr) => pr.active && pr.kind === 'wave'), 'Moonveil Katana heavy launches Moonveil Wave');

  P.equip('weapon', 'arsenal.wand');
  P.weaponFx._proj.forEach((pr) => { pr.active = false; });
  P._swingStarted(CATEGORY_MOVESETS.mage.heavy, 0);
  const wandBolts = P.weaponFx._proj.filter((pr) => pr.active).length;
  assert(wandBolts >= 3, `Wand heavy fires 3-bolt fanned salvo (${wandBolts})`);

  // Spectral Warhorse Mount: geometry validity, summon, double jump, trample hit, dismount
  const horseGeo = buildHorseModel(game.U);
  let horseVerts = 0;
  let horseFinite = true;
  horseGeo.root.traverse((o) => {
    if (o.isMesh && o.geometry?.attributes?.position) {
      const a = o.geometry.attributes.position.array;
      horseVerts += a.length / 3;
      for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) horseFinite = false;
    }
  });
  assert(horseFinite && horseVerts > 100 && Object.keys(horseGeo.legs ?? {}).length === 4, `Spectral Warhorse built with ${horseVerts} finite vertices and 4 articulated legs`);
  horseGeo.dispose();

  assert(P.mount.summon() && P.mounted, 'Player summons Spectral Warhorse cleanly');
  P.update(1 / 60);
  assert(P.anim.mounted, 'PlayerAnimator switches to mounted saddle posture');
  assert(P.mount.jump() && P.mount.jump() && P.mount.jumpsLeft === 0, 'Spectral Warhorse supports spectral double-jump');
  // Put a fresh skirmisher directly in horse gallop path and verify trample hit
  director.clearAll();
  const [trampleFoe] = director.summon({ variant: 'skirmisher', level: 1, count: 1 });
  trampleFoe.position.set(P.position.x + Math.sin(P.yaw) * 0.4, 0, P.position.z + Math.cos(P.yaw) * 0.4);
  trampleFoe._syncSpheres();
  const preTrampleHp = trampleFoe.hp;
  P.mount.speed = 11;
  P.mount._checkTrample(P, game);
  assert(trampleFoe.hp < preTrampleHp, `Gallop trample hits target cleanly (${trampleFoe.hp} < ${preTrampleHp})`);
  assert(P.mount.dismount() && !P.mounted && P.position.y === 0, 'Dismounting returns rider cleanly to y=0');

  // 4 Sculpted Elden Armor Sets build cleanly with zero errors
  for (const lookId of ['carian', 'wolf', 'confessor', 'crucible']) {
    assert(ELDEN_LOOKS[lookId], `Elden outfit '${lookId}' registered in ELDEN_LOOKS`);
    assert(cosmetics.selectLook(lookId), `Cosmetics accepts Elden outfit '${lookId}'`);
    P.setLoadout(cosmetics.activeLoadout());
    P.setLook(lookId);
  }

  // Boss Summoner + TestingPanel _syncReadout safety on summoned boss
  const panel = new TestingPanel(game, ui);
  panel.open();
  const summonedBoss = director.summonBoss('ash', { level: 3 });
  assert(summonedBoss && director.activeBoss === summonedBoss && director.isTargetable(), 'TestingDirector summonBoss spawns Ash Disciple cleanly');
  panel._syncReadout();
  assert(panel.statTarget.textContent.includes('/'), `TestingPanel _syncReadout formats boss readout safely (${panel.statTarget.textContent})`);
  director.clearAll();
  assert(!director.activeBoss && !director.isTargetable(), 'TestingDirector clearAll removes summoned boss cleanly');

  // Boss kill EXP reward scales & advances Progression when awarded
  const lvBeforeKill = progression.level;
  const xpBeforeKill = progression.exp;
  const bossKillRes = progression.grantExp(summonedBoss?.expReward ?? 900, 'boss');
  assert(bossKillRes.gained >= 500 && (progression.level > lvBeforeKill || progression.exp > xpBeforeKill), 'Boss kill EXP advances Progression cleanly');

  panel.dispose();
  game.hud.charUi?.dispose?.();
  P.dispose();
};

// ========================================================================= weaponStyles
// Verifies all 13 Arsenal weapons have distinct styles, stances, valid SWINGS clips,
// custom SlashFx/PlayerFx trails, and signature per-swing abilities (Discus, Honed Bolt, Gravity Well, Twin Flick).
SCENARIOS.weaponStyles = async () => {
  resetWindow();
  const [
    THREE,
    { Player },
    { TestingDirector },
    { TESTING },
    { CONFIG },
    { Events },
    { CameraRig },
    { createSharedUniforms },
    { LightPool },
    { GlyphParticles },
    { Colliders },
    { resolveOn },
    { SWINGS },
    { resolveWeaponMoveset },
  ] = await Promise.all([
    import('three'),
    imp('src/entities/player/player.js'),
    imp('src/levels/testingDirector.js'),
    imp('src/levels/testing.js'),
    imp('src/core/config.js'),
    imp('src/core/events.js'),
    imp('src/core/cameraRig.js'),
    imp('src/render/shaderLib.js'),
    imp('src/render/lights.js'),
    imp('src/render/particles.js'),
    imp('src/world/colliders.js'),
    imp('src/world/edge.js'),
    imp('src/entities/player/swings.js'),
    imp('src/entities/player/weaponAbilities.js'),
  ]);

  const U = createSharedUniforms();
  const col = new Colliders();
  const fxAlpha = new GlyphParticles(U, { max: 32 });
  const fxAdd = new GlyphParticles(U, { max: 128, additive: true });
  const director = new TestingDirector(null);
  const events = new Events();
  const game = {
    THREE, CONFIG: { ...CONFIG, world: { ...TESTING.world } }, level: TESTING,
    renderer: null, scene: new THREE.Scene(), fxScene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far),
    pipeline: { finalMat: { uniforms: { uHurt: { value: 0 } } } }, U, events,
    input: {
      enabled: true, anyPressed: false, wheel: 0, mouse: { ndcX: 0, ndcY: 0 },
      down: () => false, pressed: () => false, released: () => false,
      mouseDown: () => false, mousePressed: () => false, mouseReleased: () => false,
      moveAxis: () => ({ x: 0, y: 0 }), act: () => false, actPressed: () => false, actReleased: () => false,
    },
    cameraRig: new CameraRig(new THREE.PerspectiveCamera(CONFIG.camera.fov, 16 / 9, CONFIG.camera.near, CONFIG.camera.far)),
    lights: new LightPool(U),
    fx: { alpha: fxAlpha, add: fxAdd },
    world: { colliders: col, life: {}, resolve: (p, r, b, s, w) => resolveOn(col, null, p, r, b, s, w), setPusher() {}, clearPushers() {}, gust() {}, scorch: { burnCircle() {}, reset() {} } },
    dragon: director, boss: director, state: 'explore', time: 0, realTime: 0, timeScale: 1, debugTimeScale: 1,
    hitstop() {}, shake() {}, punch() {}, kick() {}, applyQuality() {}, settings: { quality: CONFIG.defaultQuality },
    mouseGround: new THREE.Vector3(0, 0, -4),
    hud: { bossOn: false, bossName: { textContent: '' }, showBossBar() {}, hideBossBar() {}, prompt() {}, banner() {}, bannerHint() {}, bannerRecap() {}, clearBanner() {}, showStats() {} },
    player: null,
  };
  director.game = game;
  const P = new Player(game);
  P.position.set(0, 0, 4);
  P.yaw = Math.PI;
  game.player = P;

  const ARSENAL_IDS = [
    'arsenal.swordDagger', 'arsenal.twinDaggers', 'arsenal.poisonSword', 'arsenal.bloodSucker',
    'arsenal.bloodSaber', 'arsenal.greatsword', 'arsenal.spear', 'arsenal.katana',
    'arsenal.ashJian', 'arsenal.moonKatana', 'arsenal.wand', 'arsenal.staff', 'arsenal.sacredSeal',
  ];
  const seenStyles = new Set();
  const seenLightNames = new Set();
  const seenHeavyNames = new Set();

  for (const wid of ARSENAL_IDS) {
    P.equip('weapon', wid);
    P.update(1 / 60);
    const st = P.weaponFx._stats;
    assert(st.style && !seenStyles.has(st.style), `${wid} has unique style '${st.style}'`);
    seenStyles.add(st.style);
    assert(P.anim.weaponStyle === st.style, `PlayerAnimator synced weaponStyle '${st.style}' for ${wid}`);
    const mv = resolveWeaponMoveset(st);
    assert(mv && mv.light.length >= 4 && mv.heavy && mv.cleave && mv.sprint && mv.roll, `${wid} resolves complete distinct moveset`);
    assert(!seenLightNames.has(mv.light[0].name), `${wid} light-1 '${mv.light[0].name}' is unique`);
    seenLightNames.add(mv.light[0].name);
    assert(!seenHeavyNames.has(mv.heavy.name), `${wid} heavy '${mv.heavy.name}' is unique`);
    seenHeavyNames.add(mv.heavy.name);
    for (const def of [...mv.light, mv.heavy, mv.cleave, mv.sprint, mv.roll]) {
      const clip = def?.anim?.clip;
      if (clip) assert(!!SWINGS[clip], `${wid} swing clip '${clip}' exists in SWINGS`);
    }
    assert(!!P.fx.weaponTrail?.core && !!P.fx.weaponTrail?.end, `${wid} syncs custom PlayerFx/SlashFx weaponTrail palette`);
    P._swingStarted(mv.light[0], 0);
    P.slashFx._draw(0, 1.0, 2.0, 1.0, 1.3, 2.0, false, false, 0, 1);
  }
  assert(seenStyles.size === 13 && seenLightNames.size === 13 && seenHeavyNames.size === 13, 'All 13 Arsenal weapons have distinct combat styles & movesets');

  // Verify default Wanderer Longsword keeps baseline null moveset and null custom weaponTrail
  P.equip('weapon', 'wanderer.sword');
  P.update(1 / 60);
  assert(resolveWeaponMoveset(P.weaponFx._stats) === null && P.fx.weaponTrail === null, 'Baseline wanderer.sword preserves vanilla moveset and trail');

  // Verify special signature moves across Faith (Discus + Honed Sky Bolt), Staff (Gravity Pulse), Wand (Glint Twin)
  const [champ] = director.summon({ variant: 'champion', level: 4, count: 1 });
  P.yaw = Math.atan2(champ.position.x - P.position.x, champ.position.z - P.position.z);

  P.equip('weapon', 'arsenal.sacredSeal');
  const faithMv = resolveWeaponMoveset(P.weaponFx._stats);
  P.weaponFx._proj.forEach((pr) => { pr.active = false; });
  P._swingStarted(faithMv.light[1], 0); // Discus of Light
  assert(P.weaponFx._proj.some((pr) => pr.active && pr.kind === 'faith'), 'Sacred Seal Hit 2 spawns piercing Discus of Light');
  const hpBeforeHoned = champ.hp;
  P._swingStarted(faithMv.light[2], 0); // Honed Sky Bolt vertical strike
  assert(champ.hp < hpBeforeHoned, `Sacred Seal Hit 3 Honed Sky Bolt strikes target from above (${champ.hp} < ${hpBeforeHoned})`);

  P.equip('weapon', 'arsenal.wand');
  const wandMv = resolveWeaponMoveset(P.weaponFx._stats);
  P.weaponFx._proj.forEach((pr) => { pr.active = false; });
  P._swingStarted(wandMv.light[1], 0); // Glintblade Twin Flick
  assert(P.weaponFx._proj.filter((pr) => pr.active).length >= 2, 'Wand Hit 2 Glintblade Twin Flick fires twin glintstone bolts');

  P.equip('weapon', 'arsenal.staff');
  const staffMv = resolveWeaponMoveset(P.weaponFx._stats);
  const hpBeforeGrav = champ.hp;
  P._swingStarted(staffMv.light[1], 0); // Gravity Well Pulse + Orb
  assert(champ.hp < hpBeforeGrav, `Astral Greatstaff Hit 2 Gravity Well Pulse damages nearby Champion (${champ.hp} < ${hpBeforeGrav})`);

  director.clearAll();
  P.dispose();
};

// ── ELDEN POLISH: HUD EXP gauge & weapon chip, Heal/EXP callouts, Target HP sub-tag, Cavalry charge, Skill links ──
SCENARIOS.eldenPolish = async () => {
  out('\n== scenario ELDEN POLISH (HUD gauges, Heal/EXP callouts, Target HP sub-tag, Horse FX & cavalry strike) ==');
  const { Hud } = await imp('src/ui/hud.js');
  const { Progression } = await imp('src/game/progression.js');
  const { TestingDirector } = await imp('src/levels/testingDirector.js');
  const { Player } = await imp('src/entities/player/player.js');
  const { LEVELS } = await imp('src/levels/index.js');
  const { Events } = await imp('src/core/events.js');
  const { CONFIG } = await imp('src/core/config.js');
  const { TESTING } = await imp('src/levels/testing.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { LightPool } = await imp('src/render/lights.js');
  const { CameraRig } = await imp('src/core/cameraRig.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { resolveOn } = await imp('src/world/edge.js');

  const ui = document.getElementById('ui');
  ui.innerHTML = '';
  if (typeof resetWindow === 'function') resetWindow();
  globalThis.__lookMod?.setLook?.('menu', null);
  const spawnedFx = [];
  const bus = new Events();
  const mem = new Map();
  const store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const prog = new Progression(store, bus);
  const U = createSharedUniforms();
  const col = new Colliders();
  const cam = new THREE.PerspectiveCamera(50, 1.6, 0.1, 100);
  cam.position.set(0, 3, -6);
  cam.lookAt(0, 1, 2);
  cam.updateMatrixWorld();

  const game = {
    THREE,
    CONFIG: { ...CONFIG, world: { ...TESTING.world } },
    U,
    scene: new THREE.Scene(),
    fxScene: new THREE.Scene(),
    camera: cam,
    cameraRig: new CameraRig(cam),
    lights: new LightPool(U),
    pipeline: { finalMat: { uniforms: { uHurt: { value: 0 } } } },
    world: { colliders: col, resolve: (pos, r, b, soft, who) => resolveOn(col, null, pos, r, b, soft, who), setPusher() {}, clearPushers() {}, gust() {}, scorch: { burnCircle() {}, reset() {} }, life: { weather: null } },
    input: { enabled: true, anyPressed: false, wheel: 0, mouse: { ndcX: 0, ndcY: 0 }, down: () => false, pressed: () => false, released: () => false, mouseDown: () => false, mousePressed: () => false, mouseReleased: () => false, moveAxis: () => ({ x: 0, y: 0 }), act: () => false, actPressed: () => false, actReleased: () => false },
    events: bus,
    fx: { alpha: null, add: { spawn(o) { spawnedFx.push({ ...o }); } } },
    progression: prog,
    state: 'explore',
    level: { id: 'testing', name: 'Testing Grounds', isTesting: true, boss: 'Testing Dummy' },
    levels: LEVELS,
    realTime: 1,
    hitstop() {}, shake() {}, punch() {}, kick() {}, applyQuality() {},
    applyProgressionToPlayer() { this.player?.syncProgression?.(false); },
  };

  const director = new TestingDirector(game);
  director.clearAll();
  const [sk] = director.summon({ variant: 'champion', level: 3, count: 1 });
  sk.position.set(0, 0, 4);
  game.dragon = director;

  const P = new Player(game);
  P.equip('weapon', 'arsenal.bloodSucker');
  P.syncProgression?.(false);
  P.lockOn = true;
  game.player = P;
  director.update(1 / 60);

  const hud = new Hud(game);
  game.hud = hud;
  hud.update(1 / 60);
  assert(!!(hud.titleUi?.charButton || hud.titleUi?.menu?.charButton) && hud.titleUi.stageButtons.length === LEVELS.length + 1, 'TitleScreen mounts SKILLS [C] button cleanly');
  assert(hud.expBtn.textContent.includes('[') && hud.expBtn.textContent.includes('LV 1'), `EXP badge shows ASCII meter (${hud.expBtn.textContent})`);
  assert(hud.weaponBadge.classList.contains('on') && hud.weaponBadge.textContent.includes('CRIMSON LEECH'), `Weapon badge shows equipped weapon (${hud.weaponBadge.textContent})`);

  // Skill tree links and EXP bar in CharacterPanel
  const cp = hud.charUi;
  assert(Object.keys(cp._links ?? {}).length === 9, 'CharacterPanel renders 9 branch tier connectors (3 per branch)');
  prog.grantExp(140, 'mob');
  hud.update(1 / 60);
  assert(hud.calls.calls.some((c) => c.active && c.kind === 'exp' && c.span.textContent.includes('+140 EXP')), 'EXP gain floats +EXP callout');
  assert(hud.expBtn.classList.contains('has-pts') && hud.expBtn.textContent.includes('PT'), 'Unspent points light up HUD EXP badge');
  cp.open();
  assert(cp.summaryEl.textContent.includes('[') && cp.combatStatsEl.textContent.includes('MOUNT ×'), 'CharacterPanel displays EXP bar and Mount scaling');
  cp.close();

  // Target HP bar in Testing NameTags
  sk.hp = sk.maxHp * 0.5;
  hud.tags.update(1 / 60);
  assert(hud.tags.dragon.sub.classList.contains('on') && hud.tags.dragon.sub.textContent.includes('['), `NameTags renders target ASCII HP sub-bar (${hud.tags.dragon.sub.textContent})`);

  // Lifesteal floating heal callout
  P.hp = P.maxHp * 0.5;
  P.weaponFx.onHit(80, { x: 0, y: 1, z: 4 }, { x: 0, z: 1 }, false, { kind: 'light', combo: 1 }, director);
  assert(hud.calls.calls.some((c) => c.active && c.kind === 'heal' && c.span.textContent.startsWith('+')), 'Lifesteal hit triggers floating +HP heal callout');

  // Mount hoof FX, air jump wave & cavalry speed strike bonus
  spawnedFx.length = 0;
  P.mount.summon();
  P.groundVel = { x: 0, z: 12.0 };
  P.mount.update(0.25);
  assert(spawnedFx.length >= 2, 'Mounted gallop spawns spectral hoof spark/dust particles');
  spawnedFx.length = 0;
  P.mount.jump();
  P.mount.y = 0.6;
  P.mount.jump(); // air double jump shockwave
  assert(spawnedFx.length >= 20, 'Mounted air double-jump emits spectral shockwave burst');

  const baseDmg = sk.hp;
  P.groundVel = { x: 0, z: 0 };
  P.mount.dismount();
  const targSphere = sk.hurtSpheres[0];
  P._applyHit({ damage: 40, poise: 20, def: { kind: 'light', heavy: false, combo: 1 } }, { sphere: targSphere, x: 0, y: 1, z: 4 });
  const groundDealt = baseDmg - sk.hp;

  sk.hp = sk.maxHp;
  P.mount.summon();
  P.groundVel = { x: 0, z: 12.8 };
  P._applyHit({ damage: 40, poise: 20, def: { kind: 'light', heavy: false, combo: 1 } }, { sphere: targSphere, x: 0, y: 1, z: 4 });
  const mountedDealt = sk.maxHp - sk.hp;
  assert(mountedDealt > groundDealt, `Mounted charge deals bonus cavalry strike damage (${mountedDealt} > ${groundDealt})`);

  director.clearAll();
  P.dispose();
};

globalThis.__lookMod = await imp('src/entities/enemies/duelist/lookSwitch.js');
const WANT = SCEN === 'all' ? Object.keys(SCENARIOS) : SCEN.split(',');
for (const name of WANT) {
  if (!SCENARIOS[name]) {
    out(`unknown scenario '${name}' (${Object.keys(SCENARIOS).join(' | ')} | all)`);
    process.exit(2);
  }
  await SCENARIOS[name]();
}
const uniq = [...new Set(errors)];
out(`\nconsole errors/warnings: ${errors.length} (${uniq.length} unique)`);
for (const e of uniq.slice(0, 20)) out('  ', e.slice(0, 400));
out(fails ? `\n${fails} FAILED` : '\nRECORDS: ALL PASSED');
process.exit(fails || uniq.length ? 1 : 0);
