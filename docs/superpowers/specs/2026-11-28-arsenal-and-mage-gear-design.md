# Design Spec — Expanded Weapon Arsenal, Status Blades & Battlemage Gear

Date: 2026-11-28  
Project: **11th hour** (`d:\PROJECT\ascii game`)  
Status: Approved by user

---

## 1. Goal

Expand `11th hour` from cosmetic sword variants into a diverse buildcraft arsenal rendered in sculpted 3D ASCII typography, adding:
1. **New Weapon Classes & Archetypes** (9 new weapons alongside the 4 existing moonblades = **13 weapons**):
   - **Paired Sword & Dagger** (`arsenal.swordDagger`): longsword in right hand + parrying dagger in left hand (`+12%` attack speed, parry guard/posture & Spirit synergy).
   - **Shadow Twin Daggers** (`arsenal.twinDaggers`): dual short serrated daggers in both hands (`+32%` speed, compact reach, `+25%` Spirit gain, `+15%` Ghostep/stagger crit bonus).
   - **Venomfang (Poison Sword)** (`arsenal.poisonSword`): emerald-jade serpentine blade that inflicts stacking **Poison DoT** (`max 3 stacks`, ticks every `0.5s` for `6 + 4 * stacks` damage cleanly through `boss.takeHit({ exact: true })`, green ASCII drops/flame/trail).
   - **Crimson Leech (Blood Sucker Sword)** (`arsenal.bloodSucker`): vampiric crimson blade that **drains HP on every unguarded hit** (`22%` of dealt damage, min `4`, capped at `26` per hit; crimson ASCII life-drain particles flowing back to hero; crimson flame/trail).
   - **Colossus Greatsword** (`arsenal.greatsword`): wide heavy slab sword (`1.24m` drawn steel, `0.78x` speed, `1.38x` damage, `1.55x` posture damage, extra reach & guard-crush power).
   - **Moonpiercer Spear** (`arsenal.spear`): long ashwood-and-steel polearm (`1.34m` blade tip, longest melee reach `1.98m`, `+18%` thrust damage bonus, `1.12x` poise).
   - **Ashwind Odachi** (`arsenal.katana`): sleek curved long-katana (`1.14m`, `1.06x` speed, `1.08x` damage & poise, icy-white wind flame).
   - **Starcaller Wand** (`arsenal.wand`): battlemage conduit + orbiting offhand Focus Orb. Light attacks launch fast **ASCII Arcane Bolts** (1 bolt on light 1/2/4, twin bolts on light 3, 5-bolt starburst on light 5); Heavy/Cleave casts piercing Arcane Lance + high Spirit build.
   - **Astral Greatstaff** (`arsenal.staff`): twin-horned gold-violet runestaff. Sweeping strikes fire heavy **Splash Astral Orbs**; Heavy/Cleave fires 3-bolt Astral Salvo + radial rune blast.
2. **Complete Equippable Mage Armor Set (`Arcanist`, `src/entities/player/gear/mage.js`):**
   - Modular pieces across all 7 armor/accessory slots:
     - `head`: `mage.hat` (**Witch-King Astral Hat**) & `mage.hatShaded` (**Astral Hat, Shaded**)
     - `shoulders`: `mage.pauldrons` (**Runic Halo Mantle**)
     - `chest`: `mage.robe` (**Spellbinder Robes**)
     - `arms`: `mage.arms` (**Caster Sleeves & Floating Grimoire Tome** orbiting offhand)
     - `waist`: `mage.skirt` (**Starweave Vestments**)
     - `legs`: `mage.boots` (**Wanderer Rune Boots**)
     - `back`: `mage.cape` (**Astral Scroll Cloak**)
   - Plus `arcanist` & `arcanist-shade` **Outfit Look Presets** available in the Armory Look tab alongside `HERO_LOOKS` (without breaking `integ.mjs` strict `LOOK_IDS` check!).
   - Each equipped Mage piece grants **+8% Spell/Technique damage & +12% Spirit Gain** synergy.

---

## 2. Constraints & Invariants

1. **Zero Regression on Default Longsword Tests (`integ.mjs`, `records.mjs`, `duel.mjs`, `bosshero.mjs`):**
   - `DEFAULT_LOADOUT`, `WANDERER_LOADOUT`, `MOONBLADE_ITEMS`, `HERO_LOOKS`, `LOOK_IDS`, `HERO_INK` 20 parts, `mats <= 21`, `tris <= 27000`, and `offHand` keys stay intact.
   - When wearing `wanderer.sword` or `moon.*`, combat timings, reach (`DIM.bladeBase/bladeTip`), blade flare uniforms, and `player:heal` / `player:hitDragon` contracts execute identically to baseline.
