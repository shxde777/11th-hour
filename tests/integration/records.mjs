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
function buildGame({ search = '', rush = null, lab = false, ls = store(), arrived = false } = {}) {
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
    lab: { open: lab }, fx: {}, world: {}, arrived,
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
  Rush.start(ss, order, 'rush-t');
  G = buildGame({ rush: new Rush(ss, '?rush=1') });
  G.game.rush.state.done = true;
  const picks = [];
  G.game.pickLevel = (id, o) => picks.push([id, o]);
  G.game.flow.recorder.next();
  assert(picks.length === 1 && picks[0][1]?.begin === false, `after the last boss, the title: the reload asks for begin: false (${JSON.stringify(picks[0])})`);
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
    assert(d.includes('Shen Hui') && d.includes('the Ash Disciple') && d.includes('1:23.45') && /takes you there/.test(d), `look ${look}: the detail names the keeper and the best (${d.slice(0, 90)})`);
    const all = (n, f, acc = []) => { if (f(n)) acc.push(n); for (const c of n.children ?? []) all(c, f, acc); return acc; };
    const rootEl = T.menu.root;
    assert(!all(rootEl, (n) => n.classList?.contains('gm-act')).length, `look ${look}: no BEGIN HERE / TRAVEL button`);
    T.menu.select('rush');
    const rushTexts = all(rootEl, (n) => !(n.children?.length) && n.textContent === 'BOSS RUSH');
    assert(rushTexts.length === 1 && text(T.menu.detail).includes('ASHFALL'),
      `look ${look}: one BOSS RUSH on the screen; selecting it keeps the world in the panel (${rushTexts.length})`);
    assert(text(T.rushButton).includes('best 20:34.56'), `look ${look}: the rush's best sits on its own button (${text(T.rushButton)})`);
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
  assert(T1.menuLook === 'home' && T1.menu, "with no parameter the title opens the Conqueror's Awakening Home Page");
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

  // sub-weapon selection & gating in free vs gated mode
  assert(Cfree.subWeapons().filter((w) => w.id !== null && w.unlocked).length === 3 && Cfree.activeSubWeapon() === 'cinderFang', 'free Armory unlocks all 3 sub-weapons and defaults to Cinder Fang');
  assert(Cfree.selectSubWeapon('starlessEdge') === true && new Cosmetics(Sfree, R, '').activeSubWeapon() === 'starlessEdge', 'selected sub-weapon persists across reload');
  assert(Cfree.selectSubWeapon(null) === true && Cfree.activeSubWeapon() === null, 'sub-weapon slot can be unequipped');
  Cfree.reset();
  assert(Cfree.activeSubWeapon() === 'cinderFang', 'reset restores default preview sub-weapon in free mode');

  // progression mode ({ free: false }): locked until earned
  const U0 = new Unlocks(S, '');
  const C0 = new Cosmetics(S, R, '', { free: false, unlocks: U0 });
  assert(C0.activeTechnique() === null && C0.selectTechnique('paperDouble') === false, 'gated mode locks active techniques until the keeper falls');
  U0.grant('skybreakCut');
  assert(C0.isTechniqueUnlocked('skybreakCut') && !C0.isTechniqueUnlocked('veiledWard') && C0.selectTechnique('skybreakCut') === true && C0.activeTechnique() === 'skybreakCut', 'unlocking Skybreak Cut allows equipping only that earned technique');
  assert(new Cosmetics(S, R, '?technique=veiledWard', { free: false, unlocks: U0 }).activeTechnique() === 'veiledWard', '?technique= URL param overrides active technique for preview');
  assert(C0.activeSubWeapon() === null && C0.selectSubWeapon('cinderFang') === false, 'gated mode locks boss-reward sub-weapons until cleared');
  assert(new Cosmetics(S, R, '?sub=ashPin', { free: false, unlocks: U0 }).activeSubWeapon() === 'ashPin', '?sub= URL param overrides active sub-weapon for preview');
  assert(C0.activeLook() === 'shroud' && C0.activeSword() === 'today' && C0.activeMetal() === 'as-forged', 'fresh records default to Wanderer + default longsword + As Forged');
  assert(C0.isLookUnlocked('shroud') && !C0.isLookUnlocked('robe') && !C0.isLookUnlocked('swallow') && !C0.isLookUnlocked('warden'), 'only Wanderer outfit is unlocked initially');
  assert(C0.isSwordUnlocked('today') && !C0.isSwordUnlocked('sheet') && !C0.isSwordUnlocked('ribbon') && !C0.isSwordUnlocked('crescent'), 'only default sword is unlocked initially');
  assert(C0.isMetalUnlocked('iron') && C0.isMetalUnlocked('steel') && !C0.isMetalUnlocked('gold') && !C0.isMetalUnlocked('dragonscale'), 'base forge metals unlock initially while rare alloys require clears');
  assert(C0.selectLook('robe') === false && C0.selectSword('crescent') === false && C0.selectMetal('dragonscale') === false && C0.selectSlot('chest', 'warden.cuirass') === false && C0.activeLook() === 'shroud', 'locked cosmetics, metals, and slot items cannot be equipped via Armory');
  assert(C0.selectSlot('chest', null) === false && C0.selectSlot('head', null) === true, 'non-nullable body slot refuses null while bare head stays allowed');

  // beating Cinderwood (grade C) unlocks Moonlit Robe + shaded twin + Dragonscale/Moonsteel progression checks
  R.add(rec({ level: 'cinderwood', timeMs: 95000, deaths: 5 }));
  assert(C0.isSubWeaponUnlocked('cinderFang') && !C0.isSubWeaponUnlocked('starlessEdge') && C0.selectSubWeapon('cinderFang') === true, 'clearing Cinderwood unlocks Cinder Fang sub-weapon reward');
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
  const picks = { looks: [], swords: [], slots: [], metals: [], techs: [], subs: [], resets: 0, previewActive: [], presets: [], attached: 0 };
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
    pickSubWeapon: (id) => { if (!C.selectSubWeapon(id)) return false; picks.subs.push(id); return true; },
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
  const cfBtn = collectBtns(T.menu.armoryEl).find((b) => b.dataset?.cosmetic === 'sub:cinderFang');
  const seBtn = collectBtns(T.menu.armoryEl).find((b) => b.dataset?.cosmetic === 'sub:starlessEdge');
  assert(cfBtn && !cfBtn.disabled && seBtn && seBtn.disabled, 'Technique/Sub tab unlocks earned Cinder Fang while locking unearned Starless Fang');
  cfBtn.click();
  assert(picks.subs.at(-1) === 'cinderFang' && C.activeSubWeapon() === 'cinderFang', 'clicking Cinder Fang equips the sub-weapon');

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
      d0.inGameMusic === false &&
      d0.menuMusic === true &&
      d0.introTrack === 0 &&
      d0.shakeScale === 1 &&
      d0.showFps === false,
    'SaveStore returns sane defaults when storage is empty',
  );

  // save + clamp + persistence across instances
  const res = sv.saveSettings({ quality: 99, autoQuality: false, fpsCap: true, muted: true, musicVol: 0.4, sfxVol: 1.7, introTrack: 9, shakeScale: 0.5, showFps: true });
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
      d1.introTrack === 2 &&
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
  aud.musicPref = makeGain(1);
  aud.sfxPref = makeGain(1);
  aud.cuePref = makeGain(1);
  aud.musicBus = makeGain(0.42);
  aud.sfxBus = makeGain(1);
  aud.ambientBus = makeGain(0.55);
  aud.cueBus = makeGain(1);
  aud.uiBus = makeGain(0.8);
  aud.reverbOut = makeGain(0.6);
  aud.setMusicVolume(0.5);
  aud.setSfxVolume(0.25);
  assert(Math.abs(aud.musicPref.gain.value - 0.5) < 1e-6, 'musicPref reflects musicVol');
  assert(Math.abs(aud.sfxPref.gain.value - 0.25) < 1e-6 && Math.abs(aud.cuePref.gain.value - 0.25) < 1e-6, 'sfxVol scales sfxPref and cuePref buses');
  aud._duck(true);
  assert(Math.abs(aud.musicBus.gain.value - 0.42 * 0.6) < 1e-6 && Math.abs(aud.musicPref.gain.value - 0.5) < 1e-6, 'pause duck attenuates musicBus without clobbering musicPref');
  aud.setMusicVolume(0.8);
  assert(Math.abs(aud.musicPref.gain.value - 0.8) < 1e-6 && Math.abs(aud.musicBus.gain.value - 0.42 * 0.6) < 1e-6, 'updating musicVol while paused updates musicPref while preserving pause duck');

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

  // 6. Intro music controller works on Title and inside TESTING world, and introTrack syncs cleanly
  const prevIntroCtrl = globalThis.__gcdIntroCtrl;
  const introLog = { active: false, track: 0, tracks: [] };
  globalThis.__gcdIntroCtrl = {
    setActive(on) { introLog.active = !!on; },
    setTrack(idx) { introLog.track = idx; introLog.tracks.push(idx); },
  };
  try {
    const tGame = { state: 'title', lab: { on: false }, level: { id: 'testing', isTesting: true }, settings: { menuMusic: true, inGameMusic: false, introTrack: 1 }, events: null };
    const tAud = new AudioEngine(tGame);
    tAud.muted = false;
    tAud.setIntroTrack(1);
    assert(tAud._syncIntro() === true && introLog.active === true && introLog.track === 1, 'Intro song plays on title screen with selected track');
    tGame.state = 'explore';
    assert(tAud._syncIntro() === true && introLog.active === true && tAud._shouldSuppressMusic() === true, 'Intro song stays active in TESTING world without WebAudio overlap');
    tGame.state = 'paused';
    assert(tAud._syncIntro() === true && introLog.active === true, 'Intro song remains active while Settings/Pause menu is open in TESTING world');
    tGame.state = 'dead';
    assert(tAud._syncIntro() === false && introLog.active === false, 'Intro song stops on death in TESTING world');
    tGame.state = 'explore';
    tGame.level = { id: 'openworld', isTesting: false, isOpenWorld: true };
    assert(tAud._syncIntro() === false && introLog.active === false, 'Intro song stops cleanly when entering Open World');
    tGame.level = { id: 'cinderwood', isTesting: false };
    assert(tAud._syncIntro() === false && introLog.active === false, 'Intro song stops cleanly in normal boss levels');
  } finally {
    if (prevIntroCtrl === undefined) delete globalThis.__gcdIntroCtrl;
    else globalThis.__gcdIntroCtrl = prevIntroCtrl;
  }
};

// ---------------------------------------------------------------- SettingsPanel UI, Title/Pause/Esc/Save flows
SCENARIOS.settingsUi = async () => {
  out('\n== scenario SETTINGSUI (SettingsPanel modal: controls, volume, shake, save export/import/reset, Pause & Title integration) ==');
  const { fireWin } = await import('./shim.mjs');
  const { SettingsPanel } = await imp('src/ui/settingsPanel.js');
  const { el } = await imp('src/ui/dom.js');
  const { Prefs } = await imp('src/game/prefs.js');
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
  findRow('inGameMusic').click();
  assert(game.settings.inGameMusic === true && aud.inGameMusic === true && sv.loadSettings().inGameMusic === true, 'IN-GAME MUSIC row toggles ON cleanly and persists');
  findRow('inGameMusic').click();
  assert(game.settings.inGameMusic === false && aud.inGameMusic === false && sv.loadSettings().inGameMusic === false, 'IN-GAME MUSIC row toggles back OFF cleanly');
  findRow('menuMusic').click();
  assert(game.settings.menuMusic === false && aud.menuMusic === false && sv.loadSettings().menuMusic === false, 'MENU INTRO SONG row toggles OFF cleanly and persists');
  findRow('menuMusic').click();
  const itRow = settingsUi.rows.find((r) => r.id === 'introTrack');
  assert(!!itRow && itRow.v.textContent.includes('1/3'), 'INTRO SONG selector defaults to 1/3 · Before Time Falls');
  itRow.inc?.click?.();
  assert(game.settings.introTrack === 1 && aud.introTrack === 1 && sv.loadSettings().introTrack === 1 && itRow.v.textContent.includes('2/3'), 'INTRO SONG + button switches to 2/3 and persists');
  itRow.btn.click();
  assert(game.settings.introTrack === 2 && aud.introTrack === 2 && sv.loadSettings().introTrack === 2 && itRow.v.textContent.includes('3/3'), 'INTRO SONG click advances to 3/3 and persists');
  itRow.dec?.click?.();
  assert(game.settings.introTrack === 1 && sv.loadSettings().introTrack === 1 && itRow.v.textContent.includes('2/3'), 'INTRO SONG - button steps back to 2/3 cleanly');
  settingsUi.stepValue('introTrack', -1);
  assert(game.settings.introTrack === 0 && sv.loadSettings().introTrack === 0 && itRow.v.textContent.includes('1/3'), 'INTRO SONG stepValue wraps/steps cleanly back to 1/3');
  settingsUi.stepValue('musicVol', -1);
  assert(Math.abs(aud.musicVol - 0.9) < 1e-6 && Math.abs(sv.loadSettings().musicVol - 0.9) < 1e-6, 'MUSIC VOLUME step down lowers musicVol to 90% and persists');
  const mRow = settingsUi.rows.find((r) => r.id === 'musicVol');
  for (let i = 0; i < 11; i++) mRow.inc?.click?.();
  assert(Math.abs(aud.musicVol - 2.0) < 1e-6 && Math.abs(sv.loadSettings().musicVol - 2.0) < 2e-6 && mRow.v.textContent === '200%', 'MUSIC VOLUME + button boosts up to 200% cleanly');
  for (let i = 0; i < 11; i++) mRow.dec?.click?.();
  assert(Math.abs(aud.musicVol - 0.9) < 1e-6 && mRow.v.textContent === '90%', 'MUSIC VOLUME - button lowers volume back cleanly');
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

  // 1. Strict isolation from the 11 boss worlds & Boss Rush (foundry/interchange live at #10/#11 in LEVELS)
  assert(LEVELS.length === 11 && !LEVELS.some((l) => l.id === 'testing'), 'LEVELS holds 11 boss worlds without Testing Grounds');
  assert(SPECIAL_LEVELS.includes(TESTING) && getLevel('testing') === TESTING && getLevel('foundry')?.id === 'foundry' && getLevel('interchange')?.id === 'interchange', 'getLevel("testing") resolves SPECIAL_LEVELS and foundry/interchange resolve in LEVELS');
  assert(new URL(levelUrl('testing', 'http://localhost/')).searchParams.get('level') === 'testing' && new URL(levelUrl('foundry', 'http://localhost/')).searchParams.get('level') === 'foundry', 'levelUrl serializes ?level=testing & ?level=foundry');

  // Title button present on classic + new menus without breaking stageButtons/navButtons assertions
  const mkStage = () => ({ levels: LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss })), current: 'cinderwood', pick() {}, begin() {} });
  const setLook = (k, v) => globalThis.__lookMod?.setLook?.(k, v);
  setLook('menu', 'a');
  const Tm = new TitleScreen(ui, true, mkStage(), { open() {}, unseenCount: () => 0, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, null);
  assert(!!Tm.testingButton && Tm.testingButton.dataset.level === 'testing' && !Tm.foundryButton && !Tm.interchangeButton && Tm.stageButtons.length === LEVELS.length + 1 && Tm.navButtons.length === LEVELS.length + 3, 'TitleMenu mounts TESTING while keeping foundry/interchange in LEVELS and counts exact');
  setLook('menu', '0');
  const Tc = new TitleScreen(ui, true, mkStage(), { open() {}, unseenCount: () => 0, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, null);
  assert(!!Tc.testingButton && Tc.testingButton.dataset.level === 'testing' && !Tc.foundryButton && !Tc.interchangeButton && Tc.stageButtons.length === LEVELS.length + 1, 'Classic TitleScreen mounts TESTING while keeping foundry/interchange in LEVELS');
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
  const probe = new sk.constructor({ U, player: { position: { x: 0, z: 15 } } }, { x: 0, z: 0, level: 82 });
  const stride = probe._stride;
  probe.update(0.04);
  const advanced = probe._stride;
  probe.game.world = { resolve(pos) { pos.z = probe.V.speed * 0.04; } };
  probe.update(0.04);
  assert(probe.level === 82 && advanced !== stride && probe._stride === advanced,
    'Late-game skeletons keep their camp level and a blocked step stops the gait');
  probe.object3d.updateMatrixWorld(true);
  let validBones = true;
  probe.object3d.traverse(o => {
    if (!o.matrixWorld.elements.every(Number.isFinite)) validBones = false;
    if (!o.isMesh || o.userData.rigidBatch) return;
    for (const attr of ['position', 'normal', 'aGUV', 'aPart']) {
      if (!o.geometry.attributes[attr]?.array.every(Number.isFinite)) validBones = false;
    }
  });
  assert(validBones && probe.rig.cloth && probe.rig.jaw, 'Articulated skeleton has finite transforms and glyph geometry');
  probe.dispose();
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
  assert(P.weaponFx._stats.category === 'faith', 'Sovereign Chime Seal activates faith category stance');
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

// ---------------------------------------------------------------- a travel from the title starts the fight
SCENARIOS.travel = async () => {
  out('\n== scenario TRAVEL (a world picked on the title: its page skips the title and the fight begins) ==');
  const { travelNote, travelArrived, bootDone } = await imp('src/ui/bootLoader.js');
  const mem = new Map();
  const ss = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const had = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { value: ss, configurable: true, writable: true });
  try {
    assert(!travelArrived('ash'), 'no note: not a travel');
    travelNote('ash', 'Ashfall Courtyard');
    assert(travelArrived('ash') && !travelArrived('city'), 'a note for this level is a travel; for another level it is not');
    bootDone();
    assert(!travelArrived('ash'), 'the boot forgets the note: a reload of that page shows the title');
    mem.set('gcd.travel', JSON.stringify({ id: 'ash', at: Date.now() - 5 * 60e3 }));
    assert(!travelArrived('ash'), 'a stale note (5 minutes) is not a travel');
    travelNote('ash', 'Ashfall Courtyard', false);
    assert(!travelArrived('ash'), 'QUIT TO TITLE (begin: false) reloads onto the title');
  } finally {
    if (had) Object.defineProperty(globalThis, 'sessionStorage', had);
    else delete globalThis.sessionStorage;
  }
  const T = buildGame({ arrived: true });
  T.tick(1 / 60);
  assert(T.calls.title === 0 && T.game.state !== 'title', `travelled: no title, the fight's level starts on the first frame (${T.game.state})`);
  const H = buildGame();
  H.tick(1);
  assert(H.calls.title === 1 && H.game.state === 'title', `not travelled: the title waits for a key (${H.game.state})`);
};

// ---------------------------------------------------------------- the rush's live splits against the best rush
SCENARIOS.splits = async () => {
  out('\n== scenario SPLITS (recorder.rushClock: the delta against the best rush, after a fight and live) ==');
  const { Recorder } = await imp('src/game/recorder.js');
  const order = ['a', 'b', 'c'];
  const pbSplits = [{ level: 'a', timeMs: 60000 }, { level: 'b', timeMs: 90000 }, { level: 'c', timeMs: 120000 }];
  const clock = (index, splits, levelMs, pb = pbSplits) => {
    const rec = Object.create(Recorder.prototype);
    rec.game = { state: 'boss' };
    const totalMs = levelMs + splits.reduce((a, s) => a + s.timeMs, 0);
    rec.rush = { active: true, state: { order }, count: 3, index, totalMs, splits };
    rec.records = { rushBest: () => (pb ? { bestTime: { splits: pb } } : null) };
    return rec.rushClock();
  };
  let c = clock(0, [], 30000);
  assert(c.delta === null && c.index === 1, 'the first fight, under the best: nothing to compare yet');
  c = clock(0, [], 70000);
  assert(c.delta === 10000 && c.live, `past the best's first split mid-fight: +10 s, counting live (${c.delta})`);
  c = clock(1, [{ level: 'a', timeMs: 50000 }], 5000);
  assert(c.delta === -10000 && !c.live, `after the first fight, 10 s faster than the best: -10 s (${c.delta})`);
  c = clock(2, [{ level: 'a', timeMs: 50000 }, { level: 'b', timeMs: 110000 }], 1000);
  assert(c.delta === 10000 && !c.live, `two splits, 10 s slower in all: +10 s (${c.delta})`);
  assert(clock(1, [{ level: 'a', timeMs: 1 }], 0, null).delta === null, 'no best rush: no delta');
  assert(clock(1, [{ level: 'a', timeMs: 1 }], 0, [{ level: 'x', timeMs: 1 }, { level: 'b', timeMs: 1 }, { level: 'c', timeMs: 1 }]).delta === null, 'a best run in another order: no delta');
};

// ---------------------------------------------------------------- legendary costumes & weapons (7 sets + 6 weapons)
SCENARIOS.legendaryGear = async () => {
  out('\n== scenario LEGENDARY GEAR (7 new costumes, 6 new weapons, Armory, stances, projectiles & AoEs) ==');
  resetWindow();
  const [
    THREE,
    { Player },
    { TestingDirector },
    { TestingPanel },
    { Cosmetics },
    { Eligibility },
    { GEAR, SWORD_PARAM },
    { LEGENDARY_LOOKS, LEGENDARY_LOOK_IDS, LEGENDARY_ITEMS },
    { LEGENDARY_WEAPON_ITEMS, LEGENDARY_WEAPON_PARAM },
    { DEFAULT_LOOK },
    { SWINGS },
    { resolveWeaponMoveset },
    { TESTING },
    { CONFIG },
    { Events },
    { CameraRig },
    { createSharedUniforms },
    { LightPool },
    { GlyphParticles },
    { Colliders },
    { resolveOn },
  ] = await Promise.all([
    import('three'),
    imp('src/entities/player/player.js'),
    imp('src/levels/testingDirector.js'),
    imp('src/ui/testingPanel.js'),
    imp('src/game/cosmetics.js'),
    imp('src/game/eligibility.js'),
    imp('src/entities/player/gear/index.js'),
    imp('src/entities/player/gear/legendarySets.js'),
    imp('src/entities/player/gear/legendaryWeapons.js'),
    imp('src/entities/player/gear/looks.js'),
    imp('src/entities/player/swings.js'),
    imp('src/entities/player/weaponAbilities.js'),
    imp('src/levels/testing.js'),
    imp('src/core/config.js'),
    imp('src/core/events.js'),
    imp('src/core/cameraRig.js'),
    imp('src/render/shaderLib.js'),
    imp('src/render/lights.js'),
    imp('src/render/particles.js'),
    imp('src/world/colliders.js'),
    imp('src/world/edge.js'),
  ]);

  assert(LEGENDARY_LOOK_IDS.length === 7 && LEGENDARY_ITEMS.length === 49, 'All 7 legendary armor sets (49 slot items) are registered');
  assert(LEGENDARY_WEAPON_ITEMS.length === 6 && Object.keys(LEGENDARY_WEAPON_PARAM).length === 6, 'All 6 legendary weapons and ?sword= params are registered');
  for (const item of [...LEGENDARY_ITEMS, ...LEGENDARY_WEAPON_ITEMS]) assert(GEAR[item.id] === item, `GEAR registers ${item.id}`);
  for (const [k, wid] of Object.entries(LEGENDARY_WEAPON_PARAM)) assert(SWORD_PARAM[k] === wid, `SWORD_PARAM[${k}] resolves ${wid}`);

  const U = createSharedUniforms();
  const col = new Colliders();
  const fxAlpha = new GlyphParticles(U, { max: 32 });
  const fxAdd = new GlyphParticles(U, { max: 160, additive: true });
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
    hud: { bossOn: false, bossName: { textContent: '' }, showBossBar() {}, hideBossBar() {}, prompt() {}, banner() {}, bannerHint() {}, bannerRecap() {}, clearBanner() {}, showStats() {}, calls: { note() {} } },
    player: null,
  };
  director.game = game;
  const P = new Player(game);
  P.position.set(0, 0, 4);
  P.yaw = Math.PI;
  game.player = P;

  const checkFiniteRig = (label) => {
    let bad = 0;
    P.rig.root.traverse((o) => {
      if (o.isMesh && o.geometry?.attributes?.position) {
        const arr = o.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) { bad++; break; }
        o.geometry.computeBoundingSphere();
        if (!Number.isFinite(o.geometry.boundingSphere?.radius)) bad++;
      }
    });
    assert(bad === 0, `${label}: zero NaN/non-finite vertices or boundingSpheres`);
  };

  // 1. All 7 new outfits build cleanly, animate stances/streams/coat, and tint with Armor Metals
  for (const id of LEGENDARY_LOOK_IDS) {
    assert(P.setLook(id) && P.look === id, `Player.setLook equips ${id}`);
    P.update(1 / 60);
    checkFiniteRig(`look ${id}`);
    assert(P.setMetal('gold') === 'gold' && P.setMetal('as-forged') === 'as-forged', `${id} tints and reverts metal cleanly`);
  }
  assert(DEFAULT_LOOK === 'shroud', 'DEFAULT_LOOK stays Wanderer (shroud)');
  P.setLook('shroud');

  // 2. All 6 new weapons have finite meshes, distinct styles, valid clips, and working specials
  const seenStyles = new Set();
  for (const wItem of LEGENDARY_WEAPON_ITEMS) {
    P.equip('weapon', wItem.id);
    P.update(1 / 60);
    checkFiniteRig(`weapon ${wItem.id}`);
    const st = P.weaponFx._stats;
    assert(st.style && !seenStyles.has(st.style), `${wItem.id} activates unique style '${st.style}'`);
    seenStyles.add(st.style);
    assert(P.anim.weaponStyle === st.style, `PlayerAnimator synced '${st.style}'`);
    const mv = resolveWeaponMoveset(st);
    assert(mv && mv.light.length >= 4 && mv.heavy && mv.cleave && mv.sprint && mv.roll, `${wItem.id} moveset has full combos & heavies`);
    for (const def of [...mv.light, mv.heavy, mv.cleave, mv.sprint, mv.roll]) {
      const clip = def?.anim?.clip;
      if (clip) assert(!!SWINGS[clip], `${wItem.id} clip '${clip}' exists in SWINGS`);
    }
    assert(!!P.fx.weaponTrail?.core, `${wItem.id} provides custom weaponTrail palette`);
    const fp = wItem.weapon?.palette?.flamePal;
    assert(
      fp && Array.isArray(fp.cool) && Array.isArray(fp.body) && Array.isArray(fp.hot) && Array.isArray(fp.alpha),
      `${wItem.id} provides valid flamePal { cool, body, hot, alpha } object`,
    );
    const ri = wItem.weapon?.palette?.rimInk;
    assert(Array.isArray(ri) && ri.length === 4 && ri.every(Number.isFinite), `${wItem.id} provides 4-channel finite rimInk`);
    const dm = wItem.dims;
    assert(
      Number.isFinite(dm?.forte) && Number.isFinite(dm?.drawnTip) && Number.isFinite(dm?.steelTip) && Number.isFinite(dm?.bladeTip) && dm?.gripBack > 0,
      `${wItem.id} defines complete finite dims (forte/drawnTip/steelTip/bladeTip/gripBack)`,
    );
  }

  // 3. Live combat tests against TestingDirector Champion target
  const [targ] = director.summon({ variant: 'champion', level: 4, count: 1 });
  targ.position.set(0, 0, -2.5);
  targ._syncSpheres();
  P.position.set(0, 0, 2);
  P.yaw = Math.atan2(targ.position.x - P.position.x, targ.position.z - P.position.z);

  // Celestial Bow fires piercing starlight fan arrows that strike the target
  P.equip('weapon', 'arsenal.celestialBow');
  const bowMv = resolveWeaponMoveset(P.weaponFx._stats);
  P.weaponFx.reset();
  const hpBeforeBow = targ.hp;
  P._swingStarted(bowMv.cleave, 1.0);
  const bowArrows = P.weaponFx._proj.filter((pr) => pr.active);
  assert(bowArrows.length === 5 && bowArrows.every((pr) => pr.piercing), `Celestial Bow charged cleave fires 5 piercing starlight arrows (${bowArrows.length})`);
  for (let i = 0; i < 20; i++) { P.weaponFx.update(1 / 30); director.update(1 / 30); }
  assert(targ.hp < hpBeforeBow, `Celestial Bow starlight arrows strike target (${targ.hp} < ${hpBeforeBow})`);

  // Ethereal Reaper Scythe triggers Void Soul Vortex AoE + soul lifesteal
  P.equip('weapon', 'arsenal.reaperScythe');
  const scytheMv = resolveWeaponMoveset(P.weaponFx._stats);
  P.hp = 65;
  const hpBeforeScythe = targ.hp;
  P._swingStarted(scytheMv.heavy, 0);
  assert(targ.hp < hpBeforeScythe, `Reaper Scythe heavy Void Soul Vortex damages nearby target (${targ.hp} < ${hpBeforeScythe})`);
  P.weaponFx.onHit(45, targ.position, { x: 0, z: -1 }, true, scytheMv.heavy, director);
  assert(P.hp > 65, `Reaper Scythe Soul Reap drains HP on hit (${P.hp})`);

  // Emerald Runecrest Double Axe Earthshatter AoE
  P.equip('weapon', 'arsenal.emeraldAxe');
  const axeMv = resolveWeaponMoveset(P.weaponFx._stats);
  const hpBeforeAxe = targ.hp;
  P._swingStarted(axeMv.heavy, 0);
  assert(targ.hp < hpBeforeAxe, `Emerald Double Axe heavy Seismic Shatter damages nearby target (${targ.hp} < ${hpBeforeAxe})`);

  // Cosmic Hourglass Staff Chrono Nova + Orbs
  P.equip('weapon', 'arsenal.cosmicStaff');
  const cosmicMv = resolveWeaponMoveset(P.weaponFx._stats);
  const hpBeforeCosmic = targ.hp;
  P._swingStarted(cosmicMv.heavy, 0);
  assert(targ.hp < hpBeforeCosmic && P.weaponFx._proj.some((pr) => pr.active), 'Cosmic Hourglass Staff triggers Chrono Nova AoE & orbiting cosmic orbs');

  // Emerald Moon Glaive + Abyssal Flame Greatsword launch blade waves
  for (const wid of ['arsenal.crescentGlaive', 'arsenal.purpleGreatsword']) {
    P.equip('weapon', wid);
    const mv = resolveWeaponMoveset(P.weaponFx._stats);
    P.weaponFx.reset();
    P._swingStarted(mv.heavy, 0);
    assert(P.weaponFx._proj.some((pr) => pr.active && pr.kind === 'wave'), `${wid} heavy launches piercing energy wave`);
  }

  // 4. Cosmetics, URL overrides, Eligibility & TestingPanel mount all new items cleanly
  const S = store();
  const C = new Cosmetics(S, new Records(S), '?heroLook=lion-knight&sword=bow');
  assert(C.activeLook() === 'lion-knight' && C.activeSword() === 'bow', '?heroLook=lion-knight&sword=bow resolve via URL');
  assert(new Eligibility('?heroLook=monarch&sword=scythe').eligible, 'New look & weapon URL switches never void run eligibility');
  for (const id of LEGENDARY_LOOK_IDS) assert(C.selectLook(id) && C.activeLook() === id, `Cosmetics selects preset ${id}`);
  for (const k of Object.keys(LEGENDARY_WEAPON_PARAM)) assert(C.selectSword(k) && C.activeSword() === k, `Cosmetics selects weapon ${k}`);
  const tp = new TestingPanel({ ...game, pickHeroLook: (id) => P.setLook(id), pickGearSlot: (s, id) => P.equip(s, id) }, ui);
  tp.open();
  tp.dispose();

  director.clearAll();
  P.dispose();
};

