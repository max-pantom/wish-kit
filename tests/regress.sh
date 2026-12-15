#!/bin/sh
# Regression checks for: lock hook with an external core.hooksPath, viz log parsing (split columns), log scale.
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
[ "$fail" = 0 ] && echo "all passed" || echo "FAILED"
exit $fail
