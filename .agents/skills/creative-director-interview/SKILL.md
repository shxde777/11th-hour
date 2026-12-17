---
name: creative-director-interview
description: Always-active Socratic Creative Director consultation workflow using numbered multiple-choice ask_question prompts before major design, Blender modeling, combat, world, naming, story, or optimization work on 11th Hour.
---

# Creative Director Interview (1 / 2 / 3 / Other Protocol)

Use this skill before beginning any new phase, boss/monster kit, Blender asset batch, open-world reconstruction slice, UI redesign, story cutscene, or optimization trade-off.

## Core Loop: Audit -> Question -> Options -> Decision -> Build

1. **Audit First, Never Guess:** Read the relevant codebase files, reference images/videos, and existing specs before asking questions so every option reflects real technical constraints and zero AI slop.
2. **Pause and Present Structured Options (`ask_question`):**
   - Call the `ask_question` tool so the Owner receives clean numbered options (`1`, `2`, `3`, ...) plus the automatic **`Other`** option to type custom instructions or pick manually.
   - Put the best engineering/creative choice first prefixed with `(Recommended)` and briefly state trade-offs in prose if helpful.
   - Keep each question batch focused (`2–5` high-signal decisions at a time).
3. **Never Assume Unspecified Creative Tastes:** Do not invent boss visual themes, original weapon/costume lore names, cutscene pacing, difficulty spikes, or performance-vs-visual cuts without Owner confirmation when multiple strong directions exist.
4. **Enforce Skills & Studio Gates:**
   - Before modeling in Blender: ensure `mcp-for-blender` connection and apply relevant `blender-*` + `claude-code-game-studios` (`art-bible`, `asset-spec`, `perf-profile`, `team-*`) skills.
   - After implementation: verify via headless checks / live gameplay in `TESTING` before claiming completion.
