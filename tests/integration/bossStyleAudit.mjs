// Automated House ASCII Art Audit across every boss, duelist, mob, dragon, and fire palette (ROADMAP P1).
// Ensures every character folder in src/entities/enemies/ plus dragon is accounted for, builds cleanly
// with valid vertex attributes (position, normal, and aGUV for surface-glyph rigs), shares the
// engine's ASCII glyph atlas (uGlyphAtlas), keeps finite shader uniforms and atlas-valid glyph indices,
// avoids fullbright solid non-glow bases, and verifies FIRE_PALETTES and SUB_WEAPONS remain safe.
// usage: node tests/integration/bossStyleAudit.mjs [repoRoot]
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import './shim.mjs';

const ROOT = process.argv[2] || '.';
const imp = (p) => import(pathToFileURL(`${ROOT}/${p}`).href);
const out = (...a) => process.stdout.write(a.join(' ') + '\n');

let fails = 0;
const assert = (cond, msg) => {
  if (!cond) {
    fails++;
    out('FAIL', msg);
  } else {
    out('ok  ', msg);
  }
};

const { createSharedUniforms } = await imp('src/render/shaderLib.js');
const { CHARS, gi, pixelArtCell } = await imp('src/render/glyphs.js');
const { wyrmArtFont, WYRM_SETS, WYRM_STROKES } = await imp('src/render/wyrmGlyphs.js');
const { HERO_PRINT, heroPrint } = await imp('src/entities/enemies/duelist/heroPrint.js');
const { FIRE_PALETTES } = await imp('src/render/firePalettes.js');
const { LEVELS } = await imp('src/levels/index.js');
const { buildHero } = await imp('src/entities/player/model.js');
const { buildDrake } = await imp('src/entities/dragon/model.js');
const { Hauler, HAULER_SCALE } = await imp('src/entities/enemies/hauler/hauler.js');
const { buildSkeletonModel } = await imp('src/entities/enemies/skeleton/skeletonModel.js');
const { BESTIARY_SPECS } = await imp('src/entities/enemies/openWorld/bestiaryCatalog.js');
const { buildCreatureModel } = await imp('src/entities/enemies/openWorld/creatureRig.js');
const { SUB_WEAPONS } = await imp('src/game/subWeapons.js');

const DUELISTS = [
  ['ashDisciple', 'src/entities/enemies/ashDisciple/gear.js', 'ASH_LOADOUT', true, 'ash'],
  ['starlessLord', 'src/entities/enemies/starlessLord/gear.js', 'LORD_LOADOUT', true, 'starless'],
  ['ascendant', 'src/entities/enemies/ascendant/gear.js', 'ASC_LOADOUT', true, 'ring'],
  ['thousandFox', 'src/entities/enemies/thousandFox/gear.js', 'FOX_LOADOUT', false, 'fox'],
  ['sheathed', 'src/entities/enemies/sheathed/gear.js', 'SHEATH_LOADOUT', true, 'grove'],
  ['wokenOne', 'src/entities/enemies/wokenOne/gear.js', 'ONE_LOADOUT', false, 'code'],
  ['halcyon', 'src/entities/enemies/halcyon/gear.js', 'HAL_LOADOUT', true, 'city'],
  ['untouched', 'src/entities/enemies/untouched/gear.js', 'WJ_LOADOUT', true, 'veil'],
  ['falseSaint', 'src/entities/enemies/falseSaint/gear.js', 'FS_LOADOUT', true, 'foundry'],
];

const SHEET = [];
const lumaOf = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

const EXPECTED_ENEMY_DIRS = [...DUELISTS.map(([d]) => d), 'hauler', 'openWorld', 'skeleton'].sort();

function finiteArray(arr) {
  if (!arr) return false;
  for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) return false;
  return true;
}

function checkColor(c) {
  return !!c && Number.isFinite(c.r) && Number.isFinite(c.g) && Number.isFinite(c.b);
}

