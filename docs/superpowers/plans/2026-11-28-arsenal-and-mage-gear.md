# Arsenal, Status Blades & Battlemage Gear Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 9 distinct combat weapons (Sword & Dagger, Twin Daggers, Poison Sword, Blood Sucker Sword, Greatsword, Spear, Odachi Katana, Mage Wand, Astral Staff) with real mechanics and ASCII FX plus a full 7-slot Mage Armor Set & Arcanist look preset.

**Architecture:** Extend `bladeGeometry(spec, dims)` (`moonblade.js`) cleanly so custom blade lengths share faceted sculpted mesh generation. Centralize new weapon builders, stats, perks, and custom visual palettes in `src/entities/player/gear/arsenal.js` and Mage gear items in `src/entities/player/gear/mage.js`. Handle Poison DoT ticks, vampiric Lifesteal drain, and pooled ASCII Mage projectiles in a dedicated zero-allocation module `src/entities/player/weaponFx.js` wired cleanly into `Player` and `Cosmetics`.

**Tech Stack:** ES Modules, Three.js (`THREE`), WebGL2 GLSL ASCII pipeline, custom integration runner (`node tests/integration/*.mjs`).

## Global Constraints

- Keep `DEFAULT_LOADOUT`, `WANDERER_LOADOUT`, `LOOK_IDS`, `HERO_LOOKS`, `MOONBLADE_ITEMS`, and default blade `U.uSelfPart*` / `HEROLOOK` behavior untouched so all existing tests stay green.
- Use private LCG PRNG streams (zero `Math.random`) in `weaponFx.js` and `mage.js`/`arsenal.js`.
- Only use glyphs present in `CHAR_SOURCE` (`src/render/glyphs.js`) so `node tests/glyphcheck.mjs .` reports `bad=0`.
- Keep `FREE_ARMORY = true` so all weapons, Mage items, and techniques are usable immediately.

---

### Task 1: Parameterize `moonblade.js` & Build `arsenal.js` + `mage.js`

**Files:**
- Modify: `src/entities/player/gear/moonblade.js` (`bladeGeometry(spec, dims = SWORD_DIMS)`)
- Create: `src/entities/player/gear/arsenal.js` (9 new weapons + shared perk/dims metadata + `ARSENAL_ITEMS`, `ARSENAL_PARAM`)
- Create: `src/entities/player/gear/mage.js` (7-slot Mage set + `MAGE_LOADOUT`, `MAGE_SHADED_LOADOUT`, `MAGE_TINT`, `mageSynergy()`)
- Modify: `src/entities/player/gear/index.js` (register `ARSENAL_ITEMS`, `MAGE_ITEMS`, extend `SWORD_PARAM`)

- [ ] Write failing test in `tests/integration/records.mjs` asserting new Arsenal weapon IDs (`arsenal.swordDagger`, `arsenal.twinDaggers`, `arsenal.poisonSword`, `arsenal.bloodSucker`, `arsenal.greatsword`, `arsenal.spear`, `arsenal.katana`, `arsenal.wand`, `arsenal.staff`) and Mage items (`mage.hat`, `mage.robe`, `mage.arms`, etc.) resolve via `getItem()` and `buildHero()`.
- [ ] Run `node tests/integration/records.mjs . cosmetics` -> FAIL.
- [ ] Update `moonblade.js` (`bladeGeometry` accepts optional `dims`), implement `arsenal.js` and `mage.js`, wire registration in `gear/index.js`.
- [ ] Run `node tests/integration/records.mjs . cosmetics` -> PASS.

### Task 2: Wire `weaponDims`, `PlayerWeaponEffects` (`weaponFx.js`), and Custom Perks into `Player` & `Cosmetics`

**Files:**
- Modify: `src/entities/player/combat.js` (`SwordSweep.dims` support falling back cleanly to `DIM`)
- Modify: `src/entities/player/model.js` (`buildHero` exposes `rig.weaponDims`, re-exported helpers preserved)
- Modify: `src/entities/player/anim.js` (read `r.weaponDims` when present for tip floor / steel clear)
- Create: `src/entities/player/weaponFx.js` (`PlayerWeaponEffects`: Poison DoT stack/tick engine, Crimson Leech lifesteal + blood siphon particles, pooled ASCII Wand/Staff projectile & heavy blast caster, `weaponStatSummary`)
- Modify: `src/entities/player/player.js` (`this.weaponFx`, speed/damage/poise/parry/spirit scaling, custom weapon/outfit tinting in `_applyTint`/`_updateMaterials`, reset cleanup)
- Modify: `src/game/cosmetics.js` (expose all 13 weapons + Mage slot items + `arcanist` / `arcanist-shade` presets + custom look tint resolution + unlock hints)

- [ ] Write integration tests in `tests/integration/records.mjs` verifying:
  - Venomfang inflicts stacking Poison DoT that deals tick damage cleanly without breaking phase gates.
  - Crimson Leech heals injured hero on unguarded hit.
  - Wand/Staff fires deterministic pooled ASCII bolts that travel and damage target `hurtSpheres`.
  - Twin Daggers / Greatsword apply `speedMult`, `dmgMult`, `poiseMult`, and custom `weaponDims` reach cleanly.
  - Mage gear pieces stack spell/technique bonus & Spirit multiplier.
- [ ] Run `node tests/integration/records.mjs . cosmetics,armory` -> verify PASS.

### Task 3: SwordMystic Flame Palettes, PlayerFX Trail Palettes & Armory UI Polish

**Files:**
- Modify: `src/entities/player/swordMystic.js` (read active weapon's custom `flamePal` & `weaponDims`, blending cleanly with active Technique in Armory showcase and combat)
- Modify: `src/entities/player/fx.js` (read `this.rig?.weaponDims` and optional `this.weaponTrail` color override for slash crescents / glints)
- Modify: `src/ui/titleMenu.js` (display weapon stats/perks cleanly in Armory Weapon cards and Mage synergy note in Active Build; support `arcanist` / `arcanist-shade` presets via `pickLook`)

- [ ] Add Armory UI tests in `tests/integration/records.mjs` verifying equipping `Poison Sword`, `Blood Sucker Sword`, `Wand`, `Staff`, `Sword & Dagger`, and `Arcanist` Mage preset inside `TitleMenu`.
- [ ] Run `node tests/integration/records.mjs . all`, `node tests/glyphcheck.mjs .`, `node tests/changelogcheck.mjs .`, `node tests/integration/integ.mjs . gear,outfit,herolook,tech,win,die`, and headless WebGL2 visual screenshots in Edge showing crisp 3D ASCII silhouettes of the new weapons + Mage robes/hat + cast bolts.

### Task 4: Sync Documentation, Full Build, Commit & Push

**Files:**
- Modify: `CHANGELOG.md`, `src/ui/changelog.js`, `docs/DEVLOG.md`, `docs/ARCHITECTURE.md`
- Run full test verification (`glyphcheck`, `changelogcheck`, `autoq`, `records`, `bosshero`, `integ`, `duel`, `npm run build`), commit, and push `origin/main`.
