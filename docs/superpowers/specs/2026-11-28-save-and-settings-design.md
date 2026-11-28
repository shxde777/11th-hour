# Design Spec — Unified Versioned Save System & Settings Menu

**Roadmap Target:** `docs/ROADMAP.md`
- **M2 — The boss rush's foundations:** Save / load (`localStorage`), settings menu (`keybinds, volume, quality`)
- **S3 — Saves and settings that survive a wrapper:** One save module in front of `localStorage`; versioned save format with migration; complete Settings menu
- **S6 — Accessibility:** Screen shake strength (`FULL` / `REDUCED` / `OFF`)

---

## 1. Architecture & Contracts

### 1.1 `src/game/save.js` — `SaveStore` & Versioned Save Envelope (`v: 1`)
A single save facade in front of browser storage (`gcd.*` keys), keeping every existing individual store (`Records`, `Unlocks`, `Cosmetics`, `Bindings`, `TouchControls`, `ChangelogPanel`, `MoveLog`) intact and injectable for unit tests while providing:
1. **Settings store (`gcd.settings.v1`)**:
   - Schema:
     ```js
     {
       v: 1,
       quality: 2,        // 0..2 (CONFIG.quality index)
       qualityPicked: false, // true when player explicitly saved quality/autoQuality
       autoQuality: true, // boolean
       fpsCap: null,      // null (auto touch) | boolean
       muted: false,      // boolean
       musicVol: 1,       // 0..1 clamped finite
       sfxVol: 1,         // 0..1 clamped finite
       shakeScale: 1,     // 0 | 0.5 | 1 (OFF | REDUCED | FULL)
       showFps: false,    // boolean
     }
     ```
   - `loadSettings()` safely parses JSON from storage, migrates legacy/partial objects (`v: 0` or omitted `v`), clamps numeric fields (`musicVol`, `sfxVol`, `quality`, `shakeScale`), and returns a clean frozen-safe plain copy filled with defaults (`CONFIG.defaultQuality`, `!!CONFIG.autoQuality.on`, `null`, `false`, `1`, `1`, `1`, `false`). Corrupt JSON or throwing storage (private mode / quota full) never throws.
   - `saveSettings(patch)` merges the validated patch into current settings, marks `qualityPicked: true` whenever `quality` or `autoQuality` is explicitly changed by user action, writes `{ v: 1, ... }`, and returns `{ ok, settings }`.
   - `resetSettings()` removes `gcd.settings.v1` and returns fresh defaults.
2. **Unified Versioned Backup (`exportSave()` / `importSave(raw)` / `clearAll(scope)`)**:
   - Canonical key registry (`SAVE_KEYS`):
     - `settings`: `'gcd.settings.v1'`
     - `records`: `'gcd.records.v1'`
     - `unlocks`: `'gcd.unlocks.v1'`
     - `cosmetics`: `'gcd.cosmetics.v1'`
     - `bindings`: `'gcd.bindings.v2'`
     - `touch`: `'gcd.touchPad'`
     - `whatsNew`: `'gcd.whatsnew.seen'`
     - `telemetry`: `'gcd.telemetry.v1'`
   - `exportSave()` builds `{ format: '11th-hour.save', v: 1, savedAt, data: { ... } }` parsing each JSON key present in storage (plus raw fallback if needed) without throwing on missing or broken keys.
   - `importSave(rawOrObj)` accepts JSON string or plain object, validates `format === '11th-hour.save'` (or raw section map during migration `v <= 1`), validates/sanitizes settings & section payloads, writes valid sections into storage, removes keys intentionally cleared if requested, and returns `{ ok: true, v: 1, sections: [...] }` (or `{ ok: false, reason }` on invalid/corrupt input, leaving storage untouched).
   - `clearAll(scope = 'all')`: `'settings'` resets settings only; `'all'` clears all game progression + preference keys cleanly (`records`, `unlocks`, `cosmetics`, `bindings`, `touch`, `whatsNew`, `telemetry`, `settings`), plus resets live runtime stores (`records`, `unlocks`, `cosmetics`, `bindings`, `touch`, `audio`, `cameraRig`, `settings`) via a `game.reloadSave()` / callback seam.

---

## 2. Audio Volume & Camera Shake Scaling

### 2.1 `src/audio/audio.js` — Independent `musicVol` & `sfxVol`
- Add `this.musicVol = 1` and `this.sfxVol = 1` (`0..1`), plus `setMusicVolume(v)` and `setSfxVolume(v)` on `AudioEngine`.
- Preserve `this.muted` and master `this.volume = 0.8` untouched.
- `_musicLevel(mult = 1)` computes `BUS.music * this.musicVol * mult`. Every dynamic duck (`_duck`, `_stillDuck`, `_fallDuck`, `_build`) multiplies by `this.musicVol` and remembers the current attenuation multiplier so live volume adjustments update immediately even while paused (`_ducked`).
- `setSfxVolume(v)` scales `sfxBus` (`BUS.sfx * sfxVol`), `ambientBus` (`BUS.ambient * sfxVol`), `cueBus` (`BUS.cue * sfxVol`), `reverbOut` (`BUS.reverb * sfxVol`), and `uiBus` (`BUS.ui * sfxVol`). Works cleanly both headless (`ctx == null`) and live (`ctx != null`).

