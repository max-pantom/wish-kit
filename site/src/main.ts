import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "@fontsource/commit-mono/400.css";
import "@fontsource/commit-mono/700.css";
import { animate } from "motion";
import "./style.css";
import { FIGS, frame } from "./figs";
import { track } from "./signal";

const root = document.documentElement;
root.classList.add("js");

const $ = <T extends Element = HTMLElement>(sel: string, el: ParentNode = document) => el.querySelector(sel) as T | null;
const $$ = <T extends Element = HTMLElement>(sel: string, el: ParentNode = document) => Array.from(el.querySelectorAll(sel)) as T[];
const live = $("#live")!;
const say = (msg: string) => {
  live.textContent = "";
  window.setTimeout(() => (live.textContent = msg), 30);
};
const motionOn = () => root.dataset.motion !== "off";

/* ---------------------------------------------------------------- display preferences */
const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
const store = {
  get: (k: string) => {
    try { return localStorage.getItem(k); } catch { return null; }
  },
  set: (k: string, v: string) => {
    try { localStorage.setItem(k, v); } catch { /* private mode */ }
  },
};
const motionPref = $<HTMLInputElement>("#pref-motion")!;
function applyMotion(off: boolean) {
  root.dataset.motion = off ? "off" : "on";
  motionPref.checked = off;
  $$(".runner").forEach((r) => ((r as unknown as SVGElement).style.animationPlayState = off ? "paused" : "running"));
}
const savedMotion = store.get("wish-motion");
applyMotion(savedMotion ? savedMotion === "off" : mq.matches);
motionPref.addEventListener("change", () => {
  store.set("wish-motion", motionPref.checked ? "off" : "on");
  applyMotion(motionPref.checked);
  say(motionPref.checked ? "Motion reduced." : "Motion on.");
});
mq.addEventListener("change", () => { if (!store.get("wish-motion")) applyMotion(mq.matches); });

const textBtn = $<HTMLButtonElement>("#pref-text")!;
const sizes = ["normal", "large", "larger"];
let size = Math.min(2, Number(store.get("wish-text") ?? 0) || 0);
function applyText() {
  if (size === 0) delete root.dataset.text; else root.dataset.text = String(size);
  textBtn.setAttribute("aria-label", `Text size: ${sizes[size]}. Activate to change.`);
  textBtn.textContent = size === 0 ? "Aa" : size === 1 ? "Aa+" : "Aa++";
}
applyText();
textBtn.addEventListener("click", () => {
  size = (size + 1) % 3;
  store.set("wish-text", String(size));
  applyText();
  say(`Text size ${sizes[size]}.`);
});

const fontBtn = $<HTMLButtonElement>("#pref-font")!;
let paperMono = store.get("wish-font") === "paper";
function applyFont(refit = false) {
  if (paperMono) root.dataset.font = "paper";
  else delete root.dataset.font;
  fontBtn.setAttribute("aria-pressed", String(paperMono));
  fontBtn.textContent = paperMono ? "Paper Mono" : "Paper Mono";
  fontBtn.setAttribute(
    "aria-label",
    paperMono ? "Font: Paper Mono. Activate to switch back to Geist." : "Font: Geist. Activate to switch to Paper Mono.",
  );
  if (refit) {
    document.fonts.ready.then(() => {
      fitQueue.forEach(fitFigure);
    });
  }
}
applyFont(false);
fontBtn.addEventListener("click", () => {
  paperMono = !paperMono;
  store.set("wish-font", paperMono ? "paper" : "geist");
  applyFont(true);
  say(paperMono ? "Font set to Paper Mono." : "Font set to Geist.");
});