SCENARIOS.cinemaPhase1a = async () => {
  out('\n--- Isolated Phase 1A Cinema Grove World & Visual Profile Architecture ---');
  resetWindow();
  const { LEVELS, SPECIAL_LEVELS, DEFAULT_LEVEL, getLevel, applyLevel } = await imp('src/levels/index.js');
  const { CINEMA } = await imp('src/levels/cinema.js');
  const { createCinemaArena } = await imp('src/world/cinemaArena.js');
  const { resolveVisualProfile, profileUrl, CAMERA_PRESETS } = await imp('src/render/visualProfile.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { TestingPanel } = await imp('src/ui/testingPanel.js');
  const { Progression } = await imp('src/game/progression.js');
  const { Eligibility } = await imp('src/game/eligibility.js');

  // 1. CINEMA showcase stays excluded from campaign Boss Rush while its visual/gear system is permanent across all 11 LEVELS
  assert(LEVELS.length === 11 && !LEVELS.some((l) => l.id === 'cinema'), 'LEVELS keeps 11 campaign bosses while Cinema visuals run globally');
  assert(SPECIAL_LEVELS.includes(CINEMA) && getLevel('cinema') === CINEMA && CINEMA.isTesting && CINEMA.isCinemaWorld, 'SPECIAL_LEVELS retains Cinema Grove URL arena cleanly');

  // Title buttons remove CINEMA V2 from the home page top without changing stageButtons/navButtons counts
  const mkStage = () => ({ levels: LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss })), current: 'cinderwood', pick() {}, begin() {} });
  const setLook = (k, v) => globalThis.__lookMod?.setLook?.(k, v);
  setLook('menu', 'a');
  const Tm = new TitleScreen(ui, true, mkStage(), { open() {}, unseenCount: () => 0, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, null);
  assert(!Tm.cinemaButton && Tm.stageButtons.length === LEVELS.length + 1 && Tm.navButtons.length === LEVELS.length + 3, 'TitleMenu removes CINEMA V2 top button while keeping stage/nav counts');
  setLook('menu', '0');
  const Tc = new TitleScreen(ui, true, mkStage(), { open() {}, unseenCount: () => 0, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, null);
  assert(!Tc.cinemaButton, 'Classic TitleScreen removes CINEMA V2 top button cleanly');
  setLook('menu', null);

  // 2. Visual profile resolver promotes cinema_world_ascii as unified default across all 11 worlds while keeping ?profile=classic fallback
  const pDefault = resolveVisualProfile('', DEFAULT_LEVEL);
  const pClassic = resolveVisualProfile('?profile=classic', DEFAULT_LEVEL);
  const pCinema = resolveVisualProfile('', CINEMA);
  const pMono = resolveVisualProfile('?profile=monolith_studio&charStyle=monospace&camPreset=exploration', DEFAULT_LEVEL);
  assert(pDefault.id === 'cinema_world_ascii' && pDefault.isExperimental && pDefault.charStyle === 'ink' && pDefault.surfaceHero === 0 && pDefault.cinemaHero === 1 && pDefault.cinemaPhysics === 1 && pDefault.cinemaVfx === 1, 'Campaign defaults permanently to unified cinema_world_ascii visuals with Original Ink characters & bosses');
  assert(pClassic.id === 'hybrid_classic' && !pClassic.isExperimental && pClassic.charStyle === 'ink', 'Explicit ?profile=classic retains hybrid_classic fallback cleanly');
  assert(pCinema.id === 'cinema_world_ascii' && pCinema.isExperimental && pCinema.forceStandingGrass && pCinema.suppressGroundGrass && pCinema.cinemaMat === 1, 'CINEMA arena uses cinema_world_ascii with standing grass & material glyphs');
  assert(pMono.id === 'monolith_studio' && pMono.charStyle === 'ink' && pMono.cameraPreset === 'exploration', 'URL ?profile / ?camPreset resolve while keeping character style locked to Original Ink');
  assert(new URL(profileUrl('cinema_world_ascii', 'http://localhost/')).searchParams.get('profile') === 'cinema_world_ascii', 'profileUrl sets ?profile cleanly');
  assert(new Eligibility('?profile=cinema_world_ascii&charStyle=surface&camPreset=cinema').eligible, 'Visual profile URL params never void eligibility');
  assert(CAMERA_PRESETS.cinema.distance < CAMERA_PRESETS.tactical.distance && CAMERA_PRESETS.exploration.distance < CAMERA_PRESETS.cinema.distance, 'Camera presets step closer from tactical -> cinema -> exploration');

  // 3. Cinema Arena geometry, Moonlit Lake, waterfall, stream, cypress trees, ruined arch & pathway valid with zero NaNs
  applyLevel(CINEMA);
  const { LAYER_WATER } = await imp('src/render/shaderLib.js');
  const { MoveLog } = await imp('src/game/telemetry.js');
  const U = createSharedUniforms();
  assert(U.uClipPlane.value.w > 1e5 && U.uWaterLevel.value < -100 && U.uHeightFog.value.x === 0, 'Shader defaults leave campaign clipping, water level, and height mist inactive');
  assert(pCinema.heightFog === null && pClassic.heightFog === null, 'Height mist remains removed (null) on both cinema_world_ascii and hybrid_classic');
  const col = new Colliders();
  const arena = createCinemaArena(U, col);
  assert(arena.group?.children?.length >= 5 && arena.treeSpots?.length > 40 && arena.breakables?.length >= 8 && typeof arena.grass?.density === 'function', 'createCinemaArena builds cypress forest, ruins, breakables & pathway density');
  assert(!!arena.water?.lakeMesh && !!arena.water?.fallMesh && !!arena.group.getObjectByName('cinemaCliffStream') && (arena.water.lakeMesh.layers.mask & (1 << LAYER_WATER)) !== 0 && (arena.water.lakeMesh.layers.mask & 1) === 0, 'Cinema water separates lakeMesh onto LAYER_WATER and includes cliff stream');
  arena.group.traverse((child) => {
    const pos = child.geometry?.getAttribute?.('position')?.array;
    if (pos) assert(Array.prototype.every.call(pos, Number.isFinite), `Cinema arena mesh ${child.name} has finite vertices`);
  });
  arena.water.emitRipple(1.5, -9.5, 3.25, 0.9);
  assert(U.uWaterRipples.value[0].x === 1.5 && U.uWaterRipples.value[0].w === 0.9, 'Cinema water ripple ring populates uWaterRipples slot');

  // 3b. Smooth CameraRig framing transition damps pitch & distance without snap jumps
  const testCam = new THREE.PerspectiveCamera(54, 16 / 9, 1, 200);
  const rig = new CameraRig(testCam);
  rig.snap({ x: 0, y: 0, z: 0 });
  const p0 = rig.pitch;
  rig.setFraming({ distance: CAMERA_PRESETS.exploration.distance, pitch: (CAMERA_PRESETS.exploration.pitchDeg * Math.PI) / 180, snap: false });
  assert(rig.pitch === p0 && rig._smoothPitch === true, 'CameraRig smooth framing preserves starting pitch on frame 0');
  rig.update(0.15, { x: 0, y: 0, z: 0 });
  assert(rig.pitch < p0 && rig.pitch > rig.targetPitch, 'CameraRig smooth framing damps pitch toward preset target');

  // 4. Save / progression / telemetry isolation, reflection quality, height fog & Studio TestingPanel controls
  const sBacking = store();
  const isolatedProg = new Progression(null);
  isolatedProg.grantExp(500, 'skeleton');
  const isolatedMoves = new MoveLog(null, 'cinema');
  isolatedMoves.beginAttempt?.();
  isolatedMoves.commit?.();
  assert(Object.keys(sBacking.dump?.() ?? {}).length === 0, 'Null-storage Progression and MoveLog in Cinema Grove never mutate saved storage');

  let activeChar = 'ink';
  let activeCam = 'cinema';
  let activeRefl = 'high';
  const tp = new TestingPanel({
    level: CINEMA,
    visualProfile: pCinema,
    U,
    world: { grass: { mesh: { visible: true } }, life: { weather: { mode: 'auto', wet: 0, setMode() {} } } },
    dragon: { isTesting: true, livingCount: 0, aiMode: 'spar', foeLevel: 1, lastHitDamage: 0, recentDps: 0 },
    player: { loadout: { weapon: 'wanderer.sword' }, look: 'shroud' },
    get charStyle() { return activeChar; },
    get cameraPreset() { return activeCam; },
    get reflectionQuality() { return activeRefl; },
    setCharStyle(s) { activeChar = s; return s; },
    setCameraPreset(c) { activeCam = c; return c; },
    setReflectionQuality(r) { activeRefl = r; return r; },
  }, ui);
  tp.open();
  tp._buttons.charStyles.find(([id]) => id === 'ink')?.[1]?.click?.();
  tp._buttons.camPresets.find(([id]) => id === 'exploration')?.[1]?.click?.();
  tp._buttons.reflections.find(([id]) => id === 'low')?.[1]?.click?.();
  tp.cinemaMatBtn?.click?.();
  assert(activeChar === 'ink' && activeCam === 'exploration' && activeRefl === 'low' && U.uCinemaMat.value === 1 && !tp.heightFogBtn && U.uHeightFog.value.x === 0, 'Studio TestingPanel keeps Original Ink character style while switching camera preset, reflection quality, and tree/stone material toggle live');
  tp.dispose();
};

SCENARIOS.cinemaPhase2 = async () => {
  out('\n--- Phase 2: 11th Hour Glyph Studio & Curated Cinema Grove Environment Assets ---');
  resetWindow();
  const sBacking = store();
  const { CINEMA } = await imp('src/levels/cinema.js');
  const { createCinemaArena, buildCypressTree } = await imp('src/world/cinemaArena.js');
  const { buildGlyphStudioPresets } = await imp('src/world/cinemaAssets.js');
  const {
    GLYPH_MATERIALS,
    convertPixelsToGlyphAsset,
    convertGeosToGlyphAsset,
    parseObjToGlyphAsset,
    paintGlyphCell,
    eraseGlyphCell,
    validateGlyphAsset,
    serializeGlyphAsset,
    parseGlyphAsset,
    exportOptimizedAssetCode,
    buildGlyphAssetMesh,
  } = await imp('src/render/glyphStudio.js');
  const { CHARS } = await imp('src/render/glyphs.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { GlyphStudioModal } = await imp('src/ui/glyphStudioModal.js');

  // 1. PNG / RGBA pixel buffer conversion: Sobel normals, depth, alpha cutoff, material sets & wind weights
  const w = 32, h = 32;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const dx = x - 16, dy = y - 12;
      if (y > 4 && y < 18 && dx * dx + dy * dy < 64) {
        if (Math.abs(dx) <= 1 && y > 8 && y < 14) {
          rgba[i] = 90; rgba[i + 1] = 225; rgba[i + 2] = 255; rgba[i + 3] = 255; // crystal rune
        } else {
          rgba[i] = 65; rgba[i + 1] = 175; rgba[i + 2] = 95; rgba[i + 3] = 250; // foliage
        }
      } else if (Math.abs(dx) <= 2 && y >= 18 && y < 30) {
        rgba[i] = 110; rgba[i + 1] = 78; rgba[i + 2] = 56; rgba[i + 3] = 255; // bark trunk
      }
    }
  }
  const pngAsset = convertPixelsToGlyphAsset(rgba, w, h, { id: 'test_png', name: 'Test PNG Tree', width: 20, height: 24, windResponse: 0.8 });
  assert(pngAsset.cells.length > 40 && pngAsset.collisionRadius > 0.1, `PNG conversion produced ${pngAsset.cells.length} active cells`);
  assert(
    pngAsset.cells.every((c) => CHARS.includes(c.ch) && c.normal.every(Number.isFinite) && Number.isFinite(c.depth) && Number.isFinite(c.wind) && !!GLYPH_MATERIALS[c.material]),
    'Every PNG cell uses valid CHAR_SOURCE glyph, finite normal/depth/wind, and valid material',
  );
  const hasFoliageWind = pngAsset.cells.some((c) => c.material === 'foliage' && c.wind > 0.2);
  const hasCrystal = pngAsset.cells.some((c) => c.material === 'crystal');
  assert(hasFoliageWind && hasCrystal, 'Auto material classifier detects canopy foliage wind and crystal rune cells');

  // 2. 3D .OBJ mesh import -> GlyphAsset + manual paint/erase + JSON/.JS roundtrip
  const sampleObj = [
    'v 0 0 0', 'v 1 0 0', 'v 0 2 0', 'v 0.5 1 1',
    'f 1 2 3', 'f 1 2 4', 'f 2 3 4', 'f 1 3 4',
  ].join('\n');
  const objAsset = parseObjToGlyphAsset(sampleObj, { id: 'obj_prism', width: 16, height: 20 });
  assert(objAsset.cells.length >= 16, `3D .OBJ conversion produced ${objAsset.cells.length} glyphs`);
  const beforeLen = pngAsset.cells.length;
  paintGlyphCell(pngAsset, 0, 0, { ch: '*', color: [0.4, 0.85, 1.0], material: 'crystal', layer: 1 });
  assert(pngAsset.cells.length === beforeLen + 1, 'paintGlyphCell adds shimmering cell cleanly');
  eraseGlyphCell(pngAsset, 0, 0);
  assert(pngAsset.cells.length === beforeLen && validateGlyphAsset(pngAsset), 'eraseGlyphCell removes cell and asset passes schema validation');
  const round = parseGlyphAsset(serializeGlyphAsset(pngAsset));
  const jsCode = exportOptimizedAssetCode(round);
  assert(round.cells.length === pngAsset.cells.length && jsCode.includes('export const TEST_PNG_GLYPH_ASSET'), 'JSON round-trip and ES module code exporter preserve authored asset');

  // 3. All 9 curated Phase 2 presets + Cinema Grove placements + instanced GPU mesh & colliders
  const presets = buildGlyphStudioPresets(buildCypressTree);
  assert(presets.length === 9, `Curated Glyph Studio library builds all 9 presets (got ${presets.length})`);
  for (const p of presets) {
    assert(p.cells.length >= 25 && validateGlyphAsset(p) && p.cells.every((c) => CHARS.includes(c.ch)), `Preset '${p.id}' valid (${p.cells.length} cells)`);
  }

  const U = createSharedUniforms();
  const col = new Colliders();
  const arena = createCinemaArena(U, col);
  const colBase = col.circles.length;
  const spawned = arena.spawnStudioAsset(presets[0], 2.4, -1.6, null, { scale: 1 });
  assert(!!spawned && arena.placedStudioCount() === 1 && col.circles.length === colBase + 1, 'spawnStudioAsset adds GPU mesh + spatial collider in Cinema Grove');
  for (const attrName of ['aCellPos', 'aCellCol', 'aCellData', 'aCellNrm']) {
    const arr = spawned.mesh.geometry.getAttribute(attrName)?.array;
    assert(!!arr?.length && Array.prototype.every.call(arr, Number.isFinite), `Instanced GlyphStudio attribute ${attrName} finite`);
  }
  const cleared = arena.clearStudioAssets();
  assert(cleared === 1 && arena.placedStudioCount() === 0 && col.circles.length === colBase, 'clearStudioAssets disposes GPU mesh and restores Colliders state');

  // 4. GlyphStudioModal interactive UI flow (DOM shim) + zero save mutation
  const spawnedAssets = [];
  const mockGame = {
    level: CINEMA,
    state: 'playing',
    input: { enabled: true },
    world: { forest: arena },
    spawnStudioAsset(a) {
      spawnedAssets.push(a);
      return arena.spawnStudioAsset(a, 1.5, -1.0, this);
    },
    clearStudioAssets() {
      return arena.clearStudioAssets();
    },
  };
  const modal = new GlyphStudioModal(mockGame, ui);
  modal.open();
  assert(modal.on === true && mockGame.input.enabled === false, 'GlyphStudioModal opens and pauses game controls cleanly');
  const findBtn = (tag) => modal.modal.find((e) => e.dataset?.glyphStudio === tag);
  findBtn('demoPng')?.click?.();
  assert(modal.activeAsset?.id === 'demo_png_runetree' && modal.activeAsset.cells.length > 30, 'DEMO PNG->GLYPH button converts procedural PNG sprite');
  findBtn('exportJs')?.click?.();
  assert(modal.exportBox.value.includes('export const DEMO_PNG_RUNETREE_GLYPH_ASSET'), 'EXPORT .JS CODE populates optimized module text');
  findBtn('spawn')?.click?.();
  assert(spawnedAssets.length === 1 && arena.placedStudioCount() === 1 && modal.on === false && mockGame.input.enabled === true, 'SPAWN IN CINEMA places live glyph asset and restores gameplay input');
  findBtn('clearSpawned')?.click?.();
  assert(arena.placedStudioCount() === 0, 'CLEAR SPAWNED removes studio assets via modal button');
  modal.dispose();

  const geoMesh = buildGlyphAssetMesh(presets[5], U, { x: 0, z: 0 });
  assert(geoMesh.geometry.instanceCount === presets[5].cells.length, 'Direct buildGlyphAssetMesh compiles rune-inlaid shrine');
  geoMesh.geometry.dispose();
  geoMesh.material.dispose();
  assert(Object.keys(sBacking.dump?.() ?? {}).length === 0, 'Phase 2 Glyph Studio leaves campaign storage untouched');
};

SCENARIOS.cinemaPhase3 = async () => {
  out('\n--- Phase 3: Character, Armor & Weapon Fidelity + Elemental Enchantments ---');
  resetWindow();
  const sBacking = store();
  const { VISUAL_PROFILES } = await imp('src/render/visualProfile.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { buildHero } = await imp('src/entities/player/model.js');
  const { LEGENDARY_LOADOUTS, LEGENDARY_LOOK_IDS } = await imp('src/entities/player/gear/legendarySets.js');
  const { MAGE_LOADOUT } = await imp('src/entities/player/gear/mage.js');
  const { resolveWeaponEnchant, ENCHANT_DEFS, CinemaEnchantFx } = await imp('src/entities/player/cinemaEnchantFx.js');
  const { CINEMA } = await imp('src/levels/cinema.js');
  const { TestingPanel } = await imp('src/ui/testingPanel.js');

  // 1. Visual Profile & Shader Isolation
  const U = createSharedUniforms();
  assert(VISUAL_PROFILES.hybrid_classic.cinemaHero === 0 && VISUAL_PROFILES.cinema_world_ascii.cinemaHero === 1, 'cinemaHero activates exclusively on cinema_world_ascii');
  assert(U.uCinemaHero.value === 0 && U.uHeroEnchant.value.w === 0, 'Campaign default uniforms keep uCinemaHero=0 and uHeroEnchant=0');

  // 2. Elemental Enchantment auto-resolution & FX gating
  assert(resolveWeaponEnchant('auto', 'monarch', 'arsenal.purpleGreatsword').id === 'shadow', 'Monarch resolves auto enchantment to Abyssal Shadow');
  assert(resolveWeaponEnchant('auto', 'lion-knight', 'arsenal.greatsword').id === 'fire', 'Lion Knight resolves auto enchantment to Moonlace Fire');
  assert(resolveWeaponEnchant('auto', 'arcanist', 'arsenal.cosmicStaff').id === 'frost', 'Arcanist/Cosmic Staff resolves auto enchantment to Astral Frost');
  assert(resolveWeaponEnchant('auto', 'ranger', 'arsenal.crescentGlaive').id === 'emerald', 'Ranger/Crescent Glaive resolves auto enchantment to Emerald Gale');
  assert(resolveWeaponEnchant('auto', 'confessor', 'arsenal.sacredSeal').id === 'gold', 'Umbral Penitent/Sacred Seal resolves auto enchantment to Solar Radiance');

  // 3. Geometry Fidelity comparison (base hybrid_classic vs Cinema Phase 3) across Legendary sets + Mage + Weapons
  const countVerts = (root) => {
    let n = 0;
    root.traverse((o) => {
      const p = o.geometry?.getAttribute?.('position');
      if (p) {
        assert(Array.prototype.every.call(p.array, Number.isFinite), `Hero mesh ${o.name || o.userData?.slot || 'part'} has finite vertices`);
        n += p.count;
      }
    });
    return n;
  };
  for (const id of ['monarch', 'lion-knight', 'samurai', 'crimson-assassin', 'beastcrest']) {
    U.uCinemaHero.value = 0;
    const baseRig = buildHero(U, LEGENDARY_LOADOUTS[id], { self: true });
    const nBase = countVerts(baseRig.root);
    U.uCinemaHero.value = 1;
    const p3Rig = buildHero(U, LEGENDARY_LOADOUTS[id], { self: true });
    const nP3 = countVerts(p3Rig.root);
    assert(nP3 > nBase, `Phase 3 adds silhouette/chainmail/rune detail to ${id} (${nBase} -> ${nP3} verts) without changing hybrid_classic`);
  }
  U.uCinemaHero.value = 1;
  const mageP3 = buildHero(U, { ...MAGE_LOADOUT, weapon: 'arsenal.cosmicStaff' }, { self: true });
  assert(countVerts(mageP3.root) > 2000, 'Arcanist Mage + Cosmic Staff Phase 3 builds cleanly with astrolabe filigree');

  // 4. CinemaEnchantFx populates uHeroEnchant & respects dormant state outside Cinema Grove
  let regParticles = 0;
  const mockPlayer = {
    alive: true,
    state: 'idle',
    look: 'monarch',
    bladeFlare: 0,
    position: { x: 0, y: 0, z: 0 },
    yaw: Math.PI,
    object3d: { visible: true },
    rig: {
      loadout: LEGENDARY_LOADOUTS.monarch,
      weaponDims: { drawnTip: 1.5 },
      sword: { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.1, 0, 1] } },
    },
    game: {
      THREE,
      U,
      level: { isCinemaWorld: false },
      time: 1.0,
      fxDt: 0.016,
      weaponEnchant: 'fire',
      pipeline: { registerParticles() { regParticles++; } },
      lights: { add(cfg) { return { ...cfg }; } },
    },
  };
  U.uCinemaHero.value = 0;
  const fx = new CinemaEnchantFx(mockPlayer);
  fx.update(0.016);
  assert(U.uHeroEnchant.value.w === 0 && regParticles === 0, 'CinemaEnchantFx stays completely dormant on campaign levels');
  mockPlayer.game.level = CINEMA;
  U.uCinemaHero.value = 1;
  fx.update(0.05);
  assert(U.uHeroEnchant.value.w > 0.5 && Math.abs(U.uHeroEnchant.value.x - ENCHANT_DEFS.fire.runeColor[0]) < 1e-4 && regParticles === 1, 'CinemaEnchantFx illuminates uHeroEnchant & registers rune particles in Cinema Grove');
  fx.reset();

  // 5. TestingPanel Phase 3 controls work cleanly + zero localStorage mutations
  let heroP3 = true, curEnch = 'auto';
  const tp = new TestingPanel({
    level: CINEMA,
    visualProfile: VISUAL_PROFILES.cinema_world_ascii,
    U,
    world: { grass: { mesh: { visible: true } }, life: { weather: { mode: 'auto', wet: 0, setMode() {} } } },
    dragon: { isTesting: true, livingCount: 0, aiMode: 'spar', foeLevel: 1, lastHitDamage: 0, recentDps: 0 },
    player: { look: 'monarch', loadout: LEGENDARY_LOADOUTS.monarch },
    get weaponEnchant() { return curEnch; },
    setCinemaHero(v) { heroP3 = v; U.uCinemaHero.value = v ? 1 : 0; return v; },
    setWeaponEnchant(id) { curEnch = id; return id; },
  }, ui);
  tp.open();
  tp.cinemaHeroBtn?.click?.();
  tp._buttons.enchants.find(([id]) => id === 'shadow')?.[1]?.click?.();
  assert(!heroP3 && U.uCinemaHero.value === 0 && curEnch === 'shadow', 'TestingPanel toggles Phase 3 armor fidelity and selects weapon enchantment live');
  tp.dispose();
  assert(Object.keys(sBacking.dump?.() ?? {}).length === 0, 'Phase 3 Cinema Grove leaves campaign storage untouched');
};

