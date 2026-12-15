#!/usr/bin/env node
// wish-viz: turn .wish/<slug>/runs.json into one self-contained report.html,
// drawn in the wish illustration style (isometric line art, one accent per figure,
// early-Mac chrome, Commit Mono + Geist). Zero dependencies. Opt-in: the skill only calls it when viz is on.
//
//   node scripts/wish-viz.mjs                   latest wish in .wish/
//   node scripts/wish-viz.mjs <slug>            read .wish/<slug>/runs.json, write report.html next to it
//   node scripts/wish-viz.mjs <path/runs.json>  same, explicit path
//   add --open to open the report in the default browser
//
// runs.json (all numbers in one unit):
// { "title": "Faster export", "slug": "faster-export", "metric": "export time", "unit": "s",
//   "lowerIsBetter": true, "baseline": 41.2, "final": 9.1, "lockSha": "abc1234",
//   "rungs": [{ "label": "2x", "value": 20.6 }],
//   "tries": [{ "n": 1, "idea": "stream rows", "kind": "polish|rethink|gaming",
//               "before": 41.2, "after": 30.5, "equivalence": "PASS", "kept": true }],
//   "extra": [{ "name": "peak memory", "unit": "MB", "before": 900, "after": 310, "lowerIsBetter": true }] }

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { resolve, dirname, join, basename } from "node:path";
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
const open = args.includes("--open");
let target = args.find((a) => !a.startsWith("--"));
if (!target) {
  // No argument: use the most recently touched wish in .wish/.
  try {
    const dirs = readdirSync(".wish", { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => ({ n: e.name, t: Math.max(...["runs.json", "log.md", "wish.md"].map((f) => (existsSync(join(".wish", e.name, f)) ? statSync(join(".wish", e.name, f)).mtimeMs : 0))) }));
    dirs.sort((a, b) => b.t - a.t);
    target = dirs[0]?.n;
  } catch {
    /* no .wish folder */
  }
}
if (!target) {
  console.error("usage: wish-viz.mjs [slug|path/to/runs.json] [--open]   (no wish found in .wish/)");
  process.exit(2);
}
const src = target.endsWith(".json") ? resolve(target) : resolve(".wish", target, "runs.json");
const dir = dirname(src);

// Rebuild runs.json from log.md for wishes that finished without one (for example, before viz existed).
// log.md rows look like:  | # | idea | polish or rethink | before -> after | equivalence | kept |
function fromLog(logPath, slug) {
  const num1 = (t) => {
    const m = String(t).replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : NaN;
  };
  const tries = [];
  let unit = "";
  for (const line of readFileSync(logPath, "utf8").split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    const c = line.split("|").slice(1, -1).map((x) => x.trim());
    if (c.length < 5 || !/^\d+$/.test(c[0])) continue;
    const [b, a] = c[3].split(/→|->|=>/);
    if (a === undefined) continue;
    if (!unit) unit = (b.match(/\d\s*([a-zA-Zµ%/]+)\s*$/) || [])[1] ?? "";
    const kindCell = c[2].toLowerCase();
    const gaming = /gaming/.test(kindCell) || /gaming/i.test(c.join(" "));
    tries.push({ n: +c[0], idea: c[1], kind: gaming ? "gaming" : /rethink/.test(kindCell) ? "rethink" : "polish", before: num1(b), after: num1(a), equivalence: /fail/i.test(c[4]) ? "FAIL" : /pass/i.test(c[4]) ? "PASS" : c[4], kept: /^(y|yes|kept|true|✓|x)/i.test(c[5] ?? "") });
  }
  if (!tries.length) return null;
  const lowerIsBetter = tries.filter((t) => t.kept).every((t) => t.after <= t.before);
  return { slug, title: slug, metric: "result", unit, lowerIsBetter, baseline: tries[0].before, tries };
}

let d;
if (existsSync(src)) {
  try {
    d = JSON.parse(readFileSync(src, "utf8"));
  } catch (e) {
    console.error(`wish-viz: cannot parse ${src}: ${e.message}`);
    process.exit(2);
  }
} else if (existsSync(join(dir, "log.md"))) {
  d = fromLog(join(dir, "log.md"), basename(dir));
  if (!d) {
    console.error(`wish-viz: ${src} is missing and ${join(dir, "log.md")} has no try rows I can read`);
    process.exit(2);
  }
  console.log("wish-viz: no runs.json, rebuilt from log.md (no ladder rungs or extra metrics)");
} else {
  console.error(`wish-viz: ${src} not found`);
  process.exit(2);
}
if (typeof d.baseline !== "number" || !Array.isArray(d.tries)) {
  console.error("wish-viz: runs.json needs a numeric baseline and a tries array");
  process.exit(2);
}

let fonts = null;
try {
  fonts = (await import("./wish-viz-fonts.mjs")).default;
} catch {
  /* system fonts are used instead */
}

// ------------------------------------------------------------------ helpers
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const f1 = (n) => String(Math.round(n * 10) / 10);
const num = (v) => {
  if (Number.isInteger(v)) return String(v);
  const a = Math.abs(v);
  return String(Number(v.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : 2)));
};
const withUnit = (v, u) => `${num(v)}${u ? " " + u : ""}`;

