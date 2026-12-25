#!/bin/sh
# install.sh - install the wish kit into the current git repo. Safe to re-run (updates in place).
#
# Run inside your repo:
#   curl -fsSL https://raw.githubusercontent.com/max-pantom/wish-kit/main/scripts/install.sh | sh
# With options:
#   curl -fsSL https://raw.githubusercontent.com/max-pantom/wish-kit/main/scripts/install.sh | sh -s -- --mode quick --budget 25
#
# Options:
#   --agents <list>    comma-separated: claude,cursor,codex,opencode,windsurf,copilot,all
#                      (default: the agents this repo already uses, claude if none)
#   --mode quick|full  write default run mode to .wish.json
#   --budget <n>       write default try budget (e.g. 20, 40, 60) to .wish.json
#   --branch <prefix>  write branchPrefix (e.g. opt/, perf/) to .wish.json
#   --worktree         always isolate wishes in a git worktree (.wish.json)
#   --viz              install the visual report and turn it on by default (.wish.json)
#   --global           install or update the skill in your home folder (~/.claude, ~/.cursor, ~/.agents)
#                      instead of a repo; only --agents applies
#   --no-ci            skip .github/workflows/wish-lock.yml
#   --no-hook          skip the local commit-msg hook
#   --no-cursor        skip Cursor files
#   --no-claude        skip Claude Code files
# It never commits. It prints the exact git add & commit command at the end.

set -eu

REPO_URL=${WISH_KIT_REPO:-https://github.com/max-pantom/wish-kit.git}
ci=1; hook=1
inst_claude=1; inst_cursor=1; inst_agents=1; inst_windsurf=0; inst_copilot=0
agents_set=0
mode=""; budget=""; branch=""; worktree=0; viz=0; global=0; target=""
expect=""

apply_agents() {
  inst_claude=0; inst_cursor=0; inst_agents=0; inst_windsurf=0; inst_copilot=0
  old_ifs=$IFS; IFS=,
  for item in $1; do
    case "$item" in
      all) inst_claude=1; inst_cursor=1; inst_agents=1; inst_windsurf=1; inst_copilot=1 ;;
      claude) inst_claude=1 ;;
      cursor) inst_cursor=1 ;;
      codex|opencode|agents|antigravity|amp) inst_agents=1 ;;
      windsurf) inst_windsurf=1 ;;
      copilot) inst_copilot=1 ;;
      "") ;;
      *) IFS=$old_ifs; echo "install.sh: unknown agent '$item' (use claude,cursor,codex,opencode,windsurf,copilot,all)" >&2; exit 2 ;;
    esac
  done
  IFS=$old_ifs
}

check_mode() {
  case "$1" in quick|full) ;; *) echo "install.sh: --mode takes quick or full" >&2; exit 2 ;; esac
}

check_budget() {
  case "$1" in ''|*[!0-9]*) echo "install.sh: --budget takes a positive integer (number of tries)" >&2; exit 2 ;; esac
  [ "$1" -gt 0 ] || { echo "install.sh: --budget must be > 0" >&2; exit 2; }
}

check_branch() {
  [ -n "$1" ] || { echo "install.sh: --branch takes a non-empty prefix (e.g. opt/)" >&2; exit 2; }
  case "$1" in *[[:space:]\"\']*) echo "install.sh: --branch cannot contain spaces or quotes" >&2; exit 2 ;; esac
}

for a in "$@"; do
  if [ -n "$expect" ]; then
    case "$expect" in
      mode) check_mode "$a"; mode=$a ;;
      budget) check_budget "$a"; budget=$a ;;
      branch) check_branch "$a"; branch=$a ;;
      agents) apply_agents "$a"; agents_set=1 ;;
    esac
    expect=""; continue
  fi
  case "$a" in
    --mode) expect=mode ;;
    --mode=*) val=${a#--mode=}; check_mode "$val"; mode=$val ;;
    --budget) expect=budget ;;
    --budget=*) val=${a#--budget=}; check_budget "$val"; budget=$val ;;
    --branch) expect=branch ;;
    --branch=*) val=${a#--branch=}; check_branch "$val"; branch=$val ;;
    --agents) expect=agents ;;
    --agents=*) val=${a#--agents=}; apply_agents "$val"; agents_set=1 ;;
    --worktree) worktree=1 ;;
    --viz) viz=1 ;;
    --global) global=1 ;;
    --no-ci) ci=0 ;;
    --no-hook) hook=0 ;;
    --no-cursor) inst_cursor=0 ;;
    --no-claude) inst_claude=0 ;;
    -h|--help) sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) echo "install.sh: unknown option $a" >&2; exit 2 ;;
    *) target=$a ;;
  esac
