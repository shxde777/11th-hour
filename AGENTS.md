# 11th Hour Workspace Agent Rules

1. **Read First:** Always inspect [CLAUDE.md](CLAUDE.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), and relevant installed skills (`creative-director-interview`, `claude-code-game-studios`, `blender-*`, `threejs-*`) before implementing changes.
2. **Interactive Creative Director Gate:** Whenever starting a major milestone or encountering a creative, visual, boss-design, open-world layout, hardware-budget, renaming, or story choice, ALWAYS pause before editing code and activate `.agents/skills/creative-director-interview/SKILL.md` using `ask_question` (concise numbered choices with `(Recommended)` first + automatic `Other` option).
3. **Skill-First Execution:** Never brute-force tasks when a matching installed skill or specialist studio agent exists. Read the skill's `SKILL.md` first and apply its workflow; search `search_marketplace` or approved GitHub repos when a needed capability is genuinely missing.
4. **Non-Negotiable Preservation:**
   - Never alter **Vaelgrim, the Cinder Wyrm**'s look/design (`src/entities/dragon/**`, `src/levels/cinderwood.js`, `src/world/forest.js`), the 11 Boss Rush realms, the 3 intro music tracks, Co-op, PC/Controller/Mobile controls, or the hybrid ASCII visual identity.
   - Keep ranked Boss Rush isolated (`Player.isBuildcraftAllowed()`) and keep `FREE_ARMORY` progression-locked in Open World campaign while unlocked in `TESTING`.
5. **No Premature Packaging or Bloat:** Remain Web-first (do NOT build EXE/APK/installers, handover ZIPs, or duplicate folders unless explicitly authorized). Respect low-end 4 GB RAM targets and PC safety caps.
