#!/bin/sh
# Regression checks for: lock hook with an external core.hooksPath, viz (log parsing, log scale, images, running it
# without installing), the --global install, and version stamps.
# Run: sh tests/regress.sh   (needs git and node; works in a temp dir, touches nothing else)
set -u
kit=$(cd "$(dirname "$0")/.." && pwd)
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT
export GIT_CONFIG_SYSTEM=/dev/null GIT_TERMINAL_PROMPT=0
fail=0
ok() { echo "ok   $1"; }
no() { echo "FAIL $1"; fail=1; }
check() { if eval "$2"; then ok "$1"; else no "$1"; fi; }

# ---- lock hook with a shared hooks folder outside the repo
mkdir -p "$t/shared" "$t/repo"
printf '#!/bin/sh\n[ "$(basename "$0")" = commit-msg ] || exit 9\nprintf "\\nChained\\n" >> "$1"\n' > "$t/shared/commit-msg"
printf '#!/bin/sh\necho ran >> "%s/pc.log"\n' "$t" > "$t/shared/pre-commit"; chmod +x "$t/shared"/*
printf '[core]\n\thooksPath = %s/shared\n[user]\n\temail = t@t\n\tname = t\n' "$t" > "$t/gitcfg"
export GIT_CONFIG_GLOBAL=$t/gitcfg
before=$(cat "$t/shared/commit-msg" "$t/shared/pre-commit" | cksum)
(cd "$t/repo" && git init -q && mkdir -p scripts bench && cp "$kit/scripts/wish-lock-check.sh" scripts/ && echo v1 > bench/p && git add -A && git commit -q -m lock)
(cd "$t/repo" && sh "$kit/scripts/install-wish-lock-hooks.sh" >/dev/null 2>&1)
check "hook: local core.hooksPath set, shared folder untouched" '[ "$(cd "$t/repo" && git config --local core.hooksPath)" != "" ] && [ "$before" = "$(cat "$t/shared/commit-msg" "$t/shared/pre-commit" | cksum)" ]'
(cd "$t/repo" && echo v2 > bench/p && git add -A)
check "hook: editing a locked file is blocked" '! (cd "$t/repo" && git commit -q -m edit >/dev/null 2>&1)'
(cd "$t/repo" && git reset -q --hard && echo x > a && git add a && git commit -q -m normal)
check "hook: normal commit passes and the shared commit-msg hook still ran" '(cd "$t/repo" && git log -1 --format=%B) | grep -q Chained'
check "hook: shared pre-commit still ran" '[ -s "$t/pc.log" ]'
(cd "$t/repo" && echo v3 > bench/p && git add -A && git commit -q -m "edit

wish-lock: approved")
check "hook: a human-approved edit goes through" '[ "$(cd "$t/repo" && git show HEAD:bench/p)" = v3 ]'
(cd "$t/repo" && sh "$kit/scripts/install-wish-lock-hooks.sh" --remove >/dev/null 2>&1)
check "hook: --remove restores the setup" '[ -z "$(cd "$t/repo" && git config --local core.hooksPath)" ] && [ ! -d "$t/repo/.git/wish-hooks" ]'

# ---- viz: split-column log, log scale
mkdir -p "$t/v/.wish/split" "$t/v/.wish/big"
cat > "$t/v/.wish/split/log.md" <<'E'
| # | idea | kind | FPS before | FPS after | Load (ms) | equivalence | kept |
|---|---|---|---|---|---|---|---|
| 1 | cull | polish | 24 | 41 | 3200 → 2900 | PASS | yes |
| 2 | atlas | polish | 41 | 40 | 2900 → 2950 | PASS | no |
| 3 | instancing | rethink | 41 | 118 | 2900 → 2100 | PASS | yes |
E
cat > "$t/v/.wish/big/runs.json" <<'E'
{"title":"t","slug":"big","metric":"fps","unit":"fps","lowerIsBetter":false,"baseline":24,"final":1900,
 "rungs":[{"label":"100x","value":3820}],"tries":[{"n":1,"idea":"a","kind":"polish","before":24,"after":41,"equivalence":"PASS","kept":true},{"n":2,"idea":"b","kind":"rethink","before":41,"after":1900,"equivalence":"PASS","kept":true}]}
E
(cd "$t/v" && node "$kit/scripts/wish-viz.mjs" split >/dev/null 2>&1; node "$kit/scripts/wish-viz.mjs" big >/dev/null 2>&1)
sp=$t/v/.wish/split/report.html; bg=$t/v/.wish/big/report.html
check "viz: split FPS/load log is read (headline 24 → 118)" '[ -f "$sp" ] && grep -q ">24</span>" "$sp" && grep -q ">118</span>" "$sp"'
check "viz: the second metric shows up as an extra figure" 'grep -q "3200 .* 2100" "$sp"'
check "viz: a 100x+ range draws on a log scale and says so" 'grep -q "height: log scale" "$bg"'
check "viz: a narrow range stays linear and says so" 'grep -q "height: linear scale" "$sp"'

# ---- viz: a log that starts with a baseline row 0 (no arrow in it), a try with no result, before/after images
mkdir -p "$t/v/.wish/row0" "$t/v/.wish/img/media"
cat > "$t/v/.wish/row0/log.md" <<'E'
| # | idea | polish or rethink | before → after | equivalence | kept |
|---|---|---|---|---|---|
| 0 | Locked baseline | baseline | `50.0%` (`144/288`) | PASS | baseline |
| 1 | index | rethink | `50.0% → 27.8%` (`144 → 80`) | PASS | kept |
| 2 | crashed | polish | n/a | FAIL | no |
| 3 | hybrid | rethink | `27.8% → 5.2%` (`80 → 15`) | PASS | kept |
E
printf '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"/>' > "$t/v/.wish/img/media/a.svg"
cat > "$t/v/.wish/img/runs.json" <<'E'
{"title":"t","slug":"img","metric":"bad","unit":"%","baseline":50,"tries":[{"n":1,"idea":"a","before":50,"after":5,"equivalence":"PASS","kept":true}],
 "beforeAfter":[{"label":"night <car>","before":"media/a.svg","after":"media/a.svg"},{"label":"gone","before":"media/a.svg","after":"media/none.png"}]}
E
cli="node $kit/bin/wish-kit.mjs"
(cd "$t/v" && $cli viz row0 >/dev/null 2>&1); r0=$t/v/.wish/row0/report.html
check "viz: 'wish-kit viz <slug>' works in a folder with nothing installed" '[ -f "$r0" ] && [ ! -d "$t/v/scripts" ]'
check "viz: a log with a baseline row 0 is read (50 → 5.2, 3 tries, no NaN)" 'grep -q ">50 %</span>" "$r0" && grep -q ">5.2 %</span>" "$r0" && grep -q "3 tries, 2 kept" "$r0" && ! grep -q "NaN" "$r0"'
(cd "$t/v" && $cli viz img >"$t/img.out" 2>&1); im=$t/v/.wish/img/report.html
check "viz: before/after images are embedded, labels escaped" '[ "$(grep -o "src=\"data:image/svg+xml;base64" "$im" | wc -l | tr -d " ")" = 2 ] && grep -q "night &lt;car&gt;" "$im"'
check "viz: a missing image is left out and reported" '! grep -q ">gone<" "$im" && grep -q "not found.*none.png" "$t/img.out"'
(cd "$t/v" && $cli viz nope >/dev/null 2>&1); check "viz: an unknown slug exits 2 through the CLI" '[ '$?' = 2 ]'

# ---- viz: what the ratio is called
lab() { printf '{"title":"t","slug":"w","metric":"m","unit":"%s","baseline":50,%s"tries":[{"n":1,"idea":"a","before":50,"after":5,"kept":true}]}' "$1" "$2" > "$t/v/.wish/img/runs.json"; (cd "$t/v" && $cli viz img >/dev/null 2>&1); grep -o '10x</span><span class="l">[^<]*' "$im" | sed 's/.*>//'; }
check "viz: a rate is 'lower', a size 'smaller', and improvement overrides" '[ "$(lab % "")" = lower ] && [ "$(lab KB "")" = smaller ] && [ "$(lab % "\"improvement\":\"fewer bad results\",")" = "fewer bad results" ]'

# ---- status: a wish running in its own worktree, seen from the main tree
s=$t/st; mkdir -p "$s"
(cd "$s" && git init -q && git commit -q --allow-empty -m init && git worktree add -q ../st-w -b wish/fast && cd ../st-w && mkdir -p bench/fast .wish/fast && echo p > bench/fast/run.sh && git add bench && git commit -q -m "wish(fast): lock proof")
printf '{"title":"Fast","slug":"fast","unit":"s","baseline":40,"lockSha":"%s","status":"running","startedAt":"2026-01-01T00:00:00Z","budget":"3 hours or 40 tries","rungs":[{"label":"2x","value":20},{"label":"10x","value":4}],"tries":[{"n":1,"idea":"a","before":40,"after":10,"kept":true}]}' "$(git -C "$t/st-w" rev-parse HEAD)" > "$t/st-w/.wish/fast/runs.json"
git -C "$t/st-w" commit -q --allow-empty -m "wish(fast): try 2 WIP: parallel"
(cd "$s" && $cli status > "$t/st.out" 2>&1)
check "status: number, next rung, tries, current try and lock, across worktrees" 'grep -q "10 s .*4.0x" "$t/st.out" && grep -q "10x at 4 s" "$t/st.out" && grep -q "1 of 40, 1 kept" "$t/st.out" && grep -q "try 2: parallel" "$t/st.out" && grep -q "unchanged" "$t/st.out"'
echo x >> "$t/st-w/bench/fast/run.sh"; (cd "$s" && $cli status fast > "$t/st.out" 2>&1)
check "status: says when a locked file changed" 'grep -q "CHANGED" "$t/st.out"'
(cd "$s" && $cli status nope >/dev/null 2>&1); check "status: an unknown slug exits 2" '[ '$?' = 2 ]'

# ---- status: a thread with a step done, one running and one waiting, and a loop
h=$t/th; mkdir -p "$h/.wish/b"; (cd "$h" && git init -q)
(cd "$h" && $cli status >/dev/null 2>&1); check "status: no thread and no wish exits 2" '[ '$?' = 2 ]'
printf '{"title":"Roadmap","status":"%s","auto":true,"steps":[{"n":1,"slug":"a","goal":"faster export","status":"done","result":"900 → 80 ms"},{"n":2,"slug":"b","goal":"smaller bundle","status":"running","doneWhen":"size <= 200 KB"},{"n":3,"slug":"c","goal":"add --json","status":"waiting","doneWhen":"check passes"}]}' paused > "$h/.wish/thread.json"
(cd "$h" && $cli status > "$t/th.out" 2>&1)
check "status: lists the steps of a thread, even before the first wish has files" 'grep -q "Roadmap \[paused, auto\] 1 of 3 done" "$t/th.out" && grep -q "ok 1. faster export .*900 → 80 ms" "$t/th.out" && grep -q "running, done when size" "$t/th.out" && grep -q "3. add --json .*waiting" "$t/th.out" && grep -q "/wish resume" "$t/th.out"'
printf '{"title":"B","slug":"b","unit":"KB","baseline":400,"status":"running","loop":{"until":"size < 200 KB","round":2,"maxRounds":5},"tries":[]}' > "$h/.wish/b/runs.json"
(cd "$h" && $cli status > "$t/th.out" 2>&1)
check "status: the thread comes first, then the current wish with its loop round" 'head -1 "$t/th.out" | grep -q "^thread: " && grep -q "wish b: B" "$t/th.out" && grep -q "until size < 200 KB, round 2 of 5" "$t/th.out"'
(cd "$h" && $cli status b > "$t/th.out" 2>&1); check "status: a slug shows only that wish" '! grep -q "^thread" "$t/th.out" && grep -q "wish b: B" "$t/th.out"'
printf '{"title":' > "$h/.wish/thread.json"; (cd "$h" && $cli status > "$t/th.out" 2>&1)
check "status: a broken thread.json is reported and the wish still shows" 'grep -q "not valid JSON" "$t/th.out" && grep -q "wish b: B" "$t/th.out"'

# ---- --global, in a fake home folder, with both installers
for tool in bin sh; do
  h=$t/home_$tool; mkdir -p "$h/.agents/skills/wish" "$h/.cursor/skills" "$h/linked"; echo old > "$h/.agents/skills/wish/SKILL.md"
  cp "$kit/skills/wish/SKILL.md" "$h/linked/"; ln -s "$h/linked" "$h/.cursor/skills/wish"
  mkdir -p "$t/g_$tool"; (cd "$t/g_$tool" && git init -q)
  if [ $tool = bin ]; then run="$cli"; else run="sh $kit/scripts/install.sh"; fi
  (cd "$t/g_$tool" && HOME=$h $run --no-hook >"$t/g.out" 2>&1)
  check "global ($tool): a repo install points out the stale home copy only" 'grep -q "in:* ~/.agents/skills/wish; agents may" "$t/g.out"'
  (cd "$t" && HOME=$h $run --global >/dev/null 2>&1)
  check "global ($tool): updates existing copies only, renderer included, symlink kept" 'cmp -s "$h/.agents/skills/wish/SKILL.md" "$kit/skills/wish/SKILL.md" && [ -f "$h/.agents/skills/wish/scripts/wish-viz-fonts.mjs" ] && [ ! -d "$h/.claude" ] && [ -L "$h/.cursor/skills/wish" ]'
  (cd "$t/g_$tool" && HOME=$h $run --no-hook >"$t/g.out" 2>&1)
  check "global ($tool): no stale note once updated" '! grep -q "different version" "$t/g.out"'
  (HOME=$t/new_$tool; export HOME; mkdir -p "$HOME"; cd "$t" && $run --global >/dev/null 2>&1)
  check "global ($tool): with no copies yet, installs for Claude with its command" '[ -f "$t/new_$tool/.claude/skills/wish/SKILL.md" ] && [ -f "$t/new_$tool/.claude/commands/wish.md" ] && [ ! -d "$t/new_$tool/.agents" ]'
done
check "threads: every agent command points at the section, and it exists" 'grep -q "^## Threads and loops" "$kit/skills/wish/SKILL.md" && [ "$(cd "$kit" && grep -l "Threads and loops" .claude/commands/wish.md .cursor/commands/wish.md .github/prompts/wish.prompt.md .windsurf/workflows/wish.md | wc -l | tr -d " ")" = 4 ]'
check "version: package.json and SKILL.md agree" 'grep -q "version: \"$($cli --version)\"" "$kit/skills/wish/SKILL.md" && grep -q "^Skill version: $($cli --version)$" "$kit/skills/wish/SKILL.md"'
[ "$fail" = 0 ] && echo "all passed" || echo "FAILED"
exit $fail
