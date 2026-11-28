# Contributing to 11th hour

Thank you for contributing to **11th hour**! This project is open source under the [MIT License](LICENSE).

## Getting Started

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/shxde777/11th-hour.git
   cd 11th-hour
   npm install
   ```
2. Start the local dev server:
   ```bash
   npm run dev        # http://localhost:5173 (add ?lab for the debug Lab)
   ```
3. Run the tests and build before opening a pull request:
   ```bash
   npm test
   npm run build
   ```

## Guidelines

- Read [CLAUDE.md](CLAUDE.md) for the codebase conventions, contracts, and testing rules.
- Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before changing cross-module APIs or events.
- Read [docs/STYLE.md](docs/STYLE.md) before adding or modifying visual elements, shaders, or glyphs.
- Read [docs/COMBAT.md](docs/COMBAT.md) before changing combat timings, tells, or boss moves.
- Keep `CHANGELOG.md` (`[Unreleased]`) and `src/ui/changelog.js` in sync (`node tests/changelogcheck.mjs .` verifies this).
- Ensure any newly added glyphs pass `node tests/glyphcheck.mjs .`.

## Licensing

By submitting a pull request or patch to this repository, you agree that your contributions will be licensed under the project's [MIT License](LICENSE). Third-party audio assets remain under their respective CC0 1.0 terms documented in [assets/audio/CREDITS.md](assets/audio/CREDITS.md).
