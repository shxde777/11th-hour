# Audio & Intellectual Property Compliance Report (`S2`)

## 1. Originality Mode (`--original` / `?original=1`)
To support clean commercial/storefront distribution free of external franchise titles while preserving development aliases and existing automated tests:
- `src/core/build.js` exports `ORIGINAL_BUILD` and `isOriginalMode()`.
- `scripts/build.mjs --original` compiles with `__GCD_ORIGINAL__ = true`.
- `src/core/originality.js` supplies 100% original **11th Hour** lore names (`resolveDisplayRealmName`, `resolveDisplayBossName`) for all 11 Keeper Dominions.

## 2. Procedural WebAudio Synthesis vs External Audio Files
- All core gameplay sound effects (`src/audio/sfx.js`, `src/audio/fire.js`, `src/audio/deathblowSfx.js`, `src/audio/streakSound.js`, including `cathedralBell`, `stoneThrow`, and `treeCatch`) are generated **100% procedurally via WebAudio oscillators, biquad filters, and noise generators** — zero external third-party audio samples required.
- Music playback (`src/audio/music.js`, `src/audio/tracks.js`) falls back seamlessly to procedural dark synthesis when running offline (`file://`) or without optional `.mp3` assets in `assets/audio/`.
- All 11 second-hand uploader (`MedicineStorm`) combat `.mp3` clips have been replaced with **in-house procedurally synthesized DSP clips (`11th hour`)** matching exact loudness/peak timing specs (`src/audio/sampleFiles.js`, `assets/audio/CREDITS.md`).
- **Release Gate Reminder:** Any external music tracks kept in `assets/audio/music/` retain verified CC0 1.0 attribution links in `assets/audio/CREDITS.md` prior to paid store submission.
