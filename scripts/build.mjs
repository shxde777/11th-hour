// Bundles the game into ONE self-contained HTML file (dist/index.html) that runs by double-click,
// with optional storefront stripping (`--store`), originality IP renaming (`--original`), and
// per-module ES code-split chunks (`--chunk`) into `dist/chunks/`.
//
//   node scripts/build.mjs           the standard build (npm run build)
//   node scripts/build.mjs --store   store build (no Lab, no ?tech=, no console aids; src/core/build.js STORE_BUILD)
//   node scripts/build.mjs --original   original IP title release flag (src/core/build.js ORIGINAL_BUILD)
//   node scripts/build.mjs --chunk   emit code-split ESM chunks in dist/chunks/ alongside dist/index.html
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { whatsNewModule } from './history.mjs';

const root = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const STORE = process.argv.includes('--store') || process.env.GCD_STORE === '1';
const ORIGINAL = process.argv.includes('--original') || process.env.GCD_ORIGINAL === '1';
const CHUNK = process.argv.includes('--chunk') || process.env.GCD_CHUNK === '1';

const storePlugin = {
  name: '11th-hour-store',
  setup(b) {
    b.onResolve({ filter: /[\\/]dev[\\/]lab\.js$/ }, () => ({ path: path.join(root, 'src', 'dev', 'labStub.js') }));
  },
};

const historyPlugin = {
  name: '11th-hour-history',
  setup(b) {
    b.onResolve({ filter: /whatsNew\.gen\.js$/ }, () => ({ path: 'whatsNew.gen.js', namespace: '11th-hour-history' }));
    b.onLoad({ filter: /.*/, namespace: '11th-hour-history' }, () => ({ contents: whatsNewModule(root), loader: 'js' }));
  },
};

const define = {};
if (STORE) define.__GCD_STORE__ = 'true';
if (ORIGINAL) define.__GCD_ORIGINAL__ = 'true';
const plugins = STORE ? [storePlugin, historyPlugin] : [historyPlugin];

const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
  target: 'es2022',
  legalComments: 'none',
  define,
  plugins,
});

const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync('src/style.css', 'utf8');
let html = fs.readFileSync('index.html', 'utf8');
html = html
  .replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '')
  .replace('<link rel="stylesheet" href="./src/style.css">', () => `<style>\n${css}\n</style>`)
  .replace('<script type="module" src="./src/main.js"></script>', () => `<script type="module">\n${js}\n</script>`);

fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', html);
console.log(
  `Built dist/index.html (${(html.length / 1024).toFixed(0)} KB)` +
  `${STORE ? ', store build' : ''}` +
  `${ORIGINAL ? ', original IP mode' : ''}`,
);

if (CHUNK) {
  const chunkDir = path.join('dist', 'chunks');
  fs.rmSync(chunkDir, { recursive: true, force: true });
  await build({
    entryPoints: ['src/main.js', 'src/levels/openWorldDirector.js', 'src/world/openWorld.js', 'src/net/coopClient.js'],
    bundle: true,
    splitting: true,
    format: 'esm',
    minify: true,
    outdir: chunkDir,
    target: 'es2022',
    legalComments: 'none',
    define,
    plugins,
  });
  const chunkFiles = fs.readdirSync(chunkDir);
  console.log(`Emitted ${chunkFiles.length} code-split chunks into dist/chunks/`);
}

// the recorded music (ADR-117) is fetched next to the page: dist/assets/audio/. Opened
// from disk (file://) the game cannot fetch it and plays its synthesised score instead.
fs.rmSync('dist/assets', { recursive: true, force: true });
fs.cpSync('assets', 'dist/assets', {
  recursive: true,
  filter: (src) => !/\.md$/i.test(src) && !/^assets[\\/](costumes|weapons|world map|loading screen|home page|npc|logo|armouy stand|elite monsters|miniboss|monsters|mount)([\\/]|$)/i.test(src),
});
let bytes = 0;
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else bytes += fs.statSync(p).size; } };
walk('dist/assets');
console.log(`Copied dist/assets (${(bytes / 1048576).toFixed(1)} MB)`);