function auditRig(label, root, U, { expectBossHero = false, name = label, levelId = '-', printMode = 'creature' } = {}) {
  let meshes = 0;
  let badGeo = 0;
  let badMat = 0;
  let badBase = 0;
  let badGlyph = 0;
  let artMeshes = 0;
  let sharedHero = 0;
  const lumas = [];

  root.traverse((o) => {
    if (!o.isMesh || o.name === 'rigidShadow') return;
    meshes++;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const isHeroArt = mats.some((m) => !!m?.uniforms?.uArtFill);
    const g = o.geometry;
    const pos = g?.attributes?.position;
    const norm = g?.attributes?.normal;
    const guv = g?.attributes?.aGUV;
    const needGuv = !isHeroArt || !!guv;
    if (
      !pos || pos.count <= 0 || !finiteArray(pos.array) ||
      !norm || norm.count !== pos.count || !finiteArray(norm.array) ||
      (needGuv && (!guv || guv.count !== pos.count || !finiteArray(guv.array)))
    ) {
      badGeo++;
    }
    for (const m of mats) {
      const u = m?.uniforms;
      if (!m?.isShaderMaterial || !u || u.uGlyphAtlas !== U.uGlyphAtlas) {
        badMat++;
        continue;
      }
      const isGlowPart = (u.uInkGlow?.value ?? 0) >= 0.5 || (u.uArtGlowK?.value ?? 0) > 0;
      if (u.uBase?.value?.isColor && !isGlowPart) {
        if (!checkColor(u.uBase.value) || Math.max(u.uBase.value.r, u.uBase.value.g, u.uBase.value.b) > 0.35) {
          badBase++;
        } else {
          lumas.push(lumaOf(u.uBase.value));
        }
      }
      if (u.uInk?.value?.isColor && !checkColor(u.uInk.value)) badMat++;
      if (u.uArtFill?.value?.isColor) {
        artMeshes++;
        if (!checkColor(u.uArtFill.value)) badMat++;
        else if (!isGlowPart) lumas.push(lumaOf(u.uArtFill.value));
        if (u.uBossHero === U.uBossHero) sharedHero++;
      }
      if (u.uGlyphs?.value?.isVector4) {
        const gv = u.uGlyphs.value.toArray();
        if (gv.some((v) => !Number.isFinite(v) || v < 0 || v >= CHARS.length)) badGlyph++;
      }
    }
  });

  lumas.sort((a, b) => a - b);
  const medLuma = lumas.length ? lumas[Math.floor(lumas.length / 2)] : 0;
  const maxLuma = lumas.length ? lumas[lumas.length - 1] : 0;

  const ok =
    meshes > 0 &&
    badGeo === 0 &&
    badMat === 0 &&
    badBase === 0 &&
    badGlyph === 0 &&
    (!expectBossHero || (artMeshes > 0 && sharedHero === artMeshes));
  assert(
    ok,
    `${label}: ${meshes} meshes, art=${artMeshes}, shared=${sharedHero}, badGeo=${badGeo}, badMat=${badMat}, badBase=${badBase}, badGlyph=${badGlyph}`
  );
  SHEET.push({ name, levelId, printMode, meshes, artMeshes, sharedHero, medLuma, maxLuma, badGeo, badMat, badBase, badGlyph, expectBossHero });
}

out('\n== 1. Roster coverage ==');
const diskDirs = fs
  .readdirSync(`${ROOT}/src/entities/enemies`, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'duelist')
  .map((d) => d.name)
  .sort();
assert(
  diskDirs.join(',') === EXPECTED_ENEMY_DIRS.join(','),
  `enemy folder coverage matches disk (${diskDirs.join(', ')})`
);
assert(Array.isArray(LEVELS) && LEVELS.length >= 10, `campaign LEVELS intact (${LEVELS.length} stages)`);

out('\n== 2. Player baseline & all 9 Duelists ==');
const U = createSharedUniforms();
{
  const hero = buildHero(U);
  auditRig('Player hero (baseline)', hero.root, U, { expectBossHero: true, name: 'Player Hero', levelId: 'all', printMode: 'hero-ink' });
  hero.root.traverse((o) => o.geometry?.dispose?.());
}

for (const [dir, modPath, exportName, checkHeroPrint, levelId] of DUELISTS) {
  const G = await imp(modPath);
  const rig = buildHero(U, G[exportName]);
  const hp = heroPrint(levelId);
  const mode = HERO_PRINT[levelId] ? `heroPrint(s=${hp.shade},l=${hp.lines ? 1 : 0})` : 'art-ink';
  auditRig(`Duelist ${dir} (${exportName})`, rig.root, U, { expectBossHero: checkHeroPrint, name: dir, levelId, printMode: mode });
  rig.root.traverse((o) => o.geometry?.dispose?.());
}

out('\n== 3. Non-duelist bosses & enemies (Drake, Hauler, Skeleton) ==');
{
  const drake = buildDrake(U);
  auditRig('Cinder Wyrm (buildDrake)', drake.root, U, { name: 'Cinder Wyrm', levelId: 'cinderwood', printMode: 'wyrm-art' });
  drake.root.traverse((o) => o.geometry?.dispose?.());
}
{
  const hauler = new Hauler({ U }, { scale: HAULER_SCALE });
  auditRig('The Hauler (8-form rig)', hauler.root, U, { name: 'The Hauler', levelId: 'interchange', printMode: 'wyrm-art' });
  hauler.batch?.dispose?.();
  hauler.root.traverse((o) => o.geometry?.dispose?.());
}
for (const variant of ['skirmisher', 'warrior', 'champion', 'caster']) {
  const skel = buildSkeletonModel(U, { variant });
  auditRig(`Skeleton (${variant})`, skel.root, U, { name: `Skeleton:${variant}`, levelId: 'mob', printMode: 'wyrm-bone' });
  skel.dispose();
}
for (const variant of ['legionnaire', 'chronoSentinel', 'duelistMoth', 'duelistIronAbbot']) {
  const spec = BESTIARY_SPECS[variant];
  const rig = buildCreatureModel(U, spec);
  auditRig(`OpenWorld (${variant})`, rig.root, U, { name: `OW:${variant}`, levelId: 'openworld', printMode: 'wyrm-art' });
  rig.batch?.dispose?.();
  rig.root.traverse((o) => o.geometry?.dispose?.());
}