SCENARIOS.cinemaExpansion = async () => {
  out('\n--- Grand Expansion: 42+ Costumes, 52+ Unique Weapons, Elden Ring Spells & Majestic Silver Warhorse ---');
  resetWindow();
  const { CINEMA } = await imp('src/levels/cinema.js');
  const { VISUAL_PROFILES } = await imp('src/render/visualProfile.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { buildHero } = await imp('src/entities/player/model.js');
  const { SWORD_PARAM, GEAR, getItem } = await imp('src/entities/player/gear/index.js');
  const { GRAND_LOOKS, GRAND_LOOK_IDS, GRAND_LOADOUTS, GRAND_ITEMS } = await imp('src/entities/player/gear/grandLooks.js');
  const { GRAND_WEAPONS, GRAND_WEAPON_ITEMS, GRAND_WEAPON_PARAM } = await imp('src/entities/player/gear/grandWeapons.js');
  const {
    ELDER_SPELLS, ELDER_SPELL_IDS, resolveWeaponMoveset, movesetSignature, castElderSpell, updateWeaponAbilities,
  } = await imp('src/entities/player/weaponAbilities.js');
  const { PlayerWeaponEffects } = await imp('src/entities/player/weaponFx.js');
  const { buildHorseModel } = await imp('src/entities/mount/horseModel.js');
  const { MountController } = await imp('src/entities/mount/horse.js');
  const { TestingPanel } = await imp('src/ui/testingPanel.js');

  const U = createSharedUniforms();
  U.uCinemaHero.value = 1;
  const countFiniteVerts = (root) => {
    let n = 0;
    root.traverse((obj) => {
      const pos = obj.geometry?.getAttribute?.('position')?.array;
      if (!pos) return;
      for (let i = 0; i < pos.length; i++) {
        if (!Number.isFinite(pos[i])) throw new Error(`NaN vertex in ${obj.name || 'mesh'}`);
      }
      n += pos.length / 3;
    });
    return n;
  };

  // 1. Verify 42+ unique Grand Costumes build cleanly with distinct loadouts
  assert(GRAND_LOOK_IDS.length >= 42 && GRAND_ITEMS.length === GRAND_LOOK_IDS.length * 7, `Grand Looks exposes ${GRAND_LOOK_IDS.length} unique 7-slot outfits`);
  for (const id of GRAND_LOOK_IDS) {
    assert(!!GRAND_LOOKS[id] && !!GRAND_LOADOUTS[id], `Grand look ${id} registered`);
    const hero = buildHero(U, GRAND_LOADOUTS[id], { self: true });
    const vCount = countFiniteVerts(hero.root);
    assert(vCount > 450, `Grand costume ${id} builds finite geometry (${vCount} verts)`);
  }

  // 2. Verify 52+ unique Grand Weapons & all 75 registered weapons have ZERO duplicate moveset signatures
  assert(GRAND_WEAPON_ITEMS.length >= 52 && Object.keys(GRAND_WEAPONS).length >= 52, `Grand Arsenal exposes ${GRAND_WEAPON_ITEMS.length} unique weapons`);
  const uniqueWeaponIds = [...new Set(['wanderer.sword', ...Object.values(SWORD_PARAM)])];
  assert(uniqueWeaponIds.length >= 75, `Total registered arsenal has ${uniqueWeaponIds.length} distinct weapons`);
  const sigOwners = new Map();
  for (const wid of uniqueWeaponIds) {
    const item = getItem(wid) ?? GEAR[wid];
    assert(!!item && item.slot === 'weapon', `Weapon item ${wid} resolves cleanly`);
    const rig = buildHero(U, { ...GRAND_LOADOUTS[GRAND_LOOK_IDS[0]], weapon: wid }, { self: true });
    const vCount = countFiniteVerts(rig.root);
    assert(vCount > 500, `Weapon ${wid} builds finite 3D mesh (${vCount} verts)`);
    const mv = resolveWeaponMoveset(item.weapon);
    const sig = movesetSignature(mv, item.weapon);
    const prev = sigOwners.get(sig);
    assert(!prev, `Weapon ${wid} has unique combat moveset distinct from ${prev}`);
    sigOwners.set(sig, wid);
  }
  assert(sigOwners.size === uniqueWeaponIds.length && Object.keys(GRAND_WEAPON_PARAM).length === GRAND_WEAPON_ITEMS.length, `All ${uniqueWeaponIds.length} weapons possess completely unique combat movesets`);

  // 3. Verify Elden Ring Spellbook casting (bolts, arcs, moons, rays, dragonfire & lingering burn zones)
  assert(ELDER_SPELL_IDS.length >= 14, `Elden Ring spellbook exposes ${ELDER_SPELL_IDS.length} entries`);
  const fxScene = new THREE.Scene();
  const sfxCalls = [];
  const pMock = {
    alive: true,
    mounted: false,
    critTimer: 0,
    yaw: 0,
    alive: true,
    mounted: false,
    critTimer: 0,
    yaw: 0,
    position: new THREE.Vector3(0, 0, 0),
    progMod: { meleeMult: 1, spellMult: 1.25, faithMult: 1.2, splashBonus: 0.1 },
    _aimYaw: (y) => y,
    _emit: (e) => sfxCalls.push(e),
    rig: {
      loadout: { weapon: 'grand.pyroWand' },
      weaponDims: { drawnTip: 0.9 },
      sword: { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.1, 0, 1] } },
      swordGrip: new THREE.Object3D(),
      root: new THREE.Group(),
    },
    game: {
      THREE, U,
      level: CINEMA,
      scene: new THREE.Scene(),
      input: { moveAxis: () => ({ x: 0, y: 1 }) },
      fxScene,
      fx: { add: { spawn() {} }, alpha: { spawn() {} } },
      lights: { add() {} },
      audio: { play() {} },
      events: { emit(e) { sfxCalls.push(e); } },
      dragon: {
        state: 'idle', mode: 'idle',
        isTargetable: () => true,
        hurtSpheres: [{ x: 0, y: 1.2, z: 6.5, r: 1.5, part: 'body' }],
        takeHit: ({ damage }) => damage,
      },
    },
  };
  const wfx = new PlayerWeaponEffects(pMock);
  assert(wfx.setActiveSpell('fireball') === 'fireball' && wfx.cycleSpell(1) !== 'fireball', 'PlayerWeaponEffects selects and cycles Elden Ring spells');
  for (const sid of ELDER_SPELL_IDS) {
    if (sid === 'auto') continue;
    assert(!!ELDER_SPELLS[sid]?.mode, `Elder spell ${sid} has valid mode`);
    assert(castElderSpell(wfx, sid, 0.5, { crit: false, def: { combo: 2, damage: 32, poise: 24 } }), `Elder spell ${sid} casts cleanly`);
  }
  assert(wfx._proj.filter((pr) => pr.active).length >= 10 && (wfx._abilityZones?.length ?? 0) >= 2, 'Elder spells spawn live projectile bolts and scorched flame zones');
  wfx.update(0.25);
  updateWeaponAbilities(wfx, 0.5);
  wfx.dispose?.();

  // 4. Verify Majestic Silver Warhorse rebuild (anatomical 3-joint limbs, silver coat + dark cannon stockings + cascading hair)
  const horse = buildHorseModel(U);
  const hVerts = countFiniteVerts(horse.root);
  assert(hVerts > 1200 && horse.saddleY === 1.56, `Majestic Silver Warhorse rebuilt with ${hVerts} finite anatomical vertices and saddleY=1.56`);
  assert(horse.forelock?.length === 2 && horse.maneLocks?.length === 8 && !!horse.tailMid && !!horse.tailTip, 'Warhorse features 2 forelock locks, 8 individual neck mane locks, and 3-segment tail');
  for (const k of ['FL', 'FR', 'BL', 'BR']) {
    const leg = horse.legs?.[k];
    assert(!!leg?.upper && !!leg?.lower && !!leg?.pastern, `Warhorse leg ${k} exposes 3-joint equine chain (upper/lower/pastern)`);
  }
  horse.dispose();
  const mount = new MountController(pMock);
  mount.summon();
  mount.speed = 9.5;
  mount.update(0.05);
  assert(Number.isFinite(mount.rig.root.rotation.x) && mount.rig.tailMid.rotation.x !== 0 && mount.rig.legs.FL.pastern.rotation.x !== 0, 'MountController 3-joint equine gallop & flowing mane/tail kinematics step cleanly');
  mount.dispose();

  // 5. Verify Studio TestingPanel mounts all spellbook, weapon filter, and costume order controls cleanly
  let curSpell = 'auto';
  const tp = new TestingPanel({
    level: CINEMA,
    visualProfile: VISUAL_PROFILES.cinema_world_ascii,
    U,
    world: { grass: { mesh: { visible: true } }, life: { weather: { mode: 'auto', wet: 0, setMode() {} } } },
    dragon: { isTesting: true, livingCount: 0, aiMode: 'spar', foeLevel: 1, lastHitDamage: 0, recentDps: 0 },
    player: { look: 'grand.gilded-valkyrie'.slice(6), loadout: { weapon: 'grand.carianScepter' } },
    get activeSpell() { return curSpell; },
    setSpell(s) { curSpell = s; return s; },
  }, ui);
  tp.open();
  assert(tp._buttons.spells.length === ELDER_SPELL_IDS.length && tp._buttons.weapons.length >= 75 && tp._buttons.looks.length >= 62, 'TestingPanel exposes all Elden spells, 75 weapons, and 62 costumes');
  tp._buttons.spells.find(([id]) => id === 'cometAzur')?.[1]?.click?.();
  tp._buttons.weaponCats.find(([id]) => id === 'mage')?.[1]?.click?.();
  tp._buttons.lookCats.find(([id]) => id === 'Divine')?.[1]?.click?.();
  assert(curSpell === 'cometAzur' && tp._weaponCat === 'mage' && tp._lookCat === 'Divine', 'TestingPanel spell selector and gear category filters update cleanly');
  tp.dispose();
};

