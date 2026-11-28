# 3D ASCII Armory Showcase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render the Armory's interactive 3D character viewport in bold, sculpted, high-contrast 3D monospace ASCII characters matching `media_1795867130524_9859b7e3.jpg`, while keeping all gameplay rendering and combat determinism untouched.

**Tech Stack:** Three.js 0.180 (WebGL2), GLSL post-pass & custom materials, plain ES modules, Playwright/headless Node tests.

---

### Task 1: Headless Verification Tests for Armory ASCII State & Uniform Restoration (TDD - RED)
**Files:**
- Modify: `tests/integration/records.mjs` (`SCENARIOS.armory`)

- [ ] **Step 1:** Extend `SCENARIOS.armory` in `tests/integration/records.mjs` to assert:
  - `ArmoryPreview.setActive(true)` invokes `pipeline.setArmoryMode(true)` and sets `U.uArmoryStudio.value === 1`.
  - `ArmoryPreview.setActive(false)` invokes `pipeline.setArmoryMode(false)` and restores `U.uArmoryStudio.value === 0`.
  - `armoryAsciiCell(W, H)` returns crisp rectangular monospace cell dimensions (`cellH >= 9`, `cellW < cellH`, desktop and phone sizes) and `createArmoryAsciiAtlas` / `ARMORY_RAMP` metadata validate cleanly.
- [ ] **Step 2:** Run `node tests/integration/records.mjs . armory` to confirm test fails before implementation (RED).

### Task 2: Armory Monospace ASCII Atlas & Shared Uniforms
**Files:**
- Modify: `src/render/glyphs.js`
- Modify: `src/render/shaderLib.js`

- [ ] **Step 1:** Add `ARMORY_RAMP`, `ARMORY_STROKES`, `ARMORY_ATLAS_CHARS`, `armoryAsciiCell(W, H)`, and `createArmoryAsciiAtlas(cellW, cellH)` in `src/render/glyphs.js`.
- [ ] **Step 2:** Add `uArmoryStudio: { value: 0 }` in `src/render/shaderLib.js` (`createSharedUniforms`).

### Task 3: Studio 3D Hero Lighting & Armory ASCII Post-Pass
**Files:**
- Modify: `src/render/materials.js`
- Modify: `src/render/pipeline.js`

- [ ] **Step 1:** Add `'uArmoryStudio'` to `HERO_ART_SHARED` and add `#ifdef SG_HERO_SELF` studio lighting/specular/chroma-compensation branch gated on `uArmoryStudio > 0.5` in `src/render/materials.js` (leaving gameplay branch completely untouched when `0`).
- [ ] **Step 2:** Add `uArmoryAscii`, `uArmoryCount`, `uArmoryCols`, cached `_armoryArt` atlases, `armoryArt` / `armoryCell`, `setArmoryMode(on)`, and the `armoryArtCell(px)` GLSL pass in `src/render/pipeline.js`. Sync `_armoryArt` cleanly in `setSize()` and `_updateHeroLetters()`.

### Task 4: Wire `ArmoryPreview`, Blade Showcase & `SwordMystic` Technique Flame
**Files:**
- Modify: `src/ui/armoryPreview.js`
- Modify: `src/ui/titleMenuStyle.js`
- Modify: `src/entities/player/player.js`
- Modify: `src/entities/player/swordMystic.js`

- [ ] **Step 1:** Update `ArmoryPreview` (`src/ui/armoryPreview.js`) to toggle `pipeline.setArmoryMode(on)` and `U.uArmoryStudio.value` safely on `setActive()`, adjust default framing slightly for full-body + blade inspection (`dist: 2.85`), and keep zero per-frame allocations or `Math.random`.
- [ ] **Step 2:** Clean up `.gm-arm-modal` stage backdrop styling in `src/ui/titleMenuStyle.js` for crisp `#000` ASCII contrast.
- [ ] **Step 3:** Keep blade/trim/gem crisp & illuminated in `Player._updateMaterials()` while `game.armoryPreview?.active` is true, and update `SwordMystic` (`src/entities/player/swordMystic.js`) to align with `pipeline.armoryArt` & technique colors during Armory showcase.

### Task 5: Headless Suite, Live Browser Screenshot Verification, Docs Sync & Push
**Files:**
- Modify: `docs/ARCHITECTURE.md`, `CHANGELOG.md`, `src/ui/changelog.js`, `docs/DEVLOG.md`

- [ ] **Step 1:** Run `node tests/integration/records.mjs . all`, `node tests/glyphcheck.mjs .`, `node tests/changelogcheck.mjs .`, `node tests/integration/integ.mjs . herolook,asciihud,streakhud,touch,pad,remap,win,die,tech`, and `node tests/integration/autoq.mjs . all`.
- [ ] **Step 2:** Launch fresh `browser` subagent against `http://localhost:5173`, open Armory, capture screenshots across `As Forged`, `Dragonscale`, `Gold`, `Moonlit Robe`, `Moon Warden`, and active Techniques (`Paper Double`, `Skybreak Cut`), inspect screenshots with `read_file`, and refine lighting/cell scale if needed until visually faithful to `media_1795867130524_9859b7e3.jpg`.
- [ ] **Step 3:** Update `docs/ARCHITECTURE.md`, `CHANGELOG.md`, `src/ui/changelog.js`, and `docs/DEVLOG.md`, re-run checks + `npm run build`, commit cleanly on `main`, and push to `origin main`.
