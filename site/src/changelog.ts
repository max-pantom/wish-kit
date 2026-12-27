// The changelog page: shares the site's styles, fonts, display preferences and illustrations.
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "@fontsource/commit-mono/400.css";
import "@fontsource/commit-mono/700.css";
import "./style.css";
import { FIGS, frame } from "./figs";
import "./signal";

const root = document.documentElement;
root.classList.add("js");
const $ = <T extends Element = HTMLElement>(sel: string, el: ParentNode = document) => el.querySelector(sel) as T | null;
const $$ = <T extends Element = HTMLElement>(sel: string, el: ParentNode = document) => Array.from(el.querySelectorAll(sel)) as T[];
const live = $("#live")!;
const say = (msg: string) => {
  live.textContent = "";
  window.setTimeout(() => (live.textContent = msg), 30);
};
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

/* display preferences: same keys as the home page, so a choice carries over */
const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
const motionPref = $<HTMLInputElement>("#pref-motion")!;
function applyMotion(off: boolean) {
  root.dataset.motion = off ? "off" : "on";
  motionPref.checked = off;
}
const savedMotion = store.get("wish-motion");
applyMotion(savedMotion ? savedMotion === "off" : mq.matches);
motionPref.addEventListener("change", () => {
  store.set("wish-motion", motionPref.checked ? "off" : "on");
  applyMotion(motionPref.checked);
  say(motionPref.checked ? "Motion reduced." : "Motion on.");
});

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
function applyFont() {
  if (paperMono) root.dataset.font = "paper"; else delete root.dataset.font;
  fontBtn.setAttribute("aria-pressed", String(paperMono));
  fontBtn.setAttribute("aria-label", paperMono ? "Font: Paper Mono. Activate to switch back to Geist." : "Font: Geist. Activate to switch to Paper Mono.");
}
applyFont();
fontBtn.addEventListener("click", () => {
  paperMono = !paperMono;
  store.set("wish-font", paperMono ? "paper" : "geist");
  applyFont();
  document.fonts.ready.then(() => figs.forEach(fit));
  say(paperMono ? "Font set to Paper Mono." : "Font set to Geist.");
});

/* scroll reveal */
const reveal = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); reveal.unobserve(e.target); }
}, { threshold: 0.12 });
$$("[data-reveal]").forEach((el) => reveal.observe(el));

/* figures: drawn in when scrolled into view; hover pulls them apart (CSS); tap toggles on touch */
let uid = 0;
const figs: HTMLElement[] = [];
const touch = window.matchMedia("(hover: none)");
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { (e.target as HTMLElement).removeAttribute("data-draw"); seen.unobserve(e.target); }
}, { threshold: 0.16 });

function fit(el: HTMLElement) {
  const svg = $<SVGSVGElement>("svg", el);
  const stage = svg && $(".stage", svg);
  if (!svg || !stage) return;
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
    x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)),
    x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)),
  };
  const pad = 28;
  const sc = Math.min(1.22, frame.W / (u.x1 - u.x0 + 2 * pad), frame.H / (u.y1 - u.y0 + 2 * pad));
  const vw = frame.W / sc, vh = frame.H / sc;
  const cx = (u.x0 + u.x1) / 2, cy = (u.y0 + u.y1) / 2;
  svg.style.setProperty("--ts", String(Math.min(1.45, Math.max(1, 1 / sc)).toFixed(3)));
  svg.setAttribute("viewBox", `${(cx - vw / 2).toFixed(1)} ${(cy - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
}

for (const el of $$<HTMLElement>("figure.fig[data-fig]")) {
  const fig = FIGS[el.dataset.fig!]?.();
  if (!fig) continue;
  const id = `f${++uid}`;
  const frameEl = document.createElement("div");
  frameEl.className = "frame";
  frameEl.innerHTML =
    `<span class="figno" aria-hidden="true">${fig.no}</span><span class="figtag" aria-hidden="true">[ ${fig.tag} ]</span>` +
    `<div class="art"><svg viewBox="0 0 ${frame.W} ${frame.H}" role="img" aria-labelledby="${id}-t ${id}-d" focusable="false">` +
    `<title id="${id}-t">${fig.title}</title><desc id="${id}-d">${fig.desc}</desc>${fig.svg}</svg></div>`;
  el.style.setProperty("--c", fig.color);
  el.style.setProperty("--rest", String(fig.rest ?? 0.45));
  el.style.setProperty("--hov", String(fig.hov ?? 0.9));
  el.dataset.rest = String(fig.rest ?? 0.45);
  el.dataset.hov = String(fig.hov ?? 0.9);
  el.prepend(frameEl);
  el.setAttribute("data-draw", "pre");
  if (fig.play) {
    const play = fig.play($<SVGSVGElement>("svg", frameEl)!);
    const start = () => { if (root.dataset.motion !== "off" && !el.hasAttribute("data-draw")) play(); };
    frameEl.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") start(); });
    frameEl.addEventListener("click", start);
  }
  frameEl.addEventListener("click", () => {
    if (touch.matches) el.classList.toggle("is-open");
  });
  if (root.dataset.motion !== "off") seen.observe(el); else el.removeAttribute("data-draw");
  figs.push(el);
}
document.fonts.ready.then(() => figs.forEach(fit));