done
[ -z "$expect" ] || { echo "install.sh: --$expect needs a value" >&2; exit 2; }
target=${target:-$PWD}

if [ "$global" = 0 ]; then
git -C "$target" rev-parse --show-toplevel >/dev/null 2>&1 || { echo "install.sh: $target is not inside a git repository" >&2; exit 1; }
target=$(git -C "$target" rev-parse --show-toplevel)
fi

# Find the kit: next to this script if we are in a clone, otherwise clone it to a temp dir.
kit=""; tmp=""
case "$0" in
  */scripts/install.sh) d=$(cd "$(dirname "$0")/.." && pwd); [ -f "$d/skills/wish/SKILL.md" ] && kit=$d ;;
esac
if [ -z "$kit" ]; then
  command -v git >/dev/null || { echo "install.sh: git is required" >&2; exit 1; }
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  git clone --depth 1 --quiet "$REPO_URL" "$tmp/kit" || { echo "install.sh: could not clone $REPO_URL" >&2; exit 1; }
  kit=$tmp/kit
fi

# --global: the skill in the home folder, with the report renderer inside it.
if [ "$global" = 1 ]; then
  if [ "$agents_set" = 0 ]; then
    # Update the copies that exist, or install for Claude if there are none.
    inst_claude=0; inst_cursor=0; inst_agents=0
    [ -f "$HOME/.claude/skills/wish/SKILL.md" ] && inst_claude=1
    [ -f "$HOME/.cursor/skills/wish/SKILL.md" ] && inst_cursor=1
    [ -f "$HOME/.agents/skills/wish/SKILL.md" ] && inst_agents=1
    [ $((inst_claude + inst_cursor + inst_agents)) = 0 ] && inst_claude=1
  fi
  [ $((inst_claude + inst_cursor + inst_agents)) = 0 ] && { echo "install.sh: --global supports claude, cursor and codex/opencode/agents" >&2; exit 2; }
  for a in claude:$inst_claude cursor:$inst_cursor agents:$inst_agents; do
    [ "${a#*:}" = 1 ] || continue
    a=${a%:*}; dst=$HOME/.$a/skills/wish
    if [ -L "$dst" ]; then echo "$dst is a symlink; left alone."; continue; fi
    mkdir -p "$HOME/.$a/skills"; rm -rf "$dst"; cp -R "$kit/skills/wish" "$dst"
    mkdir -p "$dst/scripts"; cp "$kit/scripts/wish-viz.mjs" "$kit/scripts/wish-viz-fonts.mjs" "$kit/scripts/wish-status.mjs" "$dst/scripts/"
    if [ "$a" != agents ]; then mkdir -p "$HOME/.$a/commands"; cp "$kit/.$a/commands/wish.md" "$HOME/.$a/commands/wish.md"; fi
    echo "Installed $dst"
  done
  exit 0
fi

cd "$target"
echo "Installing wish kit into $target"

# No --agents: install for the agents this repo already uses (claude if none), not all of them.
if [ "$agents_set" = 0 ]; then
  c=0; u=0; a=0; w=0
  [ -d .claude ] && c=1; [ -d .cursor ] && u=1; [ -d .agents ] && a=1; [ -d .windsurf ] && w=1
  [ $((c + u + a + w)) = 0 ] && c=1
  [ "$inst_claude" = 1 ] && inst_claude=$c
  [ "$inst_cursor" = 1 ] && inst_cursor=$u
  inst_agents=$a; inst_windsurf=$w
fi

added=""
add_path() {
  case " $added " in *" $1 "*) ;; *) added="$added $1" ;; esac
}

# Claude Code
if [ "$inst_claude" = 1 ]; then
  mkdir -p .claude/skills .claude/commands
  rm -rf .claude/skills/wish; cp -R "$kit/skills/wish" .claude/skills/wish
  cp "$kit/.claude/commands/wish.md" .claude/commands/wish.md
  add_path .claude
fi

# Cursor
if [ "$inst_cursor" = 1 ]; then
  mkdir -p .cursor/skills .cursor/commands
  rm -rf .cursor/skills/wish; cp -R "$kit/skills/wish" .cursor/skills/wish
  cp "$kit/.cursor/commands/wish.md" .cursor/commands/wish.md
  add_path .cursor
fi

# Universal Agent Skills (Codex, OpenCode, Antigravity, Amp, etc.)
if [ "$inst_agents" = 1 ]; then
  mkdir -p .agents/skills
  rm -rf .agents/skills/wish; cp -R "$kit/skills/wish" .agents/skills/wish
  add_path .agents
fi

# Windsurf
if [ "$inst_windsurf" = 1 ]; then
  mkdir -p .windsurf/workflows
  cp "$kit/.windsurf/workflows/wish.md" .windsurf/workflows/wish.md
  add_path .windsurf
