#!/usr/bin/env node
/**
 * Per-Boss Audit & Strip Verification Helper (`scripts/export-boss-strips.mjs`, Roadmap P1).
 * Summarizes every Keeper realm, boss move pool count, look switches, and optional strip capture targets
 * for visual/animation QA reviews (`node scripts/export-boss-strips.mjs`).
 */
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const { LEVELS } = await import('../src/levels/index.js');
const { ORIGINAL_REALM_TITLES } = await import('../src/core/originality.js');

const rows = LEVELS.map((L, idx) => ({
  order: idx + 1,
  id: L.id,
  name: L.name,
  originalTitle: ORIGINAL_REALM_TITLES[L.id]?.name ?? L.name,
  boss: L.boss,
  originalBoss: ORIGINAL_REALM_TITLES[L.id]?.boss ?? L.boss,
  hasEnvSet: typeof L.buildSet === 'function',
  hasBossFactory: typeof L.createBoss === 'function',
  recommendedStripUrl: `/?level=${L.id}&lab=1`,
}));

const outDir = path.join(root, 'output', 'boss-strips');
fs.mkdirSync(outDir, { recursive: true });
const manifestPath = path.join(outDir, 'boss-strip-manifest.json');
fs.writeFileSync(manifestPath, JSON.stringify({ generatedAt: new Date().toISOString(), count: rows.length, bosses: rows }, null, 2));

console.log(`Exported ${rows.length} boss QA strip manifests -> ${path.relative(root, manifestPath)}`);
for (const r of rows) {
  console.log(`  [${String(r.order).padStart(2, '0')}] ${r.id.padEnd(12)} | ${r.name.padEnd(26)} | ${r.boss}`);
}
