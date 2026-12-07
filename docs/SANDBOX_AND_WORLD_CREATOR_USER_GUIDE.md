# 11th Hour — Testing Sandbox Studio & Open World Creator User Guide

Both editing workspaces live strictly inside **Testing Grounds** (`?level=testing`) so Campaign Open World saves and Boss Rush progression stay untouched.

## 1. Opening Testing Sandbox Studio (`ASSET STUDIO`)
1. Launch `?level=testing` (or choose **TESTING** on the Title Screen).
2. Press **`[T]`** (or click **SANDBOX [T]** in the top-right HUD) to open the panel.
3. Click the **`ASSET STUDIO`** workspace tab beside `COMBAT & GEAR`.

### Sandbox Studio Controls
- **Asset Browser (`171` items):** Search by keyword, filter by category (`Buildings`, `Interiors`, `Monuments`, `Props`, `Modular Parts`, `Trees (18)`, `Rocks (20)`, `Vegetation (22)`, `NPCs`, `Monsters`, `Mini Bosses`), toggle **`54 REFS ONLY`** or **`FAVORITES ★`**, inspect the 2D Blueprint card, and click **`+ SPAWN HERE`** or **`STAGE (0,-12)`**.
- **Transform & Snapping (`ASSETS & XFORM`):** Edit numeric **`X / Y / Z / ROT° / SCALE`** inputs, toggle `GRID` (`0.5m` / off), `GROUND` snap, `FREE PLACE`, `DUPLICATE`, `DELETE`, `TURNTABLE` spin, `UNDO` / `REDO`, and `FRAME VIEW`.
- **Brush & Biome (`BRUSH & BIOME`):** Activate `TREE BRUSH`, `ROCK BRUSH`, `VEG BRUSH`, `PLATEAU`, `SURFACE`, or `ERASER` and click anywhere on the ground, or generate a full **Biome Diorama**.
- **Gallery & Diagnostics (`GALLERY & QA`):**
  - Spawn paginated grids (`54 REFS GRID`, `18 TREES GRID`, `20 ROCKS GRID`, `22 VEG GRID`, `MODULAR KIT`) and page with `< PREV PAGE` / `NEXT PAGE >`.
  - Toggle **`SHADING: ASCII / UNLIT: ON`** in the toolbar to audit clean geometry without ASCII post-processing, and toggle **`OBB WALLS`**, **`WALK DECKS`**, and **`ROOF ZONES`** wireframes.
  - Toggle **`BUILD MODE` / `PLAYTEST`** to walk & test spawned stairs, interiors, and collisions live, and save/load layouts with **`SAVE LOCAL`** or **`EXPORT JSON`**.

## 2. Launching Standalone Open World Creator (`WORLD CREATOR`)
Click the highlighted **`WORLD CREATOR`** button in the Sandbox toolbar to enter the fullscreen `2400 × 1800 m` authoring canvas:
- **Template Selection (Top Bar):** Defaults cleanly to **`1. Original Grass World + Boss Arenas (Default)`** (`NEW` initializes pure emerald grass terrain with all `11` golden Protected Boss Arena boundary rings). Other templates include `Copy of Current Open World`, `Open Saved Custom World`, and `Custom Biome Preset Canvas`.
- **Continent Minimap & Region Jump (Right Panel):** Click anywhere on the minimap canvas (or use the `Jump:` region dropdown) to pan focus immediately across any Keeper domain.
- **Placing Assets, Roads & Surfaces (Left Panel):**
  - **`PLACE ASSET` + `+ PLACE SELECTED AT FOCUS`**: Spawns any of the `171` registry assets at camera focus (automatically blocked inside the `11` Protected Boss Arena circles).
  - **`SPLINE ROAD` (`+ ROAD POINT` -> `BUILD ROAD`)**: Draws smooth multi-segment paths (`dirt`, `stone_pavement`, `gravel`, `forest_floor`, `rocky_soil`, `wood_plank`) that carve grass cleanly.
  - **`SURFACE PAINT` (`PAINT SURFACE AT FOCUS`)**: Applies any of the `18` natural ground surfaces in Creator mode.
  - **`SAVE PREFAB` / `STAMP PREFAB`**: Bundles selected objects into reusable prefab groups and exports/imports full project JSON.
- **Layer Hierarchy:** Show/Hide (`V`/`H`) and Lock/Unlock (`U`/`L`) `Architecture & Props`, `Trees, Rocks & Flora`, `Roads & Surface Paint`, and `NPCs, Enemies & Spawns`; `11 Canonical Boss Arenas` stays permanently locked (`L`).
- **Camera Modes (Top Bar):**
  - `CAM:GAME`: Third-person Hero camera
  - `CAM:ORBIT`: Angled orbit around focus (`WASD`/Arrows pan)
  - `CAM:FLY`: Elevated free-fly overview
  - `CAM:MAP`: Top-down orthographic blueprint camera
- **Test, Validate & Return:** Click **`VALIDATE`** to audit Boss Arena integrity and spawn validity, **`PLAYTEST`** to walk the custom world live with Hero/collisions/cutaways active, **`SAVE`** to store in IndexedDB/localStorage, and **`EXIT CREATOR`** to restore the isolated Testing Grounds cleanly.