### 2.2 `src/core/cameraRig.js` — `shakeScale` (`0 | 0.5 | 1`)
- Add `this.shakeScale = 1` and `setShakeScale(scale)` (clamped finite to `0..1`, default `1`).
- Scale trauma inside `addTrauma(amount)` by `this.shakeScale` so combat/boss hit feedback automatically scales across `FULL (100%)`, `REDUCED (50%)`, and `OFF (0%)` with zero per-caller changes and zero RNG changes.

---

## 3. Boot, Flow & Settings Menu (`SettingsPanel`)

### 3.1 Boot & Persistence (`src/main.js`, `src/game/flow.js`, `src/ui/touch.js`)
- Construct `const save = new SaveStore(ls)` early in `main.js` and expose `game.save = save`.
- Load `savedSettings = save.loadSettings()` at boot; explicit URL flags (`?autoq=`, `?fpscap=`) override for that page load without overwriting saved browser settings.
- Apply loaded `muted`, `musicVol`, `sfxVol` onto `game.audio` and `shakeScale` onto `game.cameraRig`.
- Update `TouchControls.setActive(true)`: if the player already explicitly picked a quality preset (`save.loadSettings().qualityPicked` or non-default `quality`), keep the player's saved choice rather than resetting to `defaultQualityTouch` — while leaving fresh-storage touch activation (`defaultQuality` → `defaultQualityTouch`) identical for headless tests.
- Persist settings through `save.saveSettings(...)` whenever `GameFlow.cycleQuality()`, `GameFlow.toggleFpsCap()`, `GameFlow.toggleMute()`, or any `SettingsPanel` control changes them. Expose `game.applySavedState()` / `applySettings()` so importing or resetting a save immediately updates live `audio`, `cameraRig`, `settings`, `applyQuality()`, `records`, `unlocks`, `cosmetics`, `bindings`, and `TitleScreen` / `PauseMenu` displays.

### 3.2 `src/ui/settingsPanel.js` — `SettingsPanel`
Sibling to `RemapPanel` (`src/ui/remap.js`) and `ChangelogPanel` (`src/ui/changelogPanel.js`), styled identically with `.ab-remap` / `.ab-panel` ember/gold ASCII UI accents and supporting mouse, keyboard (`Esc` closes cleanly without unpausing or starting the title), touch scrolling, and gamepad navigation (`D-pad / Left Stick` + `A` activate/step + `B / Menu` close):
- Opened from:
  - **Pause Menu** (`src/ui/screens.js` `PauseMenu`): `SETTINGS & SAVE` button placed AFTER `btnControls` and BEFORE `btnQuit`, preserving `buttons[0] === resume`, `buttons[1] === btnQuality`, and `buttons.at(-1) === btnQuit`.
  - **Title Screen** (`src/ui/screens.js` `TitleScreen` & `src/ui/titleMenu.js` `TitleMenu`): `SETTINGS` button placed in the top-right utility row (`TitleScreen`) / corner utilities (`TitleMenu`) when `settingsUi` is provided (`Hud` passes `this.settingsUi`). `TitleScreen.holdsStart()` returns `true` while `settingsUi.on`, preventing key/click/gamepad from starting the run prematurely.
- Rows inside `SettingsPanel` (all crisp stepped rows so desktop & gamepad share one interaction model):
  1. `SOUND`: `ON` ↔ `MUTED`
  2. `MUSIC VOLUME`: `0%` → `100%` (10% steps; plus `◀` / `▶` / click step and gamepad Left/Right stepping!)
  3. `SFX VOLUME`: `0%` → `100%` (10% steps; `◀` / `▶` / Left/Right)
  4. `GRAPHICS QUALITY`: `AUTO` / `LOW` / `MEDIUM` / `HIGH` (`game.flow.cycleQuality`)
  5. `60 FPS CAP`: `ON` / `OFF` (`game.flow.toggleFpsCap`)
  6. `SCREEN SHAKE`: `FULL` (100%) → `REDUCED` (50%) → `OFF` (0%)
  7. `SHOW FPS [F3]`: `OFF` / `ON`
  8. `CONTROLS / KEYBINDS`: closes Settings and opens `RemapPanel` (when available)
  9. `EXPORT SAVE`: serializes `save.exportSave()` JSON, offers instant `.json` file download + clipboard copy where available + opens inline selectable JSON box
  10. `IMPORT SAVE`: opens/applies inline JSON textarea or file picker (`<input type="file" accept=".json">`), validates cleanly, shows status feedback (`IMPORTED 5 SECTIONS` / `INVALID SAVE DATA`), and refreshes live game state
  11. `RESET SAVE DATA`: two-step arm (`PRESS AGAIN TO WIPE ALL DATA` within 3 s) to avoid accidental wipe, calling `save.clearAll('all')` and refreshing live state
  12. `BACK`: closes the panel

---

## 4. Non-Goals / Out of Scope
- Native filesystem dialogs (Electron/Tauri/Steam Cloud) — left cleanly abstracted behind `SaveStore` for S4/S5 wrapper integration.
- Localization string tables (`S6` first item) — deferred to its own milestone.
- Modifying seeded combat RNG (`Math.random`) — settings & saves never touch combat `Math.random`.