/* ---------------------------------------------------------------- copy page for agents */
const AGENT_PAGE_MD = `# Wish — Wish Programming for Coding Agents

Wish is a kit for coding agents. Type \`/wish\` and a big goal, like "make this 100x faster" or "delete half the codebase without breaking anything". The agent measures where things stand now, writes up a wish card with the goal and how it'll be measured, and waits for your yes. Then it locks a test or benchmark it can't edit and keeps trying changes, measuring each one, and keeping or reverting it until the target is hit.

- Site: https://wish.primitive8.cc
- Source: https://github.com/max-pantom/wish-kit
- Inspired by: lauren (@poteto) — https://x.com/poteto/status/2126754224843473374

## Install (run inside your git repo, no path needed)

\`\`\`bash
npx github:max-pantom/wish-kit
# or with curl:
curl -fsSL https://raw.githubusercontent.com/max-pantom/wish-kit/main/scripts/install.sh | sh
\`\`\`

### Customization flags
- \`--agents claude,cursor,codex,opencode,windsurf,copilot\` (or \`all\`; default: the agents the repo already uses, Claude if none)
- \`--mode quick|full\` — default run mode in \`.wish.json\`
- \`--budget <n>\` — default try cap (e.g. \`20\`, \`40\`, \`60\`, \`100\`) in \`.wish.json\`
- \`--branch <prefix>\` — wish branch prefix (default \`wish/\`) in \`.wish.json\`
- \`--worktree\` — always run wishes in a sibling git worktree
- \`--viz\` — add the opt-in visual report (\`scripts/wish-viz.mjs\`) and turn it on by default
- \`--global\` — install or update the skill in the home folder instead of a repo
- \`--no-ci\` — skip \`.github/workflows/wish-lock.yml\`
- \`--no-hook\` — skip local \`commit-msg\` git hook

Report for a finished wish, nothing installed: \`npx github:max-pantom/wish-kit viz <slug>\`
Where a wish stands: \`/wish status\` or \`npx github:max-pantom/wish-kit status [slug]\`
Several wishes in a row, one Accept, one at a time: \`/wish --thread <first>, then <second>\` (add \`--auto\` to skip the questions between steps)
Retry until a condition holds: \`/wish --loop "until <condition>" <goal>\`. Carry on after a break: \`/wish resume\`

## Agent-specific setup
- **Claude Code:** \`.claude/skills/wish/SKILL.md\` + \`.claude/commands/wish.md\` → invoke \`/wish <goal>\`
- **Cursor:** \`.cursor/skills/wish/SKILL.md\` + \`.cursor/commands/wish.md\` → invoke \`/wish <goal>\`
- **Codex:** \`.agents/skills/wish/SKILL.md\` + \`AGENTS.md\` → invoke \`$wish <goal>\` or \`wish: <goal>\`
- **OpenCode / Antigravity / Amp:** \`.agents/skills/wish/SKILL.md\` + \`AGENTS.md\` → invoke \`/wish <goal>\` or \`wish: <goal>\`
- **Windsurf:** \`--agents windsurf\` → \`.windsurf/workflows/wish.md\` → invoke \`/wish <goal>\`
- **GitHub Copilot:** \`--agents copilot\` → \`.github/prompts/wish.prompt.md\` → invoke \`/wish <goal>\`

## Run modes
- \`/wish quick <goal>\` — short card (<=8 lines), one-key Accept, identical locked proof
- \`/wish full <goal>\` — all 7 fields (Goal, Now, Targets, Proof, Allowed, Off-limits, Budget)
- \`/wish dry <goal>\` — measure and preview the card, then stop without locking or branching

## Rules
1. Measure read-only before Accept (no repo edits).
2. Lock the proof under \`bench/\` or \`tests/locked/\` with output-equivalence + held-out inputs.
3. Never edit locked files after the lock commit (enforced by local \`commit-msg\` hook + CI unless a human adds \`wish-lock: approved\`).
4. Profile first, one idea per try, keep only wins > 2x spread with equivalence PASS; rethink architecture after 3 flat tries.
5. End with a one-screen before-and-after report + reviewer audit prompt. Never push or merge.`;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

{
  const topBtn = $<HTMLButtonElement>("#copy-agents-top")!;
  const heroBtn = $<HTMLButtonElement>("#copy-agents-hero")!;
  const heroStatus = $("#copy-agents-status")!;
  const handleCopy = async (btn: HTMLButtonElement, from: string) => {
    const ok = await copyText(AGENT_PAGE_MD);
    if (ok) track("agent_guide_copied", { from });
    const prev = btn.textContent;
    btn.textContent = ok ? "Copied for agents" : "Copy failed";
    heroStatus.textContent = ok ? "Copied Markdown guide for agents" : "Use /llms.txt to copy";
    say(ok ? "Copied page for coding agents." : "Could not access clipboard.");
    window.setTimeout(() => {
      btn.textContent = prev;
      heroStatus.textContent = "";
    }, 2000);
  };
  topBtn.addEventListener("click", () => handleCopy(topBtn, "menu"));
  heroBtn.addEventListener("click", () => handleCopy(heroBtn, "hero"));
}

/* ---------------------------------------------------------------- figures (scroll + tap on touch devices, original hover on desktop) */
let figUid = 0;
const fitQueue: HTMLElement[] = [];
const touchFigMq = window.matchMedia("(hover: none)");
const seen = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      (e.target as HTMLElement).removeAttribute("data-draw");
      seen.unobserve(e.target);
    }
  },
  { threshold: 0.16 },
);

for (const el of $$<HTMLElement>("figure.fig[data-fig]")) {
  const fig = FIGS[el.dataset.fig!]?.();
  if (!fig) continue;
  const uid = `f${++figUid}`;
  const interactive = el.hasAttribute("data-readout");
  const frameEl = document.createElement("div");
  frameEl.className = "frame";
  frameEl.innerHTML =
    `<span class="figno" aria-hidden="true">${fig.no}</span><span class="figtag" aria-hidden="true">[ ${fig.tag} ]</span>` +
    `<div class="art"><svg viewBox="0 0 ${frame.W} ${frame.H}" role="${interactive ? "group" : "img"}" aria-labelledby="${uid}-t ${uid}-d" focusable="false">` +
    `<title id="${uid}-t">${fig.title}</title><desc id="${uid}-d">${fig.desc}</desc>${fig.svg}</svg></div>`;
  el.style.setProperty("--c", fig.color);
  const rest = fig.rest ?? 0.45;
  const hov = fig.hov ?? 0.9;
  el.style.setProperty("--rest", String(rest));
  el.style.setProperty("--hov", String(hov));
  el.dataset.rest = String(rest);
  el.dataset.hov = String(hov);
  el.prepend(frameEl);
  el.setAttribute("data-draw", "pre");

  // Tap to toggle open/closed on touch devices only (never alters desktop)
  frameEl.addEventListener("click", (ev) => {
    if (!touchFigMq.matches) return;
    const target = ev.target as Element | null;
    const hitControl = target?.closest(".node, .bar, [data-fig='card'] .part[role='button']");
    if (hitControl) {
      el.dataset.tapState = "open";
      el.classList.add("is-open");
      return;
    }
    const nextOpen = !el.classList.contains("is-open");
    el.dataset.tapState = nextOpen ? "open" : "closed";
    el.classList.toggle("is-open", nextOpen);
  });

  if (motionOn()) seen.observe(el); else el.removeAttribute("data-draw");
  fitQueue.push(el);
}