// Isometric projection, same maths as the site's iso.ts: 30 degrees, y down, z up, with a yaw about z.
const C = Math.cos(Math.PI / 6);
class Iso {
  constructor(yawDeg = -30) {
    const r = (yawDeg * Math.PI) / 180;
    this.cy = Math.cos(r);
    this.sy = Math.sin(r);
    this.min = [Infinity, Infinity];
    this.max = [-Infinity, -Infinity];
  }
  p(x, y, z = 0) {
    const xr = x * this.cy - y * this.sy;
    const yr = x * this.sy + y * this.cy;
    const q = [(xr - yr) * C, (xr + yr) * 0.5 - z];
    this.grow(q[0], q[1]);
    return q;
  }
  grow(x, y) {
    this.min = [Math.min(this.min[0], x), Math.min(this.min[1], y)];
    this.max = [Math.max(this.max[0], x), Math.max(this.max[1], y)];
  }
}
const pts = (a) => a.map(([x, y]) => `${f1(x)},${f1(y)}`).join(" ");
const poly = (a, cls) => `<polygon points="${pts(a)}" class="${cls}"/>`;
const pline = (a, cls, extra = "") => `<polyline points="${pts(a)}" class="${cls}" ${extra}/>`;
function box(iso, x, y, z, w, dd, h, cls = "") {
  const p = (a, b, c) => iso.p(x + a, y + b, z + c);
  const top = [p(0, 0, h), p(w, 0, h), p(w, dd, h), p(0, dd, h)];
  const left = [p(0, dd, 0), p(w, dd, 0), p(w, dd, h), p(0, dd, h)];
  const right = [p(w, 0, 0), p(w, dd, 0), p(w, dd, h), p(w, 0, h)];
  return `<g class="box ${cls}">${poly(left, "e fl")}${poly(right, "e fr")}${poly(top, "e ft")}</g>`;
}
/** Leader label, as in the site: dot on the part, diagonal to an elbow, horizontal tail, then text. */
function lab(anchor, text, tx, ty, side, cls = "", bounds) {
  const dir = side === "r" ? 1 : -1;
  const ex = tx - dir * 16;
  const end = side === "r" ? "start" : "end";
  bounds?.grow(tx + dir * (5 + text.length * 6.1), ty);
  return `<g class="lab ${cls}"><polyline points="${pts([anchor, [ex, ty], [tx, ty]])}" class="ld"/><circle cx="${f1(anchor[0])}" cy="${f1(anchor[1])}" r="2" class="dot"/><text x="${f1(tx + dir * 5)}" y="${f1(ty + 3.5)}" text-anchor="${end}">${esc(text)}</text></g>`;
}
/** Push right-hand labels apart so they never overlap. */
function spread(items, gap = 15) {
  items.sort((a, b) => a.ty - b.ty);
  for (let i = 1; i < items.length; i++) if (items[i].ty - items[i - 1].ty < gap) items[i].ty = items[i - 1].ty + gap;
}

