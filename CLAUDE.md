# Sandbound — notes for Claude

A first-person browser game (Vite 5 + Three.js 0.160, plain ES modules, Vitest). The full overview of the game, the
plan and every file is in `docs/PROJECT.md`; the detailed design is in
`docs/superpowers/specs/2026-12-03-sand-planet-design.md`.

## Way of working (designer's request)
- **Opus (the main session)** plans, writes the brief for each task, advises, steps in on repeat errors (the same
  problem failing twice), and gives the final sign-off: it reviews the diff, looks at the screenshots and runs the
  checks below before anything is committed.
- **Sonnet subagents write the code** from Opus's brief.
- **Haiku subagents search and check in parallel**: finding code, listing files, running tests or screenshots and
  reporting back. They don't edit.
- Small one-line fixes can be done directly by Opus when a subagent would cost more than the fix.

## Checks before every commit
- `npx vitest run` (all tests pass)
- `npx vite build`
- `node scripts/perf-check.mjs` → PASS
- Playwright screenshots of what changed (Chromium is preinstalled; launch with
  `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`); look at them before signing off.

## Repo habits
- Push finished work to both `claude/affectionate-hypatia-u8t6a6` and `main` (designer's request).
- Tuning numbers live in `src/config.js` and `src/game/upgrades.js`.
- `scratch/` (screenshots, test pages) and `dist/` are not committed.
- Keep the spec and README up to date when behaviour or controls change.
- Models (designer's request): no two parts may sit inside each other or share a face — touching boxes meet edge to edge
  or one clearly overlaps the other by a visible margin, never coplanar faces (they flicker / z-fight). Check close-up
  screenshots for flicker before sign-off.