// Scroll-driven depth expansion on touch devices only
let figScrollRaf = 0;
function updateTouchFigScroll() {
  figScrollRaf = 0;
  if (!touchFigMq.matches) {
    fitQueue.forEach((el) => {
      delete el.dataset.tapState;
      el.classList.remove("is-open");
    });
    return;
  }
  const vh = window.innerHeight || 1;
  const bandTop = vh * 0.14;
  const bandBot = vh * 0.86;
  for (const el of fitQueue) {
    const r = el.getBoundingClientRect();
    const inViewport = r.bottom > 0 && r.top < vh;
    if (!inViewport) {
      delete el.dataset.tapState;
      el.classList.remove("is-open");
      continue;
    }
    if (el.dataset.tapState) {
      el.classList.toggle("is-open", el.dataset.tapState === "open");
      continue;
    }
    const cy = (r.top + r.bottom) / 2;
    el.classList.toggle("is-open", cy >= bandTop && cy <= bandBot);
  }
}
function scheduleTouchFigScroll() {
  if (!figScrollRaf) figScrollRaf = requestAnimationFrame(updateTouchFigScroll);
}
window.addEventListener("scroll", scheduleTouchFigScroll, { passive: true });
window.addEventListener("resize", scheduleTouchFigScroll, { passive: true });
touchFigMq.addEventListener("change", scheduleTouchFigScroll);
updateTouchFigScroll();

function fitFigure(el: HTMLElement) {
  const svg = $<SVGSVGElement>("svg", el);
  const stage = svg && $(".stage", svg);
  if (!svg || !stage) return;
  // Reset to base frame before measuring so refitting on font toggle stays exact
  svg.setAttribute("viewBox", `0 0 ${frame.W} ${frame.H}`);
  svg.style.removeProperty("--ts");
  const read = () => {
    const r = svg.getBoundingClientRect();
    const g = stage.getBoundingClientRect();
    const s = r.width / frame.W;
    return { x0: (g.left - r.left) / s, y0: (g.top - r.top) / s, x1: (g.right - r.left) / s, y1: (g.bottom - r.top) / s };
  };
  el.classList.add("measuring");
  const boxes = [el.dataset.rest ?? "0.45", el.dataset.hov ?? "0.9"].map((t) => {
    el.style.setProperty("--target", t);
    void svg.getBoundingClientRect();
    return read();
  });
  el.style.removeProperty("--target");
  el.classList.remove("measuring");
  const u = {
    x0: Math.min(...boxes.map((b) => b.x0)),
    y0: Math.min(...boxes.map((b) => b.y0)),
    x1: Math.max(...boxes.map((b) => b.x1)),
    y1: Math.max(...boxes.map((b) => b.y1)),
  };
  const pad = 28;
  const sc = Math.min(1.22, frame.W / (u.x1 - u.x0 + 2 * pad), frame.H / (u.y1 - u.y0 + 2 * pad));
  const vw = frame.W / sc;
  const vh = frame.H / sc;
  const cx = (u.x0 + u.x1) / 2;
  const cy = (u.y0 + u.y1) / 2;
  svg.style.setProperty("--ts", String(Math.min(1.45, Math.max(1, 1 / sc)).toFixed(3)));
  svg.setAttribute("viewBox", `${(cx - vw / 2).toFixed(1)} ${(cy - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
}
document.fonts.ready.then(() => {
  fitQueue.forEach(fitFigure);
  updateTouchFigScroll();
});
new MutationObserver(() => {
  if (!motionOn()) $$("[data-draw]").forEach((n) => n.removeAttribute("data-draw"));
}).observe(root, { attributes: true, attributeFilter: ["data-motion"] });

/* ---------------------------------------------------------------- reveal on scroll */
const revealer = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add("in");
      revealer.unobserve(e.target);
    }
  },
  { rootMargin: "0px 0px -6% 0px", threshold: 0.04 },
);
$$("[data-reveal]").forEach((n) => revealer.observe(n));

/* ---------------------------------------------------------------- left contents rail: fixed cubes -> Motion expand */
const toc = $("#toc")!;
const tocH = $("#toc-h")!;
const tocItems = $$<HTMLElement>(".toc-list li", toc);
const tocLinks = $$<HTMLAnchorElement>("a", toc);
const tocLabels = $$<HTMLElement>(".toc-label", toc);
const sections = tocLinks.map((a) => $(a.getAttribute("href")!)!).filter(Boolean);
const narrow = window.matchMedia("(max-width: 66rem)");

let currentId = "";
let scrollLockUntil = 0;

function setCurrent(id: string) {
  if (!id || id === currentId) return;
  currentId = id;
  tocLinks.forEach((a) => {
    if (a.getAttribute("href") === `#${id}`) a.setAttribute("aria-current", "true");
    else a.removeAttribute("aria-current");
  });
}

// Deterministic scroll-spy (never jumps, recalculates on resize/tweet embed shifts)
let spyRaf = 0;
function scheduleSpy() {
  if (!spyRaf) spyRaf = requestAnimationFrame(updateSpy);
}
function updateSpy() {
  spyRaf = 0;
  if (performance.now() < scrollLockUntil) return;
  if (window.scrollY < 32 && sections.length) {
    setCurrent(sections[0].id);
    return;
  }
  const nearBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40;
  if (nearBottom && sections.length) {
    setCurrent(sections[sections.length - 1].id);
    return;
  }
  const threshold = Math.min(260, Math.max(120, window.innerHeight * 0.34));
  let active = sections[0]?.id ?? "what";
  for (const sec of sections) {
    if (sec.getBoundingClientRect().top <= threshold) active = sec.id;
    else break;
  }
  setCurrent(active);
}
window.addEventListener("scroll", scheduleSpy, { passive: true });
window.addEventListener("resize", scheduleSpy, { passive: true });
window.addEventListener("hashchange", scheduleSpy);
window.addEventListener("wheel", () => { scrollLockUntil = 0; }, { passive: true });
window.addEventListener("touchstart", () => { scrollLockUntil = 0; }, { passive: true });
const mainEl = $("#main");
if (mainEl) new ResizeObserver(scheduleSpy).observe(mainEl);
updateSpy();