// ------------------------------------------------------------------ data
const low = d.lowerIsBetter !== false;
const unit = d.unit ?? "";
const tries = d.tries.map((t, i) => ({ ...t, n: t.n ?? i + 1 }));
let cur = d.baseline;
for (const t of tries) if (t.kept && typeof t.after === "number") cur = t.after;
const final = typeof d.final === "number" ? d.final : cur;
const ratio = low ? d.baseline / final : final / d.baseline;
const rungs = (Array.isArray(d.rungs) ? d.rungs : []).filter((r) => typeof r.value === "number");
const isHit = (r) => (low ? final <= r.value : final >= r.value);
const hit = rungs.filter(isHit);
const keptN = tries.filter((t) => t.kept).length;
const state = (t) => (t.kept ? "kept" : t.kind === "gaming" || String(t.equivalence).toUpperCase() === "FAIL" ? "rejected" : "reverted");

// ------------------------------------------------------------------ figure 01: the run, as blocks rising left to right
function runFigure() {
  const iso = new Iso(-30);
  const N = tries.length + 1;
  const step = Math.min(46, 560 / N);
  const bw = step * 0.66;
  const bd = Math.min(bw, 34);
  const total = N * step;
  const vmax = Math.max(d.baseline, final, ...rungs.map((r) => r.value), ...tries.map((t) => t.after).filter((v) => typeof v === "number")) || 1;
  const H = 175;
  const hz = (v) => Math.max(2, (v / vmax) * H);

  // floor with tick marks
  let s = poly([iso.p(-14, -12, 0), iso.p(total + 4, -12, 0), iso.p(total + 4, bd + 12, 0), iso.p(-14, bd + 12, 0)], "floor");
  // ladder rungs: a dashed level along the back edge, with a short drop to the floor
  const rightLabels = [];
  const rungSvg = rungs.map((r) => {
    const z = hz(r.value);
    const a = iso.p(-14, bd + 12, z);
    const b = iso.p(total + 4, bd + 12, z);
    const dropTo = iso.p(total + 4, bd + 12, 0);
    rightLabels.push({ anchor: b, text: `${r.label} · ${num(r.value)}${isHit(r) ? " ✓" : ""}`, ty: b[1], cls: isHit(r) ? "ok" : "mute" });
    return `<g class="rung ${isHit(r) ? "ok" : ""}">${pline([a, b], "hid")}${pline([b, dropTo], "hid")}</g>`;
  }).join("");

  // blocks, back to front (ascending x)
  const items = [{ n: 0, label: "0", v: d.baseline, cls: "base", state: "baseline", idea: "baseline" }, ...tries.map((t) => ({ n: t.n, label: String(t.n), v: typeof t.after === "number" ? t.after : 0, cls: state(t) === "kept" ? "k" : state(t) === "rejected" ? "bad ghostbox" : "ghostbox", state: state(t), t }))];
  let boxes = "";
  const tops = [];
  items.forEach((it, i) => {
    const h = hz(it.v);
    const x = i * step;
    const t = it.t;
    const aria = t
      ? `Try ${t.n}: ${t.idea ?? ""}, ${num(t.before ?? d.baseline)} to ${typeof t.after === "number" ? num(t.after) : "no result"} ${unit}, ${it.state}`
      : `Baseline ${withUnit(d.baseline, unit)}`;
    const readout = t
      ? `Try ${t.n} · ${t.idea ?? ""} · ${t.kind ?? "try"} · ${num(t.before ?? d.baseline)} → ${typeof t.after === "number" ? num(t.after) : "—"} ${unit} · equivalence ${t.equivalence ?? "n/a"} · ${it.state}`
      : `Baseline · ${withUnit(d.baseline, unit)} · measured before any change`;
    const last = i === items.length - 1;
    boxes += `<g class="b" data-i="${i}" data-read="${esc(readout)}" tabindex="0" role="img" aria-label="${esc(aria)}" style="--i:${i}"><g class="rise">${box(iso, x, 0, 0, bw, bd, h, it.cls + (last && it.state === "kept" ? " acc" : ""))}</g></g>`;
    if (it.state === "kept" || it.state === "baseline") tops.push(iso.p(x + bw / 2, bd / 2, h));
    // number under each block, drawn flat on the floor edge
    const nl = iso.p(x + bw / 2, bd + 22, 0);
    boxes += `<text class="tn" x="${f1(nl[0])}" y="${f1(nl[1] + 3)}" text-anchor="middle">${it.label}</text>`;
  });
  // running best line over the kept tops, drawn on after the blocks rise
  const best = tops.length > 1 ? pline(tops, "e best", `pathLength="1" style="--n:${N}"`) : "";

  // labels
  const first = iso.p(bw / 2, bd / 2, hz(d.baseline));
  const lastKept = [...items].reverse().find((it) => it.state === "kept" || it.state === "baseline");
  const li = items.indexOf(lastKept);
  const lastTop = iso.p(li * step + bw / 2, bd / 2, hz(lastKept.v));
  rightLabels.push({ anchor: lastTop, text: `after ${withUnit(final, unit)}`, ty: lastTop[1] - 34, cls: "strong" });
  const left = lab(first, `before ${withUnit(d.baseline, unit)}`, first[0] - 38, first[1] - 30, "l", "strong", iso);
  spread(rightLabels);
  const maxAnchorX = Math.max(...rightLabels.map((l) => l.anchor[0]));
  const right = rightLabels.map((l) => lab(l.anchor, l.text, maxAnchorX + 40, l.ty, "r", l.cls, iso)).join("");
  const axis = (() => {
    const a = iso.p(total / 2, bd + 38, 0);
    return `<text class="sub" x="${f1(a[0])}" y="${f1(a[1] + 4)}" text-anchor="middle">tries →</text>`;
  })();
  iso.grow(iso.min[0] - 10, iso.min[1] - 10);
  iso.grow(iso.max[0] + 10, iso.max[1] + 22);
  const [x0, y0] = iso.min;
  const [x1, y1] = iso.max;
  return `<svg viewBox="${f1(x0)} ${f1(y0)} ${f1(x1 - x0)} ${f1(y1 - y0)}" role="group" aria-label="Isometric chart: ${esc(d.metric ?? "metric")} across ${tries.length} tries, ${withUnit(d.baseline, unit)} to ${withUnit(final, unit)}">${s}${boxes}${rungSvg}${best}${left}${right}${axis}</svg>`;
}

