# Technique Gauge & Equippable Boss Rewards Design

**Goal:** Add a Spirit gauge, a dedicated remappable technique action (`KeyV` / D-pad Right / touch `TECH`), HUD meter, Craft Armory `TECHNIQUE` tab, and three equippable active boss techniques (`Paper Double`, `Skybreak Cut`, `Veiled Shell`) while preserving seeded fight determinism and all existing tests.

## Core Design

### 1. Spirit Gauge & Resource Loop
- Range: `0..100` (`TECHNIQUE_TUNE.max = 100`), resets to `0` on `Player.respawn()`.
- Gains on skilled combat:
  - Normal parry: `+18`, perfect parry: `+32`
  - Bullet parry: `+10`, perfect bullet parry: `+18`
  - Perfect dodge (Ghostep / plunge trigger): `+28`
  - Mikiri counter: `+38`
  - Trade clash: `+15`
  - Sword hit landed: `+4`
- Debug / test hook: `player.debug.spirit(v)` sets exact spirit level; `?techGauge=full` fills spirit on spawn.

### 2. Three Active Boss Rewards (`src/game/techniques.js`)
| Id | Name | Boss / World | Cost | Duration / Cooldown | Effect |
| --- | --- | --- | --- | --- | --- |
| `paperDouble` | Paper Double | Wen Yao (`fox`) | `50` | `4.5s` / `1.0s` | Backsteps with brief i-frames (`0.18s`), leaves a glyph-woven paper decoy (`18m` aggro pull via `targetFor(attacker)`). Absorbs 1 blow or expires in a foxfire blast (`28` dmg, `45` posture, `2.6m` radius, `exact: true`). |
| `skybreakCut` | Skybreak Cut | Halcyon (`halcyon`) | `65` | `0.58s` / `0.8s` | Sonic cyan dash-slash up to `7.5m` along aim (stopping on foe if closer) with `0.24s` dash i-frames, delivering an overhead plunge-cleave (`95` dmg, `90` posture, `2.6m` shockwave that severs bullets). |
| `veiledWard` | Veiled Shell | Bai Wuji (`veil`) | `55` | `3.2s` / `1.0s` | Wraps the Wanderer in a rotating geodesic glyph shell. Intercepts the next direct blow (`0` dmg taken, `+15` guard, `0.24s` counter i-frames) and emits a void-steel blast (`45` dmg, `85` posture, `3.2m`); reduces stream ticks by `75%` for `0.4s`. |

### 3. Unlocks, Selection & Free Armory Preview
- `src/game/unlocks.js`: Extends `TECH` URL switch (`paper`, `skybreak`, `veil`) alongside `draw` and `lean`.
- `src/game/cosmetics.js`: Adds `{ id: 'technique', label: 'Technique' }` to `CRAFT_TABS`, persists `technique` in `gcd.cosmetics.v1`, defaults to `'paperDouble'` in free-preview mode (`FREE_ARMORY = true`), and checks `unlocks.has(id)` when `{ free: false }`. Also parses `?technique=`.
- `src/entities/enemies/*` & `src/levels/*`:
  - `foxfire.js`: sets `reward.usable = true` and `ThousandFox._die()` / `victoryNote()` grants `paperDouble` (`'YOU LEARNED PAPER DOUBLE'`).
  - `halcyon.js`: adds `reward` (`skybreakCut`, `usable: true`) and grants it in `Halcyon._die()` (`'YOU LEARNED SKYBREAK CUT'`).
  - `veil.js`: adds `reward` (`veiledWard`, `usable: true`) and grants it in `Untouched._die()` (`'YOU LEARNED VEILED SHELL'`).

### 4. Input, Target Indirection & Rendering Rules
- `src/core/bindings.js`: Adds `{ id: 'technique', label: 'technique', kb: ['KeyV'], pad: [15] }` (no conflict with existing tests/bindings).
- `src/ui/touch.js`: Adds `TECH` button (`@technique`) anchored next to the right-hand cluster (outside `.tc-pad` `tiles` to avoid breaking classic/split tile tests) with live `--tc-sp` spirit fill indicator.
- Determinism: All new particles use a private LCG stream (`0x71ce4b23`) and ZERO added `THREE.Object3D` nodes in `Player` constructor; `targetFor(attacker)` returns `null` when no decoy is active so seeded combat simulations run bit-for-bit identically.
- Glyph Atlas: All world particles use only glyphs present in `tests/glyphcheck.mjs`.