// Pure GPU (transform + opacity) Motion spring fan-out on desktop: zero layout reflow, visible glide open & close
let expanded = false;
let tocFocused = false;
let pointerHoveringToc = false;
let collapseTimer = 0;

const midIdx = (tocItems.length - 1) / 2;
const COMPACT_DELTA = 13; // 25px expanded row -> 12px compact cube spacing
const collapsedY = (i: number) => (midIdx - i) * COMPACT_DELTA;

function applyCollapsedInstant() {
  if (narrow.matches) return;
  toc.dataset.expanded = "false";
  animate(tocH, { opacity: 0, y: 24 }, { duration: 0 });
  tocItems.forEach((li, i) => {
    animate(li, { y: collapsedY(i) }, { duration: 0 });
  });
  tocLabels.forEach((lbl) => {
    animate(lbl, { opacity: 0, x: -10 }, { duration: 0 });
  });
}
applyCollapsedInstant();

function setTocExpanded(next: boolean) {
  if (narrow.matches) return;
  if (collapseTimer) {
    window.clearTimeout(collapseTimer);
    collapseTimer = 0;
  }
  if (next === expanded) return;
  expanded = next;
  toc.dataset.expanded = String(next);

  const instant = !motionOn();
  const openSpring = { type: "spring" as const, stiffness: 190, damping: 23, mass: 0.9 };
  const closeSpring = { type: "spring" as const, stiffness: 200, damping: 27, mass: 0.92 };
  const openEase: [number, number, number, number] = [0.22, 1, 0.36, 1];
  const closeEase: [number, number, number, number] = [0.4, 0, 0.2, 1];

  if (next) {
    // Open: cubes spring outward with subtle cascade while heading & labels glide in
    animate(
      tocH,
      { opacity: 1, y: 0 },
      instant ? { duration: 0 } : { ...openSpring, opacity: { duration: 0.28, delay: 0.04, ease: openEase } },
    );
    tocItems.forEach((li, i) => {
      animate(
        li,
        { y: 0 },
        instant ? { duration: 0 } : { ...openSpring, delay: i * 0.012 },
      );
    });
    tocLabels.forEach((lbl, i) => {
      animate(
        lbl,
        { opacity: 1, x: 0 },
        instant ? { duration: 0 } : { duration: 0.32, delay: 0.04 + i * 0.016, ease: openEase },
      );
    });
  } else {
    // Close: labels & heading glide/fade cleanly first, then cubes smoothly spring back into the tight stack
    animate(
      tocH,
      { opacity: 0, y: 12 },
      instant ? { duration: 0 } : { duration: 0.18, ease: closeEase },
    );
    tocLabels.forEach((lbl) => {
      animate(
        lbl,
        { opacity: 0, x: -8 },
        instant ? { duration: 0 } : { duration: 0.18, ease: closeEase },
      );
    });
    tocItems.forEach((li, i) => {
      animate(
        li,
        { y: collapsedY(i) },
        instant ? { duration: 0 } : { ...closeSpring, delay: 0.06 },
      );
    });
  }
}

const TOC_COLLAPSE_DELAY_MS = 500;

function scheduleCollapse() {
  if (tocFocused || pointerHoveringToc || !expanded) return;
  if (collapseTimer) return;
  collapseTimer = window.setTimeout(() => {
    collapseTimer = 0;
    if (!tocFocused && !pointerHoveringToc) setTocExpanded(false);
  }, TOC_COLLAPSE_DELAY_MS);
}

// Smooth proximity zone using fixed viewport geometry (zero getBoundingClientRect jitter)
document.addEventListener("pointermove", (e) => {
  if (narrow.matches || e.pointerType !== "mouse") return;
  const nearX = expanded ? e.clientX <= 236 : e.clientX <= 96;
  const nearY = Math.abs(e.clientY - window.innerHeight / 2) <= (expanded ? 200 : 140);
  if (nearX && nearY) setTocExpanded(true);
  else scheduleCollapse();
}, { passive: true });

document.addEventListener("pointerleave", () => {
  pointerHoveringToc = false;
  scheduleCollapse();
});
toc.addEventListener("pointerenter", () => {
  pointerHoveringToc = true;
  setTocExpanded(true);
});
toc.addEventListener("pointerleave", () => {
  pointerHoveringToc = false;
  scheduleCollapse();
});
toc.addEventListener("focusin", () => {
  tocFocused = true;
  setTocExpanded(true);
});
toc.addEventListener("focusout", (e) => {
  if (!toc.contains(e.relatedTarget as Node | null)) {
    tocFocused = false;
    scheduleCollapse();
  }
});