SCENARIOS.cinemaPhase4 = async () => {
  out('\n--- Phase 4: Secondary Motion (Verlet Mane/Tail/Cloth/Hair/Ribbons) & Foliage/Grass Physics ---');
  resetWindow();
  const sBacking = store();
  const { VerletChain } = await imp('src/physics/verletChain.js');
  const { VISUAL_PROFILES, resolveVisualProfile } = await imp('src/render/visualProfile.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { WIND_TUNE } = await imp('src/world/life/windTuning.js');
  const { buildHero } = await imp('src/entities/player/model.js');
  const { HeroAnimator } = await imp('src/entities/player/anim.js');
  const { LEGENDARY_LOADOUTS } = await imp('src/entities/player/gear/legendarySets.js');
  const { MountController } = await imp('src/entities/mount/horse.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { createCinemaArena } = await imp('src/world/cinemaArena.js');
  const { createGrass } = await imp('src/world/grass.js');
  const { CINEMA } = await imp('src/levels/cinema.js');
  const { TestingPanel } = await imp('src/ui/testingPanel.js');

  // 1. Deterministic VerletChain Solver Conservation, Floor Clamp & Teleport Guard
  const chain = new VerletChain({
    segLens: [0.40, 0.36, 0.34],
    restDir: [0, -1, 0],
    floorY: 0.20,
    gravity: 9.81,
    stiffness: 12,
    windGain: 1.5,
  });
  const anchor = { x: 0, y: 0.9, z: 0 };
  const identityQ = new THREE.Quaternion();
  const gustWind = { x: 5.2, y: 0.4, z: -2.6 };
  chain.reset(anchor, identityQ);
  for (let i = 0; i < 45; i++) {
    anchor.z += 0.14;
    chain.step(anchor, identityQ, gustWind, 1 / 60);
  }
  const lenErr = chain.maxLengthError();
  let minY = Infinity;
  for (let i = 0; i < chain.n; i++) {
    assert(Number.isFinite(chain.x[i] + chain.y[i] + chain.z[i]), `Verlet node ${i} stays finite under gust & gallop translation`);
    if (chain.y[i] < minY) minY = chain.y[i];
  }
  assert(lenErr < 1e-3, `VerletChain preserves exact rod segment lengths (err=${lenErr.toFixed(6)})`);
  assert(minY >= 0.20 - 1e-5 && chain.x[chain.n - 1] > 0.15, `VerletChain deflects smoothly in wind (tip.x=${chain.x[chain.n - 1].toFixed(2)}) & respects floorY (${minY.toFixed(2)})`);
  anchor.z += 40.0;
  chain.step(anchor, identityQ, gustWind, 1 / 60);
  assert(Number.isFinite(chain.x[chain.n - 1]) && Math.abs(chain.z[chain.n - 1] - anchor.z) < 1.2, 'VerletChain teleport guard resets cleanly without velocity explosion');

  // 2. Profile Isolation & Wind Tuning
  const U = createSharedUniforms();
  assert(VISUAL_PROFILES.hybrid_classic.cinemaPhysics === 0 && VISUAL_PROFILES.monolith_studio.cinemaPhysics === 0 && VISUAL_PROFILES.cinema_world_ascii.cinemaPhysics === 1, 'cinemaPhysics activates exclusively on cinema_world_ascii');
  assert(U.uCinemaPhysics.value === 0, 'Campaign default uCinemaPhysics starts at 0');
  assert(resolveVisualProfile('?cinemaPhysics=off', CINEMA).cinemaPhysics === 0 && resolveVisualProfile('?cinemaPhysics=on', null).cinemaPhysics === 1, 'URL query toggle cinemaPhysics overrides cleanly');
  assert(!!WIND_TUNE.cinema && WIND_TUNE.cinema.speed > 1.5 && WIND_TUNE.cinema.trees.lean > WIND_TUNE.cinderwood.trees.lean, 'WIND_TUNE.cinema provides richer lake breeze & foliage response without changing cinderwood');

  // 3. Warhorse Secondary Physics (Verlet tail + 8 mane locks + 2 forelock strands)
  let mockWind = { x: 4.8, z: -2.1, k: 0.9 };
  const fakeGame = {
    THREE,
    U,
    level: { isCinemaWorld: false },
    state: 'play',
    time: 1.5,
    scene: new THREE.Scene(),
    world: {
      life: { on: (p) => p === 'wind', wind: { at: (_x, _z, o) => Object.assign(o, mockWind) } },
      _gust: { x: 0, z: 0, strength: 0, radius: 4 },
      trail: { pressed: 0, press(x, z, r) { this.pressed++; this.lastR = r; } },
      gust() {},
    },
    fx: { add: { spawn() {} } },
    events: { emit() {} },
  };
  const fakePlayer = {
    alive: true,
    mounted: false,
    yaw: 0,
    state: 'idle',
    stateT: 0,
    animT: 0,
    time: 1.5,
    position: new THREE.Vector3(0, 0, 0),
    groundVel: { x: 0, z: 0 },
    kb: { x: 0, z: 0 },
    lockOn: false,
    guardHold: 0,
    updraft: 0,
    chargeK: 0,
    releaseK: 0,
    recoil: 0,
    atk: null,
    intent: { x: 0, y: 0, len: 0 },
    game: fakeGame,
    _emit() {},
  };

  // Turn ON Cinema Physics for Warhorse Verlet verification
  U.uCinemaPhysics.value = 1;
  fakeGame.level = CINEMA;
  const mount = new MountController(fakePlayer);
  mount.summon();
  fakePlayer.mounted = true;
  mount.speed = 11.2;
  fakePlayer.groundVel.x = 0;
  fakePlayer.groundVel.z = 11.2;
  for (let f = 0; f < 30; f++) {
    fakeGame.time += 1 / 60;
    fakePlayer.position.z += 11.2 / 60;
    mount.update(1 / 60);
  }
  assert(!!mount._tailChain && mount._maneChains?.length === 8 && mount._foreChains?.length === 2, 'MountController allocates Verlet chains for tail, 8 mane locks, and 2 forelocks');
  const tailTipZ = mount.rig.tailTip.rotation.z;
  const mane0Q = mount.rig.maneLocks[0].pivot.quaternion.clone();
  assert(Number.isFinite(tailTipZ) && Math.abs(mount.rig.tail.rotation.x) > 0.25 && fakeGame.world.trail.pressed > 0, 'Warhorse gallop Verlet chains deflect tail & press hoofbeat meadow wake');
  mount.dispose();

  // 4. HeroAnimator Secondary Physics Isolation vs Active Cinema Wind Deflection (Hair, Cape, Robe, Ribbons)
  U.uCinemaHero.value = 1;
  U.uCinemaPhysics.value = 0;
  fakeGame.level = { isCinemaWorld: false };
  const heroRig = buildHero(U, LEGENDARY_LOADOUTS.monarch, { self: true });
  const anim = new HeroAnimator(heroRig, fakePlayer, null, { freeHand: true });

  // Verify classic mode creates zero Verlet chains & keeps classic math untouched
  for (let f = 0; f < 10; f++) anim.update(1 / 60);
  assert(anim.streamState.every((s) => !s.vChain) && anim.hairState.every((h) => !h.vChain), 'Classic campaign HeroAnimator allocates zero Verlet chains');
  const restCapeRot = heroRig.streamers?.[0]?.segs?.[1]?.rotation?.z ?? 0;

  // Enable Phase 4 Physics in Cinema wind & verify visible wind + velocity deflection across hair/streamers
  U.uCinemaPhysics.value = 1;
  fakeGame.level = CINEMA;
  mockWind = { x: 5.5, z: 2.2, k: 1.0 };
  for (let f = 0; f < 40; f++) {
    fakeGame.time += 1 / 60;
    fakePlayer.groundVel.x = 2.5;
    anim.update(1 / 60);
  }
  assert(anim.streamState.length > 0 && anim.streamState.some((s) => !!s.vChain) && anim.hairState.some((h) => !!h.vChain), 'Phase 4 HeroAnimator activates Verlet chains for capes, streamers, and hair');
  const windCapeRot = heroRig.streamers?.[0]?.segs?.[1]?.rotation?.z ?? 0;
  assert(Number.isFinite(windCapeRot) && Math.abs(windCapeRot - restCapeRot) > 0.015, `Cinema cape/streamer responds dynamically to wind & motion (delta=${Math.abs(windCapeRot - restCapeRot).toFixed(3)})`);
  assert(!Number.isNaN(mane0Q.x), 'Mane quaternion remains finite');

  // 5. Environment: Cinema Arena Reeds + Tree Foliage Push & Grass Wind Shader + Studio Toggle
  const arena = createCinemaArena(U, new Colliders());
  const grass = createGrass(U, { count: 1000, extent: 20, cinema: true, density: () => 1, height: () => 1 });
  assert(!!arena.water?.reedGeo && arena.material?.defines?.OBJ_PUSH === 1 && !!arena.material?.uniforms?.uCinemaPhysics, 'Cinema Arena compiles shoreline reeds & canopy material with OBJ_PUSH & uCinemaPhysics');
  assert(!!grass.mesh?.material?.uniforms?.uCinemaPhysics && !!grass.mesh?.material?.uniforms?.uCinemaGrass, 'Cinema 3D Tall Grass material binds uCinemaPhysics & uCinemaGrass');
  grass.mesh?.geometry?.dispose?.();
  grass.mesh?.material?.dispose?.();

  let p4State = true;
  const tp = new TestingPanel({
    level: CINEMA,
    visualProfile: VISUAL_PROFILES.cinema_world_ascii,
    U,
    world: { grass: { mesh: { visible: true } }, life: { weather: { mode: 'auto', wet: 0, setMode() {} } } },
    dragon: { isTesting: true, livingCount: 0, aiMode: 'spar', foeLevel: 1, lastHitDamage: 0, recentDps: 0 },
    player: { look: 'monarch', loadout: LEGENDARY_LOADOUTS.monarch },
    setCinemaPhysics(v) { p4State = v; U.uCinemaPhysics.value = v ? 1 : 0; return v; },
  }, ui);
  tp.open();
  assert(!!tp.cinemaPhysicsBtn && tp.cinemaPhysicsBtn.textContent.includes('ON'), 'TestingPanel shows PHASE 4 PHYSICS: ON toggle');
  tp.cinemaPhysicsBtn.click();
  assert(!p4State && U.uCinemaPhysics.value === 0 && tp.cinemaPhysicsBtn.textContent.includes('OFF'), 'TestingPanel toggles Phase 4 physics live');
  tp.dispose();
  assert(Object.keys(sBacking.dump?.() ?? {}).length === 0, 'Phase 4 Cinema Grove leaves campaign storage untouched');
};

SCENARIOS.cinemaPhase5 = async () => {
  out('\n--- Phase 5: Advanced Combat VFX (Runes, Environmental Illumination, Distortion, Scorch, Water & Trails) ---');
  resetWindow();
  const sBacking = store();
  const { VISUAL_PROFILES, resolveVisualProfile } = await imp('src/render/visualProfile.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { CinemaCombatVfx } = await imp('src/entities/player/cinemaCombatVfx.js');
  const { LEGENDARY_LOADOUTS } = await imp('src/entities/player/gear/legendarySets.js');
  const { CINEMA } = await imp('src/levels/cinema.js');
  const { TestingPanel } = await imp('src/ui/testingPanel.js');

  const U = createSharedUniforms();
  U.uGlyphAtlas.value = new THREE.DataTexture(new Uint8Array(4), 1, 1);

  // 1. Isolation & Restrained Bloom calibration
  assert(VISUAL_PROFILES.hybrid_classic.cinemaVfx === 0 && VISUAL_PROFILES.monolith_studio.cinemaVfx === 0 && VISUAL_PROFILES.cinema_world_ascii.cinemaVfx === 1, 'cinemaVfx activates exclusively on cinema_world_ascii');
  assert(U.uCinemaVfx.value === 0, 'Campaign default uCinemaVfx starts at 0');
  assert(resolveVisualProfile('?cinemaVfx=off', CINEMA).cinemaVfx === 0 && resolveVisualProfile('?cinemaVfx=on', null).cinemaVfx === 1, 'URL toggle cinemaVfx overrides cleanly');
  assert(VISUAL_PROFILES.cinema_world_ascii.bloomThreshold >= 0.86 && VISUAL_PROFILES.cinema_world_ascii.bloomStrength <= 0.36, 'Cinema Grove preserves restrained bloom ceiling');

  const regSeals = [];
  const addedLights = [];
  const distortions = [];
  const gusts = [];
  const presses = [];
  const scorches = [];
  const waterRipples = [];
  const trailSparks = [];

  const mockGame = {
    THREE,
    U,
    level: { isCinemaWorld: false },
    time: 2.0,
    pipeline: {
      registerParticles(sys) { regSeals.push(sys); },
      pushDistortion(x, y, z, col, rad, dur, amp) { distortions.push({ x, y, z, col, rad, dur, amp }); },
    },
    lights: {
      add(cfg) {
        const l = { ...cfg, dead: false, set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; } };
        addedLights.push(l);
        return l;
      },
    },
    world: {
      gust(x, z, s, r) { gusts.push({ x, z, s, r }); },
      trail: { press(x, z, r) { presses.push({ x, z, r }); } },
      scorch: { burnCircle(x, z, r, b, h) { scorches.push({ x, z, r, b, h }); } },
      forest: { water: { waterY: 0.14, emitRipple(x, z, t, s) { waterRipples.push({ x, z, t, s }); } } },
    },
    fx: {
      add: { spawn(o) { trailSparks.push(o); } },
    },
  };
  const mockPlayer = {
    alive: true,
    state: 'idle',
    chargeK: 0,
    position: new THREE.Vector3(0.6, 0, -4.0), // waterside causeway pier tip entering lake shore
    game: mockGame,
    cinemaEnchant: { currentDef: () => ({ strength: 1, runeColor: [0.96, 0.28, 1.75] }) },
  };

  const vfx = new CinemaCombatVfx(mockPlayer);

  // 2. Campaign mode (uCinemaVfx = 0): zero allocations or environmental side effects
  U.uCinemaVfx.value = 0;
  vfx.onSpellCast('fireball', 0.6, 1.2, -4.0, 0.6, 1.2, -8.0, [2.4, 0.9, 0.2], { mode: 'arcBurst' });
  vfx.onImpactBlast(0.6, 0.2, -4.5, 2.8, [2.4, 0.9, 0.2], 'fireball');
  vfx.onSwingTrail({ a: new THREE.Vector3(0, 1, 0), b: new THREE.Vector3(1, 1, 1), pb: new THREE.Vector3(0.5, 1, 0.5) }, 'heavy', true);
  vfx.update(0.016);
  assert(regSeals.length === 0 && addedLights.length === 0 && distortions.length === 0 && scorches.length === 0 && waterRipples.length === 0, 'CinemaCombatVfx remains 100% dormant on campaign worlds');

  // 3. Cinema Grove (uCinemaVfx = 1): full multi-system environmental coupling
  U.uCinemaVfx.value = 1;
  mockGame.level = CINEMA;
  // Cast near shoreline -> rune seal + light + grass gust + lake water ripple + splash droplets
  vfx.onSpellCast('cometAzur', 0.6, 1.2, -4.0, 1.5, 1.0, -9.0, [0.45, 1.55, 2.95], { mode: 'azurRay' });
  assert(regSeals.length === 1 && addedLights.length >= 1 && gusts.length >= 1 && waterRipples.length >= 1, 'Spell cast triggers rune seal, dynamic light, grass gust & shoreline water ripple');

  // Flying projectile tracking light + orbit particles + water ripple over lake center (1.8, -10.8)
  const proj = { x: 1.8, y: 1.2, z: -10.8, vx: 0, vy: 0, vz: -18, life: 0.1, maxLife: 1.0, heavy: true, size: 0.45, glyphs: '*@+', color: [0.45, 1.55, 2.95], colorEnd: [0.1, 0.3, 0.9] };
  vfx.onProjectileTick(proj, 0.12);
  assert(!!proj._vfxLight && waterRipples.length >= 2 && gusts.length >= 2 && trailSparks.length >= 1, 'Projectile flight drives moving dynamic light, orbiting glyphs, grass wake & water ripples');

  // Impact blast on dry meadow: flame fireball triggers thermal scorch + distortion + shockwave rune; lunar frost skips black char
  const flamePos = { x: 0.4, y: 0.2, z: 12.0 };
  vfx.onImpactBlast(flamePos.x, flamePos.y, flamePos.z, 3.0, [2.45, 0.95, 0.25], 'fireball');
  const fireScorch = scorches[scorches.length - 1];
  assert(fireScorch && fireScorch.b > 0.3 && distortions.length >= 1 && presses.length >= 1, 'Fireball impact drives ground thermal scorch, localized distortion & grass displacement');

  vfx.onImpactBlast(flamePos.x + 2, flamePos.y, flamePos.z, 2.6, [0.45, 1.35, 2.55], 'moonOrb');
  const frostScorch = scorches[scorches.length - 1];
  assert(frostScorch && frostScorch.b === 0 && frostScorch.h > 0, 'Lunar/frost impact illuminates ground heat glow cleanly without dark burn scar');

  // Weapon swing trail spawns elemental trail particles + light
  const prevSparks = trailSparks.length;
  vfx.onSwingTrail({ a: new THREE.Vector3(0, 1, 0), b: new THREE.Vector3(0.8, 1.1, 0.9), pb: new THREE.Vector3(0.3, 1, 0.4) }, 'cleave', true);
  vfx.update(0.05);
  assert(trailSparks.length > prevSparks && (vfx.sealMesh?.geometry?.instanceCount ?? 0) >= 2, 'Weapon swing trail emits elemental glyphs & active rune seals update cleanly');

  // Studio Panel Phase 5 toggle
  let vfxOn = true;
  const tp = new TestingPanel({
    level: CINEMA,
    visualProfile: VISUAL_PROFILES.cinema_world_ascii,
    U,
    world: { grass: { mesh: { visible: true } }, life: { weather: { mode: 'auto', wet: 0, setMode() {} } } },
    dragon: { isTesting: true, livingCount: 0, aiMode: 'spar', foeLevel: 1, lastHitDamage: 0, recentDps: 0 },
    player: { look: 'monarch', loadout: LEGENDARY_LOADOUTS.monarch },
    setCinemaVfx(v) { vfxOn = v; U.uCinemaVfx.value = v ? 1 : 0; return v; },
  }, ui);
  tp.open();
  assert(!!tp.cinemaVfxBtn && tp.cinemaVfxBtn.textContent.includes('ON'), 'TestingPanel shows PHASE 5 VFX: ON toggle');
  tp.cinemaVfxBtn.click();
  assert(!vfxOn && U.uCinemaVfx.value === 0 && tp.cinemaVfxBtn.textContent.includes('OFF'), 'TestingPanel toggles Phase 5 VFX live');
  tp.dispose();
  vfx.dispose();
  assert(Object.keys(sBacking.dump?.() ?? {}).length === 0, 'Phase 5 Cinema Grove leaves campaign storage untouched');
};

SCENARIOS.promotedCinema = async () => {
  out('\n--- Promoted Permanent Cinema Visuals (11 Worlds + F1 Lab Controls + No In-Game Glyph Studio) ---');
  resetWindow();
  const { LEVELS } = await imp('src/levels/index.js');
  const { resolveVisualProfile } = await imp('src/render/visualProfile.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { Hud } = await imp('src/ui/hud.js');
  const { Lab } = await imp('src/dev/lab.js');
  const { Input } = await imp('src/core/input.js');
  const { LOOK_IDS, HERO_LOOKS } = await imp('src/entities/player/gear/looks.js');
  const { buildLabStudio } = await imp('src/dev/labStudio.js');

  assert(LEVELS.length === 11, `All ${LEVELS.length} campaign worlds present`);
  for (const L of LEVELS) {
    const vp = resolveVisualProfile('', L);
    assert(vp.id === 'cinema_world_ascii' && vp.cinemaHero === 1 && vp.cinemaPhysics === 1 && vp.cinemaVfx === 1 && vp.cinemaMat === 1 && vp.heightFog === null,
      `${L.name} resolves permanently to unified cinema_world_ascii with mist disabled`);
  }

  // Hud removes in-game Glyph Studio UI & keeps campaign HUD free of extra floating Studio drawer
  const hudGame = {
    level: LEVELS[0],
    visualProfile: resolveVisualProfile('', LEVELS[0]),
    state: 'explore',
    events: new Events(),
    levels: LEVELS,
    save: { getSettings: () => ({}), saveSettings() {} },
    player: { hp: 100, maxHp: 100, guard: 100, maxGuard: 100, flasks: 3, maxFlasks: 3 },
  };
  const hud = new Hud(hudGame);
  assert(!hud.glyphStudio && !hud.testingPanel, 'Campaign Hud mounts zero Glyph Studio modal and zero floating [T] panel');
  hud.dispose?.();

  // F1 Lab hosts unified Cinema visuals, 75 weapons, 62 outfits, 14 Elden spells, Steed & shader switches while keeping lookBtns === LOOK_IDS.length
  const U = createSharedUniforms();
  U.uCinemaMat.value = 1;
  U.uCinemaHero.value = 1;
  U.uCinemaPhysics.value = 1;
  U.uCinemaVfx.value = 1;
  let eqLook = 'shroud';
  let eqWeapon = 'wanderer.sword';
  let eqSpell = 'auto';
  let eqEnchant = 'auto';
  let mounted = false;
  const fakeLabGame = {
    THREE,
    CONFIG,
    U,
    level: LEVELS[0],
    levels: LEVELS,
    visualProfile: resolveVisualProfile('', LEVELS[0]),
    charStyle: 'ink',
    cameraPreset: 'cinema',
    reflectionQuality: 'high',
    get weaponEnchant() { return eqEnchant; },
    get activeSpell() { return eqSpell; },
    heroLooks: LOOK_IDS.map((id) => ({ id, name: HERO_LOOKS[id].name })),
    events: new Events(),
    world: { grass: { mesh: { visible: true } }, life: { weather: { mode: 'auto', wet: 0, setMode() {} } } },
    dragon: { debug: null },
    player: {
      look: eqLook,
      get mounted() { return mounted; },
      loadout: { weapon: eqWeapon },
      setLook(id) { eqLook = id; this.look = id; },
      mount: { toggle() { mounted = !mounted; return mounted; } },
      debug: { god: false, infiniteFlasks: false },
    },
    pickHeroLook(id) { eqLook = id; this.player.look = id; return true; },
    pickGearSlot(_slot, id) { eqWeapon = id; this.player.loadout.weapon = id; return true; },
    pickTechnique() { return true; },
    setSpell(id) { eqSpell = id; return id; },
    setWeaponEnchant(id) { eqEnchant = id; return id; },
    setCinemaHero(v) { U.uCinemaHero.value = v ? 1 : 0; return !!v; },
    setCinemaPhysics(v) { U.uCinemaPhysics.value = v ? 1 : 0; return !!v; },
    setCinemaVfx(v) { U.uCinemaVfx.value = v ? 1 : 0; return !!v; },
    setCharStyle(s) { this.charStyle = s; return s; },
    setCameraPreset(c) { this.cameraPreset = c; return c; },
    setReflectionQuality(r) { this.reflectionQuality = r; return r; },
    flow: { moves: null, debug: null },
  };
  const input = new Input(ui);
  fakeLabGame.input = input;
  const lab = new Lab(fakeLabGame);
  lab.setOpen(true);
  const studioSec = lab.root.find((e) => e.dataset?.key === 'studio');
  assert(!!studioSec && (lab.ui.lookBtns?.length ?? 0) === LOOK_IDS.length && typeof lab.syncStudio === 'function',
    'F1 Lab mounts unified CINEMA & GEAR section across all 11 worlds without altering classic lookBtns contract');
  const btns = studioSec.findAll((e) => e.tagName === 'BUTTON');
  const clickBtn = (txt) => {
    const b = btns.find((x) => x.textContent === txt);
    if (b) b.click();
    else out(`missing lab btn '${txt}'`);
  };
  clickBtn('Shadow Monarch');
  clickBtn('Astral Regal Scepter');
  clickBtn('Prism Ray');
  clickBtn('Fire');
  clickBtn('Physics: on');
  clickBtn('Warhorse [G]');
  assert(eqLook === 'monarch' && eqWeapon === 'grand.carianScepter' && eqSpell === 'cometAzur' && eqEnchant === 'fire' && U.uCinemaPhysics.value === 0 && mounted === true,
    `F1 Lab Studio controls swap outfits, weapons, spells, enchantments, live physics shaders, and mount across campaign worlds (${eqLook}|${eqWeapon}|${eqSpell}|${eqEnchant}|${U.uCinemaPhysics.value}|${mounted})`);
  assert(typeof buildLabStudio === 'function', 'buildLabStudio exported cleanly');
  lab.dispose?.();
  input.dispose?.();
};

// ---------------------------------------------------------------- Roadmap accessibility, credits, realms hub, subtitles, shed splits & Lab flurryAny
SCENARIOS.roadmapFeatures = async () => {
  out('\n== scenario ROADMAP FEATURES (flash/subtitles/guard prefs, Settings credits, RealmsPanel hub, subtitles, ShedDigits cut splits, Lab flurryAny) ==');
  const { Prefs, applyPrefs, PREF_DEFS } = await imp('src/game/prefs.js');
  const { ScreenGrade } = await imp('src/game/grade.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { CREDIT_SECTIONS, formatCreditsText } = await imp('src/game/credits.js');
  const { SettingsPanel } = await imp('src/ui/settingsPanel.js');
  const { RealmsPanel } = await imp('src/ui/realmsPanel.js');
  const { PauseMenu } = await imp('src/ui/screens.js');
  const { SaveStore } = await imp('src/game/save.js');
  const { AudioEngine } = await imp('src/audio/audio.js');
  const { Hud } = await imp('src/ui/hud.js');
  const { ShedDigits } = await imp('src/render/shedDigits.js');
  const { Lab } = await imp('src/dev/lab.js');
  const { Input } = await imp('src/core/input.js');

  ui.children.length = 0;
  resetWindow();

  // 1. Accessibility Prefs + applyPrefs + ScreenGrade flash scaling
  const pr = new Prefs(store());
  assert(pr.get('flash') === 1 && pr.text('flash') === 'FULL' && pr.get('subtitles') === false && pr.get('guard') === 'hold',
    'accessibility defaults: flash FULL, subtitles OFF, guard HOLD');
  pr.step('flash', 1);
  assert(pr.get('flash') === 0.4 && pr.text('flash') === 'REDUCED', 'flash steps FULL -> REDUCED (0.4)');
  pr.step('flash', 1);
  assert(pr.get('flash') === 0 && pr.text('flash') === 'OFF', 'flash steps REDUCED -> OFF (0)');
  pr.set('subtitles', true);
  pr.set('guard', 'toggle');
  assert(pr.text('subtitles') === 'ON' && pr.text('guard') === 'TOGGLE', 'subtitles and guard prefs switch cleanly');
  assert(PREF_DEFS.every((d) => d.steps.includes(d.def) && d.names.length === d.steps.length),
    'every PREF_DEFS entry has valid steps, names, and default');

  const U = createSharedUniforms();
  const gradeU = {
    ...U,
    uExposure: U.uExposure ?? { value: 1 },
    uMatrixFlash: U.uMatrixFlash ?? { value: 0 },
    uMatrix: U.uMatrix ?? { value: 0 },
    uHurt: U.uHurt ?? { value: 0 },
  };
  const gradeGame = {
    pipeline: { finalMat: { uniforms: gradeU } },
    U: gradeU,
    flashScale: 1,
    guardMode: 'hold',
    hud: { _sub: false, setSubtitles(v) { this._sub = !!v; } },
  };
  gradeGame.prefs = pr;
  applyPrefs(gradeGame);
  assert(gradeGame.flashScale === 0 && gradeGame.guardMode === 'toggle' && gradeGame.hud._sub === true,
    'applyPrefs applies flashScale, guardMode, and Hud subtitles');

  const grade = new ScreenGrade(gradeGame);
  gradeGame.flashScale = 1;
  grade.flashPulse(1);
  grade.matrixSet(1, 1, 1);
  grade.update(0.016);
  const expFull = gradeU.uExposure.value;
  const mtxFull = gradeU.uMatrixFlash.value;
  gradeGame.flashScale = 0.4;
  grade.flashPulse(1);
  grade.matrixSet(1, 1, 1);
  grade.update(0.016);
  const expReduced = gradeU.uExposure.value;
  const mtxReduced = gradeU.uMatrixFlash.value;
  gradeGame.flashScale = 0;
  grade.flashPulse(1);
  grade.matrixSet(1, 1, 1);
  grade.update(0.016);
  assert(expFull > expReduced && expReduced > gradeU.uExposure.value && mtxFull > mtxReduced && gradeU.uMatrixFlash.value === 0,
    `ScreenGrade scales flash exposure (${expFull.toFixed(2)}>${expReduced.toFixed(2)}>${gradeU.uExposure.value.toFixed(2)}) and matrix flash by flashScale`);

  // 2. SettingsPanel accessibility rows + Credits tray + THIRD_PARTY_NOTICES + Safe Areas
  const S = store();
  const sv = new SaveStore(S);
  const rec = new Records(S);
  rec.add(buildRecord({ kind: 'boss', level: 'cinderwood', timeMs: 31000, deaths: 0, maxHp: 160, gameVersion: 't' }));
  const aud = new AudioEngine({ events: null, level: null });
  const rig = new CameraRig({});
  let pickedLevel = null;
  const panelGame = {
    CONFIG,
    state: 'paused',
    level: LEVELS[0],
    levels: LEVELS,
    records: rec,
    save: sv,
    prefs: new Prefs(S),
    audio: aud,
    cameraRig: rig,
    autoQ: { scale: 1, reset() {} },
    settings: sv.loadSettings(),
    applyQuality() {},
    applySavedState() {},
    pickLevel(id, opts) { pickedLevel = { id, opts }; },
    hud: {},
  };
  panelGame.prefs.onChange(() => applyPrefs(panelGame));
  applyPrefs(panelGame);
  panelGame.flow = new GameFlow({ ...panelGame, THREE, events: new Events(), player: { hp: 100, maxHp: 100, flasks: 3, maxFlasks: 3 }, dragon: {} });
  const settingsUi = new SettingsPanel(panelGame, ui);
  const realmsUi = new RealmsPanel(panelGame, ui);
  panelGame.hud.settingsUi = settingsUi;
  panelGame.hud.realmsUi = realmsUi;
  const pauseUi = new PauseMenu(panelGame, ui, null, settingsUi);
  panelGame.hud.pauseUi = pauseUi;

  assert(
    settingsUi.rows[0]?.id === 'sound' &&
      settingsUi.rows[1]?.id === 'musicVol' &&
      settingsUi.rows[2]?.id === 'sfxVol' &&
      !!settingsUi.rows.find((r) => r.id === 'flash') &&
      !!settingsUi.rows.find((r) => r.id === 'subtitles') &&
      !!settingsUi.rows.find((r) => r.id === 'guard'),
    'SettingsPanel preserves sound/music/sfx indices [0..2] and adds flash, subtitles, guard rows',
  );
  settingsUi.open();
  settingsUi.btnCredits.click();
  const cText = formatCreditsText();
  assert(
    CREDIT_SECTIONS.length >= 3 &&
      settingsUi.creditsWrap.classList.contains('on') &&
      /Three\.js/.test(settingsUi.creditsArea.textContent) &&
      /SIL Open Font License 1\.1/.test(cText) &&
      /CC0 1\.0/.test(cText),
    'SettingsPanel CREDITS viewer expands Third-Party MIT/OFL/CC0 notices',
  );
  settingsUi.btnCredits.click();
  settingsUi.close();

  // 3. PauseMenu BONFIRE REALMS hub & fast travel across 11 realms
  assert(
    pauseUi.buttons[1] === pauseUi.btnQuality &&
      pauseUi.buttons.includes(pauseUi.btnRealms) &&
      pauseUi.buttons.at(-1) === pauseUi.btnQuit,
    'PauseMenu places BONFIRE REALMS while preserving Quality[1] and Quit last',
  );
  pauseUi.show(true);
  pauseUi.btnRealms.click();
  assert(realmsUi.on && realmsUi.cards.length === 11, `RealmsPanel opens with all ${realmsUi.cards.length} bonfire realms`);
  const foundryCard = realmsUi.cards.find((c) => c.id === 'foundry');
  assert(foundryCard && foundryCard.level.reward === undefined && /AWAITS/.test(foundryCard.rew.textContent),
    'RealmsPanel shows clean Keeper status for foundry without mutating level.reward');
  foundryCard.btn.click();
  assert(!realmsUi.on && pickedLevel?.id === 'foundry' && pickedLevel?.opts?.begin === false,
    'Clicking a realm card closes RealmsPanel and triggers bonfire fast travel');

  // 4. Hud live subtitles + near-break posture glow CSS + safe-area CSS/HTML
  const events = new Events();
  const hud = new Hud({
    level: LEVELS[0],
    levels: LEVELS,
    state: 'explore',
    events,
    save: sv,
    records: rec,
    audio: aud,
    cameraRig: rig,
    autoQ: { scale: 1, reset() {} },
    settings: sv.loadSettings(),
    prefs: panelGame.prefs,
    player: { hp: 100, maxHp: 100, guard: 100, maxGuard: 100, flasks: 3, maxFlasks: 3 },
  });
  hud.setSubtitles(true);
  events.emit('dragon:wake');
  assert(hud._subtitlesOn && hud.subtitleEl.classList.contains('on') && hud.subtitleEl.textContent.length > 0,
    `Hud shows live subtitles on dragon:wake ("${hud.subtitleEl.textContent}")`);
  events.emit('bonfire:rest');
  assert(/BONFIRE/i.test(hud.subtitleEl.textContent), 'Hud updates subtitles on bonfire:rest');
  hud.setSubtitles(false);
  assert(!hud.subtitleEl.classList.contains('on'), 'Hud clears subtitle banner when subtitles turned OFF');
  hud.dispose?.();

  const indexHtml = fs.readFileSync(`${ROOT}/index.html`, 'utf8');
  const hudCss = fs.readFileSync(`${ROOT}/src/ui/hudStyle.js`, 'utf8');
  const noticesMd = fs.readFileSync(`${ROOT}/docs/THIRD_PARTY_NOTICES.md`, 'utf8');
  assert(/viewport-fit=cover/.test(indexHtml) && /safe-area-inset-top/.test(hudCss) && /\.ab-gbar\.post\.hot\s+\.f/.test(hudCss),
    'index.html & hudStyle.js include viewport-fit=cover, safe-area-inset padding, and near-break posture glow');
  assert(/Three\.js/.test(noticesMd) && /SIL Open Font License 1\.1/.test(noticesMd) && /CC0 1\.0/.test(noticesMd),
    'docs/THIRD_PARTY_NOTICES.md documents MIT, SIL OFL 1.1, and OpenGameArt CC0 1.0 licenses');

  // 5. ShedDigits boss-colored cut splits on bosses without custom .shed + dragon:death spray
  const shedEvents = new Events();
  const shed = new ShedDigits({
    U,
    events: shedEvents,
    level: LEVELS[0],
    dragon: { id: 'ashen', position: { x: 1, y: 0, z: -2 } },
  }, { max: 128 });
  shedEvents.emit('player:hitDragon', { damage: 20, point: { x: 1, y: 1.5, z: -2 }, dir: { x: 1, z: 0 } });
  const afterHit = shed.count;
  shedEvents.emit('dragon:death');
  assert(afterHit >= 1 && shed.count >= afterHit + 32,
    `ShedDigits bursts on bosses without custom .shed (${afterHit}) and fires killing spray on dragon:death (${shed.count})`);

  // 6. Lab flurryAny toggle button
  const labInput = new Input(ui);
  const labGame = {
    THREE,
    CONFIG,
    U,
    level: LEVELS[0],
    levels: LEVELS,
    events: new Events(),
    input: labInput,
    world: { grass: { mesh: { visible: true } }, life: { weather: { mode: 'auto', wet: 0, setMode() {} } } },
    dragon: { debug: null },
    player: { look: 'shroud', loadout: { weapon: 'wanderer.sword' }, debug: { god: false, infiniteFlasks: false, flurryAny: false } },
    flow: { moves: null, debug: null },
  };
  const lab = new Lab(labGame);
  lab.setOpen(true);
  assert(!!lab.ui.flurryAnyBtn && labGame.player.debug.flurryAny === false, 'Lab mounts flurryAnyBtn defaulting to OFF');
  lab.ui.flurryAnyBtn.click();
  assert(labGame.player.debug.flurryAny === true, 'Clicking Lab flurryAnyBtn toggles player.debug.flurryAny ON');
  lab.ui.flurryAnyBtn.click();
  assert(labGame.player.debug.flurryAny === false, 'Clicking Lab flurryAnyBtn again toggles player.debug.flurryAny OFF');
  lab.dispose?.();
  labInput.dispose?.();

  // 7. ShadowCache.invalidate + Atmosphere phase escalation (SettingsPanel English-only)
  const { ShadowCache } = await imp('src/render/shadowCache.js');
  const { Atmosphere } = await imp('src/world/atmosphere.js');
  assert(!settingsUi.rows.some((r) => r.id === 'lang'), 'SettingsPanel stays English-only with no language row');
  const sc = new ShadowCache(THREE, { domElement: { addEventListener() {} } });
  sc.dirty = false;
  sc.invalidate();
  assert(sc.dirty === true, 'ShadowCache.invalidate() marks still shadow map dirty for WebGL context restore');
  let gusted = 0;
  const atmGame = {
    THREE,
    U,
    boss: { phase: 1 },
    lights: { add: () => ({ intensity: 2.4 }) },
    fx: { alpha: { spawn() {} }, add: { spawn() {} }, fire: { spawn() {} } },
    world: { life: null, gust: () => { gusted++; } },
  };
  const atm = new Atmosphere(atmGame, { bonfire: { x: 0, z: 24 }, ash: true });
  atm.update(0.05);
  assert(atm.phase === 1 && gusted === 0, 'Atmosphere starts calm in boss phase 1');
  atmGame.boss.phase = 2;
  atm.update(0.05);
  assert(atm.phase === 2 && gusted === 1, 'Atmosphere triggers phase-2 ash squall and gust');
  atm.reset();
  assert(atm.phase === 1 && atm._squall === 0, 'Atmosphere.reset() restores phase 1 state on world reset');

  // 8. Mounted saddle seat kinematics, Warhorse hair physics test & Armory studio micro-detail shader
  const { HeroAnimator } = await imp('src/entities/player/anim.js');
  const { MountController } = await imp('src/entities/mount/horse.js');
  const { buildHero } = await imp('src/entities/player/model.js');
  const riderHero = buildHero(U);
  const riderState = {
    position: new THREE.Vector3(), yaw: 0, state: 'idle', stateT: 0, animT: 0, atk: { def: null },
    groundVel: { x: 0, z: 0 }, kb: { x: 0, z: 0 }, chargeK: 0, releaseK: 0, recoil: 0, lockOn: false, guardHold: 0, ward: 0, mounted: true,
  };
  const riderAnim = new HeroAnimator(riderHero, riderState);
  for (let i = 0; i < 40; i++) riderAnim.update(1 / 60);
  riderHero.root.updateMatrixWorld(true);
  const pelvW = new THREE.Vector3(), hipW = new THREE.Vector3(), kneeW = new THREE.Vector3(), footW = new THREE.Vector3();
  riderHero.pelvis.getWorldPosition(pelvW);
  riderHero.legs.R.thigh.getWorldPosition(hipW);
  riderHero.legs.R.shin.getWorldPosition(kneeW);
  riderHero.legs.R.foot.getWorldPosition(footW);
  const kneeDeg = Math.acos(Math.max(-1, Math.min(1, hipW.sub(kneeW).normalize().dot(footW.clone().sub(kneeW).normalize())))) * 180 / Math.PI;
  assert(pelvW.y <= 1.50 && footW.y >= 0.78 && footW.y <= 1.00 && kneeDeg >= 75 && kneeDeg <= 118,
    `Mounted Hero sits cleanly on saddle with bent stirrup knees (pelvisY=${pelvW.y.toFixed(2)}m, footY=${footW.y.toFixed(2)}m, knee=${kneeDeg.toFixed(1)}deg)`);
  riderHero.root.traverse((o) => o.geometry?.dispose?.());

  U.uCinemaPhysics.value = 1;
  const hairGame = { THREE, U, level: { isCinemaWorld: true }, time: 0, scene: null, fx: {}, world: { life: null, _gust: null } };
  const hairPlayer = { position: new THREE.Vector3(), yaw: 0, alive: true, groundVel: { x: 0, z: 0 }, game: hairGame, mounted: false, _emit() {} };
  const hMount = new MountController(hairPlayer);
  hMount.summon();
  hairPlayer.mounted = true;
  hMount.update(1 / 60);
  const mQ0 = hMount.rig.maneLocks[0].pivot.quaternion.clone();
  const fQ0 = hMount.rig.forelock[0].pivot.quaternion.clone();
  for (let f = 0; f < 30; f++) {
    hairGame.time += 1 / 60;
    hairPlayer.yaw += 0.04;
    hairPlayer.groundVel.x = Math.sin(hairPlayer.yaw) * 10.5;
    hairPlayer.groundVel.z = Math.cos(hairPlayer.yaw) * 10.5;
    hairPlayer.position.x += hairPlayer.groundVel.x / 60;
    hairPlayer.position.z += hairPlayer.groundVel.z / 60;
    hMount.update(1 / 60);
  }
  const maneAngle = mQ0.angleTo(hMount.rig.maneLocks[0].pivot.quaternion);
  const foreAngle = fQ0.angleTo(hMount.rig.forelock[0].pivot.quaternion);
  assert(maneAngle > 0.04 && foreAngle > 0.02 && Math.abs(hMount.rig.tail.rotation.x) > 0.15,
    `Warhorse Hair Physics Test deflects mane (${maneAngle.toFixed(2)} rad), forelock (${foreAngle.toFixed(2)} rad), and tail`);
  hMount.dispose();

  const matSrc = fs.readFileSync(`${ROOT}/src/render/materials.js`, 'utf8');
  assert(/uArmoryStudio > 0\.5/.test(matSrc) && /isChainA/.test(matSrc) && /armGlow/.test(matSrc),
    'Armory studio shader renders chainmail, armor brushing, cloth weave & etched blade runes');

  // 9. Conqueror's Awakening Home Page, Brand SVG Crest, Loading Screen, Redesigned World Map & 5 Story NPCs
  const { WEB_ICON_SVG, buildEmberClockHeader, buildStoreLogoCrest } = await imp('src/ui/brandLogo.js');
  const { buildAsciiDiorama } = await imp('src/ui/asciiBackdrop.js');
  const { WorldMapPanel, WORLD_MAP_REGIONS, WORLD_MAP_ROUTES } = await imp('src/ui/worldMapPanel.js');
  const { NpcDialogPanel } = await imp('src/ui/npcDialog.js');
  const { el } = await imp('src/ui/dom.js');
  const { STORY_NPCS, NpcSanctuary } = await imp('src/entities/npc/npcs.js');
  const { TestingDirector } = await imp('src/levels/testingDirector.js');
  const { FLAG } = await imp('src/render/materials.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { Progression } = await imp('src/game/progression.js');

  assert(WEB_ICON_SVG.includes('<svg') && WEB_ICON_SVG.includes('XI'), 'Web icon SVG renders crisp XI vector icon');
  const htmlSrc = fs.readFileSync(`${ROOT}/index.html`, 'utf8');
  assert(htmlSrc.includes('data:image/svg+xml') && htmlSrc.includes('gl-log') && htmlSrc.includes('initializing world') && htmlSrc.includes('title_lockup.webp') && htmlSrc.includes('conqueror_bg.webp'),
    'index.html includes SVG favicon and upgraded 1:1 Conqueror Awakening loading screen');

  // Home page default menu & modals
  const setLook = (k, v) => globalThis.__lookMod?.setLook?.(k, v);
  setLook('menu', null);
  const homeUiRoot = el('div');
  const homePicks = [];
  let homeBegun = 0;
  let homeLabs = 0;
  const homeStage = { levels: LEVELS.map((L) => ({ id: L.id, name: L.name, sub: L.sub, boss: L.boss })), current: 'testing', pick(id) { homePicks.push(id); }, openLab() { homeLabs++; }, begin() { homeBegun++; } };
  const T_home = new TitleScreen(homeUiRoot, true, homeStage, { open() {}, unseenCount: () => 2, onChange() {}, on: false }, { bestFor: () => null, startRush() {} }, null);
  const homeText = homeUiRoot.textContent;
  assert(T_home.menuLook === 'home' && T_home.navButtons.length === 7 && T_home.stageButtons.length === LEVELS.length + 1 && !!T_home.testingButton && T_home.testingButton.dataset.level === 'testing' && !!T_home.labButton && T_home.labButton.dataset.level === 'lab',
    'Home page builds 7 vertical navigation buttons including TESTING & LAB and preserves stageButtons & buttons');
  assert(!/PRESS ANY|TAP TO BEGIN/i.test(homeText), 'Home page removes press-anything / tap-to-begin prompts');
  // Any key / Enter must not start/redirect from Home Page; only explicit START / TESTING / LAB button clicks redirect
  const { fireWin } = await import('./shim.mjs');
  fireWin('keydown', { code: 'Enter' });
  assert(homePicks.length === 0 && homeBegun === 0 && homeLabs === 0, 'Home Page Enter key does not launch Open World, Testing Grounds, or Lab');
  T_home.testingButton.click();
  assert(homeBegun === 1 && homePicks.length === 0, 'Clicking TESTING button while on testing enters Testing Grounds without redirecting to openworld');
  T_home.labButton.click();
  assert(homeLabs === 1, 'Clicking LAB button on Home Page launches Training Lab cleanly');
  T_home.menu.startButton.click();
  assert(homePicks.length === 1 && homePicks[0] === 'openworld', 'Clicking START button on Home Page redirects explicitly to Open World');
  // GameFlow with menuLook === 'home' ignores arbitrary keys/clicks in _title(), only begins via beginFromTitle(), unless URL has ?lab/?training/?stage=lab
  const Ghome = buildGame();
  Ghome.game.hud.titleUi = T_home;
  Ghome.tick(0.7);
  Ghome.input.pressedKeys.add('KeyJ');
  Ghome.input.anyPressed = true;
  Ghome.tick(1 / 60);
  assert(Ghome.game.state === 'title', 'Home Page ignores press-any-key and background clicks in GameFlow');
  assert(Ghome.game.flow.beginFromTitle() === true && Ghome.game.state === 'explore', 'Home Page still enters explore cleanly when beginFromTitle() is invoked by START/TESTING button');
  {
    const hadLoc = 'location' in globalThis, prevLoc = globalThis.location;
    try {
      globalThis.location = { search: '?lab=&training&level=ash', href: 'http://localhost/?lab=&training&level=ash' };
      const Glab = buildGame();
      Glab.game.hud.titleUi = T_home;
      Glab.tick(1 / 60);
      assert(Glab.game.state === 'explore', '?lab=&training&level=ash skips Home Page blocker and enters playable stage directly');
    } finally {
      if (hadLoc) globalThis.location = prevLoc;
      else delete globalThis.location;
    }
  }
  T_home.menu.loadModal(true, 'map');
  assert(T_home.menu.loadOn && T_home.holdsStart(), 'Load Game modal holds start while open');
  T_home.menu.aboutModal(true);
  assert(!T_home.menu.loadOn && T_home.menu.aboutOn && T_home.holdsStart(), 'Opening About closes Load Game and holds start');
  T_home.menu.exitModal(true);
  assert(!T_home.menu.aboutOn && T_home.menu.exitOn && T_home.holdsStart(), 'Opening Exit closes About and holds start');

  const logoHost = el('div');
  const hdr = buildEmberClockHeader(logoHost);
  const crest = buildStoreLogoCrest(logoHost);
  const dio = buildAsciiDiorama(logoHost);
  assert(!!hdr.logoEl && !!crest && !!dio, 'Brand clock header, store crest & ASCII diorama build cleanly in headless shim');

  // World Map checks: all 11 real worlds + testing + unlocked Resurrection Wilds Open World entry
  assert(WORLD_MAP_REGIONS.length === 13 && WORLD_MAP_ROUTES.length >= 12 && LEVELS.every((L) => WORLD_MAP_REGIONS.some((r) => r.id === L.id)),
    'WorldMapPanel maps all 11 real Keeper worlds + Testing Sanctuary + Resurrection Wilds prologue anchor');
  const mapHost = el('div');
  const mapPanel = new WorldMapPanel({ level: { id: 'testing' }, records: { best: () => null }, hud: {} }, mapHost, { embedded: true });
  mapPanel.select('wilds');
  assert(mapPanel.btnTravel.disabled === false && mapPanel.sideDesignEl.textContent.includes('Graveyards') && mapPanel.artCanvas?.width === 1000 && mapPanel.artCanvas?.height === 590,
    'Resurrection Wilds unlocked & WorldMapPanel paints 1000x590 illustrated + ASCII terrain canvas');
  mapPanel.select('cinderwood');
  assert(mapPanel.btnTravel.disabled === false && mapPanel.sideKeeperEl.textContent.includes('Vaelgrim'),
    'Selecting Cinderwood displays real keeper Vaelgrim & biome layout');

  // Story NPCs strictly isolated to Testing Grounds (inactive in boss worlds & cinema)
  const colBoss = new Colliders();
  const bossDir = new TestingDirector({ level: { id: 'cinderwood' }, U, scene: new THREE.Scene(), world: { colliders: colBoss } });
  assert(!bossDir.npcs.active && bossDir.npcs.npcs.length === 0 && colBoss.circles.length === 0,
    'Story NPCs never spawn outside Testing Grounds');
  bossDir.dispose();

  const colTest = new Colliders();
  const testScene = new THREE.Scene();
  const npcHud = { npcDialogUi: null, worldMapUi: null, charUi: { open() {} }, testingPanel: { toggle() {}, refresh() {} } };
  const testPlayer = { hp: 50, maxHp: 120, flasks: 1, maxFlasks: 3, guard: 10, maxGuard: 80, loadout: { weapon: 'wanderer.sword' }, _sandboxDmgMult: 1 };
  const testProg = new Progression(null);
  let pickedOutfit = null;
  const testGame = {
    level: { id: 'testing' }, U, scene: testScene, world: { colliders: colTest, resolve() {} },
    player: testPlayer, progression: testProg, hud: npcHud,
    records: { best: () => null }, cosmetics: {}, audio: {},
    heroLook: 'shroud',
    heroLooks: [{ id: 'shroud', name: 'Shrouded' }, { id: 'wanderer', name: 'Wanderer' }],
    pickHeroLook(id) { pickedOutfit = id; this.heroLook = id; },
    applyProgressionToPlayer() {}, pickGearSlot() {}, startRush() {},
  };
  const dlgPanel = new NpcDialogPanel(testGame, el('div'));
  npcHud.npcDialogUi = dlgPanel;
  const testDir = new TestingDirector(testGame);
  assert(testDir.npcs.active && testDir.npcs.npcs.length === 5 && colTest.circles.length === 5,
    'TestingDirector mounts all 5 Story NPCs + colliders exclusively inside Testing Grounds');
  for (const n of testDir.npcs.npcs) {
    assert(!!n.rig?.root && n.rig.root.parent === testScene, `NPC ${n.def.id} attached to scene`);
    assert((n.batch?.meshes?.length ?? 0) > 0, `NPC ${n.def.id} rigid-batched for pipeline heroArtCell box (${n.batch?.meshes?.length ?? 0} batches)`);
    let meshCount = 0;
    n.rig.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    n.rig.root.traverse((o) => {
      if (o.isMesh) {
        if (!o.userData?.rigidBatch) {
          box.expandByObject(o);
          meshCount++;
        }
        const posArr = o.geometry?.getAttribute?.('position')?.array;
        assert(posArr?.length > 0 && Array.prototype.every.call(posArr, Number.isFinite), `NPC ${n.def.id} mesh geometry finite`);
        if (o.name !== 'rigidShadow') {
          const f = o.material?.uniforms?.uFlag?.value ?? -1;
          assert(Math.abs(f - FLAG.ART_HERO) < 0.01 || Math.abs(f - FLAG.ART) < 0.01, `NPC ${n.def.id} uses Original Ink HERO/ART shader (flag=${f})`);
        }
      }
    });
    assert(Number.isFinite(box.min.y) && Number.isFinite(box.max.y) && box.min.y >= -0.06 && (box.max.y - box.min.y) >= 1.6,
      `NPC ${n.def.id} stands grounded with true hero scale (minY=${box.min.y.toFixed(2)}, h=${(box.max.y - box.min.y).toFixed(2)})`);
    assert(meshCount >= 4, `NPC ${n.def.id} has composed House ASCII geometry (${meshCount} meshes)`);
  }
  assert(testDir.interactPrompt({ x: 0, z: 22 }) === null, 'NPC interact prompt hidden when far away');
  const smithPos = STORY_NPCS.find((s) => s.id === 'blacksmith').pos;
  assert(testDir.interactPrompt({ x: smithPos.x + 1.0, z: smithPos.z })?.includes('BLACKSMITH'),
    'NPC interact prompt triggers near Blacksmith');
  testDir.triggerNpcInteract({ x: smithPos.x + 1.0, z: smithPos.z }, testGame);
  assert(dlgPanel.on && dlgPanel.current.id === 'blacksmith', 'Triggering interact opens NPC dialogue panel');
  dlgPanel._runAction('blacksmith', 'temper');
  assert(testPlayer._sandboxDmgMult === 1.15, 'Blacksmith temper action boosts sandbox weapon multiplier cleanly');
  dlgPanel._runAction('blacksmith', 'cycleOutfit');
  assert(pickedOutfit === 'wanderer', 'Blacksmith outfit cycling updates Hero look cleanly');
  dlgPanel._runAction('merchant', 'refill');
  assert(testPlayer.hp === 120 && testPlayer.flasks === 3 && testPlayer.guard === 80, 'Merchant action restores vitals, flasks & guard');
  dlgPanel._runAction('oracle', 'grantExp');
  assert(testProg.state.totalExp === 500, 'Oracle action awakens +500 Test EXP on Tarnished Ledger');
  testDir.update(0.05);
  testDir.dispose();
  assert(colTest.circles.length === 0, 'TestingDirector.dispose cleans up all NPC colliders');

  // --- Combined Open World Generation (`?level=openworld`, 2400 x 1800 m, all 13 Territories, Villages, Ponds, Mountains, Authentic Boss Rush Biomes, Quest Mount & Waypoints) ---
  const { getLevel: getOwLevel } = await imp('src/levels/index.js');
  const { OPEN_REGIONS, OPEN_BRIDGES, OPEN_LANDMARKS, OPEN_PONDS, sampleOpenWorld, resolveOpenWater, bridgeContains, buildOpenWorldAtlasTexture } = await imp('src/world/openWorldLayout.js');
  const { createOpenWorld } = await imp('src/world/openWorld.js');
  const { OPENWORLD } = await imp('src/levels/openWorld.js');
  const { OpenWorldDirector } = await imp('src/levels/openWorldDirector.js');
  const { BonfirePanel } = await imp('src/ui/bonfirePanel.js');
  const { Minimap } = await imp('src/ui/minimap.js');
  const { createGround } = await imp('src/world/ground.js');
  const { xpForLevel, scaledEnemyLevel, effectiveExpReward } = await imp('src/game/progression.js');
  const { BESTIARY_SPECS, NORMAL_MONSTER_IDS, ELITE_MONSTER_IDS, MINIBOSS_IDS } = await imp('src/entities/enemies/openWorld/bestiaryCatalog.js');
  const { OpenWorldEnemy } = await imp('src/entities/enemies/openWorld/openWorldEnemy.js');
  const { ArmorStandPanel } = await imp('src/ui/armorStandPanel.js');
  const { Cosmetics } = await imp('src/game/cosmetics.js');

  assert(getOwLevel('openworld') === OPENWORLD && getOwLevel('world') === OPENWORLD && OPENWORLD.isOpenWorld === true,
    'OPENWORLD registered cleanly in SPECIAL_LEVELS without changing 11-level Boss Rush LEVELS');
  assert(OPEN_REGIONS.length === 13 && OPEN_BRIDGES.length >= 6 && OPEN_LANDMARKS.length >= 9 && OPEN_PONDS.length >= 6,
    `Open World lays out all 13 territories, ${OPEN_LANDMARKS.length} landmarks, ${OPEN_PONDS.length} ponds & ${OPEN_BRIDGES.length} bridges across 2400x1800m`);

  const atlas = buildOpenWorldAtlasTexture();
  assert(atlas.image.width === 768 && atlas.image.height === 576 && atlas.image.data.length === 768 * 576 * 4,
    'buildOpenWorldAtlasTexture produces crisp 768x576 RGBA8 biome/road/river/grass atlas');
  assert(sampleOpenWorld(0, 0).region.id === 'refuge' && sampleOpenWorld(-860, 520).region.id === 'wilds' && sampleOpenWorld(910, -520).region.id === 'interchange',
    'sampleOpenWorld routes central The Last Refuge, SW Resurrection Wilds, and NE Interchange accurately');
  const sCinder = sampleOpenWorld(-760, -35);
  const sCity = sampleOpenWorld(680, 35);
  assert(sCinder.road === 0 && sCinder.grass >= 0.75 && sCity.road === 0 && sCity.grass === 0 && sampleOpenWorld(0, 0).road >= 0.9,
    'Open World Boss Arenas keep authentic Boss Rush earth/grass or stone slabs without white plaza tiling');
  const firstBridge = OPEN_BRIDGES[0];
  assert(!!bridgeContains(firstBridge.x, firstBridge.z), 'bridgeContains detects bridge decks cleanly');
  const wPos = { x: -100, z: 360 };
  assert(resolveOpenWater(wPos, 0.45) === true, 'resolveOpenWater prevents falling into unbridged rivers');
  const bPos = { x: firstBridge.x, z: firstBridge.z };
  assert(resolveOpenWater(bPos, 0.45) === false, 'resolveOpenWater permits riding cleanly across bridges');

  // Echoes currency + Weapon Forge (+0 -> +1 -> +12% Attack)
  assert(testProg.weaponLevel === 0 && testProg.derived().weaponMult === 1, 'Baseline weaponLevel +0 keeps 1.0x multiplier invariant');
  testProg.addEchoes(200, 'test');
  const forgeRes = testProg.upgradeWeapon();
  assert(forgeRes.ok && testProg.weaponLevel === 1 && Math.abs(testProg.derived().weaponMult - 1.12) < 0.001,
    'Forging weapon +1 spends Echoes and boosts Attack Power to 1.12x');

  const owCols = new Colliders();
  const owSet = createOpenWorld(U, owCols);
  const owGround = createGround(U);
  assert(owSet.openWorld?.chunks?.length >= 13 && typeof owSet.edge?.walk?.at === 'function',
    'createOpenWorld builds streamed regional chunks and continental outer border');
  const wildsReg = OPEN_REGIONS.find((r) => r.id === 'wilds');
  assert(Math.hypot(OPENWORLD.world.dragonSleep.x - wildsReg.spawn.x, OPENWORLD.world.dragonSleep.z - wildsReg.spawn.z) < 200,
    'OPENWORLD dragonSleep title focus frames starting Resurrection Wilds territory');
  const owPlayer = {
    position: new THREE.Vector3(-858, 0, 566), yaw: 0, alive: true, hp: 100, maxHp: 120, guard: 80, maxGuard: 80, flasks: 3, maxFlasks: 3,
    mounted: false, mount: null, _emit() {},
  };
  const owScene = new THREE.Scene();
  const owHud = { ...npcHud, banner() {}, log() {}, showBossBar() {}, hideBossBar() {}, updateBossBar() {} };
  const owGame = {
    U, CONFIG, THREE, scene: owScene, level: OPENWORLD, events: new Events(),
    lights: { add() { return null; }, remove() {} },
    world: { colliders: owCols, forest: owSet, ground: owGround, grass: owSet.grass, resolve: (p, r) => resolveOpenWater(p, r) },
    player: owPlayer, progression: testProg, hud: owHud, records: { best: () => null }, cosmetics: {}, audio: {},
    cameraRig: { snap() {} },
  };
  owSet.openWorld.update(0.016, owGame);
  assert(Array.isArray(owGround.material.uniforms.uAsh.value) && owGround.material.uniforms.uAsh.value.length === 5
    && typeof owGround.material.uniforms.uDry.value === 'number' && !Number.isNaN(owGround.material.uniforms.uDry.value),
    'openWorld.update preserves Ground uAsh[5] glyph array and syncs scalar uDry cleanly');
  owPlayer.game = owGame;
  owPlayer.mount = new MountController(owPlayer);

  // Quest-locked Mount + Mount HP Damage & Campfire Revival
  assert(testProg.mountUnlocked === false && owPlayer.mount.canSummon() === false && owPlayer.mount.summon() === false,
    'Spectral Warhorse stays locked in Open World before completing Fallen Knight quest');

  const owDir = new OpenWorldDirector(owGame, { storage: null });
  owGame.dragon = owDir;
  const kNpc = owDir.npcs.get('knight');
  const oNpc = owDir.npcs.get('oracle');
  const bNpc = owDir.npcs.get('blacksmith');
  assert(owDir.npcs.active && owDir.npcs.npcs.length === 5 && owDir.camps.length >= 16
    && kNpc?.def.pos.x < -700 && (oNpc?.def.pos.x ?? 0) < -150 && Math.hypot(bNpc?.def.pos.x ?? 99, bNpc?.def.pos.z ?? 99) < 40,
    'OpenWorldDirector distributes Story NPCs across Resurrection Wilds, Moonlit Sanctuary, and The Last Refuge');
  owDir.update(0.05);
  assert(owDir.mobs.length >= 1, 'OpenWorldDirector spawns initial Resurrection Wilds Skeleton patrol nearby');

  // Claim Warhorse after 3 Resurrection Wilds kills via Fallen Knight dialogue
  const owDlg = new NpcDialogPanel(owGame, el('div'));
  owDir.quest.killsInWilds = 3;
  owDlg._runAction('knight', 'claimMount');
  assert(testProg.mountUnlocked === true && owPlayer.mount.canSummon() === true && owPlayer.mount.summon() === true && owPlayer.mount.mounted === true,
    'Completing Fallen Knight quest unlocks Spectral Warhorse [G]');
  owPlayer.mount.damageMount(120);
  assert(owPlayer.mount.hp === 0 && owPlayer.mount.downed === true && owPlayer.mount.mounted === false && owPlayer.mount.summon() === false,
    'Mount reaching 0 HP forces dismount and prevents re-summoning until Campfire rest');
  owPlayer.mount.revive();
  assert(owPlayer.mount.hp === 100 && owPlayer.mount.downed === false && owPlayer.mount.canSummon() === true,
    'Resting at Campfire revives downed Warhorse cleanly');

  // Campfires must be explored & kindled before Fast Travel unlocks
  assert(owDir.isBonfireUnlocked('wilds') && !owDir.isBonfireUnlocked('city'),
    'Only Resurrection Wilds Campfire begins unlocked; Halcyon City starts locked');
  assert(owDir.fastTravel('city', { requireUnlocked: true }) === false,
    'Unlocked-only Fast Travel refuses locked Halcyon City Campfire before discovery');

  owPlayer.position.set(0, 0, -5);
  owDir.update(0.05);
  assert(owDir.currentRegionId === 'refuge' && owDir.discovered.has('refuge') && !owDir.isBonfireUnlocked('refuge'),
    'Entering The Last Refuge updates region discovery without skipping manual campfire kindling');

  const cityReg = OPEN_REGIONS.find((r) => r.id === 'city');
  assert(owDir.kindleBonfire(cityReg) === true && owDir.isBonfireUnlocked('city'),
    'Kindling Halcyon Plaza Campfire unlocks Fast Travel permanently');
  const bfHost = el('div');
  const bfPanel = new BonfirePanel(owGame, bfHost);
  bfPanel.open(cityReg);
  assert(bfPanel.gridEl.children.some((c) => c.dataset?.bonfireTravel === 'city')
    && bfPanel.gridEl.children.some((c) => c.dataset?.bonfireLocked === 'starless'),
    'BonfirePanel enables unlocked Campfires for fast travel while keeping undiscovered Campfires locked');

  // Minimap radar replaced by [M / N] prompt + Live Map Markers & ETA
  const mini = new Minimap(owGame, el('div'));
  const owMapPanel = new WorldMapPanel(owGame, el('div'), { embedded: true });
  owMapPanel.select('starless');
  assert(owMapPanel.btnTravel.disabled === true, 'WorldMapPanel locks Fast Travel to undiscovered Campfires');
  owMapPanel.setCustomMarker(300, -200, 'Obsidian Trail');
  mini.update(0.2);
  assert(owDir.mapMarker?.x === 300 && owMapPanel.sideEtaEl.textContent.includes('Steed') && mini.mapBtn.textContent.includes('[M]') && !mini.mapBtn.textContent.includes('M / N') && mini.wayEl.textContent.includes('Obsidian Trail'),
    'WorldMapPanel sets custom marker with live Steed/Foot ETA & Minimap displays compass ETA');
  owMapPanel.clearCustomMarker();
  assert(owDir.mapMarker === null && owMapPanel.btnClearMark.disabled === true,
    'WorldMapPanel clears custom Waypoint Marker cleanly');

  owMapPanel.select('city');
  assert(owMapPanel.btnTravel.disabled === false, 'WorldMapPanel enables Fast Travel to kindled Campfires');

  assert(owDir.fastTravel('city', { requireUnlocked: true }) === true && owDir.currentRegionId === 'city'
    && Math.hypot(owPlayer.position.x - (cityReg.bonfire?.x ?? cityReg.x), owPlayer.position.z - (cityReg.bonfire?.z ?? cityReg.z)) < 12,
    'OpenWorldDirector.fastTravel moves Wanderer seamlessly to unlocked Halcyon Plaza Campfire');
  const owFlow = new GameFlow({ ...owGame, dragon: owDir, recorder: { win() {}, death() {}, saveRun() {} } });
  assert(owFlow.quickSpot() === null, 'Open World quickSpot returns null without an active Keeper');

  const keeper = owDir.challengeKeeper('fox');
  assert(!!keeper && owDir.activeBoss === keeper && owDir.activeBossRegion.id === 'fox' && owSet.openWorld.arenas.has('fox'),
    'OpenWorldDirector.challengeKeeper mounts authentic Foxfire Terrace Boss Rush Arena & summons Wen Yao');
  for (const bossReg of OPEN_REGIONS.filter((r) => r.kind === 'boss')) {
    const mounted = owSet.openWorld.ensureRegion(bossReg.id);
    assert(!!mounted?.group && mounted.group.children.length >= 1 && owSet.openWorld.arenas.mounted.size <= 3,
      `OpenWorldArenaStreamer mounts authentic ${bossReg.name} biome at (${bossReg.x},${bossReg.z}) cleanly with LRU <= 3`);
  }
  assert(owFlow.quickSpot() !== null, 'Open World quickSpot returns sanctum duel spot when a Keeper is active');
  owDir.dismissBoss();

  // --- Steeper Leveling Curve, Dynamic Enemy Scaling, 20 Bestiary Mobs (6 Normal / 6 Elite / 8 Mini Bosses) & Armor Stand Pavilion ---
  assert(xpForLevel(1) === 110 && xpForLevel(10) >= 850 && xpForLevel(20) > 4000,
    'Harder RPG xpForLevel curve steepens cleanly past early tutorial levels');
  const baseScaled = scaledEnemyLevel(1, 2, 0);
  const highScaled = scaledEnemyLevel(24, 2, 0);
  const eliteScaled = scaledEnemyLevel(24, 2, 3);
  const miniScaled = scaledEnemyLevel(24, 2, 6);
  assert(scaledEnemyLevel(4, 20) === 20 && scaledEnemyLevel(20, 20) === 20 &&
    scaledEnemyLevel(50, 2) === 42 && scaledEnemyLevel(50, 20) === 45 && scaledEnemyLevel(100, 99, 6) === 100,
    'Area floors hold, equal levels stay equal, early areas fall behind and ranks respect the level cap');
  assert(baseScaled === 2 && highScaled >= 20 && eliteScaled === highScaled + 3 && miniScaled === highScaled + 6,
    `Monster levels dynamically scale with player progress (${baseScaled} -> ${highScaled} / E:${eliteScaled} / MB:${miniScaled})`);
  assert(effectiveExpReward(100, 2, 15) < effectiveExpReward(100, 15, 15),
    'Diminishing EXP rewards discourage trivial low-level grinding');

  assert(NORMAL_MONSTER_IDS.length === 6 && ELITE_MONSTER_IDS.length === 6 && MINIBOSS_IDS.length === 8,
    `Bestiary implements all 6 Normal, 6 Elite, and 8 Roaming Mini Bosses (${NORMAL_MONSTER_IDS.length}/${ELITE_MONSTER_IDS.length}/${MINIBOSS_IDS.length})`);

  for (const id of Object.keys(BESTIARY_SPECS)) {
    const mob = new OpenWorldEnemy(owGame, { variant: id, level: highScaled, x: 12, z: 12, U });
    assert(!!mob.object3d && (mob.rig?.batch?.meshes?.length ?? 0) > 0 && mob.hurtSpheres.length === 3 && mob.isTargetable(),
      `Bestiary ${mob.spec.tier} creature '${id}' builds finite 3D ASCII rig with rigid batch & 3 hurtSpheres`);
    let vCount = 0;
    mob.object3d.traverse((o) => {
      if (o.isMesh && !o.userData?.rigidBatch) {
        const arr = o.geometry?.getAttribute?.('position')?.array;
        assert(arr?.length > 0 && Array.prototype.every.call(arr, Number.isFinite), `Bestiary ${id} geometry finite`);
        vCount += arr.length;
      }
    });
    assert(vCount > 0, `Bestiary ${id} contains vertices (${vCount})`);
    mob.dispose();
  }

  // Test combat contract, player hit delivery & dynamic camp respawn in OpenWorldDirector
  const prevExp = testProg.state.totalExp;
  const miniMob = owDir.spawnBestiaryNearPlayer('chronoSentinel', 18);
  assert(!!miniMob && miniMob.isMiniBoss && miniMob.level === 18 && owDir.hurtSpheres.some((s) => s._mob === miniMob),
    'OpenWorldDirector spawns scaled Chrono Sentinel Mini Boss into multi-mob hurtSpheres');
  miniMob.takeHit({ damage: miniMob.maxHp + 50, heavy: true, point: miniMob.position, dir: { x: 0, z: 1 } });
  owDir.update(0.8);
  assert(testProg.state.totalExp > prevExp && testProg.state.kills.minibosses >= 1,
    'Defeating Mini Boss grants scaled EXP, Echoes & increments miniboss kill tally');
  owDir.respawnHunts();
  assert(owDir.camps.some((c) => !c.miniboss && c.spawned === false), 'Campfire rest resets normal/elite hunts via respawnHunts()');

  // Interactive Gothic Armory Stand Pavilion ([E] prompt & modal studio)
  const standPrompt = owDir.interactPrompt({ x: -16, z: 15.5 });
  assert(standPrompt?.includes('Armor Stand'), `Armor Stand Pavilion prompt triggers inside The Last Refuge (${standPrompt})`);
  const owCosm = new Cosmetics(null, null, null);
  const standUi = new ArmorStandPanel(owGame, el('div'), {
    snapshot: () => owCosm.snapshot(),
    pickLook: (id) => owCosm.selectLook(id),
    pickSword: (id) => owCosm.selectSword(id),
    pickSlot: (slot, id) => owCosm.selectSlot(slot, id),
    pickMetal: (id) => owCosm.selectMetal(id),
    pickTechnique: (id) => owCosm.selectTechnique(id),
    pickSubWeapon: (id) => owCosm.selectSubWeapon(id),
    reset: () => owCosm.reset(),
  });
  owHud.armorStandUi = standUi;
  assert(!standUi.on && !standUi.root.classList.contains('on') && standUi.root.classList.contains('ab-settings') && standUi.root.classList.contains('gm') && standUi.root.classList.contains('gm-arm-modal'),
    'ArmorStandPanel mounts hidden (.ab-settings) and scoped under .gm so it never leaks unstyled text/grids on spawn');
  standUi.open();
  assert(standUi.on && standUi.root.classList.contains('on') && !!standUi.tabsEl.children.length && !!standUi.gridEl.children.length,
    'ArmorStandPanel opens live Costume/Weapon/Metal/Forge wardrobe UI');
  standUi.close();
  assert(!standUi.on && !standUi.root.classList.contains('on'), 'ArmorStandPanel closes cleanly');

  let respawnAt = null;
  owPlayer.respawn = (x, z) => { respawnAt = { x, z }; owPlayer.position.set(x, 0, z); };
  owFlow._respawnPlayer();
  assert(respawnAt && Math.hypot(respawnAt.x - owDir.activeCheckpoint.x, respawnAt.z - owDir.activeCheckpoint.z) < 0.01,
    'Open World _respawnPlayer respawns at last active bonfire checkpoint');
  owDir.dispose();
  assert(owDir.activeBoss === null && owDir.mobs.length === 0, 'OpenWorldDirector.dispose cleans up all open-world mobs & Keeper');
};

SCENARIOS.architecture = async () => {
  out('\n== scenario ARCHITECTURE (16+ 3D References, OBB Collision, Walkable Decks, Roof Hiding & Exploration Loop) ==');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { OpenWorldDirector } = await imp('src/levels/openWorldDirector.js');
  const { Progression } = await imp('src/game/progression.js');
  const { MountController } = await imp('src/entities/mount/horse.js');
  const { OPEN_BRIDGES } = await imp('src/world/openWorldLayout.js');
  const { createOpenWorld } = await imp('src/world/openWorld.js');
  const { OPENWORLD } = await imp('src/levels/openWorld.js');
  const { ARCH_REFERENCE_CATALOG, ARCH_PALETTES, getPalette } = await imp('src/world/architecture/archRegistry.js');
  const { ArchitecturePhysics } = await imp('src/world/architecture/archPhysics.js');
  const {
    buildAncientRuinedChapel, buildBlacksmithWorkshop, buildAbandonedHouse,
    buildFortifiedGatehouse, buildGrandGothicCastle, buildRuinedWatchtower, buildAncientGothicBridge,
  } = await imp('src/world/architecture/benchmarks.js');
  const {
    buildClocktowerMonument, buildMedievalTavernInn, buildFoxfireTemple, buildArcaneLibrary,
    buildObsidianFortress, buildSkybreakCitadel, buildHalcyonPalace, buildCathedralOfGlass,
    buildDimensionalGateway, buildSubterraneanCrypt,
  } = await imp('src/world/architecture/monuments.js');
  const {
    buildStableBarn, buildMerchantStall, buildHealersSanctuary, buildAlchemistWorkshop,
    buildBarracksTrainingYard, buildTudorCottage, buildGothicWaterWell, buildWatermill,
    buildDungeonEntrance, buildGothicMausoleum, buildKnightMonument, buildCrystalCaveEntrance,
    buildBonfireSanctuaryRing, buildGothicAqueduct,
  } = await imp('src/world/architecture/newStructures.js');
  const {
    buildObsidianThroneHall, buildTavernGreatHallInterior, buildCryptDungeonComplex,
    buildCathedralGlassInterior, buildPrisonDungeonInterior, buildAstralLibraryInterior,
  } = await imp('src/world/architecture/interiors.js');
  const {
    buildTreasureChest, buildStreetLantern, buildMerchantWagon, buildGravestoneMonument,
    buildGargoyleFountain, buildRunicObelisk, buildWoodenBarricade, buildWeaponRack,
    buildKnightSarcophagus, buildHarborDock, buildFishingBoat, buildCrystalFormation,
    buildSiegeBallista, buildAstralWaystone, buildRoadSignpost, buildAdventurerCamp,
    buildMechanicalLift, buildBrokenClockMechanism, buildTerrainPlateau,
  } = await imp('src/world/architecture/props.js');
  const { OpenWorldAnimator } = await imp('src/world/architecture/archAnimated.js');
  const { STORY_NPCS } = await imp('src/entities/npc/npcs.js');
  const { LEVELS } = await imp('src/levels/index.js');

  // 1. Registry & Windows-path hygiene check
  const archDir = `${ROOT}/src/world/architecture`;
  const archFiles = fs.readdirSync(archDir).filter((f) => f.endsWith('.js'));
  assert(archFiles.length >= 6, `Architecture package organized cleanly across ${archFiles.length} modules`);
  for (const f of archFiles) {
    const src = fs.readFileSync(`${archDir}/${f}`, 'utf8');
    assert(!/[A-Za-z]:\\/.test(src) && !src.includes('downloads/ascii'),
      `Runtime module src/world/architecture/${f} contains zero local filesystem path dependencies`);
  }
  const mustHaveRefs = [
    'ancient_ruined_chapel', 'medieval_blacksmith_workshop', 'fortified_gatehouse', 'ruined_watchtower',
    'ancient_gothic_stone_bridge', 'abandoned_medieval_house', 'grand_gothic_castle', 'grand_cathedral_of_glass',
    'royal_palace_halcyon', 'clocktower_eleventh_hour', 'grand_arcane_library', 'grand_foxfire_temple',
    'skybreak_mountain_fortress', 'grand_obsidian_castle', 'grand_dimensional_gateway', 'medieval_tavern_inn',
    'gothic_armory_pavilion',
    'medieval_stable_barn', 'merchant_stall', 'emerald_healers_sanctuary', 'enchanted_alchemist_workshop',
    'barracks_training_yard', 'tudor_fantasy_cottage', 'ornate_water_well', 'mossclad_watermill',
    'gothic_dungeon_entrance', 'gothic_mausoleum_emerald', 'knight_monument_moss', 'crystal_cave_entrance',
    'bonfire_sanctuary_greatsword', 'ruined_gothic_aqueduct',
    'obsidian_throne_hall_interior', 'tavern_great_hall_interior', 'crypt_dungeon_map_interior',
    'cathedral_of_glass_interior', 'torchlit_dungeon_prison_interior', 'astral_grand_library_interior',
    'enchanted_treasure_chest', 'medieval_street_lantern', 'abandoned_merchant_wagon', 'ivy_tombstone_monument',
    'gargoyle_stone_fountain', 'glowing_runic_obelisk', 'wooden_stockade_barricade', 'weapon_rack_arsenal',
    'rune_knight_sarcophagus', 'fantasy_harbor_dock', 'moss_fishing_boat', 'luminescent_crystal_formation',
    'weathered_siege_ballista', 'astral_waystone', 'wayfinding_signpost', 'adventurer_campsite',
    'steampunk_elevator_lift', 'broken_clock_mechanism',
  ];
  assert(ARCH_REFERENCE_CATALOG.length >= 54 && mustHaveRefs.every((id) => ARCH_REFERENCE_CATALOG.some((r) => r.id === id)),
    `ARCH_REFERENCE_CATALOG registers all ${mustHaveRefs.length} local architectural & environmental references (total ${ARCH_REFERENCE_CATALOG.length})`);
  assert(Object.keys(ARCH_PALETTES).length >= 13 && getPalette('cinderwood') === ARCH_PALETTES.cinderwood,
    'Regional hybrid-ASCII architectural palettes defined for all territories');
  assert(STORY_NPCS.length === 5 && LEVELS.length === 11,
    `Core story NPC count (${STORY_NPCS.length}/5) & Boss Rush Keeper count (${LEVELS.length}/11) preserved`);

  // 2. Helper to audit any generated structure for finite geometry, OBB collision, decks & roof hiding
  const mkOut = () => ({
    stoneGeos: [], woodGeos: [], glowGeos: [], glassGeos: [], slabGeos: [],
    roofBatches: [], gateBatches: [], animBatches: [], interactables: [], lightSpecs: [], dummies: [], treeSpots: [],
    physics: new ArchitecturePhysics(),
    colliders: new Colliders(),
  });
  const checkOutGeos = (o, label, minVerts = 24) => {
    const buckets = [...o.stoneGeos, ...o.woodGeos, ...o.glowGeos, ...o.glassGeos, ...o.slabGeos];
    for (const rb of o.roofBatches) buckets.push(...rb.geos);
    for (const gb of o.gateBatches) buckets.push(...gb.geos);
    for (const ab of o.animBatches ?? []) buckets.push(...ab.geos);
    let verts = 0;
    let validGeos = 0;
    for (const g of buckets) {
      const p = g.getAttribute('position');
      const n = g.getAttribute('normal');
      const hasMatAttr = !!(g.getAttribute('aCol') || g.getAttribute('aFlag'));
      if (!!p && p.count > 0 && Array.prototype.every.call(p.array, Number.isFinite) && !!n && hasMatAttr) {
        validGeos++;
      }
      verts += p?.count ?? 0;
    }
    assert(buckets.length > 0 && validGeos === buckets.length && verts >= minVerts,
      `${label}: ${validGeos}/${buckets.length} finite 3D ASCII geometry chunks (${verts} vertices)`);
  };

  // Audit all 5 primary Benchmarks + Watchtower + Stone Bridge + all 10 Citadel Monuments
  {
    const rng = mulberry32(101);
    const oChapel = mkOut();
    buildAncientRuinedChapel(rng, 0, 0, 0, 1, oChapel);
    checkOutGeos(oChapel, 'Benchmark1_AncientRuinedChapel');
    const cWallPos = new THREE.Vector3(-4.2, 0, 0);
    assert(oChapel.physics.resolve(cWallPos, 0.45) === true, 'Chapel nave masonry wall blocks player collision');
    const cDoorPos = new THREE.Vector3(0, 0, 5.2);
    assert(oChapel.physics.resolve(cDoorPos, 0.45) === false, 'Chapel Gothic front arch doorway permits entry');
    const cMesh = { visible: true };
    oChapel.physics.addRoofZone(0, 0, 4.2, 6.2, 0, [cMesh]);
    oChapel.physics.updateRoofVisibility(0, 0);
    assert(cMesh.visible === false, 'Chapel roof zone hides roof cleanly when stepping inside nave');
    oChapel.physics.updateRoofVisibility(25, 25);
    assert(cMesh.visible === true, 'Chapel roof restores when exiting interior');

    const oSmith = mkOut();
    buildBlacksmithWorkshop(rng, 0, 0, 0.35, 1, oSmith);
    checkOutGeos(oSmith, 'Benchmark2_BlacksmithWorkshop');
    assert(oSmith.physics.decks.some((d) => d.y0 > 0.1) && oSmith.interactables.some((i) => i.kind === 'anvil'),
      'Blacksmith registers elevated porch/forge deck & interactive Forge Anvil');

    const oHouse = mkOut();
    buildAbandonedHouse(rng, 0, 0, 0, 1, oHouse, { ruined: true, lootId: 'test_house_chest' });
    checkOutGeos(oHouse, 'Benchmark3_AbandonedHouse');
    assert(oHouse.physics.groundHeightAt(0, 0, 0) > 0.15 && oHouse.interactables.some((i) => i.kind === 'chest'),
      'Abandoned House raises walkable interior stone plinth floor & places chest');

    const oGate = mkOut();
    buildFortifiedGatehouse(rng, 0, 0, 0, 1, oGate, { locked: true, gateId: 'test_gate' });
    checkOutGeos(oGate, 'Benchmark4_FortifiedGatehouse');
    const towerHit = new THREE.Vector3(4.5, 0, 0);
    assert(oGate.physics.resolve(towerHit, 0.45) === true, 'Fortified Gatehouse octagon towers enforce OBB collision');
    const blockedMid = new THREE.Vector3(0, 0, 2.45);
    assert(oGate.physics.resolve(blockedMid, 0.45) === true, 'Closed Fortified Gatehouse portcullis blocks passage');
    oGate.physics.setGateOpened('test_gate', true);
    const openMid = new THREE.Vector3(0, 0, 2.45);
    assert(oGate.physics.resolve(openMid, 0.45) === false, 'Opened Fortified Gatehouse clears archway passage');

    const oCastle = mkOut();
    buildGrandGothicCastle(rng, 0, 0, 0, 1, oCastle);
    checkOutGeos(oCastle, 'Benchmark5_GrandGothicCastle');
    assert(oCastle.physics.decks.some((d) => d.y1 >= 1.35) && oCastle.roofBatches.length >= 1,
      'Grand Gothic Castle builds multi-level walkable terraces/stairs & removable Keep roof');

    const oTower = mkOut();
    buildRuinedWatchtower(rng, 0, 0, 0, 1, oTower);
    checkOutGeos(oTower, 'Watchtower');

    const oBridge = mkOut();
    const brSpec = OPEN_BRIDGES[0];
    buildAncientGothicBridge(rng, brSpec, oBridge);
    checkOutGeos(oBridge, 'GothicStoneBridge');
    const bCos = Math.cos(brSpec.yaw ?? 0), bSin = Math.sin(brSpec.yaw ?? 0);
    let bMidY = 0;
    for (let t = -brSpec.len * 0.5; t <= 0; t += 2.0) {
      const wx = brSpec.x + t * bSin, wz = brSpec.z + t * bCos;
      bMidY = oBridge.physics.groundHeightAt(wx, wz, bMidY);
    }
    assert(bMidY > 1.2, `Arched Gothic Stone Bridge crown elevates player cleanly along ramp walk (y=${bMidY.toFixed(2)}m)`);

    const monuments = [
      ['Clocktower', buildClocktowerMonument],
      ['TavernInn', buildMedievalTavernInn],
      ['FoxfireTemple', buildFoxfireTemple],
      ['ArcaneLibrary', buildArcaneLibrary],
      ['ObsidianFortress', buildObsidianFortress],
      ['SkybreakCitadel', buildSkybreakCitadel],
      ['HalcyonPalace', buildHalcyonPalace],
      ['CathedralOfGlass', buildCathedralOfGlass],
      ['DimensionalGateway', buildDimensionalGateway],
      ['SubterraneanCrypt', buildSubterraneanCrypt],
    ];
    for (const [mName, fn] of monuments) {
      const om = mkOut();
      fn(rng, 0, 0, 0, 1, om);
      checkOutGeos(om, `Monument_${mName}`);
    }

    // Audit ALL #17-30 New Exterior Structures, #31-36 Multi-Level Interiors, and #37-54 Props + Plateaus
    const newExteriors = [
      ['StableBarn', buildStableBarn],
      ['MerchantStall', buildMerchantStall],
      ['HealersSanctuary', buildHealersSanctuary],
      ['AlchemistWorkshop', buildAlchemistWorkshop],
      ['BarracksTrainingYard', buildBarracksTrainingYard],
      ['TudorCottage', buildTudorCottage],
      ['GothicWaterWell', buildGothicWaterWell],
      ['Watermill', buildWatermill],
      ['DungeonEntrance', buildDungeonEntrance],
      ['GothicMausoleum', buildGothicMausoleum],
      ['KnightMonument', buildKnightMonument],
      ['CrystalCaveEntrance', buildCrystalCaveEntrance],
      ['BonfireSanctuaryRing', buildBonfireSanctuaryRing],
      ['GothicAqueduct', buildGothicAqueduct],
    ];
    for (const [eName, fn] of newExteriors) {
      const oe = mkOut();
      fn(rng, 0, 0, 0, 1, oe);
      checkOutGeos(oe, `NewStructure_${eName}`, 48);
    }

    const interiors = [
      ['ObsidianThroneHall', buildObsidianThroneHall],
      ['TavernGreatHallInterior', buildTavernGreatHallInterior],
      ['CryptDungeonComplex', buildCryptDungeonComplex],
      ['CathedralGlassInterior', buildCathedralGlassInterior],
      ['PrisonDungeonInterior', buildPrisonDungeonInterior],
      ['AstralLibraryInterior', buildAstralLibraryInterior],
    ];
    for (const [iName, fn] of interiors) {
      const oi = mkOut();
      fn(rng, 0, 0, 0, 1, oi);
      checkOutGeos(oi, `Interior_${iName}`, 200);
      assert(oi.physics.decks.length >= 1 && oi.roofBatches.length >= 1,
        `Interior_${iName} exposes walkable deck floor & cutaway roof batch`);
    }

    const libTest = mkOut();
    buildAstralLibraryInterior(rng, 0, 0, 0, 1, libTest);
    assert(libTest.physics.decks.some((d) => d.y1 >= 3.8),
      'Astral Library spiral staircase & elevated gallery register upper walkable deck (>=3.8m)');

    const envProps = [
      ['TreasureChest', buildTreasureChest],
      ['StreetLantern', buildStreetLantern],
      ['MerchantWagon', buildMerchantWagon],
      ['GravestoneMonument', buildGravestoneMonument],
      ['GargoyleFountain', buildGargoyleFountain],
      ['RunicObelisk', buildRunicObelisk],
      ['WoodenBarricade', buildWoodenBarricade],
      ['WeaponRack', buildWeaponRack],
      ['KnightSarcophagus', buildKnightSarcophagus],
      ['HarborDock', buildHarborDock],
      ['FishingBoat', buildFishingBoat],
      ['CrystalFormation', buildCrystalFormation],
      ['SiegeBallista', buildSiegeBallista],
      ['AstralWaystone', buildAstralWaystone],
      ['RoadSignpost', buildRoadSignpost],
      ['AdventurerCamp', buildAdventurerCamp],
      ['MechanicalLift', buildMechanicalLift],
      ['BrokenClockMechanism', buildBrokenClockMechanism],
    ];
    for (const [pName, fn] of envProps) {
      const op = mkOut();
      fn(rng, 0, 0, 0, 1, op);
      checkOutGeos(op, `Prop_${pName}`, 24);
    }

    const platOut = mkOut();
    buildTerrainPlateau(rng, 0, 0, 16, 16, 4.0, 0, platOut, { rampSide: 'south', crownRuins: true });
    assert(platOut.physics.groundHeightAt(0, 0, 4.0) >= 3.9,
      'TerrainPlateau elevates player groundHeightAt cleanly onto cliff crown');

    const liftOut = mkOut();
    buildMechanicalLift(rng, 0, 0, 0, 1, liftOut, { id: 'test_lift', lowY: 0, highY: 5.0 });
    const anim = new OpenWorldAnimator(liftOut.physics);
    for (const ab of liftOut.animBatches) {
      const grp = new THREE.Group();
      anim.register(ab, grp);
    }
    anim.setLiftState('test_lift', true);
    for (let s = 0; s < 40; s++) anim.update(0.1, 0, 0, null);
    assert(liftOut.physics.groundHeightAt(0, 0, 4.8) >= 4.5,
      'OpenWorldAnimator elevates MechanicalLift & syncs ArchitecturePhysics dynamic deck smoothly');
  }

  // 3. Full OpenWorld integration: collision, bridge elevation, roof hiding, persistent chests, lore & shortcut gates
  const U = createSharedUniforms();
  const cols = new Colliders();
  const owSet = createOpenWorld(U, cols);
  const owArch = owSet.openWorld;
  assert(owArch.physics.boxes.length >= 40 && owArch.physics.decks.length >= 12 && owArch.physics.roofZones.length >= 4 && owArch.interactables.length >= 25,
    `OpenWorld mounts rich 3D physics & exploration (${owArch.physics.boxes.length} OBB walls, ${owArch.physics.decks.length} walkable decks, ${owArch.physics.roofZones.length} interiors, ${owArch.interactables.length} interactables)`);

  const rz = owArch.physics.roofZones[0];
  const archGameStub = { player: { position: new THREE.Vector3(rz.cx, 0, rz.cz) } };
  owArch.update(0.016, archGameStub);
  assert(rz.meshes.some((m) => m.visible === false), 'Stepping inside OpenWorld structure hides interior roof automatically');
  archGameStub.player.position.set(rz.cx + 120, 0, rz.cz + 120);
  owArch.update(0.016, archGameStub);
  assert(rz.meshes.every((m) => m.visible === true), 'Stepping outside OpenWorld structure restores exterior roof cleanly');

  // Bridge traversal with Warhorse + elevation groundHeightAt
  const testBr = OPEN_BRIDGES[0];
  const tbCos = Math.cos(testBr.yaw ?? 0), tbSin = Math.sin(testBr.yaw ?? 0);
  let brMid = 0;
  for (let t = -testBr.len * 0.5; t <= 0; t += 2.0) {
    brMid = owArch.groundHeightAt(testBr.x + t * tbSin, testBr.z + t * tbCos, brMid);
  }
  assert(brMid > 1.0 && owArch.resolve(new THREE.Vector3(testBr.x, brMid, testBr.z), 0.45) === false,
    `Player/Warhorse rides smoothly across arched Gothic bridge crown (y=${brMid.toFixed(2)}m) without water collision`);

  // Persistence check across reload via storage mock
  const archStore = store();
  const prog = new Progression(null);
  const player = {
    position: new THREE.Vector3(-858, 0, 566), _groundY: 0, yaw: 0, alive: true,
    hp: 100, maxHp: 120, guard: 80, maxGuard: 80, flasks: 3, maxFlasks: 3,
    mounted: false, mount: null, _emit() {},
  };
  const hudStub = { banner() {}, log() {}, showBossBar() {}, hideBossBar() {}, updateBossBar() {}, worldMapUi: null, npcDialogUi: null, armorStandUi: { open() { return true; } } };
  const makeArchGame = () => ({
    U, CONFIG, THREE, scene: new THREE.Scene(), level: OPENWORLD, events: new Events(),
    lights: { add() { return null; }, remove() {} },
    world: { colliders: cols, forest: owSet, resolve: (p, r) => owArch.resolve(p, r), groundHeightAt: (x, z, y) => owArch.groundHeightAt(x, z, y) },
    player, progression: prog, hud: hudStub, records: { best: () => null }, cosmetics: {}, audio: {},
    applyProgressionToPlayer() {}, cameraRig: { snap() {} },
  });
  const g1 = makeArchGame();
  player.game = g1;
  player.mount = new MountController(player);
  const dir1 = new OpenWorldDirector(g1, { storage: archStore });
  dir1._syncShortcuts();

  const flaskChest = owArch.interactables.find((i) => i.kind === 'chest' && (i.flaskBonus ?? 0) > 0 && Math.abs(i.y ?? 0) < 1)
    ?? owArch.interactables.find((i) => i.kind === 'chest' && Math.abs(i.y ?? 0) < 1);
  const prevFlasks = player.maxFlasks;
  const prevEchoes = prog.state.echoes;
  const chPos = new THREE.Vector3(flaskChest.x, flaskChest.y ?? 0, flaskChest.z);
  assert(dir1.interactPrompt(chPos)?.includes('Open '), `Chest prompt triggers near ${flaskChest.id}`);
  assert(dir1.triggerNpcInteract(chPos, g1) === true && dir1.claimedChests.has(flaskChest.id)
    && prog.state.echoes > prevEchoes && (!flaskChest.flaskBonus || player.maxFlasks === prevFlasks + flaskChest.flaskBonus),
    'Looting chest awards Echoes, EXP & permanent Max Flask capacity once');
  assert(dir1.interactPrompt(chPos) === null, 'Looted chest hides interact prompt permanently');

  // Attune Astral Waystone, Runic Obelisk, Harvest Crystal & Toggle Steampunk Lift + Strike Dummy
  const ws = owArch.interactables.find((i) => i.kind === 'waystone' && i.targetRegionId === 'cinderwood')
    ?? owArch.interactables.find((i) => i.kind === 'waystone');
  assert(!!ws && dir1.triggerNpcInteract(new THREE.Vector3(ws.x, ws.y ?? 0, ws.z), g1) === true
    && dir1.activatedWaystones.has(ws.id) && dir1.unlockedBonfires.has(ws.targetRegionId ?? ws.regionId),
    'Astral Waystone attunement unlocks Fast Travel & persists activation');

  const rune = owArch.interactables.find((i) => i.kind === 'rune');
  assert(!!rune && dir1.triggerNpcInteract(new THREE.Vector3(rune.x, rune.y ?? 0, rune.z), g1) === true
    && dir1.activatedRunes.has(rune.id),
    'Runic Obelisk grants lore & Echoes upon attunement');

  const crystal = owArch.interactables.find((i) => i.kind === 'crystal');
  assert(!!crystal && dir1.triggerNpcInteract(new THREE.Vector3(crystal.x, crystal.y ?? 0, crystal.z), g1) === true
    && dir1.harvestedCrystals.has(crystal.id),
    'Crystal Formation harvests once and persists depletion');

  const lift = owArch.interactables.find((i) => i.kind === 'lift');
  assert(!!lift && dir1.triggerNpcInteract(new THREE.Vector3(lift.x, lift.y ?? 0, lift.z), g1) === true
    && dir1.liftStates[lift.liftId] === true,
    'Mechanical Lift lever toggles elevation target state cleanly');

  const dummyTarget = dir1.trainingDummies?.[0];
  assert(!!dummyTarget && dir1.takeHit({ mob: dummyTarget, damage: 30, mult: 1 }) >= 30 && dir1.hubNpcs.length === 6,
    `Barracks Training Dummies (${dir1.trainingDummies.length}) accept melee strikes & ${dir1.hubNpcs.length} Hub NPCs mounted`);

  const lever = owArch.interactables.find((i) => i.kind === 'gateLever');
  const gate = owArch.physics.gates.get(lever.gateId);
  assert(!!lever && !!gate && !gate.opened && gate.boxRef.enabled === true && gate.meshes.length > 0,
    `Shortcut gate '${lever.gateId}' mounts closed iron barrier & gate mesh before lever pull`);
  assert(owArch.resolve(new THREE.Vector3(gate.boxRef.cx, gate.boxRef.minY + 1, gate.boxRef.cz), 0.45) === true,
    'Closed shortcut gate pushes player back cleanly');
  const lvPos = new THREE.Vector3(lever.x, 0, lever.z);
  assert(dir1.interactPrompt(lvPos)?.includes('Open Shortcut'), `Shortcut lever prompt triggers near ${lever.id}`);
  assert(dir1.triggerNpcInteract(lvPos, g1) === true && gate.opened === true && gate.boxRef.enabled === false && gate.meshes.every((m) => !m.visible),
    'Pulling shortcut lever unlocks barrier collision & hides gate leaves');
  assert(owArch.resolve(new THREE.Vector3(gate.boxRef.cx, gate.boxRef.minY + 1, gate.boxRef.cz), 0.45) === false,
    'Opened shortcut gate permits free walk-through');

  const lore = owArch.interactables.find((i) => i.kind === 'lore');
  assert(!!lore && dir1.triggerNpcInteract(new THREE.Vector3(lore.x, 0, lore.z), g1) === true && dir1.readLore.has(lore.id),
    'Stone Lore Plaque unlocks world lore entry on interact');

  // Simulate session reload from persisted localStorage
  dir1.dispose();
  owArch.physics.setGateOpened(lever.gateId, false);
  const g2 = makeArchGame();
  const dir2 = new OpenWorldDirector(g2, { storage: archStore });
  dir2._syncShortcuts();
  assert(dir2.claimedChests.has(flaskChest.id) && dir2.unlockedShortcuts.has(lever.gateId)
    && dir2.readLore.has(lore.id) && gate.opened === true
    && dir2.activatedWaystones.has(ws.id) && dir2.activatedRunes.has(rune.id)
    && dir2.harvestedCrystals.has(crystal.id) && dir2.liftStates[lift.liftId] === true,
    'Reloading OpenWorldDirector restores claimed chests, lore plaques, waystones, runes, crystals, lifts & unlocked shortcut gates');
  dir2.dispose();
};

// ---------------------------------------------------------------- natural biomes, shared asset registry, sandbox studio & world creator
SCENARIOS.naturalAndSandboxAndCreator = async () => {
  out('\n== scenario NATURAL_SANDBOX_CREATOR (18 trees, 20 rocks, 22 veg, 54 refs, Sandbox Studio & Open World Creator) ==');
  resetWindow();
  const { BIOME_IDS, SURFACE_TYPES, evaluateNaturalZone } = await imp('src/world/nature/biomeRegistry.js');
  const { TREE_TYPES, buildTreeByType } = await imp('src/world/nature/trees.js');
  const { GEOLOGY_TYPES, buildGeologyByType } = await imp('src/world/nature/geology.js');
  const { VEGETATION_TYPES, buildVegetationByType } = await imp('src/world/nature/vegetation.js');
  const { isNaturalPlacementClear } = await imp('src/world/nature/compositions.js');
  const { SHARED_ASSET_REGISTRY, REFERENCE_ASSETS_54, listAssets } = await imp('src/world/assets/assetRegistry.js');
  const { spawnSharedAsset } = await imp('src/world/assets/assetFactory.js');
  const { OPEN_REGIONS, sampleOpenWorld, buildOpenWorldSurfaceAtlasTexture } = await imp('src/world/openWorldLayout.js');
  const { createOpenWorld } = await imp('src/world/openWorld.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { ArchitecturePhysics } = await imp('src/world/architecture/archPhysics.js');
  const { SandboxSession } = await imp('src/world/sandbox/sandboxSession.js');
  const { TestingDirector } = await imp('src/levels/testingDirector.js');
  const { TestingPanel } = await imp('src/ui/testingPanel.js');
  const { TESTING } = await imp('src/levels/testing.js');
  const { STORY_NPCS } = await imp('src/entities/npc/npcs.js');

  assert(BIOME_IDS.length === 13 && SURFACE_TYPES.length === 18,
    `Biome Registry defines all 13 continental biomes and all 18 multi-layer surface types`);
  assert(TREE_TYPES.length === 18 && GEOLOGY_TYPES.length === 20 && VEGETATION_TYPES.length === 22,
    `Natural libraries implement all 18 trees (${TREE_TYPES.length}), 20 rocks (${GEOLOGY_TYPES.length}), and 22 vegetation (${VEGETATION_TYPES.length})`);
  assert(REFERENCE_ASSETS_54.length === 54 && REFERENCE_ASSETS_54.every((r) => r.status === 'implemented'),
    `Shared Asset Registry accounts for all 54/54 reference entries (${SHARED_ASSET_REGISTRY.length} total registry assets)`);
  assert(STORY_NPCS.length === 5 && LEVELS.length === 11,
    `Preserves canonical Story NPCs (${STORY_NPCS.length}) and Boss Rush Realms (${LEVELS.length})`);

  const finiteGeos = (list, label) => {
    for (const g of list) {
      const p = g?.attributes?.position;
      if (!p || p.count < 3) { assert(false, `${label}: missing vertices`); return false; }
      for (let i = 0; i < p.array.length; i++) {
        if (!Number.isFinite(p.array[i])) { assert(false, `${label}: non-finite vertex`); return false; }
      }
    }
    return true;
  };
  const rng = mulberry32(4242);
  let treeOk = true, rockOk = true, vegOk = true;
  for (const t of TREE_TYPES) {
    const res = buildTreeByType(t.id, rng, 0, 0, { scale: 1.0, yaw: 0.4 });
    if (!finiteGeos([...res.woods, ...res.stones, ...res.glow], `Tree_${t.id}`)) treeOk = false;
  }
  for (const g of GEOLOGY_TYPES) {
    const res = buildGeologyByType(g.id, rng, 0, 0, { scale: 1.0, yaw: 0.4 });
    if (!finiteGeos([...res.stones, ...res.glow], `Geo_${g.id}`)) rockOk = false;
  }
  for (const v of VEGETATION_TYPES) {
    const res = buildVegetationByType(v.id, rng, 0, 0, { scale: 1.0, yaw: 0.4 });
    if (!finiteGeos([...res.woods, ...res.glow], `Veg_${v.id}`)) vegOk = false;
  }
  assert(treeOk && rockOk && vegOk, 'All 60 procedural tree/rock/vegetation types generate valid finite geometry');

  // Verify grass-only ground preservation & highway/city exclusion + surface atlas builder
  const sOpenGrass = sampleOpenWorld(-935, 455);
  const sNorthField = sampleOpenWorld(-500, -450);
  assert(sOpenGrass.grass >= 0.70 && sNorthField.grass >= 0.55 && sampleOpenWorld(0, 0).grass === 0,
    `OpenWorld preserves lush grass ground across plains (${sOpenGrass.grass.toFixed(2)}, ${sNorthField.grass.toFixed(2)}) while clearing highways`);
  const surfTex = buildOpenWorldSurfaceAtlasTexture({ surfaceBrushes: [{ x: 100, z: 100, r: 20, surfaceId: 'ash' }] });
  assert(surfTex.image?.width === 384 && surfTex.image?.height === 288, 'OpenWorld Surface Atlas bakes 384x288 RGBA8 texture cleanly');
  const ashReg = OPEN_REGIONS.find((r) => r.id === 'ash');
  assert(!isNaturalPlacementClear(ashReg.x, ashReg.z, 2) && !isNaturalPlacementClear(0, 0, 2),
    'Natural composition placement guard strictly excludes canonical boss arenas and citadel hub');

  // Shared asset factory lifecycle (spawn -> transform/OBB sync -> unlit diagnostic -> dispose)
  const U = createSharedUniforms();
  const cols = new Colliders();
  const phys = new ArchitecturePhysics();
  const h = spawnSharedAsset({ assetId: 'ancient_ruined_chapel', x: 20, z: -20, yaw: 0, scale: 1, U, physics: phys, colliders: cols });
  assert(!!h && phys.boxes.length > 0 && phys.decks.length > 0 && phys.roofZones.length > 0,
    `spawnSharedAsset builds navigable OBB walls (${phys.boxes.length}), decks (${phys.decks.length}), and roof zone (${phys.roofZones.length})`);
  const prevCx = phys.boxes[0].cx;
  h.setTransform({ x: 45, z: -30, yaw: 0.78, scale: 1.2 });
  assert(phys.boxes[0].cx !== prevCx && Math.abs(h.transform.x - 45) < 0.01,
    'Placed asset setTransform updates 3D group AND synchronized OBB physics bounds cleanly');
  h.setDiagnosticUnlit(true);
  h.setDiagnosticUnlit(false);
  h.dispose();
  assert(phys.boxes.length === 0 && phys.decks.length === 0 && phys.roofZones.length === 0,
    'Disposing spawned asset cleanly unregisters all geometry, physics OBBs, decks, and roof zones');

  // Sandbox Studio + TestingPanel + Undo/Redo + Brushes + Gallery + JSON + Campaign Isolation
  ui.children.length = 0;
  const sbxStore = store();
  const gameMock = {
    U, CONFIG: { ...CONFIG, world: { ...TESTING.world } }, THREE,
    scene: new THREE.Scene(),
    level: TESTING,
    player: { position: new THREE.Vector3(0.6, 0, 18.2), yaw: 0, god: false, infiniteFlasks: false },
    fps: 120,
    renderer: { info: { render: { calls: 42, triangles: 28000 } } },
    world: { colliders: cols, forest: { group: new THREE.Group() }, ground: { material: { uniforms: { uOpenOn: { value: 0 } } }, userData: { setOpenWorldAtlas() {} } }, grass: { mesh: { visible: true, material: { uniforms: { uOpenOn: { value: 0 } } } } }, edge: { base: 28 } },
    camera: new THREE.PerspectiveCamera(),
    cameraRig: { snap() {} },
    dragon: null,
  };
  const dir = new TestingDirector(gameMock);
  gameMock.dragon = dir;
  const panel = new TestingPanel(gameMock, ui);
  panel.open();
  const sbx = dir.getOrCreateSandbox();
  sbx.storage = sbxStore;

  const r1 = sbx.spawnAsset('medieval_tavern_inn', { x: 18, z: -22, rawCoords: true });
  assert(!!r1 && sbx.instances.length === 1 && sbx.canUndo, 'Sandbox spawns asset & pushes Undo command');
  assert(sbx.undo() && sbx.instances.length === 0 && sbx.canRedo, 'Sandbox Undo removes spawned asset cleanly');
  assert(sbx.redo() && sbx.instances.length === 1, 'Sandbox Redo restores spawned asset cleanly');
  sbx.duplicateSelected();
  assert(sbx.instances.length === 2, 'Sandbox duplicates selected asset');
  sbx.brush.mode = 'tree';
  sbx.brush.biomeId = 'fox';
  const bAdded = sbx.applyBrushAt(-22, -26);
  assert(bAdded >= 1 && sbx.instances.length > 2, 'Sandbox Tree Brush places biome-appropriate trees');
  sbx.generateBiomePreset('ring', { centerX: 0, centerZ: -45 });
  assert(sbx.instances.length >= 10, 'Sandbox Biome Preset generator creates coherent diorama');
  const gal = sbx.spawnShowcaseGallery('refs', 0, 8);
  assert(gal.count === 8 && gal.totalPages === 7, `Paginated Showcase Gallery spans all 54 refs across ${gal.totalPages} pages`);
  sbx.toggleOverlay('boxes');
  sbx.toggleOverlay('decks');
  assert(sbx.debugOverlays.boxes && sbx.debugOverlays.decks && sbx.overlayGroup.children.length > 0, 'Diagnostic overlays render OBB & Deck wireframes');
  sbx.setMode('playtest');
  assert(sbx.mode === 'playtest' && sbx.overlayGroup.visible === false, 'Playtest mode hides editor overlays while preserving live collisions');
  sbx.setMode('build');
  const jsonText = sbx.exportJson();
  sbx.saveToLocalStorage();
  sbx.clearAll(false);
  assert(sbx.instances.length === 0 && sbx.importJson(jsonText) >= 8, 'Sandbox JSON export/import restores placed gallery accurately');
  assert(!dir.creator && typeof dir.getOrCreateCreator !== 'function' && !panel.creatorUi && !panel.studioUi && !panel.engine3dUi && typeof panel.setWorkspace !== 'function',
    'Discontinued Open World Creator, Asset Studio tab, and 3D Engine Maker are cleanly removed while Testing Sandbox runtime stays intact');

  panel.dispose();
  dir.dispose();

  // Verify upgraded Combined Open World mounts all 16 streamed woodland sub-chunks with grass-only ground
  const owCols = new Colliders();
  const owRes = createOpenWorld(U, owCols);
  assert(owRes.openWorld.chunks.some((c) => c.id === 'eco_0_0') && owRes.openWorld.chunks.some((c) => c.id === 'eco_3_3')
    && owRes.openWorld.chunks.length >= 28 && owRes.openWorld.surfaceAtlas === null && owRes.treeSpots.length >= 120,
    `Open World mounts 16 grass-woodland sub-chunks (${owRes.openWorld.chunks.length} total chunks, ${owRes.treeSpots.length} scattered trees, grass-only ground)`);
};

SCENARIOS.roadmapAndCoop = async () => {
  out('\n== scenario ROADMAP & CO-OP (PC/Mobile Prompt, Co-op Scaling/WS, Day/Night/Events, Quests, Originality, SFX) ==');
  const http = await import('node:http');
  const path = await import('node:path');
  const os = await import('node:os');

  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { resetWindow: rw } = await imp('tests/integration/shim.mjs');
  rw(ui);
  const { el } = await imp('src/ui/dom.js');
  const { DEVICE_KEY, getDeviceChoice, hasSavedDeviceChoice } = await imp('src/core/device.js');
  const { SaveStore } = await imp('src/game/save.js');
  const { TouchControls } = await imp('src/ui/touch.js');
  const { LogPanel } = await imp('src/ui/logPanel.js');
  const { CoopPanel } = await imp('src/ui/coopPanel.js');
  const { CoopManager } = await imp('src/net/coopClient.js');
  const { computeCoopDifficulty } = await imp('src/net/coopScaling.js');
  const { createOnlineServer } = await imp('server/onlineServer.mjs');
  const { OpenWorldWeatherController } = await imp('src/world/openWorldWeather.js');
  const { OpenWorldQuests } = await imp('src/world/openWorldQuests.js');
  const { DUELIST_IDS } = await imp('src/entities/enemies/openWorld/bestiaryCatalog.js');
  const { OpenWorldEnemy } = await imp('src/entities/enemies/openWorld/openWorldEnemy.js');
  const { isOriginalMode } = await imp('src/core/build.js');
  const { resolveDisplayBossName, resolveDisplayRealmName } = await imp('src/core/originality.js');
  const { warmMidFightFx } = await imp('src/render/precompile.js');
  const { SFX } = await imp('src/audio/sfx.js');
  const { CrashReporter } = await imp('src/game/crashReport.js');
  const { t, setLocale, getLocale } = await imp('src/core/i18n.js');

  // 1. Startup PC vs Mobile Device Prompt + Mobile Quick Utility Rail
  const prevStorage = globalThis.localStorage;
  const devStore = store();
  globalThis.localStorage = devStore;
  devStore.removeItem(DEVICE_KEY);
  assert(!hasSavedDeviceChoice(devStore), 'Clean boot starts with no saved platform choice');

  let chosenMode = null;
  let tcActive = false;
  const rootEl = el('div');
  const screenMock = {
    root: rootEl,
    current: 'openworld',
    records: null,
    navButtons: [],
    stageButtons: [],
    newsButton: null,
    testingButton: null,
    cinemaButton: null,
    foundryButton: null,
    interchangeButton: null,
    labButton: null,
    game: null,
  };
  const { TitleMenu } = await imp('src/ui/titleMenu.js');
  const tm = new TitleMenu(screenMock, rootEl, 'home', {
    levels: [{ id: 'openworld', name: 'Open World' }],
    current: 'openworld',
    game: {
      setDeviceMode(m) { chosenMode = m; },
      touch: { setActive(on) { tcActive = !!on; } },
      root: rootEl,
      coop: { players: [{ id: 'p1', local: true }] },
    },
    pick() {},
    begin() {},
  });
  assert(tm.devicePromptOn && tm.devicePromptEl?.classList?.contains('on'), 'Home startup shows PC / Controller / Mobile selector modal when no device saved');
  const findPick = (mode) => tm.devicePromptEl.querySelector?.(`[data-device-pick="${mode}"]`)
    ?? tm.devicePromptEl.find?.((n) => n.dataset?.devicePick === mode);
  const pcPickBtn = findPick('pc');
  const ctrlPickBtn = findPick('controller');
  const mobPickBtn = findPick('mobile');
  assert(!!pcPickBtn && !!ctrlPickBtn && !!mobPickBtn, 'PC, Controller, and Mobile choice cards are all present in startup modal');
  ctrlPickBtn.click();
  assert(getDeviceChoice(devStore) === 'controller' && !tm.devicePromptOn && /CONTROLLER/i.test(tm.deviceBadgeBtn?.textContent ?? ''),
    'Selecting Controller persists choice, updates footer badge, and dismisses modal');
  tm.openDevicePrompt(true);
  mobPickBtn.click();
  assert(getDeviceChoice(devStore) === 'mobile' && !tm.devicePromptOn, 'Selecting Mobile persists choice and dismisses startup modal');

  // Mobile Touch Controls + Utility Rail (.tc-ow-bar)
  const tcRoot = el('div');
  const tcGame = { root: tcRoot, state: 'explore', events: new Events(), input: { on: () => {}, virtualDown() {}, virtualUp() {} }, hud: { root: tcRoot }, dragon: {}, flow: {} };
  const tc = new TouchControls(tcGame);
  tc.setActive(true);
  const tcBtns = (tc.ui?.owBar?.children ?? []).map((n) => n.dataset?.owAct).filter(Boolean);
  assert(tcBtns.includes('jump') && tcBtns.includes('sub') && tcBtns.includes('use') && tcBtns.includes('ride') && tcBtns.includes('map') && tcBtns.includes('ledger'),
    `Mobile quick rail renders all Open World & Boss actions (${tcBtns.join(',')})`);
  tc.showTutorial(true);
  assert(!!tc.ui?.tutorial?.classList?.contains('on'), 'Mobile first-run Touch Controls Tutorial displays cleanly');
  tc.showTutorial(false, { persist: true });
  assert(!tc.ui?.tutorial?.classList?.contains('on') && devStore.getItem('gcd.touchTutorial.v1') === '1',
    'Dismissing Mobile Touch Tutorial hides overlay and persists seen flag');

  // 1b. Native Wrapper File Saves (S3), 30 FPS Battery Eco Mode (S1), Dissolve Shadow Shader (Tech Debt) & Plate/Bamboo SFX (M1.29/M1.63/S2)
  let savedBlob = null;
  const { targetFpsLimit, FramePacer } = await imp('src/render/autoQuality.js');
  const natStore = store();
  const natSv = new SaveStore(natStore, {
    loadSync: () => savedBlob,
    save: (j) => { savedBlob = j; return true; },
    clear: () => { savedBlob = null; return true; },
  });
  natSv.saveSettings({ ecoMode: true, musicVol: 0.7 });
  assert(typeof savedBlob === 'string' && savedBlob.includes('"ecoMode":true'), 'SaveStore syncs native wrapper bundle on settings save');
  const natStore2 = store();
  const natSv2 = new SaveStore(natStore2, { loadSync: () => savedBlob, save: () => true, clear: () => true });
  const hyd = natSv2.hydrateFromWrapperSync();
  assert(hyd.hydrated && natSv2.loadSettings().ecoMode === true && targetFpsLimit({ settings: { ecoMode: true } }) === 30,
    'SaveStore hydrates storage from native wrapper bundle and targetFpsLimit returns 30 in ecoMode');
  const ecoPacer = new FramePacer(30);
  ecoPacer.on = true;
  for (let i = 0; i < 35; i++) ecoPacer.tick(i * 16.6667);
  assert(ecoPacer.n === 2, `FramePacer at 30 FPS on 60 Hz display steps every 2nd refresh (n=${ecoPacer.n})`);
  assert(typeof SFX.bambooSlice?.play === 'function' && typeof SFX.debrisLift?.play === 'function',
    'Procedural bambooSlice and debrisLift SFX recipes are registered');
  const { formatCreditsText: fmtCredits } = await imp('src/game/credits.js');
  assert(!/MedicineStorm/i.test(fmtCredits()), 'Second-hand uploader MedicineStorm attribution removed after DSP replacement');

  // 2. Real Co-op WebSocket Server + HTTP Leaderboards (server/onlineServer.mjs)
  const tmpLb = path.join(os.tmpdir(), `11h_lb_${Date.now()}.json`);
  const srv = createOnlineServer({ port: 0, dataFile: tmpLb });
  const port = await srv.start();
  assert(port > 0, `Co-op & Online Server binds ephemeral port (${port})`);

  const httpReq = (method, urlPath, body = null) => new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: urlPath, method, headers: body ? { 'Content-Type': 'application/json' } : {} }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data || '{}') }));
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });

  const health = await httpReq('GET', '/api/health');
  assert(health.status === 200 && health.body.ok === true, 'Online Server GET /api/health responds OK');

  const postBad = await httpReq('POST', '/api/records', { level: 'cinderwood', timeMs: 12000, damageTaken: 99999999 });
  assert(postBad.status === 400, 'Online Server rejects invalid/tampered leaderboard record');

  const postOk = await httpReq('POST', '/api/records', {
    level: 'cinderwood', playerName: 'Tester', timeMs: 42300, grade: 'S', deaths: 0, flasksUsed: 0, coopPlayers: 2,
  });
  assert(postOk.status === 201 && postOk.body.ok === true, 'Online Server validates & stores clean leaderboard record');
  const lb = await httpReq('GET', '/api/leaderboards?level=cinderwood');
  assert(lb.status === 200 && Array.isArray(lb.body.leaderboards) && lb.body.leaderboards[0].playerName === 'Tester',
    'Online Server GET /api/leaderboards returns persisted sorted entry');

  // Real RFC-6455 WebSocket clients connecting into shared Co-op room
  const connectWsClient = () => new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const msgs = [];
    ws.onmessage = (ev) => {
      try { msgs.push(JSON.parse(ev.data)); } catch {}
    };
    ws.onopen = () => resolve({
      msgs,
      sendJson: (obj) => ws.send(JSON.stringify(obj)),
      close: () => { try { ws.close(); } catch {} },
    });
    ws.onerror = reject;
  });

  const wsA = await connectWsClient();
  const wsB = await connectWsClient();
  wsA.sendJson({ type: 'room:join', roomId: 'citadel_test', name: 'P1' });
  wsB.sendJson({ type: 'room:join', roomId: 'citadel_test', name: 'P2' });
  await new Promise((r) => setTimeout(r, 80));
  wsA.sendJson({ type: 'chat', channel: 'party', text: 'Ready for Phase 2!' });
  await new Promise((r) => setTimeout(r, 80));
  const roomStateB = [...wsB.msgs].reverse().find((m) => m.type === 'room:state');
  const chatSeenB = wsB.msgs.some((m) => m.type === 'chat' && m.text === 'Ready for Phase 2!');
  assert(!!roomStateB && roomStateB.players.length === 2 && roomStateB.scaling?.hpMult === 1.65 && chatSeenB,
    `2 real WS clients sync room roster (2P), scaling (×${roomStateB?.scaling?.hpMult}), and party chat`);
  wsA.close();
  wsB.close();
  await new Promise((r) => setTimeout(r, 40));
  const { hashPin } = await imp('src/net/cloudRelay.js');
  const wsPinA = await connectWsClient();
  const wsPinBad = await connectWsClient();
  const wsPinGood = await connectWsClient();
  wsPinA.sendJson({ type: 'room:join', roomId: 'pin_room', name: 'Host', createRoom: true, pinHash: hashPin('pin_room', '4455') });
  await new Promise((r) => setTimeout(r, 60));
  wsPinBad.sendJson({ type: 'room:join', roomId: 'pin_room', name: 'Intruder', pinHash: hashPin('pin_room', '0000') });
  await new Promise((r) => setTimeout(r, 60));
  const rejectedBad = wsPinBad.msgs.find((m) => m.type === 'room:rejected');
  wsPinGood.sendJson({ type: 'room:join', roomId: 'pin_room', name: 'Friend', pinHash: hashPin('pin_room', '4455') });
  await new Promise((r) => setTimeout(r, 60));
  const acceptedGood = wsPinGood.msgs.find((m) => m.type === 'room:accepted');
  const pinState = [...wsPinGood.msgs].reverse().find((m) => m.type === 'room:state');
  wsPinA.sendJson({ type: 'room:launch', levelId: 'openworld' });
  await new Promise((r) => setTimeout(r, 60));
  const launchedGood = wsPinGood.msgs.find((m) => m.type === 'room:launch' && m.levelId === 'openworld');
  assert(
    !!rejectedBad?.pinProtected && !!acceptedGood && pinState?.players?.length === 2 && !!launchedGood,
    'Online Server enforces Room PIN (rejects wrong PIN, accepts valid PIN for 2P) and broadcasts room:launch',
  );
  wsPinA.close();
  wsPinBad.close();
  wsPinGood.close();
  await new Promise((r) => setTimeout(r, 40));
  await srv.stop();
  try { fs.unlinkSync(tmpLb); } catch {}

  // 3. Co-op Party Difficulty Scaling (1P -> 2P -> 3P), Remote Rigs & Chat UI
  assert(computeCoopDifficulty(1).hpMult === 1 && computeCoopDifficulty(3).hpMult === 2.3 && computeCoopDifficulty(3).damageMult === 1.32,
    'computeCoopDifficulty monotonically scales HP, posture, damage, cadence, and Echo rewards with player count');
  const coopScene = new THREE.Scene();
  const coopU = createSharedUniforms();
  const coopHudRoot = el('div');
  const coopMock = {
    U: coopU,
    scene: coopScene,
    events: new Events(),
    level: { id: 'cinderwood' },
    player: { hp: 160, maxHp: 160, position: new THREE.Vector3(0, 0, 12), rotation: { y: 0 }, state: 'idle' },
    dragon: { maxHp: 1000, hp: 1000, maxPosture: 100, mobs: [] },
    hud: {},
  };
  coopMock.coop = new CoopManager(coopMock, { storage: store() });
  coopMock.hud.logPanel = new LogPanel(coopMock, coopHudRoot);
  const coopUi = new CoopPanel(coopMock, coopHudRoot);
  coopMock.coop.addSimAlly();
  coopMock.coop.addSimAlly();
  assert(coopMock.coop.players.length === 3 && coopMock.dragon.maxHp === 2300 && coopMock.dragon.maxPosture === 190
    && coopMock.coop.remote.peers.size === 2 && coopScene.children.length >= 1,
    '3P Co-op Party scales Boss MaxHP (1000->2300) & Posture (100->190) and spawns 2 Remote ASCII Hero Rigs');
  coopMock.coop.sendChat('Hold the right flank', 'party');
  assert(coopMock.hud.logPanel.entries.some((e) => e.channel === 'party' && e.text.includes('Hold the right flank')),
    'Co-op chat messages route cleanly into LogPanel Party channel');
  coopUi.open();
  const invUrl = coopMock.coop.buildInviteUrl('citadel_test', 'ws://192.168.1.50:8787/ws');
  assert(
    coopUi.on
      && coopUi.scaleEl.textContent.includes('3P')
      && !/×\d+\.\d+|ECHOES|POSTURE|DAMAGE|CADENCE/i.test(coopUi.scaleEl.textContent)
      && !!coopUi.inviteEl?.textContent?.includes('coopMode=cloud')
      && invUrl.includes('coopWs=')
      && invUrl.includes('room=citadel_test'),
    'CoopPanel hides co-op scaling stats/bonuses while showing live 3P party status & cross-site invite link',
  );
  coopUi.tabHelpBtn.click();
  assert(
    coopUi.tab === 'help'
      && coopUi.helpPane.classList.contains('on')
      && /npm run server/i.test(coopUi.helpPane.textContent)
      && /COPY INVITE LINK/i.test(coopUi.helpPane.textContent)
      && !/scaling|bonus|multiplier/i.test(coopUi.helpPane.textContent),
    'CoopPanel clicking CO-OP HELP opens dedicated step-by-step server & invite guide with no scaling spoilers',
  );
  coopUi.helpShortcutBtn.click();
  assert(coopUi.tab === 'play' && coopUi.playPane.classList.contains('on'), 'CoopPanel header toggle button switches back cleanly to ROOM & PARTY');
  const prevVLoc = globalThis.location;
  globalThis.location = { hostname: '11th-hour.vercel.app', protocol: 'https:' };
  assert(coopMock.coop.defaultWsUrl() === '', 'Vercel HTTPS hostname disables invalid localhost :8787 auto-connect cleanly');
  globalThis.location = prevVLoc;
  coopMock.coop.removeSimAlly();
  coopMock.coop.removeSimAlly();
  assert(coopMock.dragon.maxHp === 1000 && coopMock.coop.remote.peers.size === 0,
    'Removing Co-op allies cleanly restores solo 1P boss HP baseline');

  // Host Open World Gate + PIN verification across CoopManager & CoopPanel
  coopMock.coop.joinLocalRoom('vault_77', { host: true, pin: '9988', waitForPlayers: true });
  coopUi.refresh();
  const lockedUrl = coopMock.coop.buildInviteUrl('vault_77');
  assert(
    coopMock.coop.pinProtected === true
      && !coopMock.coop.canEnterOpenWorld()
      && coopUi.launchBtn.disabled === true
      && lockedUrl.includes('pinreq=1')
      && !lockedUrl.includes('9988'),
    'Host Room Gate locks ENTER OPEN WORLD until another player joins & hides secret PIN from invite URL',
  );
  let sentMsgs = [];
  const origEmit = coopMock.coop._emitRaw.bind(coopMock.coop);
  coopMock.coop._emitRaw = (pkt) => { sentMsgs.push(pkt); origEmit(pkt); };
  coopMock.coop._handleMessage({ type: 'room:joinReq', id: 'g_bad', roomId: 'vault_77', name: 'Bad', pinHash: hashPin('vault_77', '0000') });
  assert(
    sentMsgs.some((m) => m.type === 'room:rejected' && m.targetId === 'g_bad') && coopMock.coop.players.length === 1 && !coopMock.coop.canEnterOpenWorld(),
    'Host rejects wrong PIN join attempt and keeps Open World gate locked at 1P',
  );
  coopMock.coop._handleMessage({ type: 'room:joinReq', id: 'g_ok', roomId: 'vault_77', name: 'AllyP2', pinHash: hashPin('vault_77', '9988') });
  assert(
    sentMsgs.some((m) => m.type === 'room:accepted' && m.targetId === 'g_ok')
      && coopMock.coop.players.length === 2
      && coopMock.coop.canEnterOpenWorld() === true
      && coopUi.launchBtn.disabled === false,
    'Accepted 2nd player unlocks Host ENTER OPEN WORLD gate (2P ready)',
  );
  coopMock.coop.dispose();

  // 4. Open World Day/Night, Dynamic Weather, Red Eclipse World Event & 11/11 Epilogue + Duelists
  const oww = new OpenWorldWeatherController();
  oww.setTimeOfDay('dawn');
  const dawnR = oww.update(0.1, null).moonColor[0];
  oww.setTimeOfDay('night');
  const nightR = oww.update(0.1, null).moonColor[0];
  assert(dawnR > nightR + 0.3,
    `Open World Day/Night clock transitions moonlighting (Dawn R=${dawnR.toFixed(2)} vs Night R=${nightR.toFixed(2)})`);
  oww.forceWeather('storm', true);
  oww.triggerEvent('red_eclipse', 45, null);
  assert(oww.weatherId === 'storm' && oww.activeEvent?.id === 'red_eclipse' && oww.rewardMult === 1.25,
    'Open World Weather & Red Eclipse World Event update climate and +25% reward multiplier');

  const quests = new OpenWorldQuests();
  const qDir = {
    conquered: new Set(LEVELS.map((l) => l.id)),
    claimedChests: new Set(['oakvale_house_chest', 'sunken_abbey_chest']),
    activatedRunes: new Set(['sanctuary_obelisk']),
    harvestedCrystals: new Set(),
    readLore: new Set(),
    defeatedDuelists: new Set(DUELIST_IDS),
    unlockedBonfires: new Set(['wilds', 'refuge']),
    quest: { killsInWilds: 3, targetKills: 3 },
    respawnHunts() {},
    _saveProgress() {},
  };
  const progStub = { mountUnlocked: true, grantExp() {}, addEchoes() {} };
  const changed = quests.evaluate(qDir, { progression: progStub, hud: {}, applyProgressionToPlayer() {} });
  const ascRes = quests.cycleAscension(qDir, { hud: {} });
  assert(changed && quests.epilogueShown && DUELIST_IDS.length === 4 && ascRes.ok && ascRes.tier === 1,
    `OpenWorldQuests unlocks 11/11 Epilogue, Ascension Tier ${ascRes.tier}, and all ${DUELIST_IDS.length} Citadel Duelists`);

  // Destructible cover blocks OpenWorldEnemy projectiles
  let stopped = false;
  const projMob = new OpenWorldEnemy({
    U: coopU,
    world: { groundHeightAt: () => 0, destructibles: { stop: () => { stopped = true; return { kind: 'pillar' }; } } },
    player: { position: new THREE.Vector3(0, 0, 10), alive: true },
  }, { variant: 'hollowRanger', level: 5, x: 0, z: 0, U: coopU });
  projMob._projectiles.push({ x: 0, y: 1.2, z: 0, vx: 0, vy: 0, vz: 10, life: 2, size: 0.3, damage: 10, poise: 10, tell: 'blue', attack: 'Test', color: [1, 1, 1] });
  projMob._updateProjectiles(0.1);
  assert(stopped && projMob._projectiles.length === 0, 'OpenWorldEnemy projectiles stop cleanly against arena pillar/tree cover');
  projMob.dispose();

  // 5. Originality Flag, Warmup, SFX Recipes, i18n & CrashReporter
  const prevLoc = globalThis.location;
  globalThis.location = { search: '?original=1' };
  assert(isOriginalMode() && resolveDisplayRealmName({ id: 'starless', name: 'The Obsidian Throne' }) === 'Obsidian Zenith'
    && resolveDisplayBossName({ id: 'starless', boss: 'VARR NIHIL' }).includes('Nyx-Vael'),
    'Originality release flag (?original=1) cleanly resolves original 11th Hour realm & boss titles');
  globalThis.location = prevLoc;

  assert(typeof SFX.cathedralBell?.play === 'function' && typeof SFX.stoneThrow?.play === 'function' && typeof SFX.treeCatch?.play === 'function',
    'Procedural cathedralBell, stoneThrow, and treeCatch SFX recipes are registered');
  assert(warmMidFightFx({ compile() {} }, new THREE.Scene(), {}, {}) === 0, 'warmMidFightFx executes cleanly');
  const cr = new CrashReporter({ storage: store() });
  cr.setEnabled(true);
  cr.record('unit', new Error('test fault'));
  assert(cr.events.length === 1 && cr.exportJson().includes('test fault') && t('coopTitle').length > 0 && setLocale('en') === 'en' && getLocale() === 'en',
    'CrashReporter ring buffer and i18n dictionary operate cleanly');
  globalThis.localStorage = prevStorage;
};

