#!/usr/bin/env node
// wish-kit CLI installer — run via: npx github:max-pantom/wish-kit [options]
// Safe to re-run (updates in place). Never commits. Zero external dependencies.

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KIT_ROOT = path.resolve(__dirname, "..");

const HELP = `wish-kit — install the wish programming kit into the current git repo

Usage:
  npx github:max-pantom/wish-kit [options] [target-dir]
  npx github:max-pantom/wish-kit viz [slug] [--open]   build .wish/<slug>/report.html, installs nothing
  npx github:max-pantom/wish-kit status [slug]         where a wish stands: number, next rung, tries, time

Options:
  --agents <list>    comma-separated: claude,cursor,codex,opencode,windsurf,copilot,all
                     (default: the agents this repo already uses, claude if none)
  --mode quick|full  write default run mode to .wish.json
  --budget <n>       write default try budget (e.g. 20, 40, 60) to .wish.json
  --branch <prefix>  write branchPrefix (e.g. opt/, perf/) to .wish.json
  --worktree         always isolate wishes in a git worktree (.wish.json)
  --viz              install the visual report and turn it on by default (.wish.json)
  --global           install or update the skill in your home folder (~/.claude, ~/.cursor, ~/.agents)
                     instead of a repo; only --agents applies
  --no-ci            skip .github/workflows/wish-lock.yml
  --no-hook          skip the local commit-msg hook
  --no-cursor        skip Cursor files
  --no-claude        skip Claude Code files
  -v, --version      print the kit version
  -h, --help         show this help
`;

function die(msg, code = 2) {
  process.stderr.write(`wish-kit: ${msg}\n`);
  process.exit(code);
}

const opts = {
  ci: true,
  hook: true,
  claude: true,
  cursor: true,
  agents: true,
  windsurf: false,
  copilot: false,
  mode: "",
  budget: "",
  branch: "",
  worktree: false,
  viz: false,
  global: false,
  target: "",
};

let agentsSet = false;
function applyAgents(list) {
  agentsSet = true;
  opts.claude = false;
  opts.cursor = false;
  opts.agents = false;
  opts.windsurf = false;
  opts.copilot = false;
  for (const raw of list.split(",")) {
    const item = raw.trim();
    if (!item) continue;
    switch (item) {
      case "all":
        opts.claude = true;
        opts.cursor = true;
        opts.agents = true;
        opts.windsurf = true;
        opts.copilot = true;
        break;
      case "claude":
        opts.claude = true;
        break;
      case "cursor":
        opts.cursor = true;
        break;
      case "codex":
      case "opencode":
      case "agents":
      case "antigravity":
      case "amp":
        opts.agents = true;
        break;
      case "windsurf":
        opts.windsurf = true;
        break;
      case "copilot":
        opts.copilot = true;
        break;
      default:
        die(`unknown agent '${item}' (use claude,cursor,codex,opencode,windsurf,copilot,all)`);
    }
  }
}

function checkMode(val) {
  if (val !== "quick" && val !== "full") die("--mode takes quick or full");
  return val;
}

function checkBudget(val) {
  if (!/^[0-9]+$/.test(val) || Number(val) <= 0) die("--budget takes a positive integer (number of tries)");
  return Number(val);
}

