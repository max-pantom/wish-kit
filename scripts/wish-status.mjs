#!/usr/bin/env node
// wish-status: where a wish stands, on one screen. Read-only.
// Usage: npx github:max-pantom/wish-kit status [slug]   (no slug: an unfinished thread, then the most recently updated wish)
// Looks in .wish/ here and in this repo's other git worktrees, since a wish may run in its own worktree.
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const git = (cwd, ...a) => spawnSync("git", ["-C", cwd, ...a], { encoding: "utf8" });
const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : "");
const clean = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").trim();
const num = (v) => (Math.abs(v) >= 100 ? String(Math.round(v)) : String(Number(v.toFixed(2))));
const span = (ms) => {
  const m = Math.max(0, Math.round(ms / 6e4));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

const top = git(process.cwd(), "rev-parse", "--show-toplevel").stdout?.trim() || process.cwd();
const trees = (git(top, "worktree", "list", "--porcelain").stdout ?? "").split("\n").filter((l) => l.startsWith("worktree ")).map((l) => l.slice(9));
const found = [];
const threads = [];
for (const root of new Set([top, ...trees])) {
  const base = join(root, ".wish");
  if (!existsSync(base)) continue;
  const file = join(base, "thread.json");
  if (existsSync(file)) threads.push({ file, t: statSync(file).mtimeMs });
  for (const e of readdirSync(base, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const dir = join(base, e.name);
    const t = Math.max(0, ...["runs.json", "log.md", "wish.md"].map((f) => join(dir, f)).filter(existsSync).map((f) => statSync(f).mtimeMs));
    if (t) found.push({ slug: e.name, dir, root, t });
  }
}
found.sort((a, b) => b.t - a.t);
const want = process.argv[2];

// A thread: one line per step. A finished one is not shown, except when it is all there is.
threads.sort((a, b) => b.t - a.t);
let shown = false;
if (!want) for (const { file } of threads) {
  let th;
  try { th = JSON.parse(read(file)); } catch { console.error(`wish-status: ${file} is not valid JSON; skipped`); continue; }
  const steps = Array.isArray(th?.steps) ? th.steps : [];
  if (!steps.length || (th.status === "done" && found.length)) continue;
  const mark = { done: "ok", running: "..", failed: "!!", skipped: "--" };
  const at = steps.filter((x) => x.status === "done").length;
  console.log(`thread: ${clean(th.title) || "untitled"} [${clean(th.status) || "state not recorded"}${th.auto ? ", auto" : ""}] ${at} of ${steps.length} done`);
  const w = Math.min(44, Math.max(...steps.map((x) => clean(x.goal || x.slug).length)));
  steps.forEach((x, i) => {
    const goal = clean(x.goal || x.slug);
    const tail = x.status === "done" ? clean(x.result) || "done" : `${clean(x.status) || "waiting"}${x.doneWhen ? `, done when ${clean(x.doneWhen)}` : ""}`;
    console.log(`  ${mark[x.status] ?? "  "} ${clean(x.n ?? i + 1)}. ${(goal.length > w ? `${goal.slice(0, w - 3)}...` : goal).padEnd(w)}  ${tail}${x.note ? ` (${clean(x.note)})` : ""}`);
  });
  if (th.status === "paused" || th.status === "stopped") console.log("  carry on with: /wish resume");
  shown = true;
  break;
}
const w = want ? found.find((f) => f.slug === want) : found[0];
if (!w && shown) process.exit(0);
if (shown) console.log("");
if (!w) {
  console.error(want ? `wish-status: no wish '${clean(want)}'. Found: ${found.map((f) => clean(f.slug)).join(", ") || "none"}` : "wish-status: no wish found in .wish/");
  process.exit(2);
}

let d = {};
try {
  d = JSON.parse(read(join(w.dir, "runs.json")) || "{}");
} catch {
  console.error("wish-status: runs.json is not valid JSON; showing what else is there");
}
const out = [];
const row = (k, v) => v && out.push(`  ${k.padEnd(8)}${v}`);
const tries = Array.isArray(d.tries) ? d.tries : [];
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const low = d.lowerIsBetter !== false;
const val = (v) => `${num(v)}${d.unit ? ` ${clean(d.unit)}` : ""}`;

// The branch the wish is on, and a try that is committed but not logged yet.
const branch = git(w.root, "branch", "--show-current").stdout?.trim();
const onIt = !!branch && branch.endsWith(`/${w.slug}`);
const [subject = "", when = ""] = (git(w.root, "log", "-1", "--format=%s%x09%ct").stdout ?? "").trim().split("\t");
const wip = onIt && subject.match(/try (\d+) WIP:? ?(.*)/);
const doing = wip && !tries.some((t) => +t.n === +wip[1]) ? wip : null;
const state = clean(d.status) || (doing ? "running" : "state not recorded");

if (isNum(d.baseline)) {
  const kept = tries.filter((t) => t.kept && isNum(t.after));
  const cur = isNum(d.final) ? d.final : kept.length ? kept.at(-1).after : d.baseline;
  const r = low ? d.baseline / cur : cur / d.baseline;
  row("now", `${val(cur)}   (was ${val(d.baseline)}${Number.isFinite(r) && cur !== d.baseline ? `, ${r >= 10 ? r.toFixed(0) : r.toFixed(1)}x` : ""})`);
  const rungs = (Array.isArray(d.rungs) ? d.rungs : []).filter((g) => isNum(g.value));
  const next = rungs.find((g) => (low ? cur > g.value : cur < g.value));
  row("next", next ? `${clean(next.label)} at ${val(next.value)}` : rungs.length ? "every rung reached" : "");
}
if (d.loop?.until) row("loop", `until ${clean(d.loop.until).replace(/^until /i, "")}, round ${clean(d.loop.round)} of ${clean(d.loop.maxRounds)}`);
const budget = typeof d.budget === "number" ? `${d.budget} tries` : clean(d.budget);
const maxTries = budget.match(/(\d+)\s*tr(?:y|ies)/i)?.[1];
const time = budget.match(/(\d+(?:\.\d+)?)\s*(h|m)/i);
const logged = tries.length || (read(join(w.dir, "log.md")).match(/^\|?\s*[1-9]\d*\s*\|/gm) ?? []).length;
row("tries", `${logged}${maxTries ? ` of ${maxTries}` : ""}${tries.length ? `, ${tries.filter((t) => t.kept).length} kept` : ""}`);
const started = Date.parse(d.startedAt ?? "");
if (started) {
  const used = (state === "running" ? Date.now() : w.t) - started;
  row("time", `${span(used)}${time ? ` of ${span(time[1] * (/h/i.test(time[2]) ? 36e5 : 6e4))}` : ""}`);
}
if (doing) row("doing", `try ${doing[1]}: ${clean(doing[2])} (for ${span(Date.now() - when * 1000)})`);
const last = tries.at(-1);
if (last) row("last", `try ${clean(last.n)}: ${clean(last.idea)}${isNum(last.before) && isNum(last.after) ? `, ${num(last.before)} → ${val(last.after)}` : ""}, ${last.kept ? "kept" : "not kept"}`);
if (/^[0-9a-f]{7,40}$/i.test(d.lockSha ?? "")) {
  const q = onIt ? git(w.root, "diff", "--quiet", d.lockSha, "--", "bench", "tests/locked").status : null;
  row("lock", `${d.lockSha.slice(0, 8)} ${q === 0 ? "unchanged" : q === 1 ? "CHANGED since the lock commit" : "(not checked: its branch is not checked out)"}`);
}
row("updated", `${span(Date.now() - w.t)} ago`);
row("files", w.dir);
console.log(`wish ${clean(w.slug)}: ${clean(d.title) || "no runs.json"} [${state}]`);
console.log(out.join("\n"));