fi

# GitHub Copilot
if [ "$inst_copilot" = 1 ]; then
  mkdir -p .github/prompts
  cp "$kit/.github/prompts/wish.prompt.md" .github/prompts/wish.prompt.md
  add_path .github
fi

# Lock check script and hook installer.
mkdir -p scripts
cp "$kit/scripts/wish-lock-check.sh" "$kit/scripts/install-wish-lock-hooks.sh" scripts/
chmod +x scripts/wish-lock-check.sh scripts/install-wish-lock-hooks.sh
# The visual report is opt-in: copy it only with --viz, or to update a copy that is already here.
if [ "$viz" = 1 ] || [ -f scripts/wish-viz.mjs ]; then
  cp "$kit/scripts/wish-viz.mjs" "$kit/scripts/wish-viz-fonts.mjs" scripts/
fi
add_path scripts

# CI.
if [ "$ci" = 1 ]; then
  mkdir -p .github/workflows
  cp "$kit/.github/workflows/wish-lock.yml" .github/workflows/wish-lock.yml
  add_path .github
fi

# AGENTS.md snippet, only once.
if [ -f AGENTS.md ] && grep -q '^## Wish programming' AGENTS.md; then
  echo "AGENTS.md already has the wish section; left alone."
else
  [ -f AGENTS.md ] && [ -s AGENTS.md ] && printf '\n' >> AGENTS.md
  cat "$kit/agents-snippet.md" >> AGENTS.md
  echo "Added the wish section to AGENTS.md."
fi
add_path AGENTS.md

# Keep the agent's attempt logs out of git unless the user wants them.
if ! grep -qs '^\.wish/' .gitignore 2>/dev/null; then
  printf '.wish/\n' >> .gitignore
fi
add_path .gitignore

# Write .wish.json if any config flag was set.
if [ -n "$mode" ] || [ -n "$budget" ] || [ -n "$branch" ] || [ "$worktree" = 1 ] || [ "$viz" = 1 ]; then
  json="{"
  sep=" "
  if [ -n "$mode" ]; then
    json="${json}${sep}\"mode\": \"${mode}\""
    sep=", "
  fi
  if [ -n "$budget" ]; then
    json="${json}${sep}\"budget\": ${budget}"
    sep=", "
  fi
  if [ -n "$branch" ]; then
    case "$branch" in */) ;; *) branch="${branch}/" ;; esac
    json="${json}${sep}\"branchPrefix\": \"${branch}\""
    sep=", "
  fi
  if [ "$worktree" = 1 ]; then
    json="${json}${sep}\"worktree\": true"
    sep=", "
  fi
  if [ "$viz" = 1 ]; then
    json="${json}${sep}\"viz\": true"
    sep=", "
  fi
  json="${json} }"
  if [ -f .wish.json ]; then
    # Keep the settings already there; only the flags given now are changed.
    if command -v node >/dev/null 2>&1; then
      WISH_NEW="$json" node -e '
        const fs = require("fs");
        let old = {};
        try { old = JSON.parse(fs.readFileSync(".wish.json", "utf8")); } catch { console.error("install.sh: .wish.json is not valid JSON; left alone"); process.exit(3); }
        const merged = { ...old, ...JSON.parse(process.env.WISH_NEW) };
        fs.writeFileSync(".wish.json", JSON.stringify(merged) + "\n");
        console.log("Updated .wish.json: " + JSON.stringify(merged));
      ' && add_path .wish.json || echo "Left .wish.json as it was. Add by hand: $json"
    else
      echo "Left your .wish.json as it was (node not found to merge). Add by hand: $json"
    fi
  else
    printf '%s\n' "$json" > .wish.json
    echo "Wrote .wish.json: $json"
    add_path .wish.json
  fi
fi

if [ "$hook" = 1 ]; then sh scripts/install-wish-lock-hooks.sh; fi

# Agents may load a skill copy from the home folder instead of this repo's; say so if it differs.
stale=""
for a in claude cursor agents; do
  s=${HOME:-}/.$a/skills/wish/SKILL.md
  if [ -f "$s" ] && ! cmp -s "$s" "$kit/skills/wish/SKILL.md"; then stale="$stale ~/.$a/skills/wish"; fi
done
if [ -n "$stale" ]; then
  echo
  echo "Note: a different version of the skill is in:$stale; agents may load it instead."
  echo "  Update it: npx github:max-pantom/wish-kit --global"
fi

added=${added# }
echo
echo "Done. Review, then commit:"
echo "  git add $added && git commit -m 'Add wish kit'"
echo "Teammates run 'sh scripts/install-wish-lock-hooks.sh' once after cloning. Then try: /wish <rough ask>"