function checkBranch(val) {
  if (!val || /[\s"']/.test(val)) die("--branch takes a non-empty prefix without spaces or quotes (e.g. opt/)");
  return val.endsWith("/") ? val : `${val}/`;
}

const args = process.argv.slice(2);
if (args[0] === "viz" || args[0] === "status") {
  const r = spawnSync(process.execPath, [path.join(KIT_ROOT, `scripts/wish-${args[0]}.mjs`), ...args.slice(1)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const nextVal = (flag) => {
    if (i + 1 >= args.length) die(`${flag} needs a value`);
    return args[++i];
  };
  if (a === "-h" || a === "--help") {
    process.stdout.write(HELP);
    process.exit(0);
  } else if (a === "-v" || a === "--version") {
    console.log(JSON.parse(fs.readFileSync(path.join(KIT_ROOT, "package.json"), "utf8")).version);
    process.exit(0);
  } else if (a === "--global") {
    opts.global = true;
  } else if (a === "--mode") {
    opts.mode = checkMode(nextVal("--mode"));
  } else if (a.startsWith("--mode=")) {
    opts.mode = checkMode(a.slice(7));
  } else if (a === "--budget") {
    opts.budget = checkBudget(nextVal("--budget"));
  } else if (a.startsWith("--budget=")) {
    opts.budget = checkBudget(a.slice(9));
  } else if (a === "--branch") {
    opts.branch = checkBranch(nextVal("--branch"));
  } else if (a.startsWith("--branch=")) {
    opts.branch = checkBranch(a.slice(9));
  } else if (a === "--agents") {
    applyAgents(nextVal("--agents"));
  } else if (a.startsWith("--agents=")) {
    applyAgents(a.slice(9));
  } else if (a === "--worktree") {
    opts.worktree = true;
  } else if (a === "--viz") {
    opts.viz = true;
  } else if (a === "--no-ci") {
    opts.ci = false;
  } else if (a === "--no-hook") {
    opts.hook = false;
  } else if (a === "--no-cursor") {
    opts.cursor = false;
  } else if (a === "--no-claude") {
    opts.claude = false;
  } else if (a.startsWith("-")) {
    die(`unknown option ${a}`);
  } else {
    opts.target = a;
  }
}

// Skill copies in the home folder. Agents may load these instead of a repo's copy, so a stale one matters.
const homeSkill = (agent) => path.join(os.homedir(), `.${agent}`, "skills", "wish");
const HOME_AGENTS = ["claude", "cursor", "agents"];
const hasSkill = (agent) => fs.existsSync(path.join(homeSkill(agent), "SKILL.md"));

if (opts.global) {
  // No --agents: update the copies that exist, or install for Claude if there are none.
  let list = agentsSet ? HOME_AGENTS.filter((a) => opts[a]) : HOME_AGENTS.filter(hasSkill);
  if (!list.length && !agentsSet) list = ["claude"];
  if (!list.length) die("--global supports claude, cursor and codex/opencode/agents");
  for (const a of list) {
    const dst = homeSkill(a);
    if (fs.lstatSync(dst, { throwIfNoEntry: false })?.isSymbolicLink()) {
      console.log(`${dst} is a symlink; left alone.`);
      continue;
    }
    fs.rmSync(dst, { recursive: true, force: true });
    fs.cpSync(path.join(KIT_ROOT, "skills/wish"), dst, { recursive: true });
    // Outside a repo the size does not matter, so the report renderer and status script come along.
    fs.mkdirSync(path.join(dst, "scripts"), { recursive: true });
    for (const f of ["wish-viz.mjs", "wish-viz-fonts.mjs", "wish-status.mjs"]) fs.copyFileSync(path.join(KIT_ROOT, "scripts", f), path.join(dst, "scripts", f));
    if (a !== "agents") {
      const cmd = path.join(os.homedir(), `.${a}`, "commands");
      fs.mkdirSync(cmd, { recursive: true });
      fs.copyFileSync(path.join(KIT_ROOT, `.${a}/commands/wish.md`), path.join(cmd, "wish.md"));
    }
    console.log(`Installed ${dst}`);
  }
  process.exit(0);
}

const rawTarget = path.resolve(opts.target || process.cwd());
let target;
try {
  target = execFileSync("git", ["-C", rawTarget, "rev-parse", "--show-toplevel"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  die(`${rawTarget} is not inside a git repository`, 1);
}

if (!fs.existsSync(path.join(KIT_ROOT, "skills", "wish", "SKILL.md"))) {
  die(`kit files missing from ${KIT_ROOT}`, 1);
}

console.log(`Installing wish kit into ${target}`);

// No --agents: install for the agents this repo already uses (claude if none), not all of them.
if (!agentsSet) {
  const has = (d) => fs.existsSync(path.join(target, d));
  const c = has(".claude"), u = has(".cursor"), a = has(".agents"), w = has(".windsurf");
  const none = !(c || u || a || w);
  opts.claude = opts.claude && (c || none);
  opts.cursor = opts.cursor && u;
  opts.agents = a;
  opts.windsurf = w;
}

const added = [];
const track = (rel) => {
  if (!added.includes(rel)) added.push(rel);
};

function copyDir(srcRel, dstRel) {
  const src = path.join(KIT_ROOT, srcRel);
  const dst = path.join(target, dstRel);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(src, dst, { recursive: true });
}

function copyFile(srcRel, dstRel, executable = false) {
  const src = path.join(KIT_ROOT, srcRel);
  const dst = path.join(target, dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  if (executable) {
    try {
      fs.chmodSync(dst, 0o755);
    } catch {
      // ignore on platforms without POSIX chmod
    }
  }
}

if (opts.claude) {
  copyDir("skills/wish", ".claude/skills/wish");
  copyFile(".claude/commands/wish.md", ".claude/commands/wish.md");
  track(".claude");
}

if (opts.cursor) {
  copyDir("skills/wish", ".cursor/skills/wish");
  copyFile(".cursor/commands/wish.md", ".cursor/commands/wish.md");
  track(".cursor");
}

if (opts.agents) {
  copyDir("skills/wish", ".agents/skills/wish");
  track(".agents");
}

if (opts.windsurf) {
  copyFile(".windsurf/workflows/wish.md", ".windsurf/workflows/wish.md");
  track(".windsurf");
}

if (opts.copilot) {
  copyFile(".github/prompts/wish.prompt.md", ".github/prompts/wish.prompt.md");
  track(".github");
}

copyFile("scripts/wish-lock-check.sh", "scripts/wish-lock-check.sh", true);
copyFile("scripts/install-wish-lock-hooks.sh", "scripts/install-wish-lock-hooks.sh", true);
// The visual report is opt-in: copy it only with --viz, or to update a copy that is already here.
if (opts.viz || fs.existsSync(path.join(target, "scripts/wish-viz.mjs"))) {
  copyFile("scripts/wish-viz.mjs", "scripts/wish-viz.mjs", true);
  copyFile("scripts/wish-viz-fonts.mjs", "scripts/wish-viz-fonts.mjs");
}
track("scripts");

if (opts.ci) {
  copyFile(".github/workflows/wish-lock.yml", ".github/workflows/wish-lock.yml");
  track(".github");
}

// AGENTS.md snippet (append once)
const agentsPath = path.join(target, "AGENTS.md");
const snippet = fs.readFileSync(path.join(KIT_ROOT, "agents-snippet.md"), "utf8");
const existingAgents = fs.existsSync(agentsPath) ? fs.readFileSync(agentsPath, "utf8") : "";
if (/^## Wish programming/m.test(existingAgents)) {
  console.log("AGENTS.md already has the wish section; left alone.");
} else {
  const prefix = existingAgents.length > 0 && !existingAgents.endsWith("\n") ? "\n\n" : existingAgents.length > 0 ? "\n" : "";
  fs.writeFileSync(agentsPath, existingAgents + prefix + snippet, "utf8");
  console.log("Added the wish section to AGENTS.md.");
}
track("AGENTS.md");

// .gitignore entry for .wish/
const gitignorePath = path.join(target, ".gitignore");
const existingIgnore = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, "utf8") : "";
if (!/^\.wish\//m.test(existingIgnore)) {
  const sep = existingIgnore.length > 0 && !existingIgnore.endsWith("\n") ? "\n" : "";
  fs.writeFileSync(gitignorePath, `${existingIgnore}${sep}.wish/\n`, "utf8");
}
track(".gitignore");

// Write .wish.json if any config option was provided
if (opts.mode || opts.budget || opts.branch || opts.worktree || opts.viz) {
  const cfg = {};
  if (opts.mode) cfg.mode = opts.mode;
  if (opts.budget) cfg.budget = opts.budget;
  if (opts.branch) cfg.branchPrefix = opts.branch;
  if (opts.worktree) cfg.worktree = true;
  if (opts.viz) cfg.viz = true;
  const cfgPath = path.join(target, ".wish.json");
  let merged = cfg;
  let verb = "Wrote";
  if (fs.existsSync(cfgPath)) {
    try {
      merged = { ...JSON.parse(fs.readFileSync(cfgPath, "utf8")), ...cfg };
      verb = "Updated";
    } catch {
      merged = null;
      console.log(`.wish.json is not valid JSON; left alone. Add by hand: ${JSON.stringify(cfg)}`);
    }
  }
  if (merged) {
    const json = JSON.stringify(merged);
    fs.writeFileSync(cfgPath, `${json}\n`, "utf8");
    console.log(`${verb} .wish.json: ${json}`);
    track(".wish.json");
  }
}

if (opts.hook) {
  const hookRes = spawnSync("sh", [path.join(target, "scripts/install-wish-lock-hooks.sh")], {
    cwd: target,
    stdio: "inherit",
  });
  if (hookRes.error) {
    console.log("Skipped local hook installer (POSIX sh not found). CI still enforces the lock.");
  }
}

const kitSkill = fs.readFileSync(path.join(KIT_ROOT, "skills/wish/SKILL.md"), "utf8");
const stale = HOME_AGENTS.filter((a) => hasSkill(a) && fs.readFileSync(path.join(homeSkill(a), "SKILL.md"), "utf8") !== kitSkill);
if (stale.length) {
  console.log("");
  console.log(`Note: a different version of the skill is in ${stale.map((a) => `~/.${a}/skills/wish`).join(" and ")}; agents may load it instead.`);
  console.log("  Update it: npx github:max-pantom/wish-kit --global");
}

console.log("");
console.log("Done. Review, then commit:");
console.log(`  git add ${added.join(" ")} && git commit -m 'Add wish kit'`);
console.log("Teammates run 'sh scripts/install-wish-lock-hooks.sh' once after cloning. Then try: /wish <rough ask>");
