# Craft-Style Armory Modal, Mix-and-Match Slots & Metal Coatings Design

**Date:** 2026-11-28
**Status:** Approved by user via visual reference + requirements clarification

## Goal
Upgrade **11th hour**'s Title Screen Armory into an interactive Craft-style equipment & appearance workshop featuring:
1. **Per-slot mix-and-match customization** across all 8 hero equipment slots (`weapon`, `head`, `shoulders`, `chest`, `arms`, `waist`, `legs`, `back`) plus full `Look` presets.
2. **12 Armor Metal / Glyph Coatings** (`As Forged`, `#%: Iron`, `@%. Steel`, `&o, Bronze`, `$s. Silver`, `0o. Gold`, `O°. Moonsteel`, `N/' Nightglass`, `B8: Bloodiron`, `=-. Ossite`, `*+. Emberstone`, `V^> Dragonscale`) rendered live on the hero's metal materials (`armor`, `spike`, `bevel`, `welt`, `trim`).
3. **Interactive 3D Character Preview Stage** embedded inside the Armory modal using the existing live WebGL2 ASCII art pipeline and `game.viewOverride` camera (`Drag / RMB` to turn, `Wheel` to zoom, `Middle / Shift+Drag` to move/pan), plus angle presets and turntable spin.
4. **Cosmetic-only behavior** (keeps combat stats, boss balance, and S-rank fairness unchanged).

## Architecture

### 1. Armor Metals Data (`src/entities/player/gear/metals.js`)
- Pure data catalog `ARMOR_METALS`, `METAL_IDS`, `DEFAULT_METAL = 'as-forged'`, `ARMOR_PARTS`, and `getMetal(id)`.
- Every metal defines `{ id, name, sigil, tint }`, where `sigil` uses only characters verified in `CHAR_SOURCE` (`src/render/glyphs.js`) so `glyphcheck.mjs` stays green.
- `tint` targets armor material keys (`armor`, `spike`, `bevel`, `welt`, `trim`) via `tintHero(rig.materials, tint)` without modifying shared per-part uniforms (`U.*`), keeping boss rigs unaffected.

### 2. Cosmetics State & Persistence (`src/game/cosmetics.js`)
- Extends persisted payload `gcd.cosmetics.v1` from `{ look, sword }` to `{ look, sword, slots, metal }` while keeping backwards compatibility for existing saves.
- Preserves `FREE_ARMORY = true` preview default (all presets, blades, slot pieces, and metals immediately equippable) alongside `{ free: false }` progression rules in `OUTFIT_RULES`, `SWORD_RULES`, per-slot catalogs, and `METAL_RULES`.
- Adds `selectSlot(slot, itemId)`, `selectMetal(metalId)`, `activeLoadout()`, `activeMetal()`, `metals()`, `slotOptions(slot)`, `reset()`, and full tab/slot snapshots.
- Selecting a full `Look` preset resets custom slot overrides (preserving custom/active `weapon`). Selecting an individual slot overrides that slot on top of the active `Look`. Selecting `weapon` keeps `activeSword()` synchronized with `SWORD_PARAM`.

### 3. Hero Tinting & Rig Updates (`src/entities/player/player.js`)
- Tracks `this.metal` (`DEFAULT_METAL` default).
- Adds `_applyTint(rig)` which resets `ARMOR_PARTS` to `HERO_INK` defaults, overlays `HERO_LOOKS[this.look]?.tint`, and overlays `getMetal(this.metal)?.tint`.
- Adds `player.setMetal(id)` to switch metal finishes cleanly with zero geometry rebuild, while `setLoadout()` / `setLook()` automatically preserve `this.metal`.

### 4. Interactive 3D Armory Viewport (`src/ui/armoryPreview.js`) & Engine Integration (`src/main.js`, `src/ui/hud.js`)
- `ArmoryPreview` attaches pointer/wheel orbit controls to the transparent 3D stage inside the Armory modal and drives a pre-allocated `game.viewOverride` (`{ pos, target, focus }`).
- Computes camera target shift from the stage's DOM bounding rect so the hero renders centered inside the open 3D viewport on all desktop and phone sizes, hides world/boss clutter (`world.debug.setVisible(false)`, hides `dragon.object3d`), pins `game.mouseGround` ahead of the hero so he stays poised during mouse orbit, and restores everything cleanly on close or state transition out of `'title'`.

### 5. Craft Armory Modal (`src/ui/titleMenu.js`, `src/ui/titleMenuStyle.js`)
- Replaces the small Armory grid with a full Craft-style modal layered in 11th hour's cut-corner obsidian/ember aesthetic:
  - Top bar: `ARMORY · FORGE & LOOK`, active loadout summary tag, `RESET`, and `CLOSE`.
  - Slot Tabs row: `Look`, `Weapon`, `Helm`, `Shoulders`, `Chest`, `Gloves`, `Waist`, `Boots`, `Cloak`.
  - Armor Material strip: `MATERIAL OF ALL THE ARMOUR` (`As Forged` + 11 named glyph-sigil metals).
  - Split body: Left transparent live 3D stage (with camera controls hint and quick `Front` / `3/4` / `Back` / `Spin` / `Reset` buttons) + Right scrollable slot item grid & interactive 8-slot summary list.
  - Underlying title menu elements hide cleanly (`.gm.armory-open`) when the modal opens so the 3D hero stands against pure black.
