# Craft-Style Armory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the Title Screen Armory into an interactive Craft-style equipment & appearance modal with mix-and-match 8-slot gear, 12 armor metal coatings, and a live turn/zoom/pan 3D hero preview.

**Architecture:** Pure metal tint definitions live in `src/entities/player/gear/metals.js`. `Cosmetics` (`src/game/cosmetics.js`) manages per-slot overrides, metal selection, and progression/free-mode rules. `Player` (`src/entities/player/player.js`) resets armor material defaults and layers look + metal tints without per-frame allocations. `ArmoryPreview` (`src/ui/armoryPreview.js`) drives `game.viewOverride` centered inside the transparent 3D viewport of `TitleMenu` (`src/ui/titleMenu.js`, `src/ui/titleMenuStyle.js`).

**Tech Stack:** Three.js 0.180 (WebGL2), plain ES modules, custom CSS (`titleMenuStyle.js`), headless Node tests (`tests/integration/records.mjs`, `tests/integration/integ.mjs`, `tests/glyphcheck.mjs`, `tests/changelogcheck.mjs`).

## Global Constraints
- Strictly cosmetic (`Eligibility` unaffected; combat damage/frames/hitboxes untouched).
- Zero per-frame allocations in `ArmoryPreview.frame()` and `Player._updateMaterials()`.
- Every string in `src/entities` / `src/game` checked by `glyphcheck.mjs` uses only `CHAR_SOURCE` glyphs.
- Plain ASCII text notes in `src/ui/changelog.js` (matching `[Unreleased]` in `CHANGELOG.md` for `changelogcheck.mjs`).
- Keep `HERO_LOOKS`, `DEFAULT_LOADOUT`, and `Player.setLook` contracts intact for `tests/integration/integ.mjs` (`herolook`).

---

### Task 1: Add Armor Metals Catalog and Extend Cosmetics with Slots & Metals (TDD)

**Files:**
- Create: `src/entities/player/gear/metals.js`
- Modify: `src/game/cosmetics.js`
- Test: `tests/integration/records.mjs` (`SCENARIOS.cosmetics`)

- [ ] **Step 1: Write failing tests in `tests/integration/records.mjs` for per-slot mixing, metal coatings, free preview vs progression unlocks, persistence, URL override, and eligibility**
- [ ] **Step 2: Run `node tests/integration/records.mjs . cosmetics` to verify failure (RED)**
- [ ] **Step 3: Create `src/entities/player/gear/metals.js` (`ARMOR_METALS`, `METAL_IDS`, `DEFAULT_METAL`, `ARMOR_PARTS`, `getMetal`)**
- [ ] **Step 4: Update `src/game/cosmetics.js` with `CRAFT_TABS`, per-slot catalog & unlock checks, `selectSlot`, `selectMetal`, `activeLoadout`, `activeMetal`, `reset`, and `snapshot`**
- [ ] **Step 5: Run `node tests/integration/records.mjs . cosmetics` and `node tests/glyphcheck.mjs .` to verify PASS (GREEN)**

### Task 2: Wire Hero Metal Tinting (`Player`) and Live 3D Orbit Preview (`ArmoryPreview`, `main.js`, `hud.js`)

**Files:**
- Modify: `src/entities/player/player.js`
- Create: `src/ui/armoryPreview.js`
- Modify: `src/main.js`
- Modify: `src/ui/hud.js`
- Test: `tests/integration/integ.mjs . herolook`

- [ ] **Step 1: Update `Player` (`src/entities/player/player.js`) with `this.metal`, `_applyTint()`, `setMetal(id)`, and `cosmetics.activeLoadout()` initialization**
- [ ] **Step 2: Create `src/ui/armoryPreview.js` implementing `ArmoryPreview` (`attach`, `setActive`, `setPreset`, `pinAim`, `frame`) with stage bounding-rect centering and pointer/wheel orbit/zoom/pan**
- [ ] **Step 3: Wire `armoryPreview`, `pickGearSlot`, `pickMetal`, `resetCosmetics`, and `pickHeroLook` (`fromArmory`) in `src/main.js` and `src/ui/hud.js` (also restoring preview off on leaving `'title'`)**
- [ ] **Step 4: Run `node tests/integration/integ.mjs . herolook` to verify PASS and zero regression on existing hero look contracts**

### Task 3: Upgrade TitleMenu Craft-Style Armory Modal, Styling & Headless UI Tests (TDD)

**Files:**
- Modify: `src/ui/titleMenu.js`
- Modify: `src/ui/titleMenuStyle.js`
- Modify: `tests/integration/records.mjs` (`SCENARIOS.armory`)

- [ ] **Step 1: Update `SCENARIOS.armory` in `tests/integration/records.mjs` to test Craft tabs (`look`, `weapon`, `chest`, etc.), metal bar (`gold`), slot item picking, summary jump, `reset`, and modal open/close hooks (`preview.setActive`)**
- [ ] **Step 2: Run `node tests/integration/records.mjs . armory` to verify RED**
- [ ] **Step 3: Upgrade `TitleMenu._buildArmory`, `refreshGear`, `armory`, and `.gm-arm-modal` styles in `src/ui/titleMenu.js` and `src/ui/titleMenuStyle.js`**
- [ ] **Step 4: Run `node tests/integration/records.mjs .` to verify PASS (GREEN)**

### Task 4: Documentation Sync, Full Verification Suite, Build, Commit & Push

**Files:**
- Modify: `docs/ARCHITECTURE.md`
- Modify: `README.md`
- Modify: `CHANGELOG.md`
- Modify: `src/ui/changelog.js`
- Modify: `docs/DEVLOG.md`

- [ ] **Step 1: Update `docs/ARCHITECTURE.md`, `README.md`, `CHANGELOG.md`, `src/ui/changelog.js`, and `docs/DEVLOG.md`**
- [ ] **Step 2: Run full verification chain (`glyphcheck.mjs`, `changelogcheck.mjs`, `records.mjs`, `integ.mjs . asciihud,streakhud,touch,pad,remap,herolook`, `npm run build`)**
- [ ] **Step 3: Commit on `main` and push to `origin main`, verifying `task-270` dev server remains running**
