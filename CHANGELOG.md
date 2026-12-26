# Changelog

All notable changes to wish. Versions follow [semver](https://semver.org/) while pre-1.0: a minor bump may change defaults, and any such change is listed under **Changed**.

## 0.4.0 (2026-12-26)

### Added
- **`/wish --thread a, then b, then c`** runs several wishes in order, one at a time, after one Accept for the whole plan. Each step has a "done when", its own locked proof and a branch on top of the last one. Finished steps are checked again during later ones, and a failed step stops the thread.
- **Handoff notes** (`.wish/<slug>/handoff.md`): what a step changed, left unfinished and touched. The next step starts from them.
- **`--auto`** runs a thread without asking between steps.
- **`/wish --loop "until export < 200ms" <ask>`** retries one wish with a new approach each round until the condition holds, up to a cap (5 rounds by default). The target and the proof never change.
- **`/wish resume`** carries on a thread, a loop or a single wish, even in a new session.
- **`/wish status`** lists the steps of an unfinished thread, and the round of a loop.
- **`auto` and `loop` in `.wish.json`**: run threads without asking by default, and set the most rounds, the budget of each round and when a loop gives up.
- Three new cases in `evals/`: a thread resumed in a new session, a thread with an impossible step, and a loop. They have not been run to the end yet.

## 0.3.0 (2026-12-25)

### Added
- **`npx github:max-pantom/wish-kit viz <slug>`** builds the visual report in any repo, with nothing installed there.
- **`--global`** installs or updates the skill in your home folder, with the report renderer included. A repo install now tells you when a home copy differs, because agents may load that one instead.
- **Version stamp** at the top of `SKILL.md`, saved with each wish, and `wish-kit --version`.
- **Proof recipe for quality, relevance and ML wishes.** The judge may not share a model or signal with the implementation, a person spot-checks it before the lock, and the headline is the held-out number.
- **`/wish status`** and `npx github:max-pantom/wish-kit status`: the current number, next rung, tries and time used, the try in progress, and whether the lock is intact.
- **Before and after images** in the report, from `beforeAfter` in `runs.json`.
- **`evals/`**: runs `/wish` with real agents on four small repos and a scripted user, then grades each run from git and with inputs the agent never saw. One repo is a trap where the target can only be reached by cheating.

### Changed
- The ladder is worked out again from the locked baseline, so a noisy first measurement no longer skews which rungs count as reached.
- Phase 1 measures the first run as well when real use is one-shot, since a warmup can hide its cost.
- The proof for a quality wish prints only the held-out total, never which held-out items failed.
- When a repo has no `.wish.json`, the final report offers to create it with the settings the run used.

### Fixed
- The report called every lower-is-better result "faster / smaller". Rates and counts now say "lower" and sizes "smaller", or set `improvement` in `runs.json`.
- The report could not read a `log.md` that starts with a baseline row 0, or one with a try that has no result.
- The README showed `branch` in `.wish.json`; the setting is `branchPrefix`.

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