// Mobile contents sheet
const toggle = $<HTMLButtonElement>("#toc-toggle")!;
function syncInert() { (toc as HTMLElement & { inert: boolean }).inert = narrow.matches && !toc.classList.contains("open"); }
function setSheet(open: boolean, returnFocus = true) {
  toc.classList.toggle("open", open);
  syncInert();
  toggle.setAttribute("aria-expanded", String(open));
  toggle.textContent = open ? "Close" : "Contents";
  document.body.style.overflow = open ? "hidden" : "";
  if (open) tocLinks[0]?.focus();
  else if (returnFocus) toggle.focus();
}
toggle.addEventListener("click", () => setSheet(!toc.classList.contains("open")));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && toc.classList.contains("open")) setSheet(false); });
narrow.addEventListener("change", () => {
  if (!narrow.matches) {
    setSheet(false, false);
    expanded = false;
    applyCollapsedInstant();
  } else {
    tocH.removeAttribute("style");
    tocItems.forEach((li) => li.removeAttribute("style"));
    tocLabels.forEach((l) => l.removeAttribute("style"));
  }
  syncInert();
});
tocLinks.forEach((a) =>
  a.addEventListener("click", () => {
    const id = a.getAttribute("href")!.slice(1);
    const target = $(`#${id}`);
    const h = target && ($("h1, h2", target) as HTMLElement | null);
    scrollLockUntil = performance.now() + 700;
    setCurrent(id);
    if (toc.classList.contains("open")) setSheet(false, false);
    if (h) { h.tabIndex = -1; window.setTimeout(() => h.focus({ preventScroll: true }), 50); }
  }),
);
syncInert();
new MutationObserver(syncInert).observe(toc, { attributes: true, attributeFilter: ["class"] });

/* ---------------------------------------------------------------- lazy load X widgets for poteto tweets */
{
  const whySec = $("#why");
  let loaded = false;
  const loadWidgets = () => {
    if (loaded) return;
    loaded = true;
    const s = document.createElement("script");
    s.src = "https://platform.twitter.com/widgets.js";
    s.async = true;
    s.charset = "utf-8";
    document.body.appendChild(s);
  };
  if (whySec) {
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          loadWidgets();
          obs.disconnect();
        }
      },
      { rootMargin: "300px 0px" },
    );
    obs.observe(whySec);
  }
}

/* ---------------------------------------------------------------- the loop stepper */
const STEPS = [
  ["Profile", "Use a real profiler first — rank where time or failures actually live and attack the #1 cost."],
  ["Try", "One clear hypothesis per attempt. Implement the change cleanly, then run the locked proof."],
  ["Proof", "Run the locked benchmark or test: median of repeated runs plus the output-equivalence check and held-out inputs."],
  ["Keep or revert", "If equivalence passes and the gain beats 2× the measured spread, commit it. Otherwise reset hard and log it."],
  ["Rethink", "If three tries move the needle by less than 10%, stop micro-tuning and switch to a structurally different approach."],
];
{
  const nodes = $$("[data-step]");
  const out = $("#loop-readout")!;
  const count = $("#loop-count")!;
  let step = 0;
  const show = (i: number) => {
    step = (i + STEPS.length) % STEPS.length;
    nodes.forEach((n) => n.classList.toggle("on", Number(n.getAttribute("data-step")) === step));
    out.textContent = `${step + 1}. ${STEPS[step][0]} — ${STEPS[step][1]}`;
    count.textContent = `${step + 1} / ${STEPS.length}`;
  };
  $("#loop-next")!.addEventListener("click", () => show(step + 1));
  $("#loop-prev")!.addEventListener("click", () => show(step - 1));
  nodes.forEach((n) => n.addEventListener("click", () => show(Number(n.getAttribute("data-step")))));
  show(0);
}

/* ---------------------------------------------------------------- the card: field explainers */
const FIELD: Record<string, string> = {
  goal: "01 Goal — One clear, measurable sentence describing the outcome you want.",
  now: "02 Now — The unmodified baseline, unit, and measurement spread (e.g. median of 5 runs after 1 warmup).",
  targets: "03 Targets — A 2x / 10x / 100x ladder stating honestly which rungs look reachable and where physical floors sit.",
  proof: "04 Proof — The locked benchmark or test, output-equivalence check against baseline, and held-out unseen inputs.",
  allowed: "05 Allowed — Big rewrites, new algorithms, parallelism, cold-safe caching, or native/WASM code.",
  "off-limits": "06 Off-limits — Locked proof files, output format, public API, visual look, and anything else you protect.",
  budget: "07 Budget — Max hours or tries (default: 3 hours or 40 tries, configurable in .wish.json).",
};
{
  const fig = $("figure[data-fig='card']")!;
  const out = $("#card-readout")!;
  $$(".part", fig).forEach((p) => {
    const name = p.getAttribute("data-part")!;
    p.setAttribute("tabindex", "0");
    p.setAttribute("role", "button");
    p.setAttribute("aria-label", `${name.toUpperCase()} field`);
    const pick = () => {
      $$(".part", fig).forEach((q) => q.classList.toggle("pick", q === p));
      out.textContent = FIELD[name] ?? "";
    };
    p.addEventListener("pointerenter", (e) => { if ((e as PointerEvent).pointerType === "mouse") pick(); });
    p.addEventListener("focus", pick);
    p.addEventListener("click", pick);
    p.addEventListener("keydown", (e) => {
      if ((e as KeyboardEvent).key === "Enter" || (e as KeyboardEvent).key === " ") { e.preventDefault(); pick(); }
    });
  });
}

