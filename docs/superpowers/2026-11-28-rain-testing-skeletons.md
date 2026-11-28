# Rain Weather, Isolated Testing World & Weak Skeleton Mobs — Design & Redo Guide

**Baseline Checkpoint Tag:** `checkpoint-before-testing-rain` (commit `66a5d6f`)

## Summary of Changes
1. **Dynamic Rain & Storm Weather** (`src/world/life/weather.js`, `src/world/life/weatherTuning.js`, `src/world/life/windTuning.js`, `src/world/life/stepsTuning.js`, `src/audio/airTuning.js`):
   - Upgraded outdoor rain strokes and added ASCII ground splash impacts (`_splashes()`), storm slant & lightning pulses, and runtime manual override `weather.setMode('auto' | 'clear' | 'drizzle' | 'rain' | 'storm')` plus `?weather=` boot support.
2. **Isolated `Testing` Sandbox World** (`src/world/testingArena.js`, `src/levels/testingDirector.js`, `src/levels/testing.js`, `src/levels/index.js`, `src/game/flow.js`, `src/game/recorder.js`, `src/ui/testingPanel.js`, `src/ui/hud.js`, `src/ui/hudStyle.js`, `src/ui/titleMenu.js`, `src/ui/screens.js`):
   - Registered under `SPECIAL_LEVELS` (`?level=testing`) so `LEVELS` (the 9 boss worlds) and Boss Rush remain untouched.
   - Reuses Cinderwood flagstones, bonfire, perimeter standing stones, dead trees, and ember beacons around a clear sparring plaza with no boss spawned.
   - Exclusive in-world `TestingPanel` (`T` hotkey or `[SANDBOX]` top-right button) controls Weather (`Auto / Clear / Drizzle / Rain / Storm`), Skeleton summoning, AI mode (`Passive / Spar / Active`), live weapon/look/technique swaps, God Mode, infinite flasks, speed scale, and live 5s DPS readout without touching save records.
3. **Original 3D ASCII Skeleton Mobs** (`src/entities/enemies/skeleton/skeletonModel.js`, `src/entities/enemies/skeleton/skeleton.js`):
   - Standalone sculpted ASCII bone anatomy (cranium, hollow eye sockets + glowing soul pupils, hinged jaw, segmented spine, open ribcage cavity, long bones with condyles, tattered burial shroud, rust-notched bone cleaver, cracked iron buckler on Warrior variant) — built independently from any boss rig or moveset.
   - Variants: `Risen Skeleton` (`skirmisher`, 180 HP), `Bone Shieldbearer` (`warrior`, 420 HP with frontal light-hit shield guard), and `Bone Dummy` (`dummy`, 1500 HP).
   - Full combat support: `NORMAL`/`BLUE`/`RED` telegraphs, per-mob independent Poison DoT (`weaponFx.js` `perMobPoison`), Crimson Leech lifesteal, Wand/Staff spells, Parry/Riposte (`parryContact`), Posture Break + Execute (`onExecute`), and shattering bone collapse.

## Instant Redo / Rollback Plan
To revert all three systems cleanly back to the pre-update weapon arsenal baseline (`checkpoint-before-testing-rain` / `66a5d6f`) without losing earlier work:
```bash
git checkout checkpoint-before-testing-rain
```
Or non-destructively undo the feature commit on `main`:
```bash
git revert <commit-sha>
```
Or surgically disable only one layer:
- Remove `TESTING` button from `src/ui/titleMenu.js` & `src/ui/screens.js` to hide title entry.
- Call `weather.setMode('auto')` or keep `TestingPanel` off to rely solely on natural weather cycles.
