// Isometric helpers, ported from the line-illustration skill (30° iso, y down, z up).
// Draw back to front. All output is plain SVG strings with class hooks for CSS.

export const C = Math.cos(Math.PI / 6);
export type Pt = [number, number];
export type V3 = [number, number, number];

const f = (n: number) => (Math.round(n * 10) / 10).toString();

export class Iso {
  private cy: number;
  private sy: number;
  constructor(
    public ox: number,
    public oy: number,
    public k = 1,
    yawDeg = 0,
  ) {
    const r = (yawDeg * Math.PI) / 180;
    this.cy = Math.cos(r);
    this.sy = Math.sin(r);
  }
  /** World point to screen. Object yaw is applied about the vertical axis, then plain 30° iso. */
  p(x: number, y: number, z = 0): Pt {
    const xr = x * this.cy - y * this.sy;
    const yr = x * this.sy + y * this.cy;
    return [this.ox + (xr - yr) * C * this.k, this.oy + (xr + yr) * 0.5 * this.k - z * this.k];
  }
  /** Screen delta of a world delta. */
  v(dx: number, dy: number, dz = 0): Pt {
    const a = this.p(dx, dy, dz);
    const o = this.p(0, 0, 0);
    return [a[0] - o[0], a[1] - o[1]];
  }
  /** SVG matrix mapping local (u right, v down) units onto a plane. */
  plane(origin: V3, u: V3, w: V3): string {
    const o = this.p(...origin);
    const a = this.p(origin[0] + u[0], origin[1] + u[1], origin[2] + u[2]);
    const b = this.p(origin[0] + w[0], origin[1] + w[1], origin[2] + w[2]);
    return `matrix(${f(a[0] - o[0])} ${f(a[1] - o[1])} ${f(b[0] - o[0])} ${f(b[1] - o[1])} ${f(o[0])} ${f(o[1])})`;
  }
}

export const pts = (a: Pt[]) => a.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");
export const poly = (a: Pt[], cls = "e", extra = "") =>
  `<polygon points="${pts(a)}" class="${cls}" ${cls.split(" ")[0] === "e" ? 'pathLength="1"' : ""} ${extra}/>`;
export const pline = (a: Pt[], cls = "e", extra = "") =>
  `<polyline points="${pts(a)}" class="${cls}" ${cls.split(" ")[0] === "e" ? 'pathLength="1"' : ""} ${extra}/>`;

export interface BoxOpts {
  glass?: boolean;
  cls?: string;
}

/** Cuboid at (x,y,z) with size w (x), d (y), h (z). Faces: left = +y, right = +x, top = +z. */
export function box(iso: Iso, x: number, y: number, z: number, w: number, d: number, h: number, o: BoxOpts = {}): string {
  const p = (a: number, b: number, c: number) => iso.p(x + a, y + b, z + c);
  const top = [p(0, 0, h), p(w, 0, h), p(w, d, h), p(0, d, h)];
  const left = [p(0, d, 0), p(w, d, 0), p(w, d, h), p(0, d, h)];
  const right = [p(w, 0, 0), p(w, d, 0), p(w, d, h), p(w, 0, h)];
  let s = `<g class="box ${o.glass ? "glass" : ""} ${o.cls ?? ""}">`;
  if (o.glass) {
    s += pline([p(0, 0, 0), p(w, 0, 0)], "hid");
    s += pline([p(0, 0, 0), p(0, d, 0)], "hid");
    s += pline([p(0, 0, 0), p(0, 0, h)], "hid");
  }
  s += poly(left, "e fl") + poly(right, "e fr") + poly(top, "e ft");
  return s + "</g>";
}

/** Points of a circle/ellipse lying in a plane, projected. */
export function ringPts(
  iso: Iso,
  c: V3,
  r: number,
  plane: "xy" | "xz" | "yz" = "xy",
  n = 72,
  r2 = r,
  a0 = 0,
  a1 = Math.PI * 2,
): Pt[] {
  const out: Pt[] = [];
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const steps = full ? n : n + 1;
  for (let i = 0; i < steps; i++) {
    const t = a0 + ((a1 - a0) * i) / n;
    const a = Math.cos(t) * r;
    const b = Math.sin(t) * r2;
    const q: V3 = plane === "xy" ? [c[0] + a, c[1] + b, c[2]] : plane === "xz" ? [c[0] + a, c[1], c[2] + b] : [c[0], c[1] + a, c[2] + b];
    out.push(iso.p(...q));
  }
  return out;
}

/** Upright cylinder with axis along z. */
export function cyl(iso: Iso, cx: number, cy: number, z0: number, z1: number, r: number, o: BoxOpts = {}): string {
  const bot = ringPts(iso, [cx, cy, z0], r);
  const top = ringPts(iso, [cx, cy, z1], r);
  let iL = 0;
  let iR = 0;
  bot.forEach((q, i) => {
    if (q[0] < bot[iL][0]) iL = i;
    if (q[0] > bot[iR][0]) iR = i;
  });
  const n = bot.length;
  const walk = (a: Pt[], from: number, to: number, dir: 1 | -1) => {
    const out: Pt[] = [];
    for (let i = from; ; i = (i + dir + n) % n) {
      out.push(a[i]);
      if (i === to) break;
    }
    return out;
  };
  const fwd = walk(bot, iL, iR, 1);
  const bwd = walk(bot, iL, iR, -1);
  const mean = (a: Pt[]) => a.reduce((s, q) => s + q[1], 0) / a.length;
  const lower = mean(fwd) > mean(bwd) ? fwd : bwd;
  const upperTop = (() => {
    const a = walk(top, iL, iR, 1);
    const b = walk(top, iL, iR, -1);
    return mean(a) > mean(b) ? a : b;
  })();
  const side = [...lower, ...upperTop.slice().reverse()];
  return `<g class="box ${o.cls ?? ""}">${poly(side, "e fl")}${poly(top, "e ft")}</g>`;
}

/** Leader-line label: dot on the part, diagonal to an elbow, then a horizontal tail and text. */
export function lab(anchor: Pt, text: string, tx: number, ty: number, side: "l" | "r" = "r", cls = ""): string {
  const dir = side === "r" ? 1 : -1;
  const ex = tx - dir * 16;
  const anchorEnd = side === "r" ? "start" : "end";
  return (
    `<g class="lab ${cls}">` +
    `<polyline points="${f(anchor[0])},${f(anchor[1])} ${f(ex)},${f(ty)} ${f(tx)},${f(ty)}" class="ld"/>` +
    `<circle cx="${f(anchor[0])}" cy="${f(anchor[1])}" r="2" class="dot"/>` +
    `<text x="${f(tx + dir * 5)}" y="${f(ty + 3.5)}" text-anchor="${anchorEnd}">${text}</text>` +
    `</g>`
  );
}

/** A movable part. dx,dy is the full explode vector in screen units; --t scales it in CSS. */
export function part(i: number, v: Pt, inner: string, name = ""): string {
  return `<g class="part" data-part="${name}" style="--dx:${f(v[0])}px;--dy:${f(v[1])}px;--i:${i}">${inner}</g>`;
}

/** Dashed guide from home (o) along v; scales with --t so it always reaches the part. */
export function guide(o: Pt, v: Pt, i: number): string {
  return `<line class="hid guide" x1="${f(o[0])}" y1="${f(o[1])}" x2="${f(o[0] + v[0])}" y2="${f(o[1] + v[1])}" style="transform-origin:${f(o[0])}px ${f(o[1])}px;--i:${i}"/>`;
}

export const cls = (...a: (string | false | undefined)[]) => a.filter(Boolean).join(" ");
export { f };