/* ---------------------------------------------------------------- run modes demo */
type CardLine = [string, string];
const CARDS: Record<string, CardLine[]> = {
  quick: [
    ["Wish:", "Faster Crate icon export (quick)"],
    ["Now → Target:", "41 s → 4 s for 500 icons (10x; 100x doubtful)"],
    ["Proof:", "bench/export/run.sh — full locked proof: SHA-256 equivalence + 100 held-out icons"],
    ["Off-limits:", "bench/, tests/locked/, export format, CLI flags"],
    ["", "Accept? [Accept / Edit / Cancel]"],
  ],
  full: [
    ["Wish:", "Faster Crate icon export"],
    ["Goal:", "Cut the time to export the full icon set."],
    ["Now:", "41 s to export 500 icons as SVG + PNG (median of 5 runs, after 1 warmup)"],
    ["Targets:", "2x → 20 s · 10x → 4 s · 100x → 0.4 s (doubtful: file writes alone take ~0.3 s)"],
    ["Proof:", "bench/export/run.sh times export. Equivalence: SHA-256 of every SVG/PNG matches baseline + 100 held-out icons."],
    ["Allowed:", "big rewrites, parallelism, caching (cold start timed too), native/WASM"],
    ["Off-limits:", "bench/, tests/locked/, export format, CLI flags, how icons look"],
    ["Budget:", "3 hours or 40 tries"],
  ],
};
CARDS.dry = [...CARDS.full, ["", "Dry run: nothing locked, nothing changed. Re-run without `dry` to go ahead."]];
const RESULT: Record<string, string> = {
  accept: "Locked.\nbranch   wish/export\nproof    bench/export/run.sh (ran twice, equivalence PASS; broken once on purpose, FAIL)\ncommit   wish(export): lock proof\nloop     profile → try → measure → keep or revert",
  edit: "Which field? Goal · Targets · Proof · Allowed · Off-limits · Budget. Change one, and the full card returns.",
  cancel: "Cancelled. Zero files in your repo were changed.",
};
{
  const out = $("#card-out")!;
  const cmd = $("#cmd-line")!;
  const actions = $("#card-actions")!;
  const result = $("#card-result")!;
  const radios = $$<HTMLInputElement>("input[name='mode']");
  const stacks = $$(".stack[data-mode]");
  const modesFig = $("figure[data-fig='modes']")!;
  const render = (mode: string) => {
    out.innerHTML = CARDS[mode]
      .map(([k, v], i) => `<span class="ln in" style="--i:${i}">${k ? `<span class="k">${k}</span> ` : ""}${v.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`)
      .join("");
    cmd.textContent = `/wish ${mode === "full" ? "" : mode + " "}make exporting faster`.replace("/wish  ", "/wish ");
    actions.hidden = mode === "dry";
    result.textContent = mode === "dry" ? "No selection box. Never locks, never creates a branch." : "";
    modesFig.setAttribute("data-sel", mode);
    stacks.forEach((s) => s.classList.toggle("on", s.getAttribute("data-mode") === mode));
  };
  radios.forEach((r) => r.addEventListener("change", () => r.checked && render(r.value)));
  $$<HTMLButtonElement>("[data-act]", actions).forEach((b) => b.addEventListener("click", () => {
    result.textContent = RESULT[b.dataset.act!];
    if (b.dataset.act === "accept") track("wish_card_accepted", { mode: radios.find((r) => r.checked)!.value });
  }));
  render("quick");
}

/* ---------------------------------------------------------------- the lock check demo */
{
  const out = $("#lock-out")!;
  const token = $<HTMLInputElement>("#lock-token")!;
  const radios = $$<HTMLInputElement>("input[name='touch']");
  const fig = $("figure[data-fig='lock']")!;
  let first = true;
  const run = () => {
    const touch = radios.find((r) => r.checked)!.value;
    const msg = token.checked ? "faster export wish-lock: approved" : "faster export";
    let html = `$ git commit -m "${msg}"\n`;
    let state: "blocked" | "ok" = "ok";
    if (touch === "edit" && !token.checked) {
      state = "blocked";
      html +=
        "wish-lock-check: commit modifies locked wish proof files without 'wish-lock: approved':\n  M\tbench/export/run.sh\n" +
        "These files are the wish's locked proof. Only a human may change them.\n" +
        '<span class="bad">BLOCKED</span> exit 1';
    } else if (touch === "edit") {
      html += "M\tbench/export/run.sh\ntoken found in commit message\n" + '<span class="good">ALLOWED</span> exit 0 — human override approved';
    } else if (touch === "new") {
      html += "A\tbench/export/extra.sh\n" + '<span class="good">ALLOWED</span> exit 0 — adding a new proof file is allowed';
    } else {
      html += "M\tsrc/export.ts\n" + '<span class="good">ALLOWED</span> exit 0 — no locked files touched';
    }
    out.innerHTML = html;
    fig.classList.remove("blocked");
    if (state === "blocked" && !first) { void (fig as HTMLElement).offsetWidth; fig.classList.add("blocked"); }
    first = false;
  };
  radios.forEach((r) => r.addEventListener("change", run));
  token.addEventListener("change", run);
  run();
}