2. **Determinism (`core/rng.js`, no `Math.random`):**
   - `PlayerWeaponEffects` (`src/entities/player/weaponFx.js`) uses a private LCG PRNG stream so seeded boss fights are never perturbed by cosmetic particle draws.
3. **Strict Allocation-Free Frame Loop:**
   - Pre-allocate fixed projectile pool (`MAX_PROJ = 24`), poison state, and reusable `takeHit` / vector scratch objects.
4. **Catalogue Compliance (`docs/ARCHITECTURE.md`):**
   - Emit only existing catalogued event signatures (`player:hitDragon`, `player:attack`, `player:technique`, `dragon:hurt`) unless catalogued & typed cleanly in `ARCHITECTURE.md` + `integ.mjs`.
5. **Free Preview Unlock State:**
   - Keep `FREE_ARMORY = true` in `src/game/cosmetics.js` so every weapon and mage item can be equipped and tested right away, while defining boss-clear unlock rules (`SWORD_RULES`, `MAGE_RULE`) cleanly underneath.

---

## 3. Architecture & Data Flow

1. **Weapon Metadata Contract (`weapon` field on registered weapon gear items):**
   - `dims`: `{ gripBack, guard, gem, forte, steelTip, drawnTip, bladeBase, bladeTip }` (falls back to `DIM` for defaults).
   - `stats`: `{ speedMult, dmgMult, poiseMult, parryPostureBonus, parrySpiritBonus, critMultBonus, spiritMult, guardCrushBonus, thrustMult }`.
   - `poison`: `null | { stacksPerHit, maxStacks, dur, tickRate, baseTick, perStack }`
   - `lifesteal`: `null | { ratio, min, max, killBonus }`
   - `caster`: `null | { kind, speed, range, boltDmg, boltPoise, heavyDmg, heavyPoise, splash, piercing, color, colorEnd, glyphs, spiritBonus }`
   - `palette`: `null | { bladeFill, bladeInk, tipFill, tipInk, rimInk, emissive, flamePal, trailPal }`
   - `unlockHint`, `unlockRule`, `summary`
2. **Visual Application (`model.js`, `player.js`, `swordMystic.js`, `fx.js`):**
   - `buildHero()` records `rig.weaponDims` from equipped weapon item's `dims ?? DIM`.
   - `Player._applyTint()` applies `customLookTint` (for `arcanist` presets / Mage gear tint) + `weapon.palette` on per-rig material instances, followed by active `armorMetal` tint (`setMetal()`).
   - `Player._updateMaterials()` respects custom weapon blade colors on `M.blade`, `M.bladeTip`, `M.gem`, and `uSelfPartInk/Rim` part 17 cleanly while preserving bit-exact default behavior when `weapon.palette == null`.
   - `SwordMystic` & `PlayerFX` read active weapon's `flamePal` and `trailPal` when present.
3. **Combat Execution (`player.js`, `weaponFx.js`):**
   - `Player._attackSpeed()` multiplies by active weapon `speedMult`.
   - `Player._applyHit()` scales damage/poise by `dmgMult` / `poiseMult` (+ `thrustMult` for thrusts, `+magePower` if applicable), invokes `weaponFx.onHit(...)` (applies Poison DoT stacks & Blood Lifesteal heal + crimson siphon FX).
   - `Player._startAttack()` / `_startHeavy()` calls `weaponFx.onSwingStarted(def, charge, a)` when equipped weapon is a Mage Caster (`wand` / `staff`) to fire ASCII spell projectiles/orbs/salvos.
   - `Player.update()` calls `weaponFx.update(dt)` to tick Poison DoT on live bosses and step pooled ASCII Mage Projectiles against `boss.hurtSpheres`.
   - `Player._parry()` & `Player.tech.gain()` factor active weapon `parryPostureBonus`, `parrySpiritBonus`, and `spiritMult * mageSpiritBonus`.
4. **Cosmetics & Armory UI (`cosmetics.js`, `titleMenu.js`):**
   - Expose all 13 weapons under `WEAPON` tab (`slot: 'weapon'`), all 7 `mage.*` gear pieces under their respective slots (`Helm`, `Shoulders`, `Chest`, `Gloves`, `Waist`, `Boots`, `Cloak`), and **Arcanist (Mage)** / **Arcanist (Shaded)** presets under `Look` tab (`OUTFIT SETS`).
   - Show concise perk/stat subtitles in Armory cards and Active Build summary.
