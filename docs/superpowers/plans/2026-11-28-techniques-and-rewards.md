# Technique Gauge & Equippable Boss Rewards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Spirit gauge, dedicated technique input, HUD bar, Armory `TECHNIQUE` tab, target-drawing Paper Double decoy, Skybreak Cut, Veiled Shell, and boss reward grants/notes.

**Architecture:** Extract pure technique metadata into `src/game/techniques.js` and runtime execution/FX into `src/entities/player/technique.js` (`PlayerTechnique`), keeping `player.js`, `duelist/brain.js`, and `dragon.js` changes razor-thin. Persist equipped selection in `Cosmetics` (`gcd.cosmetics.v1`) and unlocks in `Unlocks` (`gcd.unlocks.v1`), honoring `FREE_ARMORY`.

**Tech Stack:** ES modules (Node + Three.js `0.180.0`), `tests/integration/records.mjs` & `integ.mjs` & boss integration suites (`fox.mjs`, `city.mjs`, `veil.mjs`).

## Global Constraints

- World particles must only use glyphs in `tests/glyphcheck.mjs` (`SRC`).
- Never call `Math.random` in new player technique/FX code (use private LCG) and never add meshes on Hero rig at construction time so seeded fights remain deterministic.
- `CHANGELOG.md` `[Unreleased]` and `src/ui/changelog.js` must stay synced (no backticks, `*`, `ADR-`, or URLs in `src/ui/changelog.js`).
- New events (`player:spirit`, `player:technique`) and hooks must be documented in `docs/ARCHITECTURE.md` before or alongside release checks.

---

### Task 1: Technique Catalog, Unlocks & Cosmetics Storage (TDD)

**Files:**
- Create: `src/game/techniques.js`
- Modify: `src/game/unlocks.js:6-35`
- Modify: `src/game/cosmetics.js:15-170,250-368`
- Test: `tests/integration/records.mjs`

**Interfaces:**
- Produces: `TECHNIQUE_TUNE`, `ACTIVE_TECHNIQUES`, `PASSIVE_TECHNIQUES`, `TECHNIQUE_BY_ID`, `getTechnique(id)`, `Unlocks.has`, `Cosmetics.activeTechnique()`, `Cosmetics.selectTechnique(id)`, `Cosmetics.techniques()`.

- [ ] **Step 1: Write failing tests in `tests/integration/records.mjs`** for technique metadata lookup, `Unlocks` URL flags (`?tech=paper|skybreak|veil`), `Cosmetics` `technique` selection/persistence, and `{ free: false }` gating vs `FREE_ARMORY = true`.
- [ ] **Step 2: Run `node tests/integration/records.mjs .` to confirm RED failure.**
- [ ] **Step 3: Implement `src/game/techniques.js`, update `src/game/unlocks.js`, and extend `src/game/cosmetics.js`.**
- [ ] **Step 4: Run `node tests/integration/records.mjs .` to confirm GREEN pass.**

### Task 2: Input Action, Touch Button, Player Technique Engine & Boss Target Indirection (TDD)

**Files:**
- Modify: `src/core/bindings.js:12-35`
- Modify: `src/ui/touch.js:40-52,510-550`, `src/ui/touchStyle.js:265-285`, `src/core/config.js:107-143`, `src/ui/dom.js:144-200`
- Create: `src/entities/player/technique.js`
- Modify: `src/entities/player/player.js`
- Modify: `src/entities/enemies/duelist/brain.js:295-320,1320-1346`
- Modify: `src/entities/dragon/dragon.js:885-922`
- Test: `tests/integration/integ.mjs` (new `tech` scenario or assertions + `touch`, `pad`, `remap`)

**Interfaces:**
- Consumes: `src/game/techniques.js`, `game.unlocks`, `game.cosmetics`
- Produces: `'technique'` action in `ACTIONS`, `player.spirit`, `player.maxSpirit`, `player.tech`, `player.targetFor(attacker)`, `player:spirit` and `player:technique` events.

- [ ] **Step 1: Add failing integration assertions** checking `'technique'` binding, Spirit build on parry/Ghostep, Paper Double decoy lure + hit absorption + blast, Skybreak Cut dash-slash, and Veiled Shell ward block + counter.
- [ ] **Step 2: Run `node tests/integration/integ.mjs . touch,pad,remap` and new scenario to verify expected RED failure.**
- [ ] **Step 3: Implement `'technique'` binding (`KeyV`, pad `[15]`), touch `TECH` button, `src/entities/player/technique.js`, wire into `Player`, `DuelistBrain`, and `Dragon`.**
- [ ] **Step 4: Run `node tests/integration/integ.mjs . touch,pad,remap,herolook` to verify GREEN pass.**

### Task 3: Boss Reward Grants, Victory Notes, HUD Meter & Armory `TECHNIQUE` Tab (TDD)

**Files:**
- Modify: `src/levels/foxfire.js`, `src/levels/halcyon.js`, `src/levels/veil.js`
- Modify: `src/entities/enemies/thousandFox/fox.js`, `src/entities/enemies/halcyon/halcyon.js`, `src/entities/enemies/untouched/untouched.js`
- Modify: `src/ui/hud.js`, `src/ui/hudStyle.js`
- Modify: `src/ui/titleMenu.js`, `src/ui/titleMenuStyle.js`, `src/main.js`
- Modify: `tests/integration/fox.mjs:388`, `tests/integration/city.mjs`, `tests/integration/veil.mjs`

- [ ] **Step 1: Update/add failing assertions in `fox.mjs`, `city.mjs`, `veil.mjs`, and HUD checks** for `reward` metadata, `_die()` -> `unlocks.grant(...)`, `victoryNote()`, HUD `SP` gauge bar + equipped technique chip, and Armory `TECHNIQUE` tab.
- [ ] **Step 2: Run targeted checks to verify RED failure.**
- [ ] **Step 3: Implement boss rewards, `victoryNote()`, HUD `SP` bar + active badge, `main.js` `setTechnique`, and Armory `TECHNIQUE` tab in `titleMenu.js`.**
- [ ] **Step 4: Run `fox.mjs`, `city.mjs`, `veil.mjs`, `integ.mjs`, and `records.mjs` to confirm GREEN.**

### Task 4: Docs Sync, Full Validation Suite, Build & Git Push

**Files:**
- Modify: `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `README.md`, `CHANGELOG.md`, `src/ui/changelog.js`, `docs/DEVLOG.md`

- [ ] **Step 1: Sync docs, event contracts (`player:spirit`, `player:technique`), roadmap M2 items, and changelog entries.**
- [ ] **Step 2: Run static & integration test suites (`glyphcheck.mjs`, `changelogcheck.mjs`, `records.mjs`, `integ.mjs`, `fox.mjs`, `city.mjs`, `veil.mjs`, `duel.mjs`) and `npm run build`.**
- [ ] **Step 3: Commit cleanly and push `origin/main`, leaving `http://localhost:5173` server healthy.**