/* ---------------------------------------------------------------- the ladder */
{
  const fig = $("figure[data-fig='ladder']")!;
  const base = $<HTMLInputElement>("#base")!;
  const baseOut = $("#base-out")!;
  const readout = $("#ladder-readout")!;
  const fmt = (s: number) => (s >= 10 ? `${Math.round(s)} s` : s >= 1 ? `${(Math.round(s * 10) / 10).toString()} s` : `${Math.round(s * 1000)} ms`);
  const div: Record<string, number> = { now: 1, "2x": 2, "10x": 10, "100x": 100 };
  const note: Record<string, string> = {
    now: "Measured baseline before any code changes (median of 5 runs after 1 warmup).",
    "2x": "Usually reachable with profiling wins and removing obvious waste.",
    "10x": "Forces a structural rethink — parallelism, batching, streaming, or a better algorithm.",
    "100x": "Flagged doubtful when hardware, network, or disk I/O sets a physical floor.",
  };
  const bars = $$(".bar", fig);
  const update = () => {
    const b = Number(base.value);
    baseOut.textContent = fmt(b);
    for (const bar of bars) {
      const k = bar.getAttribute("data-rung")!;
      const v = fmt(b / div[k]);
      $(".val", bar)!.textContent = v.toUpperCase();
      bar.setAttribute("aria-label", `${v.toUpperCase()}, ${k === "now" ? "now" : k + " rung"}${k === "100x" ? ", doubtful" : ""}`);
    }
  };
  const pick = (bar: Element) => {
    const k = bar.getAttribute("data-rung")!;
    bars.forEach((x) => x.classList.toggle("pick", x === bar));
    readout.textContent = `${k === "now" ? "Now" : k.toUpperCase()}: ${fmt(Number(base.value) / div[k])}. ${note[k]}`;
  };
  bars.forEach((bar) => {
    bar.addEventListener("pointerenter", (e) => { if ((e as PointerEvent).pointerType === "mouse") pick(bar); });
    bar.addEventListener("focus", () => pick(bar));
    bar.addEventListener("click", () => pick(bar));
  });
  base.addEventListener("input", () => { update(); const p = bars.find((x) => x.classList.contains("pick")); if (p) pick(p); });
  update();
}

/* ---------------------------------------------------------------- copy helper */
function copier(button: HTMLElement, status: HTMLElement, getText: () => string, onCopied: () => void) {
  button.addEventListener("click", async () => {
    const ok = await copyText(getText());
    if (ok) onCopied();
    status.textContent = ok ? "Copied" : "Select the text and copy";
    window.setTimeout(() => (status.textContent = ""), 1800);
  });
}

/* ---------------------------------------------------------------- install builder (npx + curl, multi-agent + tags) */
const NPX_PKG = "github:max-pantom/wish-kit";
const INSTALL_URL = "https://raw.githubusercontent.com/max-pantom/wish-kit/main/scripts/install.sh";
const formatInstallCmd = (method: string, flags: string) =>
  method === "npx"
    ? `npx ${NPX_PKG}${flags ? ` ${flags}` : ""}`
    : `curl -fsSL ${INSTALL_URL} | sh${flags ? ` -s -- ${flags}` : ""}`;

let installMethod = "npx";
let renderAgentDoc = () => {};

{
  const out = $("#install-cmd")!;
  const fig = $("figure[data-fig='install']")!;
  const methods = $$<HTMLInputElement>("input[name='imethod']");
  const agentBoxes = $$<HTMLInputElement>("#agent-tags input[data-agent]");
  const opts = $$<HTMLInputElement>("#win-install input[data-opt]");
  const modes = $$<HTMLInputElement>("input[name='imode']");
  const budgets = $$<HTMLInputElement>("input[name='ibudget']");
  const branches = $$<HTMLInputElement>("input[name='ibranch']");
  let current = "";

  const render = () => {
    installMethod = methods.find((m) => m.checked)?.value ?? "npx";
    const selectedAgents = agentBoxes.filter((b) => b.checked).map((b) => b.dataset.agent!);
    const flags: string[] = [];

    const isDefaultAgents =
      selectedAgents.length === 3 &&
      selectedAgents.includes("claude") &&
      selectedAgents.includes("cursor") &&
      selectedAgents.includes("codex");
    const isAllAgents = selectedAgents.length === agentBoxes.length;

    if (isAllAgents) flags.push("--agents all");
    else if (!isDefaultAgents && selectedAgents.length > 0) flags.push(`--agents ${selectedAgents.join(",")}`);

    const mode = modes.find((m) => m.checked)!.value;
    if (mode) flags.push(`--mode ${mode}`);

    const budget = budgets.find((b) => b.checked)!.value;
    if (budget) flags.push(`--budget ${budget}`);

    const branch = branches.find((b) => b.checked)!.value;
    if (branch) flags.push(`--branch ${branch}`);

    for (const o of opts) {
      if (o.checked) flags.push(o.dataset.opt!);
    }

    current = formatInstallCmd(installMethod, flags.join(" "));
    out.textContent = current;
    renderAgentDoc();

    const hasConfig = Boolean(mode || budget || branch || flags.includes("--worktree"));
    const off: Record<string, boolean> = {
      claude: !selectedAgents.includes("claude"),
      cursor: !selectedAgents.includes("cursor"),
      agents: !selectedAgents.includes("codex"),
      extras: !selectedAgents.includes("windsurf") && !selectedAgents.includes("copilot"),
      scripts: false,
      ci: flags.includes("--no-ci"),
      hook: flags.includes("--no-hook"),
      config: !hasConfig,
    };
    $$(".layer", fig).forEach((l) => l.classList.toggle("off", !!off[l.getAttribute("data-flag")!]));
  };

  [...methods, ...agentBoxes, ...opts, ...modes, ...budgets, ...branches].forEach((i) => i.addEventListener("change", render));
  render();
  copier($("#copy-install")!, $("#copy-status")!, () => current, () =>
    track("install_command_copied", {
      method: installMethod,
      agents: agentBoxes.filter((b) => b.checked).map((b) => b.dataset.agent!).join(",") || "default",
    }));
}

