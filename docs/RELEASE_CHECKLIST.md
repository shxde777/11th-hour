# 11th Hour — v1.0 Release, Packaging & Co-op Deployment Checklist (`S4–S6`)

## 1. Build Modes (`scripts/build.mjs`)
- **Standard Single-File Build:** `npm run build` -> emits self-contained `dist/index.html` + `dist/assets/`.
- **Storefront Build (No Lab / Cheats / Console Globals):** `node scripts/build.mjs --store` (sets `STORE_BUILD = true`, swaps `src/dev/lab.js` -> `src/dev/labStub.js`).
- **Original IP Release Mode:** `node scripts/build.mjs --store --original` (maps display titles via `src/core/originality.js`, testable anytime via `?original=1`).
- **Per-Level / Module Code-Split Chunks:** `node scripts/build.mjs --chunk` -> emits tree-shaken ESM chunks under `dist/chunks/` alongside `dist/index.html`.

## 2. Desktop & Mobile Wrappers (`S4`, `S5`)
- **Electron Desktop (`packaging/electron/main.cjs`):** Loads `dist/index.html` offline, wires window blur -> `11h:pause-blur` auto-pause, hides default chrome.
- **Capacitor Mobile (`packaging/capacitor/capacitor.config.json`):** Wraps `dist/` for iOS/Android alongside startup PC vs Mobile prompt (`src/core/device.js`), touch rail (`.tc-ow-bar`), `60 FPS` thermal frame cap, and Web Vibration haptics.
- *External Requirements Remaining:* Code-signing certificates (Windows Authenticode / Apple Notarisation), Steamworks AppID initialization, and testing on physical iPhone / Android / Steam Deck hardware.

## 3. Co-op & Online Server (`server/onlineServer.mjs`, `M4`)
- Start locally: `npm run server` (default port `8787`, binds RFC-6455 WebSocket `/ws` + HTTP `GET /api/health`, `GET /api/leaderboards`, `POST /api/records`).
- Client connection: Open `CO-OP & ONLINE` on the Home Screen, HUD badge, or Pause Menu, or append `?room=public_realm&coopWs=ws://127.0.0.1:8787/ws` (add `&coopBots=1..3` to test difficulty scaling solo).
- Difficulty scaling (`src/net/coopScaling.js`): scales Boss & Open World enemy Max HP, Posture, Damage, Cadence, Extra Patrols, and Echo/EXP rewards per party size.

## 4. Localization & Crash Safety (`S6`)
- UI copy string table centralized in `src/core/i18n.js` (`t`, `setLocale`, `getLocale`).
- Opt-in client crash ring buffer captured in `src/game/crashReport.js` (`window.onerror` / `unhandledrejection`, zero background network transmission unless explicitly exported).
