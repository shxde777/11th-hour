# 11th Hour — World Streaming & GPU Performance Report

Measured live against real GPU execution in headless Google Chrome (D3D11 ANGLE) following final woodland density (`13,545` scattered leafy boss-realm trees), grass-only Open World surface updates, and Open World Creator isolation fixes (`?level=openworld`, `autoq=0`, `fpscap=0`).

## 1. Streaming & Batching Architecture
- **Spatial Woodland Grid (`src/world/openWorld.js`):** Divided the `2400 × 1800 m` continent into an `8 × 6` grid (`48` `eco_0_0..eco_7_5` chunks of `300 × 300 m`, streaming radius `r = 205 m`) alongside `14` territory/wilds chunks (**`62` total chunks**). Only `7–9` chunks near the camera remain visible at once (`d <= chunk.r + 185`).
- **Structure & Material Batching:** Each woodland chunk merges all `paint()`-compatible trees (`treeMat` with `FLAG.STONE` trunks/canes and `FLAG.LEAF` swaying canopies) and `carve()` boulders (`stoneMat`) into single per-chunk draw calls with `markCaster()` shadow support.
- **Distance-Culled Animation & Lights (`archAnimated.js`, `openWorldDirector.js`):** Rotating clockwork, waterwheels, armillary spheres, boats, waystone halos, and chest lids pause beyond `235 m`; `107` lanterns/braziers/waystones share `LightPool` (`low: true`).
- **On-Demand Boss Arenas (`openWorldArenas.js`):** `OpenWorldArenaStreamer` mounts up to `3` resident canonical Keeper Boss Rush domains (`createForest`, `createCourtyard`, `createWindlessGrove`, etc.) within `<= 215 m`.

## 2. Measured Live Chrome GPU Telemetry
*(Measured via CDP WebSocket pass-aggregated `renderer.info.render` counters and 60-frame `window.__tick` timing in headless Chrome on `ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)`):*

| Test View (`?level=openworld`) | Resolution | Mean Frame Time (Tick + Render) | p99 Frame Time | Est. FPS (`1000/mean`) | Draw Calls (All Passes) | Triangles (All Passes) | Visible Chunks | JS Heap (`MB`) | Console / Page Errors |
|---|---|---|---|---|---|---|---|---|---|
| **Open World Woodland & Meadows** | `1920×1080` | `4.962 ms` | `9.2 ms` | `201.5` | `166` | `1,818,535` | `9 / 62` | `2725.1 MB` | `0` |
| **Open World Woodland & Meadows** | `1280×720` | `5.762 ms` | `9.0 ms` | `173.6` | `167` | `1,833,391` | `7 / 62` | `2967.2 MB` | `0` |

## 3. Automated Cost & Physics Budgets (Post-Final-Edit)
- **`node tests/run.mjs . --serial --only "changedcheck,glyphcheck,servecheck,changelogcheck,cost,standard,world,world budget"` — ALL 8 PASSED:**
  - `world`: `157.0 s`
  - `world budget`: `11.9 s` (`destructibles.update`: `avg 0.017 ms`, `p99.9 0.72 ms`, `worst 1.09 ms`, vs `< 0.5 / < 1.5 / < 8 ms` budget; `309 bytes/frame` loop delta)
  - `cost`: `20.2 s` (`COST OK` across all 11 Boss Rush levels & `@phone` presets)
  - `standard`: `1.2 s`, `glyphcheck`: `0.4 s` (`bad=0`), `changedcheck`: `0.3 s`, `changelogcheck`: `0.1 s`, `servecheck`: `2.7 s`
- **`node tests/integration/records.mjs . all`:** **ALL PASSED** (`0` console errors/warnings).
- **`npm run build`:** `dist/index.html` (`7366 KB`), `dist/assets` (`26.0 MB`).
