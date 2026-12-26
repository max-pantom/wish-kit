# Wish

**Wish programming for coding agents.**

Give your coding agent an ambitious, slightly delusional goal — *"make this 100x faster"*, *"delete half the codebase without breaking anything"*, or *"turn every bug we've ever fixed into a property test"*.

Wish makes the agent measure first, show you a contract before touching a single file, lock a proof it cannot edit, and loop through real hypotheses until it hits the target.

**[wish.primitive8.cc](https://wish.primitive8.cc)** · [llms.txt](https://wish.primitive8.cc/llms.txt)

---

## Install

Run one command from the root of your git repository:

```bash
npx github:max-pantom/wish-kit
```

Or with `curl`:

```bash
curl -fsSL https://raw.githubusercontent.com/max-pantom/wish-kit/main/scripts/install.sh | sh
```

Then review the added files and commit them. Nothing is committed or pushed for you.

### Installer options

```bash
npx github:max-pantom/wish-kit --agents all --mode quick --budget 25 --worktree
```

| Flag | What it does |
| --- | --- |
| `--agents <list>` | Agents to install: `claude,cursor,codex,opencode,windsurf,copilot` or `all` (default: the agents your repo already uses (`.claude`, `.cursor`, `.agents`, `.windsurf`), or just Claude if none) |
| `--mode quick\|full` | Write a default run mode into `.wish.json` |
| `--budget <n>` | Set default try cap (e.g. `20`, `40`, `60`) in `.wish.json` |
| `--branch <prefix>` | Set wish branch prefix (default: `wish/`) |
| `--worktree` | Always run wishes in a sibling git worktree |
| `--viz` | Add the visual report (`scripts/wish-viz.mjs`, not installed otherwise) and turn it on by default (`"viz": true`) |
| `--global` | Install or update the skill in your home folder (`~/.claude`, `~/.cursor`, `~/.agents`) instead of a repo. Updates the copies you already have, or installs for Claude if there are none |
| `--no-ci` | Skip `.github/workflows/wish-lock.yml` |
| `--no-hook` | Skip the local `commit-msg` git hook |

Re-run the installer anytime to update the kit in place. Agents can also load a copy of the skill from your home folder, and an old one there silently runs old rules: the installer tells you if it finds one that differs, and `npx github:max-pantom/wish-kit --global` updates it. The version is at the top of `SKILL.md`.

---

## How it works

1. **Measure first (read-only).** You type `/wish make exporting 10x faster`. Before editing anything, the agent measures your unmodified baseline. If your ask is vague (like *"make it feel snappier"*), it measures 2–3 concrete candidates and lets you pick one.
2. **Review the wish card.** The agent presents a one-screen contract: **Goal**, **Now**, **Targets** (`2x / 10x / 100x` with honest physical floors), **Proof** (including output-equivalence + held-out inputs), **Allowed**, **Off-limits**, and **Budget**. You choose **Accept**, **Edit**, or **Cancel**. Nothing changes until you press Accept.
3. **Lock the proof.** After Accept, the agent branches (`wish/<slug>`), writes the benchmark or test under `bench/` or `tests/locked/`, verifies it fails when output is deliberately broken, and commits it as the locked scoreboard.
4. **Loop & rethink.** Every try follows **Profile → Try → Proof → Keep or revert → Rethink**. A try is kept only if output equivalence passes and the gain beats `2x` the measured noise. If three tries move the needle by less than 10%, the agent must stop micro-tuning and switch architectures.
5. **Before-and-after report.** You get a one-screen summary of the baseline, final number, rung reached, what changed, risks, and a reviewer pass prompt to audit for gaming. Nothing is pushed or merged automatically.

---

## How the agent files work

Wish is plain Markdown instructions + two tiny POSIX shell scripts — no runtime daemon, no vendor lock-in. Here is what lives in this repo and how each coding agent picks it up:

| Agent | How you invoke it | Files installed in your repo |
| --- | --- | --- |
| **Claude Code** | `/wish <goal>` | `.claude/skills/wish/SKILL.md`, `.claude/commands/wish.md` |
| **Cursor** | `/wish <goal>` | `.cursor/skills/wish/SKILL.md`, `.cursor/commands/wish.md`, `AGENTS.md` |
| **Codex** | `$wish <goal>` or `wish: <goal>` | `.agents/skills/wish/SKILL.md`, `AGENTS.md` |
| **OpenCode / Antigravity / Amp** | `/wish <goal>` or `wish: <goal>` | `.agents/skills/wish/SKILL.md`, `AGENTS.md` |
| **Windsurf** | `/wish <goal>` | `.windsurf/workflows/wish.md`, `AGENTS.md` |
| **GitHub Copilot** | `/wish <goal>` (Agent mode) | `.github/prompts/wish.prompt.md`, `AGENTS.md` |

### Inside this repository

```text
skills/wish/SKILL.md               # The core Wish procedure shared across all agents
.claude/commands/wish.md           # Claude Code /wish slash command
.cursor/commands/wish.md           # Cursor /wish command
.windsurf/workflows/wish.md        # Windsurf /wish workflow
.github/prompts/wish.prompt.md     # GitHub Copilot /wish prompt file
agents-snippet.md                  # Section appended once to your repo's AGENTS.md
scripts/wish-lock-check.sh         # POSIX shell check that blocks edits to locked proofs
scripts/install-wish-lock-hooks.sh # Installs the local commit-msg git hook safely
evals/                             # Real-agent tests of the skill (not installed)
scripts/install.sh                 # Curl-friendly installer
bin/wish-kit.mjs                   # npx CLI installer
.github/workflows/wish-lock.yml    # GitHub Actions CI enforcement for locked proofs
site/                              # Explainer site (wish.primitive8.cc)
```

---

## Run modes

Add a mode word right after `/wish`:

- **`/wish quick <goal>`** — Compact 5-line card and one Accept, backed by the exact same locked proof and equivalence check.
- **`/wish full <goal>`** (default) — All 7 fields on the wish card.
- **`/wish dry <goal>`** — Measures and previews the full card, then stops. Never locks, never branches, changes nothing.

### Threads: one wish after another

```
/wish --thread make the export 5x faster, then cut the bundle by 40%, then add a --json flag
```

You review one plan and press Accept once. Wish then runs the steps **one at a time**, each with its own locked proof and its own branch on top of the last.

- **Done when.** Every step ends on something a command can decide: a number, tests passing, a build succeeding. If a step fails, the thread stops and tells you. Later steps don't start.
- **Handoffs.** A finished step writes a short note (what changed, what's unfinished, files touched, what to be careful with), and the next step starts from it.
- **Earlier wins stay won.** Every finished step's proof runs again during the later ones. A try that breaks one is rejected.

| Command | What it does |
| --- | --- |
| `/wish --thread a, then b` | Runs in order, and asks before starting each next step |
| `/wish --thread --auto a, then b` | Doesn't ask between steps. Still stops when one fails |
| `/wish --loop "until export < 200ms" make the export faster` | One wish, retried with a new approach each round until it gets there. At most 5 rounds unless you say otherwise. It rewrites the approach, never the target or the proof |
| `/wish resume` | Carries on where a thread, loop or wish stopped, even in a new session |

The state is in `.wish/thread.json`, so closing the session or hitting a usage limit loses nothing. A thread can't restart itself, though: it needs an open agent session, and someone to type `/wish resume` if that session ends.

### Team defaults (`.wish.json`)

Commit a `.wish.json` file at the root of your repo to share defaults across your team:

```json
{
  "mode": "quick",
  "budget": "3 hours or 40 tries",
  "branchPrefix": "wish/",
  "worktree": false,
  "viz": false,
  "auto": false,
  "loop": { "maxRounds": 5, "roundBudget": "10 tries", "stopAfter": 2 }
}
```

Every setting is optional. What you type after `/wish` always overrides `.wish.json` for that run.

| Setting | What it does | Default |
| --- | --- | --- |
| `mode` | `quick` shows a short card, `full` the whole one | `full` |
| `budget` | When a wish gives up: a time, a number of tries, or both | 3 hours or 40 tries |
| `branchPrefix` | What wish branches start with | `wish/` |
| `worktree` | `true` always works in a separate git worktree | `false`: only when you have uncommitted changes |
| `viz` | `true` makes the visual report after every wish | `false` |
| `auto` | `true` runs threads without asking between steps (`--no-auto` turns it off for one run) | `false` |
| `loop.maxRounds` | Most rounds a `--loop` gets | 5 |
| `loop.roundBudget` | Budget for each round | same as `budget` |
| `loop.stopAfter` | Rounds in a row without a gain before the loop gives up | 2 |

### Visual report (opt-in)

Off by default. Add the word `viz` (`/wish viz <goal>`, `/wish quick viz <goal>`) or set `"viz": true` in `.wish.json`, and when the wish finishes you get `.wish/<slug>/report.html`: one self-contained file with before / after / ratio, the run drawn left to right as a step line (kept, reverted and rejected tries, ladder rungs as dashed lines), bars for other numbers that moved, and the table of tries. It reads `.wish/<slug>/runs.json`, which the agent keeps while it works. Zero dependencies, and no motion if you prefer reduced motion. It is not installed unless you pass `--viz` (a default install is about 650 lines and 53 KB; viz adds about 410 lines and 59 KB). For visual wishes (UI, images, search results) the agent can add before and after screenshots, shown side by side.

Build or re-render a report in any repo, with nothing installed there (no slug means the latest wish):

```sh
npx github:max-pantom/wish-kit viz <slug> --open
```

**Already installed wish?** Re-run the installer, it updates in place and keeps your existing `.wish.json` (it only changes the flags you pass):

```sh
npx github:max-pantom/wish-kit --viz          # update and turn viz on by default
npx github:max-pantom/wish-kit                # update only; viz files are refreshed if you already have them
```

No `.wish.json` is fine: it is optional and lives in the repo root (not inside `.wish/`). Without it you get `full` mode and viz off; type `viz` after `/wish` for a single run. A wish that finished before you updated can still get a report:

- `/wish viz <slug>` (for example `/wish viz faster-export`): the agent reads that wish's card and log, fills in the rungs and title, and builds the full report. It changes no code and locks nothing.
- or `npx github:max-pantom/wish-kit viz <slug>`: no agent, a plainer chart rebuilt from `.wish/<slug>/log.md` only (no rungs, no extra figures).

### Status

`/wish status`, or in another terminal while a wish is running:

```sh
npx github:max-pantom/wish-kit status [slug]
```

One read-only screen: the current number, the next rung, tries and time used, the try in progress, and whether the locked files changed. It also finds wishes running in another worktree of the repo.

---

## How a run is recorded

- **Every try is committed before it is measured** (`wish(<slug>): try 4 WIP: <idea>`), so an interrupted run never leaves work only in the tree. Kept tries are reworded with their result; rejected ones are saved as patches in `.wish/<slug>/tries/` and reset. Resuming picks up an unfinished WIP try instead of starting over.
- **`.wish/<slug>/runs.json`** is kept after every try, with or without viz: one headline metric plus any number of extras (FPS and load time, latency and memory). Tools read it instead of guessing at table columns. `.wish/<slug>/log.md` stays the human-readable log.
- **Measurement notes.** Before locking the proof, the agent times the same work the cheap way and the way the proof does it, and writes down differences above 10% (for example "reading response bodies alone changed timings by about 2x") on the card, in the proof's header and in `wish.md`.
- **`.wish.json`** is the optional repo-root file that sets this repo's defaults (mode, budget, branch prefix, worktree, viz, threads and loops) so nobody types them each run; the card says when a value came from it.
- **Report scale.** The viz report uses a log scale automatically when values span 50x or more (set `"scale": "log"` or `"linear"` in `runs.json` to force one) and says which scale it used on the figure.

---

## The proof lock

Pushed hard, coding agents are great at accidentally cheating — loosening a tolerance, shrinking a fixture, or skipping an assertion.

Wish prevents that mechanically:

- Locked paths default to `bench/` and `tests/locked/` (override with `WISH_LOCKED_PATHS`).
- **Adding** a new proof file is allowed.
- **Modifying, deleting, renaming, or changing the mode** of an existing locked file fails both the local `commit-msg` hook and GitHub Actions CI — unless a human includes `wish-lock: approved` in the commit message or PR description.
- Teammates cloning your repo run `sh scripts/install-wish-lock-hooks.sh` once for local protection. It never edits, renames or overwrites anyone's hook file. If you use a shared or global `core.hooksPath` (a hooks folder outside the repo), it still enforces the lock: it makes a small folder inside `.git/` that runs the lock check and then runs your shared hooks unchanged, and points this clone's `core.hooksPath` at it (your global git config is not touched). `sh scripts/install-wish-lock-hooks.sh --remove` undoes that. CI enforces the lock on every push either way.

---

## Example wish card

```text
> /wish make exporting the icon set faster

Wish: Faster icon export
Goal:       Cut the time to export the full icon set.
Now:        41 s to export 500 icons as SVG + PNG (median of 5 runs, after 1 warmup)
Targets:    2x → 20 s · 10x → 4 s · 100x → 0.4 s (100x doubtful: file writes alone take ~0.3 s)
Proof:      bench/export/run.sh exports the same 500 icons to a temp folder and times it.
            Equivalence: SHA-256 of every SVG and PNG must match baseline + 100 held-out icons.
Allowed:    big rewrites, worker threads, cold-safe caching, native/WASM SVG optimizer
Off-limits: bench/, tests/locked/, export format and file names, CLI flags, how icons look
Budget:     3 hours or 40 tries

Accept? [Accept / Edit / Cancel]
```

---

## Site development

The explainer site lives in `site/` (Vite + TypeScript, zero framework, code-generated isometric SVG illustrations):

```bash
npm install
npm run site:dev       # local dev server
npm run site:build     # type-check + build to site/dist
npm run site:preview   # serve the build on :8765
npm run site:deploy    # build and deploy to Cloudflare Pages
```

---

## Credits

Wish is built on an idea from lauren ([@poteto](https://x.com/poteto)), whose post [*"your prompts should feel a little delusional"*](https://x.com/poteto/status/2126754224843473374) started it. The kit is our packaging; the method is hers.

## License

[MIT](./LICENSE) © 2026 Primitive 8