// ------------------------------------------------------------------ figure 02+: other numbers that moved, one accent each
const accents = ["#12a150", "#7a3cff", "#e08a00", "#0a9fc0", "#e0452b"];
function extraFigure(e, idx) {
  const iso = new Iso(-30);
  const lb = e.lowerIsBetter !== false;
  const mx = Math.max(e.before, e.after) || 1;
  const hz = (v) => Math.max(2, (v / mx) * 120);
  const w = 40;
  let s = poly([iso.p(-12, -12, 0), iso.p(2 * w + 52, -12, 0), iso.p(2 * w + 52, w + 12, 0), iso.p(-12, w + 12, 0)], "floor");
  s += `<g class="b" tabindex="0" role="img" aria-label="${esc(e.name)} before ${withUnit(e.before, e.unit)}"><g class="rise" style="--i:0">${box(iso, 0, 0, 0, w, w, hz(e.before), "ghostbox")}</g></g>`;
  s += `<g class="b" tabindex="0" role="img" aria-label="${esc(e.name)} after ${withUnit(e.after, e.unit)}"><g class="rise" style="--i:1">${box(iso, w + 28, 0, 0, w, w, hz(e.after), "k acc")}</g></g>`;
  const a = iso.p(w / 2, w / 2, hz(e.before));
  const b = iso.p(w + 28 + w / 2, w / 2, hz(e.after));
  s += lab(a, `before ${withUnit(e.before, e.unit)}`, a[0] - 30, a[1] - 24, "l", "", iso);
  s += lab(b, `after ${withUnit(e.after, e.unit)}`, b[0] + 30, b[1] - 24, "r", "strong", iso);
  iso.grow(iso.min[0] - 10, iso.min[1] - 8);
  iso.grow(iso.max[0] + 10, iso.max[1] + 10);
  const [x0, y0] = iso.min;
  const [x1, y1] = iso.max;
  const r = lb ? e.before / e.after : e.after / e.before;
  const rr = Number.isFinite(r) ? `${r >= 10 ? r.toFixed(0) : r.toFixed(1)}x ${r >= 1 ? "better" : "worse"}` : "";
  return `<figure class="fig" style="--c:${accents[idx % accents.length]}"><div class="frame"><span class="figno">FIG. ${String(idx + 2).padStart(2, "0")}</span><svg style="width:${Math.round(x1 - x0)}px;max-width:100%" viewBox="${f1(x0)} ${f1(y0)} ${f1(x1 - x0)} ${f1(y1 - y0)}" role="group" aria-label="${esc(e.name)}: ${withUnit(e.before, e.unit)} to ${withUnit(e.after, e.unit)}">${s}</svg></div><figcaption><span class="cap-no">${String(idx + 2).padStart(2, "0")}</span>${esc(e.name)} <span class="mono">${withUnit(e.before, e.unit)} → ${withUnit(e.after, e.unit)}</span> · ${rr}</figcaption></figure>`;
}
const extras = Array.isArray(d.extra) ? d.extra.filter((e) => typeof e.before === "number" && typeof e.after === "number") : [];

