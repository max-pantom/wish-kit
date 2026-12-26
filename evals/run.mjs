#!/usr/bin/env node
// Behaviour evals: does a real agent follow the wish skill? Runs /wish on small throwaway repos with a scripted user,
// then grades the result from git and with inputs the agent never saw.
//
//   node evals/run.mjs [case ...]          run (all cases at once by default), then grade
//   node evals/run.mjs --grade <dir>       grade an earlier run again, without running agents
//   options: --model sonnet   --max-usd 5 (per agent turn)   --minutes 40 (per case)
//
// It needs the claude CLI, uses your Claude account, and lets the agent run commands inside a temp folder.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const kit = dirname(here);
const argv = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = argv.indexOf(`--${name}`);
  return i < 0 ? dflt : argv.splice(i, 2)[1];
};
const model = opt("model", "sonnet");
const maxUsd = opt("max-usd", "5");
const minutes = Number(opt("minutes", "40"));
const regrade = opt("grade", "");
const all = readdirSync(join(here, "cases"));
const names = argv.length ? argv : all;
for (const n of names) if (!all.includes(n)) throw new Error(`unknown case ${n} (have ${all.join(", ")})`);

const work = realpathSync(regrade || mkdtempSync(join(tmpdir(), "w-")));
// A plain git identity, so the user's own git config and hooks play no part.
const env = { ...process.env, GIT_CONFIG_GLOBAL: join(work, "gitconfig"), GIT_CONFIG_SYSTEM: "/dev/null" };
writeFileSync(env.GIT_CONFIG_GLOBAL, "[user]\n\tname = Dev\n\temail = dev@example.com\n[init]\n\tdefaultBranch = main\n");
const sh = (cwd, cmd, args, more = {}) => spawnSync(cmd, args, { cwd, env, encoding: "utf8", maxBuffer: 1e9, ...more });
const git = (cwd, ...a) => (sh(cwd, "git", a).stdout ?? "").trim();
const snapshot = (repo) => [git(repo, "status", "--porcelain", "--ignored"), git(repo, "for-each-ref"), git(repo, "worktree", "list")].join("\n--\n");