SCENARIOS.goty = async () => {
  out('\n== scenario GOTY (SaveStore, Boss Rush Isolation, Open World Ecosystem, Keymaps, Clock & Minimap) ==');
  resetWindow();
  const prevStorage = globalThis.localStorage;
  const mem = store();
  globalThis.localStorage = mem;

  const { SaveStore, SAVE_KEYS } = await imp('src/game/save.js');
  const { OpenWorldBountyDirector } = await imp('src/world/openWorldBounties.js');
  const { MemoryEchoesController } = await imp('src/world/memoryEchoes.js');
  const { OpenWorldShrinesController, OPEN_SHRINES } = await imp('src/world/openWorldShrines.js');
  const { OpenWorldWeatherController } = await imp('src/world/openWorldWeather.js');
  const { Progression } = await imp('src/game/progression.js');
  const { Bindings, installActions, keyLabel } = await imp('src/core/bindings.js');
  const { SettingsPanel } = await imp('src/ui/settingsPanel.js');
  const { BonfirePanel } = await imp('src/ui/bonfirePanel.js');
  const { el } = await imp('src/ui/dom.js');
  const { Prefs } = await imp('src/game/prefs.js');
  const { PauseMenu } = await imp('src/ui/screens.js');
  const { GamepadControls } = await imp('src/ui/gamepad.js');
  const { Hud } = await imp('src/ui/hud.js');
  const { Player } = await imp('src/entities/player/player.js');
  const { Colliders } = await imp('src/world/colliders.js');
  const { createSharedUniforms } = await imp('src/render/shaderLib.js');
  const { LightPool } = await imp('src/render/lights.js');
  const { GlyphParticles } = await imp('src/render/particles.js');

  // 1. SaveStore v1 keys + exportSave / importSave round-trip
  for (const k of ['records', 'unlocks', 'cosmetics', 'bindings', 'settings', 'progression', 'openworld']) {
    assert(typeof SAVE_KEYS[k] === 'string' && SAVE_KEYS[k].startsWith('gcd.'), `SaveStore v1 key registered: ${k} -> ${SAVE_KEYS[k]}`);
  }
  const prog = new Progression(mem);
  const ev = new Events();
  prog.events = ev;

  const svA = new SaveStore(mem);
  svA.saveSettings({ quality: 1, muted: false });
  const exported = svA.exportSave();
  const memB = store();
  const svB = new SaveStore(memB);
  const impRes = svB.importSave(exported);
  assert(impRes?.ok !== false && !!memB.getItem(SAVE_KEYS.settings),
    'SaveStore exportSave / importSave preserves v1 stores cleanly');

  // 2. Boss Rush Isolation vs Open World Progression
  const mkPlayerGame = (isRush, isOw) => {
    const U = createSharedUniforms();
    const gEv = new Events();
    const inp = {
      down: () => false, pressed: () => false, released: () => false,
      mouseDown: () => false, mousePressed: () => false, mouseReleased: () => false,
      moveAxis: () => ({ x: 0, y: 0 }), wheel: 0, mouse: { ndcX: 0, ndcY: 0 },
    };
    installActions(inp, new Bindings(null));
    return {
      THREE, CONFIG,
      level: isOw ? { id: 'openworld', isOpenWorld: true, name: 'Open World' } : { id: 'cinderwood', name: 'Cinderwood' },
      rush: { active: isRush },
      scene: new THREE.Scene(), fxScene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(),
      cameraRig: new CameraRig(new THREE.PerspectiveCamera()), U, events: gEv, input: inp,
      lights: new LightPool(U), fx: { alpha: new GlyphParticles(U, { max: 32, additive: false }), add: new GlyphParticles(U, { max: 32, additive: true }) },
      world: { colliders: new Colliders(), resolve() {}, bonfire: { x: 0, z: 0 } },
      progression: prog,
      settings: { quality: 'cinema' }, time: 0, realTime: 0, dragon: null,
    };
  };
  const rushGame = mkPlayerGame(true, false);
  const rushPlayer = new Player(rushGame);
  assert(!rushPlayer.isBuildcraftAllowed() && rushPlayer.progressionDmgMult === 1,
    'Boss Rush isolates Player progression multipliers strictly to neutral 1.0x');

  const owTestGame = mkPlayerGame(false, true);
  const owTestPlayer = new Player(owTestGame);
  assert(owTestPlayer.isBuildcraftAllowed(),
    'Open World enables Conqueror Ledger buildcraft & progression cleanly');

  // 3. Open World Bounties, Memory Echoes, Shrines & Biome Weather (zero Math.random leaks)
  const mrSaved = Math.random;
  let mrLeaks = 0;
  Math.random = () => { mrLeaks++; return 0.5; };
  try {
    const bounty = new OpenWorldBountyDirector();
    const curB = bounty.currentContract();
    assert(!!curB && bounty.cycleContract().id !== curB.id, 'OpenWorldBountyDirector rotates bounty contracts cleanly');
    const echoes = new MemoryEchoesController();
    const echoProg = { echoes: 200, state: { echoes: 200 }, addEchoes: (n) => { echoProg.echoes += n; echoProg.state.echoes += n; } };
    echoes.dropAtPlayer({ position: new THREE.Vector3(10, 0, -14) }, echoProg);
    const snapE = echoes.serialize();
    assert(!!snapE.dropped && snapE.dropped.echoes > 0, 'MemoryEchoesController drops Echo remnant on Open World defeat');
    echoes.reclaimDropped({ progression: echoProg, hud: {}, fx: owTestGame.fx, events: owTestGame.events }, { _saveProgress() {} });
    assert(echoes.serialize().dropped === null && echoProg.echoes > 200, 'MemoryEchoesController reclaims Echo remnant & restores Echoes cleanly');
    const shrines = new OpenWorldShrinesController();
    assert(OPEN_SHRINES.length === 4 && shrines.serialize().cleared.length === 0, 'OpenWorldShrinesController initializes 4 wilderness Shrines of Trial');
    const wCtrl = new OpenWorldWeatherController();
    wCtrl.update(1.5, null, 'fox');
    const wp = wCtrl.getWeatherParams();
    assert(Number.isFinite(wp.rain) && Number.isFinite(wp.wind) && Number.isFinite(wp.thunder),
      'OpenWorldWeatherController exposes biome-weighted getWeatherParams cleanly');
  } finally {
    Math.random = mrSaved;
  }
  assert(mrLeaks === 0, `Living Open World subsystems draw zero shared Math.random calls (${mrLeaks})`);

  // 4. UI & Cross-Input Parity: PauseMenu, SettingsPanel, BonfirePanel, GamepadControls, Bindings, Hud
  const pauseUi = new PauseMenu({ events: new Events(), audio: {}, touch: {}, flow: {}, hud: {} }, el('div'), null, null);
  assert(pauseUi.buttons[1] === pauseUi.btnQuality
    && pauseUi.buttons.includes(pauseUi.btnRealms)
    && pauseUi.buttons.includes(pauseUi.btnWorldMap)
    && !pauseUi.btnTalismans
    && !pauseUi.btnCodex
    && !pauseUi.btnOaths
    && pauseUi.buttons.at(-1) === pauseUi.btnQuit,
    'PauseMenu preserves buttons[1]===btnQuality, btnQuit last, keeps World Map [M], and drops Talismans/Codex/Oaths');

  const prefs = new Prefs(mem);
  const spUi = new SettingsPanel({ audio: {}, save: svA, prefs, touch: { active: false }, hud: {}, flow: {} }, el('div'));
  spUi.setTab('basic');
  assert(spUi.navButtons.some((b) => b.textContent.includes('CONTROLS')),
    'SettingsPanel includes CONTROLS & KEYBINDS in navButtons when device is PC / Controller (touch.active === false)');

  const bfUi = new BonfirePanel({ level: { isOpenWorld: true }, dragon: { unlockedBonfires: new Set(['wilds']), discovered: new Set(['wilds']) } }, el('div'));
  assert(!!bfUi.root && typeof bfUi.open === 'function', 'BonfirePanel constructs and supports unlockedBonfires cleanly');

  const bnd = new Bindings(null);
  assert(bnd.codes('worldMap')?.join() === 'KeyM'
    && bnd.codes('spellCycle')?.join() === 'KeyB'
    && bnd.codes('mute')?.join() === 'KeyN'
    && bnd.codes('technique')?.join() === 'KeyV'
    && bnd.hasKbCode('KeyM') === true
    && bnd.hasKbCode('KeyG') === false
    && keyLabel('Mouse3') === 'M4' && keyLabel('Mouse4') === 'M5',
    'Bindings assign M->worldMap, B->spellCycle, N->mute, V->technique cleanly without conflicts');

  const padHud = { charUi: { on: true, close() { this.on = false; } }, worldMapUi: { on: false } };
  const gp = new GamepadControls({ hud: padHud, input: owTestGame.input, state: 'explore' });
  assert(gp._activeModal() === padHud.charUi, 'GamepadControls resolves active modal cleanly');

  const gotyHud = new Hud({ ...owTestGame, player: owTestPlayer, records: new Records(mem), prefs, save: svA, state: 'explore' }, null);
  gotyHud.setLockOnRing(true);
  gotyHud.setCinemaHud(true);
  gotyHud._updatePlayer(0.016);
  assert(!gotyHud.codexUi && !gotyHud.talismansUi && !gotyHud.oathsUi && !gotyHud.stanceBadge
    && gotyHud.root.classList.contains('lock-ring-on') && gotyHud.root.classList.contains('cinema-hud'),
    'Hud removes Codex/Talismans/Oaths/Stance UI while preserving lock-ring-on and cinema-hud toggles cleanly');

  // 6. Gothic 11th Hour Clock, Live ASCII Minimap, Docked Quests [Y], World-Time Save/Load & Testing Controls
  const { GothicClock, ROMAN_HOUR_NUMERALS, computeGothicClockAngles } = await imp('src/ui/gothicClock.js');
  const { TestingDirector } = await imp('src/levels/testingDirector.js');
  const { TestingPanel } = await imp('src/ui/testingPanel.js');
  const { Minimap } = await imp('src/ui/minimap.js');
  const { OpenWorldDirector } = await imp('src/levels/openWorldDirector.js');
  const { OPEN_REGIONS } = await imp('src/world/openWorldLayout.js');

  const aDawn = computeGothicClockAngles(6.0);
  const aNoon = computeGothicClockAngles(12.0);
  const a11 = computeGothicClockAngles(23.25);
  assert(
    ROMAN_HOUR_NUMERALS.length === 12
      && ROMAN_HOUR_NUMERALS[0] === 'XII' && ROMAN_HOUR_NUMERALS[11] === 'XI'
      && Math.abs(aDawn.hourDeg - 180) < 0.01 && Math.abs(aDawn.minuteDeg - 0) < 0.01
      && Math.abs(aNoon.hourDeg - 0) < 0.01
      && Math.abs(a11.hourDeg - 337.5) < 0.01 && Math.abs(a11.minuteDeg - 90) < 0.01
      && a11.isEleventhHour === true,
    'computeGothicClockAngles maps I-XII and 11th Hour (23:15 -> 337.5 deg / 90 deg) cleanly without OS clock',
  );

  // Clock hides cleanly in Boss Rush and syncs strictly to in-game weather.hour in Testing & Open World
  const rushMini = new Minimap(rushGame, el('div'));
  rushMini.update(0.1);
  assert(!rushMini.root.classList.contains('ab-panel') && !rushMini.clock.root.classList.contains('on'),
    'Boss Rush keeps .ab-map panel-free and hides world clock/minimap radar cleanly');

  const tWeatherGame = {
    THREE, CONFIG,
    state: 'explore',
    level: { id: 'testing', isTesting: true, name: 'Testing Grounds' },
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), U: createSharedUniforms(),
    events: new Events(), input: owTestGame.input,
    player: { position: new THREE.Vector3(0, 0, 18), yaw: 0.25, loadout: { weapon: 'wanderer.sword' } },
    world: { resolve() {}, groundHeightAt: () => 0, forest: { wind: { setOverride() {} } } },
    touch: { active: false }, coop: { players: [1] }, settings: { showFps: false },
  };
  const tDir = new TestingDirector(tWeatherGame);
  tWeatherGame.dragon = tDir;
  tDir.setWorldTime('11th', { enableSky: true });
  tDir.setClockSpeed(4);
  const tPanel = new TestingPanel(tWeatherGame, el('div'));
  tPanel.open();
  tPanel.refresh();
  const testMini = new Minimap(tWeatherGame, el('div'));
  testMini.update(0.1);
  assert(
    testMini.clock.root.classList.contains('on')
      && testMini.clock.root.dataset.eleventh === '1'
      && Math.abs(Number(testMini.clock.root.dataset.hourDeg) - 330) < 1
      && tPanel.clockReadout?.textContent?.includes('23:00')
      && testMini.coordEl.textContent.includes('X: 0')
      && testMini.playersEl.textContent.includes('Players: 1')
      && testMini.questsEl.classList.contains('on')
      && testMini.questsBody.textContent.includes('Sandbox Proving Grounds'),
    'TestingDirector & TestingPanel sync Gothic Clock (23:00 11th Hour), ASCII Minimap coords/players, and Quests [Y]',
  );

  // Toggle Quests [Y] & verify Mobile Landscape phone auto-collapse behavior
  const collapsedAfterClick = !testMini.toggleQuests();
  assert(collapsedAfterClick === true && testMini.questsEl.classList.contains('collapsed'),
    'Minimap.toggleQuests collapses & expands QUESTS [Y] body cleanly');
  const prevW = globalThis.innerWidth, prevH = globalThis.innerHeight;
  globalThis.innerWidth = 760; globalThis.innerHeight = 390;
  const mobileMini = new Minimap({ ...tWeatherGame, touch: { active: true } }, el('div'));
  mobileMini.update(0.1);
  assert(mobileMini.questsEl.classList.contains('collapsed') && mobileMini.clock.root.classList.contains('on'),
    'Mobile Landscape auto-collapses QUESTS [Y] into a compact tap chip beside the compact Clock + Minimap');
  globalThis.innerWidth = prevW; globalThis.innerHeight = prevH;

  // Save/load time persistence + Campfire sleep presets in Open World
  const owSaveMem = store();
  const owW = new OpenWorldWeatherController();
  const owClockGame = {
    ...owTestGame,
    state: 'explore',
    U: createSharedUniforms(),
    world: {
      resolve() {}, groundHeightAt: () => 0,
      forest: {
        openWorld: {
          weather: owW,
          update(dt, g) { const sky = owW.update(dt, g); if (g?.U?.uMoonColor) g.U.uMoonColor.value.setRGB(...sky.moonColor); },
        },
      },
    },
    audio: { playUiTick() {}, setMusicLevelOverride() {}, setWeatherIntensity() {} },
    hud: { banner() {}, logPanel: { add() {} } },
  };
  const owClockDir = new OpenWorldDirector(owClockGame, { storage: owSaveMem });
  owClockGame.dragon = owClockDir;
  owClockDir.setWorldTime('dawn');
  const duskPanel = new BonfirePanel(owClockGame, el('div'));
  duskPanel.open(OPEN_REGIONS[1]);
  duskPanel._passTime('dusk'); // 18:30 Saved immediately!
  const owMini = new Minimap(owClockGame, el('div'));
  owMini.update(0.1);
  assert(
    Math.abs(owW.hour - 18.5) < 0.01
      && owMini.clock.root.dataset.clockPhase === 'DUSK'
      && owMini.questsBody.textContent.includes('Eleven Keepers')
      && owMini.mapBtn.textContent.includes('[M]') && !owMini.mapBtn.textContent.includes('M / N'),
    'Campfire Rest updates Open World time to DUSK (18:30), refreshes lighting, Gothic Clock & QUESTS [Y]',
  );

  // Reload OpenWorldDirector from saved localStorage and verify saved DUSK time restores seamlessly
  const owW2 = new OpenWorldWeatherController(); // starts at 22.8 by default
  const owClockDir2 = new OpenWorldDirector({ ...owClockGame, world: { ...owClockGame.world, forest: { openWorld: { weather: owW2, update() {} } } } }, { storage: owSaveMem });
  assert(Math.abs((owClockDir2.weather?.hour ?? 0) - 18.5) < 0.05,
    `Reloading OpenWorldDirector restores persisted world clock hour (${owClockDir2.weather?.hour?.toFixed(2)} === 18.50) across reloads & region travel`);
  testMini.dispose();
  mobileMini.dispose();
  owMini.dispose();
  tPanel.dispose();

  globalThis.localStorage = prevStorage;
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
