---
description: Wish programming. Turn a rough ask into a measured wish card, lock a proof the agent can't edit, then loop until the target is hit.
argument-hint: "[rough ask]"
---

Follow the `wish` skill. Read it from `.claude/skills/wish/SKILL.md`, `skills/wish/SKILL.md`, or `~/.claude/skills/wish/SKILL.md` (whichever exists) and follow it exactly.

The rough ask is: $ARGUMENTS

If that is empty, ask me in one line what to improve, then continue.

The first word of the ask may be a run mode: `quick` (short card, one-key Accept), `full` (default, the whole card) or `dry` (show the card, change nothing, never lock). Strip the mode word from the ask. No mode word means the `mode` in `.wish.json` at the repo root (`quick` or `full`) if that file exists, otherwise full. Separately, the word `viz` anywhere among the leading words turns on the visual report for this run (see the Visual report section of the skill); strip it too. It is off unless `viz` is typed or `"viz": true` is in `.wish.json`. If the leading words are `viz <slug>` and `<slug>` is an existing folder in `.wish/` with no ask after it, this is a report-only request: follow "Report on a finished wish" in the skill and do nothing else. If the leading words are `status` or `status <slug>` with no ask after it, follow "Status" in the skill (read-only) and do nothing else. If the ask has `--thread`, `--auto` or `--loop "until ..."`, or is only `resume`, also follow "Threads and loops" in the skill.

If no skill file exists, do this:
1. Measure the baseline read-only. If the ask is vague, propose 2 or 3 measurable wishes and let me pick.
2. Show a wish card: Goal, Now, Targets (2x, 10x, 100x), Proof (with an output-equivalence check), Allowed (big rewrites, parallelism, caching, native/WASM), Off-limits, Budget.
3. Ask with AskUserQuestion: Accept / Edit / Cancel. If that tool is unavailable, print `1 Accept · 2 Edit · 3 Cancel`.
4. Change no code before Accept. After Accept, write the proof to `bench/` or `tests/locked/`, commit it as the lock, profile first, and loop. When progress plateaus, don't polish, rethink. One line per milestone; log every attempt to `.wish/<slug>/log.md`.
5. Never edit locked files after the lock, never special-case test inputs, never weaken checks.
6. End with a before-and-after report: numbers, rung reached, what changed, risks. Suggest a reviewer pass for gaming. Don't push or merge.