// ------------------------------------------------------------------ table
const rows = tries.map((t, i) => {
  const st = state(t);
  return `<tr class="${st}" data-i="${i + 1}"><td>${t.n}</td><td>${esc(t.idea)}</td><td>${esc(t.kind ?? "")}</td><td class="mono">${typeof t.before === "number" ? num(t.before) : ""} → ${typeof t.after === "number" ? num(t.after) : "—"}</td><td class="mono">${esc(t.equivalence ?? "")}</td><td>${st}</td></tr>`;
}).join("");

const fontCss = fonts
  ? `@font-face{font-family:"Commit Mono";src:url(data:font/woff2;base64,${fonts.mono}) format("woff2");font-weight:400}
@font-face{font-family:"Geist Sans";src:url(data:font/woff2;base64,${fonts.sans}) format("woff2");font-weight:400}
@font-face{font-family:"Geist Sans";src:url(data:font/woff2;base64,${fonts.sans6}) format("woff2");font-weight:600}`
  : "";

const css = `
${fontCss}
:root{--bg:#fafafa;--paper:#fff;--ink:#111;--mute:#595959;--line:#e3e3e3;--ok:#12a150;
--sans:"Geist Sans",ui-sans-serif,system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif;--mono:"Commit Mono",ui-monospace,"SF Mono",Menlo,Consolas,monospace;--ease:cubic-bezier(.2,.8,.2,1);color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:400 .8125rem/1.7 var(--sans);-webkit-font-smoothing:antialiased}
.mono,code{font-family:var(--mono)}
:focus{outline:none}:focus-visible{outline:2px solid var(--ink);outline-offset:2px;box-shadow:0 0 0 4px #fff}
::selection{background:var(--ink);color:#fff}
.menubar{display:flex;align-items:center;gap:1.1rem;height:1.85rem;padding:0 .9rem;background:var(--paper);border-bottom:1px solid var(--ink);font:500 .75rem/1 var(--sans);white-space:nowrap;overflow:hidden}
.menubar b{font-weight:600}.menubar .mono{font-size:.6875rem;color:var(--mute)}.menubar .sp{margin-left:auto}
main{max-width:50rem;margin:0 auto;padding:1.6rem 1rem 3rem}
h1{font:600 .9375rem/1.3 var(--sans);margin:0}.sub1{margin:.15rem 0 1.2rem;color:var(--mute);font-size:.75rem}
h2{font:400 .625rem/1 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--mute);margin:1.9rem 0 .6rem}
.win{background:var(--paper);border:1px solid var(--ink);box-shadow:2px 2px 0 var(--ink)}
.title{display:flex;align-items:center;gap:.6rem;height:1.35rem;padding:0 .5rem;border-bottom:1px solid var(--ink);font:500 .6875rem/1 var(--sans);background:repeating-linear-gradient(0deg,#fff 0 2px,#111 2px 3px);background-size:100% 6px;background-position:0 50%}
.title span{background:var(--paper);padding:0 .5rem}.title .mono{margin-left:auto}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.9rem}
.tile{padding:.7rem .85rem}.tile .n{display:block;font:400 1.35rem/1.2 var(--mono)}.tile .l{font-size:.6875rem;color:var(--mute)}
.tile.hero .n{color:var(--ok)}
.fig{margin:0}.fig .frame{position:relative;background-color:var(--bg);background-image:radial-gradient(circle,#d6d6d6 .7px,transparent .9px);background-size:9px 9px;border:1px solid var(--line);padding:1.2rem .8rem .8rem}
.fig svg{display:block;width:100%;height:auto;overflow:visible;color:var(--c)}
.figno{position:absolute;left:.45rem;top:.5rem;font:400 .5625rem/1 var(--mono);letter-spacing:.08em;color:var(--mute)}
.fig figcaption{margin-top:.6rem;font-size:.75rem;color:var(--mute)}.cap-no{font:700 .625rem/1 var(--mono);color:color-mix(in srgb,var(--c) 60%,#000);margin-right:.6rem}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(16rem,1fr));gap:1rem}.grid2 .fig{display:flex;flex-direction:column}.grid2 .frame{flex:1;display:flex;align-items:center;justify-content:center}
/* line art, same vocabulary as the site */
.run,.fig{--c:#2748ff}
.e{fill:none;stroke:var(--c);stroke-width:1.25;stroke-linejoin:round;stroke-linecap:round}
.ft{fill:var(--paper)}.fl{fill:color-mix(in srgb,var(--c) 9%,var(--paper))}.fr{fill:color-mix(in srgb,var(--c) 20%,var(--paper))}
.acc .ft{fill:color-mix(in srgb,var(--c) 42%,var(--paper))}.acc .fl{fill:color-mix(in srgb,var(--c) 58%,var(--paper))}.acc .fr{fill:color-mix(in srgb,var(--c) 74%,var(--paper))}
.k{--c:#2748ff}.bad{--c:#e0452b}.base{--c:#111}.base .ft{fill:#f1f1f1}.base .fl{fill:#e4e4e4}.base .fr{fill:#d4d4d4}
.ghostbox .e{stroke-dasharray:3 3;opacity:.75}.ghostbox .ft,.ghostbox .fl,.ghostbox .fr{fill:transparent}.bad.ghostbox .ft{fill:color-mix(in srgb,var(--c) 8%,transparent)}
.floor{fill:color-mix(in srgb,#2748ff 6%,transparent);stroke:#2748ff;stroke-width:1;stroke-dasharray:4 3;opacity:.7}.fig .floor{fill:color-mix(in srgb,var(--c) 6%,transparent);stroke:var(--c)}
.hid{fill:none;stroke:var(--mute);stroke-width:1;stroke-dasharray:3 3;opacity:.6}.rung.ok .hid{stroke:var(--ok);opacity:.9}
.best{fill:none;stroke:var(--ink);stroke-width:1.25;stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.1s var(--ease) calc(var(--n)*70ms + .3s) forwards}
.ld{fill:none;stroke:var(--ink);stroke-width:.8;opacity:.7}.dot{fill:var(--ink)}
.lab text,.sub{font:400 10.2px var(--mono);fill:var(--ink);letter-spacing:.01em}.lab.mute text{fill:var(--mute)}.lab.ok text{fill:var(--ok)}.lab.ok .ld{stroke:var(--ok)}.lab.ok .dot{fill:var(--ok)}
.tn{font:400 9px var(--mono);fill:var(--mute)}
.b{outline:none;cursor:default}.b>.rise{transform-box:fill-box;transform-origin:50% 100%;animation:rise .7s var(--ease) both;animation-delay:calc(var(--i,0)*70ms)}
.b{transition:transform .25s var(--ease)}.b:hover,.b:focus-visible{transform:translateY(-5px)}.b:hover .e,.b:focus-visible .e{stroke-width:1.9}
.b:focus-visible{outline:none}
.status{margin-top:.6rem;padding:.35rem .6rem;min-height:1.9rem;background:var(--paper);border:1px solid var(--ink);font:400 .6875rem/1.5 var(--mono);display:flex;gap:.6rem;align-items:center}
.status::before{content:"";width:.5rem;height:.5rem;background:var(--ink);flex:none}
.legend{display:flex;gap:1.1rem;flex-wrap:wrap;font-size:.6875rem;color:var(--mute);margin-top:.6rem}.legend i{display:inline-block;width:.65rem;height:.65rem;margin-right:.35rem;vertical-align:-1px;border:1px solid #2748ff;background:#2748ff}
.legend i.g{background:transparent;border-style:dashed}.legend i.r{border-color:#e0452b;background:color-mix(in srgb,#e0452b 25%,#fff);border-style:dashed}
table{width:100%;border-collapse:collapse;font-size:.75rem}th,td{text-align:left;padding:.42rem .7rem;border-bottom:1px solid var(--line)}th{font:400 .625rem/1 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--mute);border-bottom:1px solid var(--ink)}
tr:last-child td{border-bottom:0}tr.kept td:last-child{color:var(--ok)}tr.rejected td:last-child{color:#e0452b}tr.on{background:#f3f3f3}
.tw{overflow-x:auto}
@keyframes rise{from{transform:scaleY(0);opacity:0}}@keyframes draw{to{stroke-dashoffset:0}}
@media (prefers-reduced-motion:reduce){.b>.rise{animation:none}.best{animation:none;stroke-dashoffset:0}.b{transition:none}}
`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Wish report · ${esc(d.title ?? d.slug ?? "wish")}</title>
<style>${css}</style></head><body>
<div class="menubar"><b>wish</b><span>report</span><span class="mono sp">${esc(d.slug ?? "")}${d.lockSha ? ` · lock ${esc(String(d.lockSha).slice(0, 8))}` : ""}</span></div>
<main>
<h1>${esc(d.title ?? d.slug ?? "Wish")}</h1>
<p class="sub1">${esc(d.metric ?? "metric")} · ${tries.length} tries, ${keptN} kept${hit.length ? ` · reached ${esc(hit[hit.length - 1].label)}` : ""}</p>
<div class="tiles">
<div class="win tile"><span class="n">${withUnit(d.baseline, unit)}</span><span class="l">before</span></div>
<div class="win tile"><span class="n">${withUnit(final, unit)}</span><span class="l">after</span></div>
<div class="win tile hero"><span class="n">${Number.isFinite(ratio) ? (ratio >= 10 ? ratio.toFixed(0) : ratio.toFixed(1)) + "x" : "—"}</span><span class="l">${low ? "faster / smaller" : "higher"}</span></div>
</div>
<h2>The run</h2>
<figure class="fig"><div class="win"><div class="title"><span>${esc(d.metric ?? "metric")} by try</span><span class="mono">FIG. 01</span></div><div class="frame" style="border:0">${runFigure()}</div></div>
<div class="status" id="read" aria-live="polite" data-d="Hover or focus a block to read its try."></div>
<div class="legend"><span><i></i>kept</span><span><i class="g"></i>reverted</span><span><i class="r"></i>rejected (gaming or equivalence fail)</span><span>solid line: best so far</span></div>
<figcaption><span class="cap-no">01</span>Each block is one try, left to right. The line follows the best result so far; dashed levels are the ladder rungs.</figcaption></figure>
${extras.length ? `<h2>Also moved</h2><div class="grid2">${extras.map(extraFigure).join("")}</div>` : ""}
<h2>Tries</h2>
<div class="win"><div class="title"><span>log</span><span class="mono">${tries.length} rows</span></div><div class="tw"><table><thead><tr><th>#</th><th>idea</th><th>kind</th><th>before → after</th><th>equiv</th><th>result</th></tr></thead><tbody>${rows}</tbody></table></div></div>
</main>
<script>
(()=>{const r=document.getElementById("read"),def=r.dataset.d;r.textContent=def;
const rows=[...document.querySelectorAll("tbody tr")];
const on=(i,t)=>{r.textContent=t||def;rows.forEach(x=>x.classList.toggle("on",t&&+x.dataset.i===i))};
document.querySelectorAll(".b[data-i]").forEach(b=>{const i=+b.dataset.i,t=b.dataset.read;
b.addEventListener("mouseenter",()=>on(i,t));b.addEventListener("focus",()=>on(i,t));
b.addEventListener("mouseleave",()=>on(i,""));b.addEventListener("blur",()=>on(i,""))})})();
</script>
</body></html>
`;

const out = join(dir, "report.html");
writeFileSync(out, html);
console.log(`wish-viz: wrote ${out}`);
if (open) {
  const cmd = process.platform === "darwin" ? "open" : process.platform === "win32" ? "start" : "xdg-open";
  spawn(cmd, [out], { stdio: "ignore", detached: true, shell: process.platform === "win32" }).unref();
}