out('\n== 4. Fire palettes & sub-weapon atlas safety ==');
for (const [key, pal] of Object.entries(FIRE_PALETTES)) {
  const valid =
    Array.isArray(pal.stops) &&
    pal.stops.length === 5 &&
    pal.stops.every((s) => Array.isArray(s) && s.length === 3 && finiteArray(s)) &&
    Array.isArray(pal.back) &&
    pal.back.length === 2 &&
    finiteArray(pal.back) &&
    Number.isFinite(pal.hdr) &&
    pal.hdr > 0 &&
    pal.hdr <= 0.7;
  assert(valid, `FIRE_PALETTES.${key}: 5 stops + backing valid, hdr=${pal.hdr} <= 0.7`);
}
for (const sw of SUB_WEAPONS) {
  let ok = false;
  try {
    ok = Array.isArray(sw.glyphs) && sw.glyphs.length > 0 && sw.glyphs.every((ch) => Number.isInteger(gi(ch)));
  } catch {
    ok = false;
  }
  assert(ok, `SUB_WEAPONS.${sw.id}: particle glyphs (${sw.glyphs?.join(' ')}) in world atlas`);
}

out('\n== 5. House ASCII Look Audit Sheet (720p & phone presets vs Hero) ==');
const art720 = wyrmArtFont(720).cell;
const artPhone = wyrmArtFont(390).cell;
const hero720 = pixelArtCell(1);
const heroPhone = pixelArtCell(1);
const digitsSetOk = [...WYRM_SETS.dim, ...WYRM_SETS.mid, ...WYRM_SETS.bright, ...WYRM_STROKES].every((ch) => typeof ch === 'string' && ch.length === 1);
assert(
  digitsSetOk && art720[0] === 5 && art720[1] === 8 && artPhone[0] === 4 && artPhone[1] === 6 && hero720[0] > 0 && heroPhone[0] > 0,
  `house digit scales pinned (720p: art ${art720[0]}x${art720[1]}, hero ${hero720[0]}x${hero720[1]}; phone: art ${artPhone[0]}x${artPhone[1]}, hero ${heroPhone[0]}x${heroPhone[1]})`
);
out(`${'character'.padEnd(20)} ${'level'.padEnd(11)} ${'mode'.padEnd(20)} ${'cells(720|mob)'.padEnd(14)} ${'med/maxL'.padEnd(13)} ${'score'.padEnd(6)} notes`);
const mismatched = [];
for (const r of SHEET) {
  const fineDigits = digitsSetOk && r.badGlyph === 0;
  const darkBody = r.badBase === 0 && r.medLuma <= 0.24;
  const outlineOk = r.artMeshes > 0 ? (!r.expectBossHero || r.sharedHero === r.artMeshes) : r.badMat === 0;
  const noBlank = r.badGeo === 0 && r.badMat === 0 && r.meshes > 0;
  const score = [fineDigits, darkBody, outlineOk, noBlank].filter(Boolean).length;
  const cells = r.artMeshes > 0 ? `${hero720[0]}x${hero720[1]}|${heroPhone[0]}x${heroPhone[1]}` : `${art720[0]}x${art720[1]}|${artPhone[0]}x${artPhone[1]}`;
  const notes = [];
  if (!fineDigits) notes.push('digits');
  if (!darkBody) notes.push(`brightBody(med=${r.medLuma.toFixed(2)})`);
  if (!outlineOk) notes.push('outline');
  if (!noBlank) notes.push('blankCells');
  if (score < 4) mismatched.push(`${r.name}: ${notes.join(',')}`);
  out(`${r.name.padEnd(20)} ${r.levelId.padEnd(11)} ${r.printMode.padEnd(20)} ${cells.padEnd(14)} ${(r.medLuma.toFixed(2) + '/' + r.maxLuma.toFixed(2)).padEnd(13)} ${(score + '/4').padEnd(6)} ${notes.length ? notes.join(',') : 'PASS'}`);
}
assert(mismatched.length === 0, mismatched.length ? `House ASCII mismatches: ${mismatched.join('; ')}` : `all ${SHEET.length} characters & bosses score 4/4 at 720p & phone against STYLE.md`);

out(fails ? `\nBOSS STYLE AUDIT: ${fails} FAILED` : '\nBOSS STYLE AUDIT: ALL PASSED');
process.exit(fails ? 1 : 0);
