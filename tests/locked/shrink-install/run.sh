#!/bin/sh
# Locked proof for the wish "shrink the install by 50%, especially viz".
#
# Measures what a default install adds to a fresh repo (lines AND bytes) and how big viz is,
# and checks equivalence: the viz report markup (style and script stripped) is hash-identical
# on fixtures, and installer behaviour is unchanged. Prints one summary line, exits non-zero on FAIL.
#
#   lines=<n> bytes=<n> viz_lines=<n> viz_bytes=<n> hit_total_lines=<yes|no> ... equivalence=<PASS|FAIL>
set -u

here=$(cd "$(dirname "$0")" && pwd)
kit=$(cd "$here/../../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null GIT_TERMINAL_PROMPT=0

# Ladder (half of the numbers measured before the wish).
T_LINES=667; T_BYTES=127000; V_LINES=185; V_BYTES=90000

hash() { if command -v sha256sum >/dev/null 2>&1; then sha256sum; else shasum -a 256; fi | cut -d' ' -f1; }
res=$tmp/res.txt; : > "$res"
emit() { printf '%s %s\n' "$1" "$2" >> "$res"; }

fresh() {
  d=$tmp/$1; rm -rf "$d"; mkdir -p "$d"
  git -C "$d" init -q
  git -C "$d" -c user.email=t@t -c user.name=t commit -q --allow-empty -m init
  echo "$d"
}
inst() { # inst <bin|sh> <dir> args...
  tool=$1; d=$2; shift 2
  if [ "$tool" = bin ]; then (cd "$d" && node "$kit/bin/wish-kit.mjs" --no-hook "$@"); else (cd "$d" && sh "$kit/scripts/install.sh" --no-hook "$@"); fi
}
files() { (cd "$1" && git add -A -f >/dev/null 2>&1 && git diff --cached --name-only | sort); }
canon() { node -e 'const s=(o)=>o&&typeof o==="object"&&!Array.isArray(o)?Object.fromEntries(Object.keys(o).sort().map(k=>[k,s(o[k])])):o;process.stdout.write(JSON.stringify(s(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")))))' "$1" 2>/dev/null || echo INVALID; }
strip() { node -e 'process.stdout.write(require("fs").readFileSync(process.argv[1],"utf8").replace(/<style>[\s\S]*?<\/style>/,"").replace(/<script>[\s\S]*?<\/script>/,""))' "$1"; }

# ---------------------------------------------------------------- metrics (default install, empty repo)
m1=$(fresh m1); inst bin "$m1" >/dev/null 2>&1 || { echo "metric=n/a equivalence=FAIL (default install failed)"; exit 1; }
(cd "$m1" && git add -A -f >/dev/null 2>&1)
lines=$(cd "$m1" && git diff --cached --numstat | awk '{s+=$1} END{print s+0}')
bytes=$(cd "$m1" && git diff --cached --name-only | while read -r f; do wc -c < "$f"; done | awk '{s+=$1} END{print s+0}')

# viz footprint: the viz scripts a `--viz` install puts in the repo
m2=$(fresh m2); inst bin "$m2" --viz >/dev/null 2>&1 || emit viz-install FAILED
vl=0; vb=0
for f in "$m2"/scripts/wish-viz*.mjs; do
  [ -f "$f" ] || continue
  vl=$((vl + $(wc -l < "$f"))); vb=$((vb + $(wc -c < "$f")))
done
[ -f "$m2/scripts/wish-viz.mjs" ] || emit viz-script MISSING

# ---------------------------------------------------------------- equivalence A: viz report markup, run from the --viz install
for fx in demo heldout old; do
  w=$tmp/run_$fx; mkdir -p "$w/.wish/$fx"
  for g in runs.json log.md; do [ -f "$here/fixtures/$fx/$g" ] && cp "$here/fixtures/$fx/$g" "$w/.wish/$fx/$g"; done
  (cd "$w" && node "$m2/scripts/wish-viz.mjs" "$fx" >/dev/null 2>&1); rc=$?
  emit "viz:$fx:rc" "$rc"
  [ -f "$w/.wish/$fx/report.html" ] && emit "viz:$fx" "$(strip "$w/.wish/$fx/report.html" | hash)" || emit "viz:$fx" NOFILE
done
# no argument: latest wish in .wish/
(cd "$tmp/run_heldout" && node "$m2/scripts/wish-viz.mjs" >/dev/null 2>&1); emit viz:noarg:rc $?
emit viz:noarg "$(strip "$tmp/run_heldout/.wish/heldout/report.html" | hash)"
# unknown wish: exit 2
(cd "$tmp/run_demo" && node "$m2/scripts/wish-viz.mjs" nope >/dev/null 2>&1); emit viz:missing:rc $?
# the look is kept: key style tokens still present
css=$(node -e 'const m=require("fs").readFileSync(process.argv[1],"utf8").match(/<style>([\s\S]*?)<\/style>/);process.stdout.write(m?m[1]:"")' "$tmp/run_demo/.wish/demo/report.html")
for t in 'Commit Mono' 'Geist Sans' 'prefers-reduced-motion' '@keyframes rise' '@keyframes draw' '.floor' '.ghostbox'; do
  case "$css" in *"$t"*) ;; *) emit "css:$t" MISSING ;; esac
