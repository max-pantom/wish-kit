# Changelog

All notable changes to wish. Versions follow [semver](https://semver.org/) while pre-1.0: a minor bump may change defaults, and any such change is listed under **Changed**.

## 0.2.0 (2026-12-15)

### Added
- **Visual report (opt-in).** `/wish viz <ask>` or `"viz": true` in `.wish.json` draws a finished run as an isometric line illustration in `.wish/<slug>/report.html`: a block per try, ladder rungs, the best-so-far line, bars for other metrics that moved. Needs no dependencies and honours reduced motion.
- **`/wish viz <slug>`** builds the report for a wish that already finished, with no code changes and no lock.
- **Log scale.** Heights go log when values span 50x or more (force with `"scale": "log"` or `"linear"`), and the figure says which scale it used.
- **`runs.json`.** Every wish keeps `.wish/<slug>/runs.json` after each try: one headline metric plus any number of extras. The viz log parser also reads split-column logs (`before → after` cells, or `<name> before` / `<name> after` pairs).
- **Commit per try.** Each try is committed as `try <n> WIP` before it is measured. Rejected tries are saved as patches in `.wish/<slug>/tries/`; resuming picks up an unfinished try.
- **Measurement notes.** Phase 1 hunts measurement artifacts (for example, reading response bodies alone changed timings by about 2x) and records them on the card, in the proof header and in `wish.md`.
- **`install-wish-lock-hooks.sh --remove`**, and `tests/regress.sh` (hook chain, split-column logs, log scale).

### Changed
- **Smaller default install.** About 570 lines and 39 KB, down from 1,333 lines and 254 KB. It installs only the agents the repo already uses (Claude if none) and no longer copies the viz files unless you pass `--viz` or already have them. `--agents all` still installs everything. Embedded report fonts are subset (about 57 KB with the script, was 181 KB).
- **The lock hook works with a shared `core.hooksPath`.** A per-clone folder in `.git/` runs the lock check, then your shared hooks unchanged. Shared hooks are never edited or renamed.
- **`.wish.json` is documented** (what it is for, and the card says when a value came from it).

### Fixed
- The installers overwrote an existing `.wish.json`; they now merge into it.
- The CI lock check failed with "base is not a commit" after a force-push; it now checks the full history instead.

## 0.1.0 (2026-12-12)

First release.

- `/wish <ask>` for Claude Code, Cursor, Codex and other agents: measure a baseline, show a wish card, wait for Accept, lock a proof in `bench/` or `tests/locked/`, then loop until the target is hit.
- Run modes `quick`, `full` and `dry`, and repo defaults in `.wish.json`.
- The proof lock: a local `commit-msg` hook and a GitHub Actions check that block edits to locked files unless a human adds `wish-lock: approved`.
- One-command installer (`npx github:max-pantom/wish-kit`, or `install.sh`) and the explainer site at wish.primitive8.cc.
