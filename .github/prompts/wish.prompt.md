---
mode: agent
description: Wish programming. Turn an ambitious goal into a measured wish card, lock a proof you cannot edit, then loop until the target is hit.
---

Follow the `wish` skill. Read it from `.agents/skills/wish/SKILL.md`, `.claude/skills/wish/SKILL.md`, or `skills/wish/SKILL.md` (whichever exists) and follow it exactly.

The rough ask is whatever the user typed after `/wish`. If empty, ask in one line what to improve, then continue.

The first word may be a run mode: `quick` (short card, one-key Accept), `full` (default, the whole card), or `dry` (show the card, change nothing, never lock). Strip the mode word from the ask. No mode word uses `mode` in `.wish.json` (`quick` or `full`) if present, otherwise `full`. Separately, the word `viz` anywhere among the leading words turns on the visual report for this run (see the Visual report section of the skill); strip it too. It is off unless `viz` is typed or `"viz": true` is in `.wish.json`. If the leading words are `viz <slug>` and `<slug>` is an existing folder in `.wish/` with no ask after it, this is a report-only request: follow "Report on a finished wish" in the skill and do nothing else. If the leading words are `status` or `status <slug>` with no ask after it, follow "Status" in the skill (read-only) and do nothing else. If the ask has `--thread`, `--auto` or `--loop "until ..."`, or is only `resume`, also follow "Threads and loops" in the skill.

If no skill file exists:
1. Measure the baseline read-only. If the ask is vague, propose 2–3 measurable wishes and let the user pick.
2. Show a wish card: Goal, Now, Targets (2x, 10x, 100x), Proof (with an output-equivalence check + held-out inputs), Allowed, Off-limits, Budget.
3. Ask the user: `1 Accept · 2 Edit · 3 Cancel`. Change no repo files before Accept.
4. After Accept, write the proof under `bench/` or `tests/locked/`, verify it fails on broken output, commit as the lock, profile first, and loop. When 3 tries stall, rethink the architecture instead of polishing.
5. Never edit locked files after the lock commit, never special-case test inputs, never weaken checks.
6. End with a one-screen before-and-after report and a reviewer audit prompt. Never push or merge.