/* ---------------------------------------------------------------- per-agent install & usage docs */
interface AgentDoc {
  files: string;
  invoke: string;
  gate: string;
  note: string;
  flag: string;
}
const AGENT_DOCS: Record<string, AgentDoc> = {
  claude: {
    files: ".claude/skills/wish/SKILL.md, .claude/commands/wish.md, scripts/, .github/workflows/wish-lock.yml",
    invoke: "/wish make exporting 10x faster   (or /wish quick ..., /wish dry ...)",
    gate: "Uses Claude Code's AskUserQuestion selection box for Accept / Edit / Cancel.",
    note: "Included in the default install. Re-run the installer anytime to update the skill in place.",
    flag: "--agents claude",
  },
  cursor: {
    files: ".cursor/skills/wish/SKILL.md, .cursor/commands/wish.md, AGENTS.md, scripts/",
    invoke: "/wish delete half the codebase without breaking tests",
    gate: "Uses Cursor's ask-with-options prompt when available, otherwise falls back to 1 Accept · 2 Edit · 3 Cancel.",
    note: "Included in the default install. Works inside Cursor Agent chat.",
    flag: "--agents cursor",
  },
  codex: {
    files: ".agents/skills/wish/SKILL.md, AGENTS.md, scripts/, .github/workflows/wish-lock.yml",
    invoke: "$wish make this 100x faster   (or wish: make this 100x faster)",
    gate: "Prompts 1 Accept · 2 Edit · 3 Cancel before creating a branch or locking the proof.",
    note: "Follows the standard Agent Skills layout (.agents/skills/wish) plus AGENTS.md lock rules.",
    flag: "--agents codex",
  },
  opencode: {
    files: ".agents/skills/wish/SKILL.md, AGENTS.md, scripts/, .github/workflows/wish-lock.yml",
    invoke: "/wish <goal>   or   wish: <goal>",
    gate: "Prompts Accept / Edit / Cancel before touching repo files; also works with Antigravity and Amp.",
    note: "Uses the shared .agents/skills/wish/SKILL.md + AGENTS.md convention.",
    flag: "--agents opencode",
  },
  windsurf: {
    files: ".windsurf/workflows/wish.md, AGENTS.md, scripts/, .github/workflows/wish-lock.yml",
    invoke: "/wish turn every fixed bug into a property test",
    gate: "Runs as a Windsurf workflow and waits for 1 Accept · 2 Edit · 3 Cancel before locking.",
    note: "Pass --agents windsurf (or --agents all) to add the Windsurf workflow file.",
    flag: "--agents windsurf",
  },
  copilot: {
    files: ".github/prompts/wish.prompt.md, AGENTS.md, scripts/, .github/workflows/wish-lock.yml",
    invoke: "/wish <goal>   in GitHub Copilot Chat (Agent mode)",
    gate: "Loads as a reusable Copilot prompt file and waits for Accept before making repo edits.",
    note: "Pass --agents copilot (or --agents all) to install .github/prompts/wish.prompt.md.",
    flag: "--agents copilot",
  },
};

{
  const body = $("#agent-doc-body")!;
  const radios = $$<HTMLInputElement>("input[name='adoc']");
  let activeKey = "claude";
  let currentCmd = formatInstallCmd(installMethod, AGENT_DOCS.claude.flag);
  const render = (key: string) => {
    activeKey = key;
    const d = AGENT_DOCS[key] ?? AGENT_DOCS.claude;
    currentCmd = formatInstallCmd(installMethod, d.flag);
    body.innerHTML =
      `<dl class="agent-meta">` +
      `<div><dt>Files</dt><dd><code>${d.files}</code></dd></div>` +
      `<div><dt>Invoke</dt><dd><code>${d.invoke}</code></dd></div>` +
      `<div><dt>Gate</dt><dd>${d.gate}</dd></div>` +
      `</dl>` +
      `<p class="note">${d.note}</p>` +
      `<pre class="term mono" tabindex="0">${currentCmd}</pre>`;
  };
  renderAgentDoc = () => render(activeKey);
  radios.forEach((r) => r.addEventListener("change", () => r.checked && render(r.value)));
  render("claude");
  copier($("#copy-agent-cmd")!, $("#copy-agent-status")!, () => currentCmd, () =>
    track("agent_install_copied", { agent: activeKey, method: installMethod }));
}

/* ---------------------------------------------------------------- repo defaults (.wish.json) */
{
  const cfg = $$<HTMLInputElement>("input[name='cfg']");
  const typed = $$<HTMLInputElement>("input[name='typed']");
  const cmd = $("#cfg-cmd")!;
  const res = $("#cfg-result")!;
  const fig = $("figure[data-fig='defaults']")!;
  const knob = $<SVGElement>(".knob", fig)!;
  const plates = $$(".plate", fig);
  let current = "";
  const render = () => {
    const c = cfg.find((x) => x.checked)!.value;
    const t = typed.find((x) => x.checked)!.value;
    current = c === "none" ? "" : `echo '{ "mode": "${c}" }' > .wish.json`;
    cmd.textContent = c === "none" ? "# no .wish.json in repo — bare /wish runs full" : `${current}\n# or: npx ${NPX_PKG} --mode ${c}`;
    const mode = t || (c === "none" ? "full" : c);
    const why = t ? "the word you typed wins" : c === "none" ? "no .wish.json, fallback to full" : "from .wish.json";
    res.textContent = `Runs ${mode} (${why}).${mode === "dry" ? " Nothing is locked." : ""}`;
    knob.style.setProperty("--pos", c === "full" ? "1" : "0");
    const winner = t ? 2 : c === "none" ? 0 : 1;
    plates.forEach((p) => {
      const i = Number(p.getAttribute("data-plate"));
      p.classList.toggle("win", i === winner);
      p.classList.toggle("dim", i !== winner);
    });
  };
  [...cfg, ...typed].forEach((i) => i.addEventListener("change", render));
  render();
  copier($("#copy-cfg")!, $("#copy-cfg-status")!, () => current || "# nothing to run: no .wish.json", () => {
    if (current) track("config_command_copied", { mode: cfg.find((x) => x.checked)!.value });
  });
}
