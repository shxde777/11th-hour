# Armory Selector, GitHub Pages Deploy, and Build Cleanup Design

**Goal:** Surface the existing hero outfits (`HERO_LOOKS`) and blade styles (`SWORD_PARAM`) through a progression-gated **Armory** drawer on the Title Screen, publish playable builds via GitHub Pages, and remove the duplicate `reach` key warning in `wokenOne/tuning.js`.

## 1. Cosmetics & Unlock Store (`src/game/cosmetics.js`)
- Pure evaluation against `Records` (`game.records`) and persistence in `localStorage` (`gcd.cosmetics.v1`).
- **Outfits (`HERO_LOOKS`):**
  - `shroud` (`Wanderer`) — unlocked by default
  - `robe`, `robe-shade` — unlocked on clearing `cinderwood` or `ash`
  - `swallow`, `swallow-shade` — unlocked on clearing `fox` or `grove`
  - `warden`, `warden-shade` — unlocked on clearing `starless` or `veil`
- **Swords (`SWORD_PARAM`):**
  - `today` (`Wanderer's Longsword`) — unlocked by default
  - `sheet` (`Moonlit Sheet`) — unlocked on clearing at least 3 distinct worlds
  - `ribbon` (`Ribbon Blade`) — unlocked on earning Rank `A` or `S` on any boss (or rush)
  - `crescent` (`Crescent Moonblade`) — unlocked on earning Rank `S` on any boss or clearing Boss Rush
- **Precedence & Safety:**
  - Explicit `?heroLook=` or `?sword=` query parameters override saved choices for that page load without persisting over user preferences unless selected through the Armory.
  - Selecting an unknown or locked item via `selectLook` / `selectSword` is rejected (`false`), leaving saved state untouched.
  - Blocked or corrupt `localStorage` falls back cleanly to defaults in memory without throwing.
  - Pure cosmetic selections never void `Eligibility`.

## 2. Title Screen Armory UI & Live Wiring
- `src/main.js`: Creates `game.cosmetics = new Cosmetics(ls, game.records, location.search)` before `Player`, exposing `game.heroLook`, `game.swordLook`, `game.pickHeroLook(id)`, `game.pickSword(key)`, and `game.armory` state.
- `src/entities/player/player.js`: Initializes weapon from `swordFromUrl() ?? (game.swordLook ? SWORD_PARAM[game.swordLook] : null)`.
- `src/ui/hud.js` & `src/ui/screens.js`: Passes optional `gear` controller into `TitleScreen` / `TitleMenu`.
- `src/ui/titleMenu.js` & `src/ui/titleMenuStyle.js`:
  - Adds an `ARMORY` corner button (`id: 'gear'`) beside `CONTROLS` when `gear` is provided (keeping existing `navButtons` tests intact when `gear` is omitted).
  - Opens a matching chamfered drawer (`gm-drawer`) listing **Outfits** and **Blades** with clear unlock requirements for locked options, live model rebuild on click, and mutual exclusion with `CONTROLS` and `WHAT'S NEW`.
  - Updates `TitleScreen.holdsStart()` and `gamepad.js` so `Esc` / `CLOSE` / controller `A` / `B` / `Start` closes whichever modal drawer is open.

## 3. GitHub Pages CI & `wokenOne` Cleanup
- `.github/workflows/pages.yml`: Builds `dist/` via `npm ci && npm run build` on pushes to `main` (and `workflow_dispatch`) and deploys `dist/` with `actions/deploy-pages@v4`.
- `src/entities/enemies/wokenOne/tuning.js`: Removes the shadowed object-literal `reach` key at line 37 so `reach: 1.16` at line 50 is unambiguous and `esbuild` builds cleanly with zero warnings.
