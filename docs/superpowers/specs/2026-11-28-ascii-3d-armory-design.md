# 3D ASCII Armory Showcase Design

**Date:** 2026-11-28
**Status:** Approved by user via reference comparison (`media_1795866509671_79df5cf6.jpg` vs `media_1795867130524_9859b7e3.jpg`)

## Goal
Transform the Armory's interactive 3D hero viewport from dim `4×4 px` micro-dots and dark wireframe outlines into a true, bold, sculpted **3D ASCII character showcase** matching the reference visual quality—while leaving 100% of in-game combat visuals, boss rendering, and seeded determinism untouched.

## Root Causes Diagnosed
1. **Micro-Dot Grid vs Monospace ASCII Atlas:** `Pipeline._updateHeroLetters()` clamps close-up hero rendering (`dist < 6m`, Armory `dist ≈ 3.1m`) to `4×4 px` `PIXEL_3X3` abstract dot cells (`createPixelArtAtlas`), preventing legible ASCII typography.
2. **Crushed Fill Radiance & Hairline Outlines:** `uHeroFill.y = 0.34`, `uHeroInk.w = 0.45`, edge-cell darkening (`uHeroPx.z = 0.5`), and dark albedo fills leave surfaces nearly pitch black with only 1px vector outlines visible.
3. **Curvature-Clamped Specular:** `materials.js` (`SG_HERO_ART`) gates specular highlights behind `smoothstep(2.0, 7.0, curv)`, suppressing highlights on flat/faceted lamellar plates, cuirass panels, splints, and blades.
4. **Dim At-Rest Blade & Micro-Dot Mystic Flame:** `Player._updateMaterials()` applies `TUNE.bladeLook` (`line: 0.32, fill: 0.6`), and `SwordMystic` draws `4×4` green micro-dots when active, mismatched against bold close-up ASCII characters and unresponsive to the selected Technique.

## Architecture

### 1. Armory Monospace ASCII Atlas & Ramp (`src/render/glyphs.js`)
- Export `ARMORY_RAMP` (`' .:-~\'=+*irsxcaeo235hAHSGM9#%&8B@'`) and `ARMORY_STROKES` (`'()/\\|-'`) using crisp ASCII characters from `CHAR_SOURCE`.
- Add `createArmoryAsciiAtlas(cellW, cellH)` drawing single-row monospace glyphs (`FONT_STACK`) at integer device-pixel cell dimensions (`~0.62` aspect ratio, e.g. `8×13` at 720p, `10×16` at 1080p) with `NearestFilter`, no mipmaps, and zero `Math.random`.
- Add `armoryAsciiCell(W, H)` computing `(cellW, cellH)` so the standing figure spans roughly 48–60 character rows regardless of desktop or mobile aspect ratio.

### 2. Dual-Mode Shader Uniforms (`src/render/shaderLib.js`, `src/render/materials.js`, `src/render/pipeline.js`)
- Add shared uniform `U.uArmoryStudio` (`0` in gameplay, `1` while `ArmoryPreview` is active).
- Add pass uniform `uArmoryAscii` (`0` in gameplay, `1` while `ArmoryPreview` is active), `uArmoryCount`, `uArmoryCols`, and atlas cache `pipeline._armoryArt` (`setArmoryMode(on)` + automatic sync in `setSize()` / `_updateHeroLetters()`).
- **Material Studio Lighting (`materials.js` `#ifdef SG_HERO_SELF`):**
  - Active ONLY when `uArmoryStudio > 0.5` on the player's own rig (`SG_HERO_SELF`).
  - Camera-anchored 3-point studio light: upper-left-front wrap diffuse key, subtle bounce fill on far shadows, crisp Fresnel rim separating dark cloaks/boots from `#000`, and unclamped Blinn-Phong specular (`uArtSpec`) across lamellar armor, metal trim, pauldrons, blades, and gems.
  - Glyph-area luminance compensation lifting midtone chroma (dyed cloths & all 12 metals) into clear saturated colors while letting deep shadows fall off cleanly to black.
- **ASCII Pass `armoryArtCell(px)` (`pipeline.js`):**
  - Anchored to the hero's projected screen center (`uSelfBox.xy`) on the `uSelfCell` (`cellW × cellH`) rectangular grid so orbiting/panning does not swim characters.
  - Multi-samples (`4×4`) `tScene` within each cell checking `isSelf(a)`:
    - Handles interior cells (rich color-preserving ramp lookup from `ARMORY_RAMP`) and silhouette/contour edges (`ARMORY_STROKES` `( ) / \ | -` selected from the local occupancy gradient) **without** 1px CAD wireframe borders.
    - Preserves per-pixel chroma variation (`mix(cellCol, pixelCol, 0.72)`) and lets peak specular highlights & glowing blade/technique elements push past `bloomThreshold` (`0.55`) cleanly.
    - Separates adjacent part IDs subtly through shadow/contrast rather than bright outline wireframes.

### 3. Armory Preview Controller, Player Blade & Technique Showcase (`src/ui/armoryPreview.js`, `src/entities/player/player.js`, `src/entities/player/swordMystic.js`, `src/main.js`)
- `ArmoryPreview.setActive(on)` toggles `pipeline.setArmoryMode(on)` and `U.uArmoryStudio.value = on ? 1 : 0` (restoring exact state on close or scene transition out of `'title'`, leaving `viewOverride`, `world`, and `dragon` restoration intact).
- Default `ArmoryPreview` camera `dist` adjusted gently (`2.85`) to showcase the full figure cleanly inside `.gm-arm-stage` with `#000` background.
- `Player._updateMaterials()`: in Armory preview (`game.armoryPreview?.active`), bypasses at-rest blade dimming (`TUNE.bladeLook`) on `uSelfPart*` parts 17–19 so blade geometry, core/edge contrast, metal trim, and gem shine clearly.
- `SwordMystic`: in Armory preview, binds `LetterBatch` cell/atlas to `pipeline.armoryArt` (`armoryCell`) and drives a subtle baseline blade aura colored by the equipped active Technique (`Paper Double` warm amber-orange foxfire `^ ~ *`, `Skybreak Cut` electric cyan `^ = /`, `Veiled Shell` lunar violet-silver `O * +`, `None` emerald flame), using only its private deterministic LCG.

## Constraints & Compatibility
- **Zero gameplay regression:** All gameplay frames run with `uArmoryAscii = 0` and `uArmoryStudio = 0`.
- **No per-frame allocations** in `ArmoryPreview.frame()`, `Pipeline`, `Player`, or `SwordMystic`.
- **`glyphcheck.mjs` & `changelogcheck.mjs`:** Strict compliance with `CHAR_SOURCE` and plain ASCII changelog.