done

# ---------------------------------------------------------------- equivalence B: installer behaviour
for tool in bin sh; do
  n=0
  for combo in "--agents all" "--agents cursor" "--agents claude,codex --no-ci" "--agents opencode,windsurf,copilot"; do
    n=$((n + 1)); d=$(fresh "c${n}_$tool")
    # shellcheck disable=SC2086
    inst $tool "$d" $combo >/dev/null 2>&1; emit "files:$n:$tool:rc" $?
    emit "files:$n:$tool" "$(files "$d" | grep -v 'scripts/wish-viz' | hash)"
  done
  # .wish.json: fresh write, merge into an existing file, invalid file left alone
  d=$(fresh "j1_$tool"); inst $tool "$d" --agents claude --mode quick --budget 25 --branch opt --worktree >/dev/null 2>&1
  emit "json:1:$tool" "$(canon "$d/.wish.json" | hash)"
  d=$(fresh "j2_$tool"); printf '{"mode":"quick","budget":25}\n' > "$d/.wish.json"; inst $tool "$d" --agents claude --viz >/dev/null 2>&1
  emit "json:2:$tool" "$(canon "$d/.wish.json" | hash)"
  d=$(fresh "j3_$tool"); printf '{not json' > "$d/.wish.json"; inst $tool "$d" --agents claude --viz >/dev/null 2>&1
  emit "json:3:$tool" "$(hash < "$d/.wish.json")"
  d=$(fresh "b_$tool"); inst $tool "$d" --bogus >/dev/null 2>&1; emit "badflag:$tool" $?
  # the skill is installed whole and keeps its sections
  d=$(fresh "s_$tool"); inst $tool "$d" --agents claude >/dev/null 2>&1
  s=$d/.claude/skills/wish/SKILL.md
  if [ -f "$s" ] && cmp -s "$s" "$kit/skills/wish/SKILL.md"; then emit "skill:copy:$tool" ok; else emit "skill:copy:$tool" DIFFERENT; fi
done
for t in '## Phase 6' '## Run modes' '## Visual report' 'wish-lock: approved'; do
  grep -qF -- "$t" "$kit/skills/wish/SKILL.md" && emit "skill:has:$t" ok || emit "skill:has:$t" MISSING
done

# ---------------------------------------------------------------- compare with the baseline recorded on the unmodified code
if [ -n "${WISH_BASELINE_OUT:-}" ]; then cp "$res" "$WISH_BASELINE_OUT"; echo "baseline written to $WISH_BASELINE_OUT"; exit 0; fi
if diff -u "$here/baseline.sha256" "$res" >"$tmp/diff.txt" 2>&1; then eq=PASS; else eq=FAIL; head -20 "$tmp/diff.txt" >&2; fi

yn() { [ "$1" -le "$2" ] && echo yes || echo no; }
echo "lines=$lines bytes=$bytes viz_lines=$vl viz_bytes=$vb hit_total_lines=$(yn "$lines" $T_LINES) hit_total_bytes=$(yn "$bytes" $T_BYTES) hit_viz_lines=$(yn "$vl" $V_LINES) hit_viz_bytes=$(yn "$vb" $V_BYTES) equivalence=$eq"
[ "$eq" = PASS ]
