# Implementation Plan — Unified Save System & Settings Menu

**Spec:** `docs/superpowers/specs/2026-11-28-save-and-settings-design.md`
**Methodology:** Strict Red → Green TDD per task; all existing suites (`glyphcheck`, `changelogcheck`, `records`, `integ`, `npm run build`) must stay green.

---

### Task 1: `SaveStore` (`src/game/save.js`) + Unit Tests (`tests/integration/records.mjs`)
1. **RED:** Add `SCENARIOS.save` to `tests/integration/records.mjs` covering:
   - Default settings schema (`quality`, `autoQuality`, `fpsCap`, `muted`, `musicVol`, `sfxVol`, `shakeScale`, `showFps`)
   - Persisting & reloading settings, clamping out-of-range numbers, migrating legacy unversioned objects, and surviving throwing/corrupt storage
   - `exportSave()` versioned envelope (`format: '11th-hour.save'`, `v: 1`) capturing records, unlocks, cosmetics, bindings, touch pad, changelog seen, telemetry, and settings
   - `importSave()` validation & restoration (rejecting corrupt/foreign JSON cleanly without mutating storage, restoring valid JSON and re-hydrating stores)
   - `clearAll('settings')` vs `clearAll('all')`
2. Run `node tests/integration/records.mjs . save` → confirm expected failure (`save.js` missing).
3. **GREEN:** Implement `src/game/save.js` cleanly with documented storage keys and migration helpers.
4. Run `node tests/integration/records.mjs . all` → confirm pass.

---

### Task 2: Audio Volume, Camera Shake Scale, Boot Hydration & Flow Persistence
1. **RED:** Add `SCENARIOS.settingsRuntime` to `tests/integration/records.mjs` testing:
   - `AudioEngine.setMusicVolume()` & `setSfxVolume()` clamping `0..1`, live gain updates (even when paused/ducked), and preservation of mute state
   - `CameraRig.setShakeScale()` scaling `addTrauma()` (`0`, `0.5`, `1.0`)
   - `GameFlow.cycleQuality()`, `toggleFpsCap()`, `toggleMute()` persisting changes via `game.save`
2. Run `node tests/integration/records.mjs . settingsRuntime` → confirm failure.
3. **GREEN:**
   - Update `src/audio/audio.js` (`musicVol`, `sfxVol`, `setMusicVolume`, `setSfxVolume`, `_applyVolumes`, duck multipliers).
   - Update `src/core/cameraRig.js` (`shakeScale`, `setShakeScale`, `addTrauma`).
   - Update `src/game/flow.js` (`cycleQuality`, `toggleFpsCap`, `toggleMute`, `setMusicVolume`, `setSfxVolume`, `setShakeScale`, `toggleShowFps` persisting through `game.save` + emitting zero uncatalogued events).
   - Update `src/main.js` (instantiate `SaveStore`, load saved settings at boot respecting `?autoq=` / `?fpscap=`, wire `applySettings()`, apply initial audio/shake values, expose `game.save` and `game.applySavedState()`).
   - Update `src/ui/touch.js` (`qualityPicked` guard so an explicit user quality choice persists across touch reloads while fresh defaults behave identically).
4. Run `node tests/integration/records.mjs . all` → confirm pass.

---

### Task 3: `SettingsPanel` UI + Title/Pause/Gamepad Integration
1. **RED:** Add `SCENARIOS.settingsUi` to `tests/integration/records.mjs` testing:
   - `PauseMenu` includes `btnSettings` AFTER `btnControls` and BEFORE `btnQuit`, keeping `buttons[0]` = `RESUME`, `buttons[1]` = `btnQuality`, and `buttons.at(-1)` = `btnQuit`
   - `SettingsPanel` open/close, stepping Music Vol / SFX Vol / Sound / Quality / 60 FPS Cap / Screen Shake / Show FPS, Export JSON text, Import valid + invalid JSON feedback, two-step Reset confirmation, Escape key handling, and `TitleScreen.holdsStart()` while open on both classic title and `?menu=a|b|c`
2. Run `node tests/integration/records.mjs . settingsUi` → confirm failure.
3. **GREEN:**
   - Create `src/ui/settingsPanel.js` (`class SettingsPanel`).
   - Add clean styles for `.ab-settings*` and classic title top utility row layout in `src/ui/hudStyle.js`.
   - Mount `this.settingsUi = new SettingsPanel(game, this.root)` in `src/ui/hud.js`, pass into `TitleScreen` & `PauseMenu`, close on unpause (`showPause(false)`), and update `src/ui/screens.js` & `src/ui/titleMenu.js` (`SETTINGS` entry, `holdsStart()`, corner button).
   - Update `src/ui/gamepad.js` so when `g.hud?.settingsUi?.on` (on either Title or Pause), D-pad Up/Down navigates rows, Left/Right adjusts stepped values (`MUSIC VOLUME`, `SFX VOLUME`, `SCREEN SHAKE`), `A` activates, and `B / Menu` closes only the Settings panel.
4. Run `node tests/integration/records.mjs . all` and `node tests/integration/integ.mjs . asciihud,pad,remap,touch` → confirm pass.

---

### Task 4: Docs Sync, Full Suite Verification & Delivery
1. Update `docs/ARCHITECTURE.md` (Saves & settings contract, Title/Pause/Audio/CameraRig updates), `docs/ROADMAP.md` (mark M2 Save/Settings + S3/S6 items completed accurately), `README.md`, `CHANGELOG.md` (`[Unreleased]`), `src/ui/changelog.js` (matching plain-text entries), and `docs/DEVLOG.md`.
2. Run all checks after the final edit:
   - `node tests/glyphcheck.mjs .`
   - `node tests/changelogcheck.mjs .`
   - `node tests/integration/records.mjs .`
   - `node tests/integration/integ.mjs . asciihud,streakhud,touch,pad,remap,win,die,tech`
   - `npm run build`
3. Commit cleanly and push to `origin/main` (keeping `http://localhost:5173` server running).