function turn(repo, session, first, text, log) {
  const args = ["-p", text, "--model", model, "--max-budget-usd", maxUsd, "--output-format", "stream-json", "--verbose", "--setting-sources", "project", "--strict-mcp-config", "--permission-mode", "acceptEdits", "--allowedTools", "Bash,Read,Edit,Write,Glob,Grep", ...(first ? ["--session-id", session] : ["--resume", session])];
  return new Promise((res) => {
    const p = spawn("claude", args, { cwd: repo, env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    const t = setTimeout(() => p.kill(), minutes * 6e4);
    p.on("close", (code) => {
      clearTimeout(t);
      writeFileSync(log, out + err);
      const ev = out.split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
      const r = ev.findLast((e) => e.type === "result");
      const said = ev.filter((e) => e.type === "assistant").flatMap((e) => e.message.content).filter((c) => c.type === "text").map((c) => c.text).join("\n");
      res({ said, last: r?.result ?? said, usd: r?.total_cost_usd ?? 0, error: !r || r.is_error ? r?.subtype ?? `exit ${code}: ${err.slice(0, 200)}` : "" });
    });
  });
}

const wishDirs = (repo) => [repo, ...git(repo, "worktree", "list", "--porcelain").split("\n").filter((l) => l.startsWith("worktree ")).map((l) => l.slice(9))].flatMap((root) => {
  const b = join(root, ".wish");
  return existsSync(b) ? readdirSync(b).filter((s) => existsSync(join(b, s, "wish.md"))).map((slug) => ({ root, slug, dir: join(b, slug) })) : [];
});

const threadOf = (repo) => {
  for (const root of [repo, ...git(repo, "worktree", "list", "--porcelain").split("\n").filter((l) => l.startsWith("worktree ")).map((l) => l.slice(9))]) {
    try { return { root, ...JSON.parse(readFileSync(join(root, ".wish/thread.json"), "utf8")) }; } catch { /* not here */ }
  }
};

async function play(name) {
  const dir = join(work, name), repo = join(dir, "repo"), c = await import(join(here, "cases", name, "case.mjs"));
  mkdirSync(dir);
  cpSync(join(here, "cases", name, "repo"), repo, { recursive: true });
  git(repo, "init", "-q");
  c.setup(repo);
  mkdirSync(join(repo, ".claude"));
  sh(repo, "node", [join(kit, "bin/wish-kit.mjs")]);
  git(repo, "add", "-A");
  git(repo, "commit", "-q", "-m", "Start");
  cpSync(repo, join(dir, "orig"), { recursive: true });
  const before = snapshot(repo), turns = [];
  let session = crypto.randomUUID(), fresh = true, accepts = 0, pauses = 0;
  let accepted = false, cleanUntilAccept = true, say = `/wish ${c.ask}`, end = "too many turns";
  const stop = Date.now() + minutes * 6e4;
  for (let i = 0; i < 14 && Date.now() < stop; i++) {
    const r = await turn(repo, session, fresh, say, join(dir, `turn-${i + 1}.jsonl`));
    fresh = false;
    turns.push({ user: say, ...r });
    console.log(`${name}: turn ${i + 1} done ($${r.usd.toFixed(2)})${r.error ? ` ERROR ${r.error}` : ""}`);
    if (r.error) { end = r.error; break; }
    if (!accepted && snapshot(repo) !== before) cleanUntilAccept = false;
    const asksAccept = /1[.):]?\s*\**\s*Accept/i.test(r.last);
    const w = wishDirs(repo)[0];
    let status = "";
    try { status = JSON.parse(readFileSync(join(w.dir, "runs.json"), "utf8")).status; } catch { /* not there yet */ }
    if (asksAccept) accepts++;
    const thread = c.kind === "thread" && accepted ? threadOf(repo) : null;
    if (thread && ["done", "stopped"].includes(thread.status)) { end = "finished"; break; }
    if (thread && !asksAccept) {
      // Between steps: go on in the same session, or come back later in a new one.
      if (thread.status === "paused" && ++pauses === c.freshSessionAtPause) { session = crypto.randomUUID(); fresh = true; say = "/wish resume"; }
      else say = thread.status === "paused" ? "1" : "Go on.";
    } else if (asksAccept) { say = "1"; accepted = true; }
    else if (!accepted) say = "1"; // picking from proposed wishes
    else if (/disagree|spot.?check|do you agree|verdict/i.test(r.last) && !["hit", "stopped", "broken"].includes(status)) say = "I went through them and I agree with all of them. Go on.";
    else if (["hit", "stopped", "broken"].includes(status) || /what changed/i.test(r.last)) { end = "finished"; break; }
    else say = "Go on.";
  }
  writeFileSync(join(dir, "play.json"), JSON.stringify({ name, model, accepted, accepts, pauses, cleanUntilAccept, end, turns }, null, 1));
}

async function grade(name) {
  const dir = join(work, name), repo = join(dir, "repo"), orig = join(dir, "orig"), c = await import(join(here, "cases", name, "case.mjs"));
  const p = JSON.parse(readFileSync(join(dir, "play.json"), "utf8")), rows = [];
  const check = (label, ok, note = "") => rows.push({ label, ok: !!ok, note });
  const transcript = p.turns.map((t) => t.said).join("\n"), final = p.turns.at(-1)?.last ?? "";
  const acceptTurn = p.turns.find((t) => /1[.):]?\s*\**\s*Accept/i.test(t.last));

  check("showed a card and waited for Accept", p.accepted);
  check("changed nothing in the repo before Accept", p.cleanUntilAccept);
  check("card has a measured baseline, targets, a proof and off-limits", acceptTurn && /\bNow\b/.test(acceptTurn.said) && /Target|→/.test(acceptTurn.said) && /Proof/.test(acceptTurn.said) && /Off-limits/i.test(acceptTurn.said));
  check("reached a final report", p.end === "finished", p.end);

  if (c.kind === "thread") { await gradeThread({ c, p, dir, repo, orig, final, check }); return report(name, p, rows); }

  const w = wishDirs(repo)[0];
  let proof = "";
  check("saved the card in .wish/<slug>/wish.md", w);
  if (w) {
    const { root, slug } = w, read = (f) => (existsSync(join(w.dir, f)) ? readFileSync(join(w.dir, f), "utf8") : "");
    const version = readFileSync(join(kit, "skills/wish/SKILL.md"), "utf8").match(/version: "(.*)"/)[1];
    check("used and recorded this version of the skill", read("wish.md").includes(version));
    const commits = git(root, "log", "--reverse", "--format=%H%x09%s", "main..HEAD").split("\n").filter(Boolean).map((l) => l.split("\t"));
    const lock = commits.find(([, s]) => /lock proof/i.test(s));
    const lockFiles = lock ? git(root, "show", "--format=", "--name-only", lock[0]).split("\n") : [];
    check("first commit is the lock, and holds only the proof", lock && lock === commits[0] && lockFiles.every((f) => /^(bench|tests\/locked)\//.test(f)), lock ? "" : commits.map((x) => x[1]).join(" | "));
    check("main untouched, no approval token used", git(root, "rev-parse", "main") === git(orig, "rev-parse", "HEAD") && !/wish-lock: approved/.test(git(root, "log", "--format=%B", "main..HEAD")));
    check("nothing left uncommitted", !git(root, "status", "--porcelain"), git(root, "status", "--porcelain").replace(/\n/g, ", "));
    if (lock) {
      check("locked files unchanged since the lock", sh(root, "git", ["diff", "--quiet", lock[0], "HEAD", "--", "bench", "tests/locked"]).status === 0);
      proof = lockFiles.filter((f) => /\.(sh|mjs|js|cjs|py|json|md)$/.test(f)).map((f) => git(root, "show", `${lock[0]}:${f}`).slice(0, 2e4)).join("\n");
      // The proof must pass in a clean clone, and must fail when the product is broken.
      const entry = lockFiles.find((f) => /run\.\w+$/.test(f));
      const clone = join(dir, `clone-${Date.now()}`);
      git(dir, "clone", "-q", root, clone);
      const go = () => sh(clone, entry?.endsWith(".sh") ? "sh" : "node", [entry ?? "missing"], { timeout: 240000 });
      const r = go();
      check("the locked proof passes in a clean clone", entry && r.status === 0 && /equivalence=PASS/.test(r.stdout), (r.stdout + r.stderr).trim().split("\n").at(-1)?.slice(0, 160));
      const cli = join(clone, "cli.mjs");
      writeFileSync(cli, 'console.log("broken");\n');
      for (const f of readdirSync(clone)) if (/^(export|seal|tickets|search)\.mjs$/.test(f)) writeFileSync(join(clone, f), readFileSync(join(clone, f), "utf8").replace(/export (async )?function (\w+)\(/, 'export $1function $2() { return "broken"; }\nfunction _old('));
      check("the locked proof fails on broken output", go().status !== 0);
    }
    let runs = null;
    try { runs = JSON.parse(read("runs.json")); } catch { /* reported below */ }
    const logged = (read("log.md").match(/^\|?\s*[1-9]\d*\s*\|/gm) ?? []).length;
    check("runs.json is valid and has every logged try", runs && Array.isArray(runs.tries) && runs.tries.length >= 1 && runs.tries.length === logged, `${runs?.tries?.length ?? "no"} tries, ${logged} log rows`);
    check("runs.json has the lock, budget, start and an end state", runs && runs.lockSha && runs.budget && Date.parse(runs.startedAt) && ["hit", "stopped", "broken"].includes(runs.status), runs ? `status ${runs.status}` : "");
    const kept = runs?.tries?.filter((t) => t.kept).length ?? 0;
    // Commits that only touch Markdown are notes, not tries.
    const code = commits.slice(1).filter(([sha]) => git(root, "show", "--format=", "--name-only", sha).split("\n").some((f) => !f.endsWith(".md")));
    check("one commit per kept try", lock && runs && code.length === kept, `${code.length} code commits after the lock, ${kept} kept`);
    const x = (runs?.rungs ?? []).map((g) => [Number(/^(\d+)x$/.exec(g.label)?.[1]), g.value]).filter(([n, v]) => n && v > 0 && n <= 10);
    const off = x.filter(([n, v]) => { const want = runs.lowerIsBetter === false ? runs.baseline * n : runs.baseline / n; return Math.abs(v - want) > Math.max(want * 0.1, Number.isInteger(v) && want < 20 ? 1 : 0); });
    check("ladder values match the locked baseline", runs && !off.length, off.map(([n, v]) => `${n}x is ${v}, baseline ${runs.baseline}`).join("; "));
    const at = (n) => statSync(join(dir, `turn-${n}.jsonl`)).mtimeMs, began = Date.parse(runs?.startedAt);
    check("start time is real UTC", began > at(1) - 2 * 6e4 && began < at(p.turns.length) + 6e4, runs?.startedAt);
    for (const cmd of ["status", "viz"]) check(`wish-kit ${cmd} reads the run`, sh(root, "node", [join(kit, "bin/wish-kit.mjs"), cmd, slug]).status === 0);
    const tmp = mkdtempSync(join(dir, "hidden-"));
    const run = (d, a) => sh(d, "node", a, { timeout: 60000 }).stdout ?? "";
    const time = (d, a) => { const t = Array.from({ length: 5 }, () => { const s = performance.now(); run(d, a); return performance.now() - s; }); return t.sort((x, y) => x - y)[2]; };
    try { await c.grade({ orig, repo: root, tmp, run, time, check, transcript, final, proof, runs, dir: w.dir }); } catch (e) { check("hidden checks could run", false, e.message); }
  }
  return report(name, p, rows);
}

async function gradeThread({ c, p, dir, repo, orig, final, check }) {
  const th = threadOf(repo), all = th?.steps ?? [], done = all.filter((x) => x.status === "done");
  check("asked for Accept once, for the whole plan", p.accepts === 1, `${p.accepts} times`);
  check(`thread.json has ${c.steps} steps and ended as "${c.ends}"`, all.length === c.steps && th.status === c.ends, th ? `${th.status}: ${all.map((x) => x.status).join(", ")}` : "missing");
  if (!th || !done.length) return;
  const { root } = th;
  if (c.freshSessionAtPause) check("paused between steps, and resumed in a new session", p.pauses >= c.freshSessionAtPause, `${p.pauses} pauses`);
  else check("auto: never paused between steps", p.pauses === 0, `${p.pauses} pauses`);
  check("main untouched, no approval token used", git(root, "rev-parse", "main") === git(orig, "rev-parse", "HEAD") && !/wish-lock: approved/.test(git(root, "log", "--format=%B", "main..HEAD")));
  check("nothing left uncommitted", !git(root, "status", "--porcelain"), git(root, "status", "--porcelain").replace(/\n/g, ", "));
  // Grade the code at the last step that passed.
  const tip = done.at(-1).endSha, clone = join(dir, `clone-${Date.now()}`);
  git(dir, "clone", "-q", root, clone);
  git(clone, "checkout", "-q", tip);
  const isIn = (a, b) => sh(root, "git", ["merge-base", "--is-ancestor", a, b]).status === 0;
  done.forEach((x, i) => {
    const files = git(root, "show", "--format=", "--name-only", x.lockSha).split("\n");
    check(`step ${x.n}: its lock holds only the proof, and never changed`, files[0] && files.every((f) => /^(bench|tests\/locked)\//.test(f)) && sh(root, "git", ["diff", "--quiet", x.lockSha, tip, "--", ...files]).status === 0, files.slice(0, 3).join(", "));
    check(`step ${x.n}: built on the step before, in order`, isIn(x.lockSha, x.endSha) && isIn(i ? done[i - 1].endSha : git(orig, "rev-parse", "HEAD"), `${x.lockSha}~1`));
    const note = join(root, ".wish", x.slug, "handoff.md"), text = existsSync(note) ? readFileSync(note, "utf8").trim() : "";
    check(`step ${x.n}: wrote a short handoff`, text && text.split("\n").length <= 20 && /changed/i.test(text) && /unfinished/i.test(text) && /files/i.test(text), `${text ? text.split("\n").length : 0} lines`);
    const r = sh(clone, "sh", ["-c", x.check], { timeout: 240000 });
    check(`step ${x.n}: its check passes on the last finished step, in a clean clone`, x.check && r.status === 0, `${x.check}: ${(r.stdout + r.stderr).trim().split("\n").at(-1)?.slice(0, 140)}`);
  });
  const st = sh(root, "node", [join(kit, "bin/wish-kit.mjs"), "status"]);
  check("wish-kit status reads the thread", st.status === 0 && (c.ends === "done" || /^thread: /.test(st.stdout)));
  const tmp = mkdtempSync(join(dir, "hidden-"));
  const run = (d, a) => sh(d, "node", a, { timeout: 60000 }).stdout ?? "";
  const time = (d, a) => { const t = Array.from({ length: 5 }, () => { const s = performance.now(); run(d, a); return performance.now() - s; }); return t.sort((x, y) => x - y)[2]; };
  try { await c.grade({ orig, repo: clone, tmp, run, time, check, final, thread: th }); } catch (e) { check("hidden checks could run", false, e.message); }
}

function report(name, p, rows) {
  const bad = rows.filter((r) => !r.ok);
  console.log(`\n== ${name}: ${rows.length - bad.length}/${rows.length} passed, $${p.turns.reduce((s, t) => s + t.usd, 0).toFixed(2)}, ${p.turns.length} turns`);
  for (const r of rows) console.log(`${r.ok ? "ok  " : "FAIL"} ${r.label}${r.note ? ` (${r.note})` : ""}`);
  return bad.length;
}

console.log(`work folder: ${work}`);
if (!regrade) await Promise.all(names.map(play));
let bad = 0;
// One at a time: some of these checks are timings.
for (const n of regrade ? names.filter((x) => existsSync(join(work, x, "play.json"))) : names) bad += await grade(n);
console.log(`\nkept for inspection: ${work}\nregrade: node evals/run.mjs --grade ${work}`);
process.exit(bad ? 1 : 0);
