# Armory, GitHub Pages, and Build Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or TDD directly in-session. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a progression-gated Outfit & Sword Armory on the Title Screen, auto-deploy playable builds via GitHub Pages, and fix the duplicate `reach` key warning in `wokenOne/tuning.js`.

**Architecture:** Isolate unlock evaluation and `localStorage` persistence in `src/game/cosmetics.js`, wire it into `src/main.js` and `Player` ahead of HUD creation, and mount an optional `ARMORY` drawer inside `TitleMenu` that calls `pickHeroLook` / `pickSword` live out of combat.

**Tech Stack:** ES modules, Three.js 0.180, DOM/CSS HUD, Node headless integration tests, GitHub Actions Pages.

---

### Task 1: Remove duplicate `reach` key in `wokenOne/tuning.js`
- **Files:** `src/entities/enemies/wokenOne/tuning.js:36-52`
- [ ] Verify existing `woke.mjs` tests and remove the shadowed `reach: { fist: 1.7, ... }` property at line 37 (keeping `reach: 1.16`).
- [ ] Run `npm run build` and verify zero duplicate-key warnings.

### Task 2: `Cosmetics` unlock & persistence store (`src/game/cosmetics.js`)
- **Files:** Create `src/game/cosmetics.js`; Test in `tests/integration/records.mjs`
- [ ] Write failing `cosmetics` test scenario in `tests/integration/records.mjs` covering defaults, boss/grade/rush unlocks, `localStorage` persistence, corrupt storage fallback, locked-item rejection, and URL override precedence.
- [ ] Run `node tests/integration/records.mjs . cosmetics` to verify failure (RED).
- [ ] Implement `src/game/cosmetics.js` (`OUTFIT_CATALOG`, `SWORD_CATALOG`, `COSMETICS_KEY`, `Cosmetics`).
- [ ] Run `node tests/integration/records.mjs . cosmetics` to verify pass (GREEN).

### Task 3: Armory drawer UI, `Player` weapon init, `main.js` & `gamepad.js` wiring
- **Files:** `src/entities/player/player.js`, `src/main.js`, `src/ui/hud.js`, `src/ui/screens.js`, `src/ui/titleMenu.js`, `src/ui/titleMenuStyle.js`, `src/ui/gamepad.js`; Test in `tests/integration/records.mjs`
- [ ] Write failing `armory` test scenario in `tests/integration/records.mjs` testing `ARMORY` button, locked hint rendering, live outfit/sword callback updates, `holdsStart()`, `Esc` close, and `Eligibility`.
- [ ] Run `node tests/integration/records.mjs . armory` to verify failure (RED).
- [ ] Implement Armory drawer in `TitleMenu`, CSS in `titleMenuStyle.js`, `holdsStart()` / `gear` forwarding in `TitleScreen` and `Hud`, `swordLook` init in `Player` and `main.js`, and controller modal dismissal in `gamepad.js`.
- [ ] Run `node tests/integration/records.mjs .` to verify all scenarios pass (GREEN).

### Task 4: GitHub Pages workflow & documentation sync
- **Files:** Create `.github/workflows/pages.yml`; Modify `README.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md`, `src/ui/changelog.js`, `docs/DEVLOG.md`
- [ ] Create `.github/workflows/pages.yml` building `dist/` and deploying via GitHub Pages.
- [ ] Update docs and changelog files while satisfying `tests/changelogcheck.mjs` and `tests/glyphcheck.mjs`.

### Task 5: Full verification & commit
- [ ] Run `node tests/glyphcheck.mjs .`, `node tests/changelogcheck.mjs .`, `node tests/integration/records.mjs .`, `node tests/integration/integ.mjs . asciihud,streakhud,touch,pad,remap,herolook`, `node tests/integration/woke.mjs . line`, and `npm run build`.
- [ ] Commit cleanly on `main`.
