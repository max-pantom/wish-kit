// Minimal isometric line illustrations, generated from code (one accent colour each).
// Each part is a <g class="part"> carrying its own minimal label so geometry and text stay aligned.

import { Iso, box, cyl, guide, lab, part, poly, pline, ringPts, pts, f, cls } from "./iso";
import type { Pt } from "./iso";

export interface Fig {
  id: string;
  no: string;
  tag: string;
  color: string;
  title: string;
  desc: string;
  svg: string;
  rest?: number;
  hov?: number;
  /** Returns a function that plays the figure once, for hover and tap. */
  play?: (svg: SVGSVGElement) => () => void;
}

const W = 640;
const H = 420;

const rightmost = (a: Pt[]) => a.reduce((m, q) => (q[0] > m[0] ? q : m), a[0]);
const leftmost = (a: Pt[]) => a.reduce((m, q) => (q[0] < m[0] ? q : m), a[0]);
const text = (t: string, x: number, y: number, size = 8, c = "num", anchor = "start") =>
  `<text x="${f(x)}" y="${f(y)}" font-size="${size}" class="${c}" text-anchor="${anchor}">${t}</text>`;
const onPlane = (iso: Iso, o: [number, number, number], u: [number, number, number], v: [number, number, number], inner: string) =>
  `<g transform="${iso.plane(o, u, v)}">${inner}</g>`;
const stripe = (x: number, y: number, w: number, h = 1.2) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${h}" class="ink"/>`;

/** True 3D extruded isometric U-shackle sitting on top of a padlock body at z = zBase. */
function shackle3D(
  iso: Iso,
  cx: number,
  cy: number,
  zBase: number,
  rOut: number,
  barW: number,
  legH: number,
  depthY: number,
): string {
  const rIn = rOut - barW;
  const zArc = zBase + legH;
  const yB = cy - depthY / 2;
  const yF = cy + depthY / 2;
  const segs = 24;

  const arcPt = (r: number, y: number, a: number): Pt => iso.p(cx + Math.cos(a) * r, y, zArc + Math.sin(a) * r);
  const arcPts = (r: number, y: number, a0: number, a1: number, n = segs): Pt[] => {
    const out: Pt[] = [];
    for (let i = 0; i <= n; i++) out.push(arcPt(r, y, a0 + ((a1 - a0) * i) / n));
    return out;
  };

  // Recessed socket collars on the padlock top face where the two legs enter
  const rMid = (rOut + rIn) / 2;
  const sockR = barW * 0.56;
  const sockets =
    poly(ringPts(iso, [cx - rMid, cy, zBase], sockR, "xy", 20), "e thin paper") +
    poly(ringPts(iso, [cx + rMid, cy, zBase], sockR, "xy", 20), "e thin paper");

  // 1. Inner cavity wall (visible on the left inner side of the arch from back to front)
  const inBack: Pt[] = [
    ...arcPts(rIn, yB, Math.PI * 0.35, Math.PI, 14),
    iso.p(cx - rIn, yB, zBase),
  ];
  const inFront: Pt[] = [
    ...arcPts(rIn, yF, Math.PI * 0.35, Math.PI, 14),
    iso.p(cx - rIn, yF, zBase),
  ];
  const innerWall = poly([...inBack, ...inFront.slice().reverse()], "e fr");

  // 2. Outer top/right thickness rim (visible along the arch crest and down the +x right leg)
  const outBack: Pt[] = [
    ...arcPts(rOut, yB, Math.PI * 0.85, 0, 20),
    iso.p(cx + rOut, yB, zBase),
  ];
  const outFront: Pt[] = [
    ...arcPts(rOut, yF, Math.PI * 0.85, 0, 20),
    iso.p(cx + rOut, yF, zBase),
  ];
  const outerRim = poly([...outBack, ...outFront.slice().reverse()], "e ft");

  // 3. Front U-profile face at y = yFront (clean solid bar)
  const frontOuter: Pt[] = [
    iso.p(cx - rOut, yF, zBase),
    ...arcPts(rOut, yF, Math.PI, 0, segs),
    iso.p(cx + rOut, yF, zBase),
  ];
  const frontInner: Pt[] = [
    iso.p(cx + rIn, yF, zBase),
    ...arcPts(rIn, yF, 0, Math.PI, segs),
    iso.p(cx - rIn, yF, zBase),
  ];
  const frontFace = poly([...frontOuter, ...frontInner], "e fl");

  return `<g class="shackle3d">${sockets}${innerWall}${outerRim}${frontFace}</g>`;
}

/* ------------------------------------------------------------------ 1. hero: wish in a window */
function hero(): Fig {
  const iso = new Iso(318, 250, 1.0, -14);
  const w = 252;
  const h = 170;
  const T = 6;
  let guides = "";
  let parts = "";

  // 0 window shell
  parts += part(0, [0, 0], box(iso, 0, 0, 0, w, T, h, { glass: true }), "window");

  // 1 title bar with /wish prompt
  {
    const y = T + 2;
    const bar = box(iso, 0, y, h - 28, w, 4, 28);
    const o: [number, number, number] = [0, y + 4, h];
    const sheet = onPlane(
      iso,
      o,
      [1, 0, 0],
      [0, 0, -1],
      [stripe(26, 6, w - 52), stripe(26, 10, w - 52), stripe(26, 14, w - 52), stripe(26, 18, w - 52), stripe(26, 22, w - 52)].join("") +
        `<rect x="7" y="8" width="11" height="11" class="ink-o"/>` +
        `<rect x="${w / 2 - 78}" y="5" width="156" height="18" class="paper ink-o"/>` +
        text("/wish make export 100x faster", w / 2, 16.2, 6.3, "num b", "middle"),
    );
    const v = iso.v(0, 42, 0);
    guides += guide(iso.p(w, y + 4, h - 28), v, 1);
    const a = iso.p(w, y + 4, h - 14);
    parts += part(1, v, bar + sheet + lab(a, "/WISH", a[0] + 46, a[1] - 12, "r"), "title");
  }

  // 2 measured wish card
  {
    const y = T + 8;
    const cw = w - 38;
    const ch = h - 72;
    const card = box(iso, 19, y, 22, cw, 4, ch);
    const rows: [string, string][] = [
      ["GOAL", "Cut export time"],
      ["NOW", "41.2 s (median of 5)"],
      ["TARGETS", "2x · 10x · 100x"],
      ["PROOF", "bench/export/run.sh"],
      ["OFF-LIMITS", "bench/ · tests/locked/"],
    ];
    const lines = rows
      .map(([k, v2], i) => text(k, 10, 19 + i * 15, 6.0, "num b") + text(v2, 62, 19 + i * 15, 6.0, "num"))
      .join("");
    const sheet = onPlane(
      iso,
      [19, y + 4, 22 + ch],
      [1, 0, 0],
      [0, 0, -1],
      stripe(10, 8, cw - 20, 0.8) + lines,
    );
    const v = iso.v(0, 90, 0);
    guides += guide(iso.p(19 + cw, y + 4, 22 + ch), v, 2);
    const a = iso.p(19 + cw, y + 4, 22 + ch * 0.55);
    parts += part(2, v, card + sheet + lab(a, "WISH CARD", a[0] + 48, a[1] + 6, "r"), "card");
  }

  // 3 sealed proof badge
  {
    const y = T + 13;
    const bw = 46;
    const bh = 24;
    const bx = w - bw - 14;
    const bz = 10;
    const badge = box(iso, bx, y, bz, bw, 5, bh, { cls: "acc" });
    const face = onPlane(
      iso,
      [bx, y + 5, bz + bh],
      [1, 0, 0],
      [0, 0, -1],
      `<rect x="8" y="9" width="8" height="7" class="paper ink-o"/>` +
        `<path d="M9.5 9V7a2.5 2.5 0 0 1 5 0V9" fill="none" stroke="currentColor" stroke-width="1.2"/>` +
        text("LOCK", 20, 15, 6.0, "num b"),
    );
    const v = iso.v(0, 122, 0);
    guides += guide(iso.p(bx + bw, y + 5, bz), v, 3);
    const a = iso.p(bx + bw, y + 5, bz + bh * 0.5);
    parts += part(3, v, badge + face + lab(a, "PROOF LOCK", a[0] + 40, a[1] + 22, "r"), "lockbadge");
  }

  // 4 human gate buttons
  {
    const y = T + 18;
    const bx: [number, number, string, boolean][] = [
      [20, 56, "ACCEPT", true],
      [84, 42, "EDIT", false],
      [134, 52, "CANCEL", false],
    ];
    let s = "";
    for (const [x, bw, t, acc] of bx) {
      s += box(iso, x, y, 6, bw, 4, 17, { cls: acc ? "acc" : "" });
      s += onPlane(iso, [x, y + 4, 23], [1, 0, 0], [0, 0, -1], text(t, bw / 2, 11.2, 6.2, "num b", "middle"));
    }
    const v = iso.v(0, 146, 0);
    guides += guide(iso.p(20 + 56, y + 4, 6), v, 4);
    const a = iso.p(20, y + 4, 10);
    parts += part(4, v, s + lab(a, "HUMAN GATE", a[0] - 32, a[1] + 28, "l"), "buttons");
  }

  // 5 early Mac arrow pointer
  {
    const y = T + 25;
    const base: [number, number, number] = [64, y, 26];
    const loc: [number, number][] = [[0, 0], [0, 17], [4.4, 13.2], [7.4, 19.6], [10.2, 18.4], [7.4, 12], [12.4, 12]];
    const a = loc.map(([u, v]) => iso.p(base[0] + u, base[1], base[2] - v));
    const v = iso.v(0, 172, 0);
    parts += part(5, v, poly(a, "e acc-fill"), "pointer");
  }

  return {
    id: "hero",
    no: "FIG.001",
    tag: "WISH IN A WINDOW",
    color: "#2748ff",
    rest: 0.45,
    hov: 0.9,
    title: "Exploded isometric diagram of a Wish session window",
    desc: "Four separated layers: your /wish prompt, the measured wish card, the locked proof seal, and the Accept, Edit and Cancel human gate.",
    svg: `<g class="stage">${guides}${parts}</g>`,
  };
}

/* ------------------------------------------------------------------ 2. the loop */
function loop(): Fig {
  const iso = new Iso(320, 224, 1.15, 0);
  const R = 116;
  const names = ["PROFILE", "TRY", "PROOF", "KEEP", "RETHINK"];
  const ang = (i: number) => ((225 + 72 * i) * Math.PI) / 180;
  const node = (i: number): [number, number] => [R * Math.cos(ang(i)), R * Math.sin(ang(i))];

  const outer = ringPts(iso, [0, 0, 0], R + 11, "xy", 96);
  const inner = ringPts(iso, [0, 0, 0], R - 11, "xy", 96);
  let s = `<g class="stage">`;
  s += poly(outer, "e ft") + poly(inner, "e paperfill");

  // directional chevrons halfway between stations
  for (let i = 0; i < 5; i++) {
    const a = ang(i) + (36 * Math.PI) / 180;
    const d = 0.082;
    const tip = iso.p(R * Math.cos(a + d), R * Math.sin(a + d), 0);
    const b1 = iso.p((R + 6.5) * Math.cos(a - d), (R + 6.5) * Math.sin(a - d), 0);
    const b2 = iso.p((R - 6.5) * Math.cos(a - d), (R - 6.5) * Math.sin(a - d), 0);
    s += pline([b1, tip, b2], "e thin");
  }

  // center locked proof block with true 3D padlock shackle
  {
    const plinth = box(iso, -20, -20, 0, 40, 40, 6);
    const vault = box(iso, -14, -10, 6, 28, 20, 20, { cls: "acc" });
    const shackle = shackle3D(iso, 0, 0, 26, 9.5, 3.2, 4, 3.6);
    const cTop = iso.p(0, 0, 46);
    s += part(
      5,
      iso.v(0, 0, 18),
      plinth + vault + shackle + `<text x="${f(cTop[0])}" y="${f(cTop[1] - 4)}" text-anchor="middle" class="sub">LOCKED PROOF</text>`,
      "proof",
    );
  }

  // 5 clean architectural stations on the ring
  for (let i = 0; i < 5; i++) {
    const [x, y] = node(i);
    const h = 14;
    const b = box(iso, x - 16, y - 16, 0, 32, 32, h);
    const cTop = iso.p(x, y, h);
    const right = cTop[0] >= 320;
    const anchor = right ? iso.p(x + 16, y - 10, h * 0.65) : iso.p(x - 16, y + 10, h * 0.65);
    const tx = right ? anchor[0] + 46 : anchor[0] - 46;
    const yOff = [-16, -12, 8, 12, 0][i];
    const ty = anchor[1] + yOff;
    s +=
      `<g data-step="${i}" class="node">` +
      part(
        i,
        iso.v(0, 0, 18),
        b +
          text(`0${i + 1}`, cTop[0], cTop[1] + 2.5, 7.8, "num b step-num", "middle") +
          lab(anchor, names[i], tx, ty, right ? "r" : "l"),
        names[i].toLowerCase(),
      ) +
      `</g>`;
  }

  const d = ringPts(iso, [0, 0, 0], R, "xy", 96);
  const path = "M" + d.map(([x, y]) => `${f(x)} ${f(y)}`).join("L") + "Z";
  s += `<circle class="runner" r="3.8" style="offset-path:path('${path}')"/>`;
  s += `</g>`;
  return {
    id: "loop",
    no: "FIG.002",
    tag: "THE LOOP",
    color: "#0e9f6e",
    rest: 0.35,
    hov: 0.8,
    title: "The five-step wish loop around one locked proof",
    desc: "Five numbered stations on a ring: profile, try, proof, keep, and rethink, circling one sealed locked proof block at the center.",
    svg: s,
  };
}

/* ------------------------------------------------------------------ 3. the card: 7 clean slabs */
function card(): Fig {
  const iso = new Iso(268, 336, 0.96, -24);
  const fields: { name: string; draw: (w: number, d: number) => string }[] = [
    {
      name: "GOAL",
      draw: (w) =>
        `<circle cx="${w - 22}" cy="18" r="7" class="ink-o"/><circle cx="${w - 22}" cy="18" r="2.2" class="acc-fill"/>` +
        stripe(12, 16, w - 58, 1.4),
    },
    {
      name: "NOW",
      draw: (w) =>
        `<rect x="12" y="16" width="${w - 40}" height="5" class="ink-o"/><rect x="12" y="16" width="${(w - 40) * 0.68}" height="5" class="ink"/>`,
    },
    {
      name: "TARGETS",
      draw: () =>
        `<rect x="12" y="20" width="20" height="6" class="ink"/>` +
        `<rect x="38" y="15" width="20" height="11" class="ink"/>` +
        `<rect x="64" y="10" width="20" height="16" class="dash-o"/>`,
    },
    {
      name: "PROOF",
      draw: (w) =>
        `<rect x="${w - 28}" y="14" width="12" height="9" class="paper ink-o"/>` +
        `<path d="M${w - 25} 14V11a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" stroke-width="1.2"/>` +
        stripe(12, 17, w - 54, 1.2),
    },
    {
      name: "ALLOWED",
      draw: () =>
        `<rect x="12" y="14" width="6" height="6" class="ink"/>` +
        stripe(24, 16.5, 42, 1.2) +
        `<rect x="76" y="14" width="6" height="6" class="ink"/>` +
        stripe(88, 16.5, 42, 1.2),
    },
    {
      name: "OFF-LIMITS",
      draw: (w) => `<rect x="12" y="12" width="${w - 24}" height="14" class="dash-o"/>`,
    },
    {
      name: "BUDGET",
      draw: (w) =>
        `<rect x="12" y="16" width="${w - 32}" height="5" class="ink-o"/><rect x="12" y="16" width="${(w - 32) * 0.35}" height="5" class="ink"/>`,
    },
  ];
  const w = 188;
  const d = 104;
  let guides = "";
  let s = `<g class="stage">`;
  fields.forEach((fld, i) => {
    const z = i * 7;
    const v = iso.v(0, 0, i * 32);
    const topQuad: Pt[] = [iso.p(0, 0, z + 5), iso.p(w, 0, z + 5), iso.p(w, d, z + 5), iso.p(0, d, z + 5)];
    const edge = rightmost(topQuad);
    const sheet = onPlane(iso, [0, 0, z + 5], [1, 0, 0], [0, 1, 0], fld.draw(w, d));
    guides += i > 0 ? guide(iso.p(w, d, z + 2), v, i) : "";
    const inner =
      box(iso, 0, 0, z, w, d, 5, { cls: i === 3 ? "acc" : "" }) +
      sheet +
      lab(edge, fld.name, edge[0] + 46, edge[1] + 2, "r");
    s += part(i, v, inner, fld.name.toLowerCase());
  });
  s = `<g class="stage">${guides}` + s.slice('<g class="stage">'.length) + "</g>";
  return {
    id: "card",
    rest: 0.92,
    hov: 1.12,
    no: "FIG.003",
    tag: "THE WISH CARD",
    color: "#7a3cf2",
    title: "Seven stacked slabs representing the wish card fields",
    desc: "Seven clean slabs for Goal, Now, Targets, Proof, Allowed, Off-limits, and Budget. The Proof slab is filled and locked.",
    svg: s,
  };
}

/* ------------------------------------------------------------------ 4. three run modes */
function modes(): Fig {
  const iso = new Iso(126, 224, 0.96, -18);
  const defs = [
    { id: "quick", n: 4, x: 0, label: "QUICK", ghost: false },
    { id: "full", n: 7, x: 138, label: "FULL", ghost: false },
    { id: "dry", n: 7, x: 276, label: "DRY", ghost: true },
  ];
  const w = 78;
  const d = 78;
  let s = `<g class="stage">`;

  for (const m of defs) {
    s += `<g class="stack ${m.ghost ? "ghost" : ""}" data-mode="${m.id}">`;
    // solid lock base under quick & full; empty dashed footprint under dry
    if (m.ghost) {
      const foot = [iso.p(m.x - 4, -4, 0), iso.p(m.x + w + 4, -4, 0), iso.p(m.x + w + 4, d + 4, 0), iso.p(m.x - 4, d + 4, 0)];
      s += poly(foot, "hid");
    } else {
      s += box(iso, m.x - 4, -4, -10, w + 8, d + 8, 10, { cls: "acc" });
    }

    for (let i = 0; i < m.n; i++) {
      const z = 4 + i * 6;
      const v = iso.v(0, 0, i * 5 + 6);
      const isTop = i === m.n - 1;
      const inner = m.ghost
        ? `<g class="ghostbox">${box(iso, m.x, 0, z, w, d, 4)}</g>`
        : box(iso, m.x, 0, z, w, d, 4, { cls: isTop ? "acc-soft" : "" });
      s += part(i, v, inner, `${m.id}-${i}`);
    }

    const front = iso.p(m.x + w / 2, d + 12, -10);
    s += `<text x="${f(front[0])}" y="${f(front[1] + 24)}" text-anchor="middle" class="num b">${m.label}</text>`;
    s += `</g>`;
  }

  s += "</g>";
  return {
    id: "modes",
    no: "FIG.004",
    tag: "THREE RUN MODES",
    color: "#ec5a1c",
    rest: 0.45,
    hov: 0.85,
    title: "Quick, full and dry modes compared by card size and proof lock",
    desc: "Quick has four slabs and full has seven, both resting on an identical solid lock base. Dry floats as dashed wireframe slabs with no lock.",
    svg: s,
  };
}

/* ------------------------------------------------------------------ 5. the lock */
function lock(): Fig {
  const iso = new Iso(256, 304, 0.96, -26);
  const w = 172;
  const d = 108;
  let guides = "";
  let s = `<g class="stage">`;

  // 0 recessed vault tray
  {
    const innerFrame = onPlane(
      iso,
      [0, 0, 2],
      [1, 0, 0],
      [0, 1, 0],
      `<rect x="10" y="10" width="${w - 20}" height="${d - 20}" class="dash-o"/>`,
    );
    s += part(0, [0, 0], box(iso, 0, 0, 0, w, d, 20, { glass: true }) + innerFrame, "tray");
  }

  // 1-3 three stepped proof plates inside tray
  for (let i = 0; i < 3; i++) {
    const z = 20 + i * 3;
    const v = iso.v(0, 0, 18 + i * 16);
    const sx = 20;
    const sy = 15;
    const sw = 132;
    const sd = 78;
    const sheet = box(iso, sx, sy, z, sw, sd, 2.5);
    const aL = leftmost([iso.p(sx, sy, z + 2.5), iso.p(sx, sy + sd, z + 2.5)]);
    guides += guide(iso.p(sx + sw, sy + sd, z), v, i + 1);
    const schematic =
      i === 2
        ? onPlane(
            iso,
            [sx, sy, z + 2.5],
            [1, 0, 0],
            [0, 1, 0],
            `<rect x="10" y="10" width="6" height="6" class="acc-fill"/>` +
              stripe(22, 12, 54, 1.6) +
              stripe(10, 25, 108, 0.9) +
              stripe(10, 35, 86, 1.0) +
              stripe(10, 45, 96, 1.0) +
              stripe(10, 55, 70, 1.0) +
              `<rect x="102" y="48" width="16" height="12" class="ink-o"/>`,
          )
        : "";
    s += part(
      i + 1,
      v,
      sheet + schematic + (i === 1 ? lab(aL, "PROOF FILES", aL[0] - 42, aL[1] + 10, "l") : ""),
      `sheet-${i}`,
    );
  }

  // 4 mechanical seal lid with side locking bolts + collar socket
  {
    const lidV = iso.v(0, 0, 92);
    guides += guide(iso.p(w, d, 20), lidV, 4);
    const boltL = box(iso, -10, d / 2 - 8, 22, 10, 16, 6, { cls: "acc-soft" });
    const boltR = box(iso, w, d / 2 - 8, 22, 10, 16, 6, { cls: "acc-soft" });
    const collar = box(iso, w / 2 - 26, d / 2 - 18, 30, 52, 36, 3);
    const sock1 = poly(ringPts(iso, [w / 2 - 12, d / 2, 33], 3.4, "xy", 24), "e thin");
    const sock2 = poly(ringPts(iso, [w / 2 + 12, d / 2, 33], 3.4, "xy", 24), "e thin");
    const lidA = iso.p(0, d, 25);
    s += part(
      4,
      lidV,
      boltL +
        box(iso, 0, 0, 20, w, d, 10) +
        boltR +
        collar +
        sock1 +
        sock2 +
        lab(lidA, "HOOK + CI", lidA[0] - 42, lidA[1] - 4, "l"),
      "lid",
    );
  }

  // 5 precision isometric padlock with true 3D extruded U-shackle and keyhole
  const px = w / 2 - 24;
  const py = d / 2 - 14;
  const pw = 48;
  const pd = 28;
  const pz = 34;
  const ph = 38;
  {
    const bodyV = iso.v(0, 0, 126);
    guides += guide(iso.p(w / 2, d / 2, 33), bodyV, 5);
    const lockBody = box(iso, px, py, pz, pw, pd, ph, { cls: "acc" });
    const shackle = shackle3D(iso, w / 2, d / 2, pz + ph, 16, 5.4, 8, 6);
    const keyhole = onPlane(
      iso,
      [px, py + pd, pz + ph],
      [1, 0, 0],
      [0, 0, -1],
      `<rect x="16" y="9" width="16" height="20" class="paper ink-o"/>` +
        `<circle cx="24" cy="15.5" r="3" class="acc-fill"/>` +
        `<polygon points="22.6,17.5 25.4,17.5 26.5,25.5 21.5,25.5" class="acc-fill"/>` +
        stripe(4, 12, 7, 1.0) +
        stripe(4, 18, 7, 1.0) +
        stripe(4, 24, 7, 1.0) +
        stripe(pw - 11, 12, 7, 1.0) +
        stripe(pw - 11, 18, 7, 1.0) +
        stripe(pw - 11, 24, 7, 1.0),
    );
    const aLock = iso.p(px + pw, py + pd * 0.5, pz + ph - 8);
    s += part(
      5,
      bodyV,
      lockBody + keyhole + shackle + lab(aLock, "LOCK", aLock[0] + 48, aLock[1] - 18, "r"),
      "padlock",
    );
  }

  // 6 architectural 3D isometric key aligned along +x toward the lock
  {
    const keyV = iso.v(46, 0, 24);
    const kx = w + 18;
    const ky = d / 2 - 3;
    const kz = 42;
    const shaft = box(iso, kx, ky, kz + 7, 50, 6, 6);
    const tooth1 = box(iso, kx + 4, ky, kz, 7, 6, 7, { cls: "acc" });
    const tooth2 = box(iso, kx + 14, ky, kz + 2, 5, 6, 5, { cls: "acc" });
    const tooth3 = box(iso, kx + 22, ky, kz - 1, 8, 6, 8, { cls: "acc" });
    const bow = box(iso, kx + 50, ky - 1, kz - 1, 24, 8, 22, { cls: "acc-soft" });
    const bowHole = onPlane(
      iso,
      [kx + 50, ky + 7, kz + 21],
      [1, 0, 0],
      [0, 0, -1],
      `<rect x="7" y="6" width="10" height="10" class="paper ink-o"/>`,
    );
    guides += guide(iso.p(kx, ky + 3, kz + 10), keyV, 6);
    const ka = iso.p(kx + 74, ky + 3, kz + 14);
    s += part(
      6,
      keyV,
      tooth1 + tooth2 + tooth3 + shaft + bow + bowHole + lab(ka, "HUMAN KEY", ka[0] + 22, ka[1] - 18, "r"),
      "key",
    );
  }

  s += "</g>";
  s = s.replace('<g class="stage">', `<g class="stage">${guides}`);
  return {
    id: "lock",
    no: "FIG.005",
    tag: "THE LOCK",
    color: "#6b2fd6",
    rest: 0.45,
    hov: 0.9,
    title: "Exploded vault assembly of locked proof files, padlock, and human key",
    desc: "Three proof sheets sit inside a recessed tray sealed by a bolted hook and CI lid and a solid isometric padlock. A 3D human key aligns to the right.",
    svg: s,
  };
}

/* ------------------------------------------------------------------ 6. the ladder */
function ladder(): Fig {
  const iso = new Iso(126, 256, 0.96, -28);
  const bars = [
    { k: "now", h: 16, x: 0, val: "41 S", rung: "NOW", dashed: false },
    { k: "2x", h: 52, x: 76, val: "20 S", rung: "2X", dashed: false },
    { k: "10x", h: 118, x: 152, val: "4 S", rung: "10X", dashed: false },
    { k: "100x", h: 192, x: 228, val: "0.4 S", rung: "100X", dashed: true },
  ];
  const bw = 42;
  let s = `<g class="stage">`;

  // subtle ground grid
  for (let i = 0; i <= 4; i++) {
    s += pline([iso.p(-18 + i * 76, -22, 0), iso.p(-18 + i * 76, 80, 0)], "grid");
  }
  for (let j = 0; j <= 2; j++) {
    s += pline([iso.p(-18, -22 + j * 51, 0), iso.p(286, -22 + j * 51, 0)], "grid");
  }

  // translucent ceiling plane slicing through the 100x bar
  {
    const fz = 162;
    const plane = [iso.p(198, -14, fz), iso.p(284, -14, fz), iso.p(284, 58, fz), iso.p(198, 58, fz)];
    const fa = iso.p(284, -14, fz);
    s += poly(plane, "hid floor-plane") + lab(fa, "FLOOR", fa[0] + 26, fa[1] - 8, "r");
  }

  bars.forEach((b, i) => {
    const top = iso.p(b.x + bw / 2, bw / 2, b.h);
    const topPeakY = Math.min(
      iso.p(b.x, 0, b.h)[1],
      iso.p(b.x + bw, 0, b.h)[1],
      iso.p(b.x + bw, bw, b.h)[1],
      iso.p(b.x, bw, b.h)[1],
    );
    const inner =
      `<g class="bar ${b.dashed ? "ghost" : ""}" tabindex="0" role="button" aria-label="${b.val}, ${b.rung} rung" data-rung="${b.k}">` +
      box(iso, b.x, 0, 0, bw, bw, b.h, { cls: b.dashed ? "ghostbox" : b.k === "10x" ? "acc" : "" }) +
      `<text x="${f(top[0])}" y="${f(topPeakY - 13)}" class="val" text-anchor="middle">${b.val}</text>` +
      `</g>`;
    const base = iso.p(b.x + bw / 2, bw + 6, 0);
    s += part(
      i,
      [0, 0],
      inner + `<text x="${f(base[0])}" y="${f(base[1] + 22)}" class="num b" text-anchor="middle">${b.rung}</text>`,
      "bar-" + b.k,
    );
  });
  s += "</g>";
  return {
    id: "ladder",
    no: "FIG.006",
    tag: "THE TARGETS LADDER",
    color: "#e0314b",
    rest: 0.5,
    hov: 0.5,
    title: "Targets ladder columns with a physical floor plane",
    desc: "Four stepped columns from baseline to 2x, 10x, and 100x. A dashed floor plane intersects the 100x column.",
    svg: s,
  };
}

/* ------------------------------------------------------------------ 7. install layers */
function install(): Fig {
  const iso = new Iso(260, 336, 0.94, -18);
  const w = 196;
  const d = 122;
  const layers: { id: string; name: string; flag: string; tiles: number; side: "l" | "r" }[] = [
    { id: "claude", name: ".claude/", flag: "claude", tiles: 2, side: "r" },
    { id: "cursor", name: ".cursor/", flag: "cursor", tiles: 2, side: "l" },
    { id: "agents", name: ".agents/", flag: "agents", tiles: 2, side: "r" },
    { id: "extras", name: "windsurf / copilot", flag: "extras", tiles: 2, side: "l" },
    { id: "scripts", name: "scripts/", flag: "scripts", tiles: 2, side: "r" },
    { id: "ci", name: "CI workflow", flag: "ci", tiles: 1, side: "l" },
    { id: "config", name: ".wish.json", flag: "config", tiles: 1, side: "r" },
  ];
  let guides = "";
  let s = `<g class="stage">`;

  // base repo slab
  const repoA = iso.p(0, d, 4);
  s += part(
    0,
    [0, 0],
    box(iso, 0, 0, 0, w, d, 8) +
      onPlane(iso, [0, 0, 8], [1, 0, 0], [0, 1, 0], `<rect x="14" y="14" width="${w - 28}" height="${d - 28}" class="dash-o"/>`) +
      lab(repoA, "YOUR REPO", repoA[0] - 38, repoA[1] + 20, "l"),
    "repo",
  );

  layers.forEach((L, i) => {
    const z = 12;
    const v = iso.v(0, 0, 22 + i * 26);
    const lw = 158;
    const ld = 88;
    const lx = 19;
    const ly = 17;
    let tiles = "";
    for (let t = 0; t < L.tiles; t++) {
      tiles += box(iso, lx + 16 + t * 44, ly + 28, z + 3, 32, 22, 5, { cls: L.id === "config" ? "acc" : "" });
    }
    const edgeR = rightmost([iso.p(lx + lw, ly, z + 3), iso.p(lx + lw, ly + ld, z + 3)]);
    const edgeL = leftmost([iso.p(lx, ly, z + 3), iso.p(lx, ly + ld, z + 3)]);
    const labelStr =
      L.side === "r"
        ? lab(edgeR, L.name, edgeR[0] + 42, edgeR[1] + 2, "r")
        : lab(edgeL, L.name, edgeL[0] - 42, edgeL[1] + 2, "l");
    guides += guide(iso.p(lx + lw, ly + ld, z), v, i);
    const inner = box(iso, lx, ly, z, lw, ld, 3) + tiles + labelStr;
    s += `<g class="layer" data-flag="${L.flag}">${part(i + 1, v, inner, L.id)}</g>`;
  });

  // local hook pin underneath
  const pv = iso.v(0, 0, -30);
  const ha = iso.p(w - 17, d - 20, -4);
  s +=
    `<g class="layer" data-flag="hook">` +
    part(9, pv, cyl(iso, w - 26, d - 20, -10, 0, 9, { cls: "acc" }) + lab(ha, "GIT HOOK", ha[0] + 40, ha[1] + 18, "r"), "hook") +
    `</g>`;
  s += "</g>";
  s = s.replace('<g class="stage">', `<g class="stage">${guides}`);
  return {
    id: "install",
    rest: 0.92,
    hov: 1.12,
    no: "FIG.007",
    tag: "WHAT LANDS IN YOUR REPO",
    color: "#0a8fb5",
    title: "Exploded layers installed inside your git repository",
    desc: "Your git repo slab with toggleable architectural plates for each agent, lock scripts, CI workflow, .wish.json, and the local git hook underneath.",
    svg: s,
  };
}

/* ------------------------------------------------------------------ 8. defaults & precedence */
function defaults(): Fig {
  const iso = new Iso(248, 306, 0.98, -26);
  const w = 180;
  const d = 100;
  const plates = [
    { name: "FULL", z: 0 },
    { name: ".WISH.JSON", z: 1 },
    { name: "TYPED WORD", z: 2 },
  ];
  let guides = "";
  let s = `<g class="stage">`;
  plates.forEach((p, i) => {
    const z = i * 10;
    const v = iso.v(0, 0, i * 54);
    const edge = rightmost([iso.p(w, 0, z + 8), iso.p(w, d, z + 8)]);
    let extra = "";
    if (i === 1) {
      const gx = 24;
      const gy = 40;
      const slideV = iso.v(52, 0, 0);
      extra +=
        box(iso, gx, gy, z + 8, 90, 16, 2) +
        `<g class="knob" style="--kx:${f(slideV[0])}px;--ky:${f(slideV[1])}px">${box(iso, gx + 2, gy + 1, z + 10, 34, 14, 8, { cls: "acc" })}</g>` +
        onPlane(
          iso,
          [gx, gy + 18, z + 8],
          [1, 0, 0],
          [0, 1, 0],
          text("quick", 2, 11, 7.6, "num b") + text("full", 64, 11, 7.6, "num b"),
        );
    } else if (i === 2) {
      extra += onPlane(
        iso,
        [16, 36, z + 8],
        [1, 0, 0],
        [0, 1, 0],
        `<rect x="0" y="0" width="${w - 32}" height="24" class="paper ink-o"/>` + text("> /wish dry", 10, 15.5, 7.4, "num b"),
      );
    } else {
      extra += onPlane(iso, [16, 42, z + 8], [1, 0, 0], [0, 1, 0], stripe(0, 0, 88, 1.4) + stripe(0, 10, 62, 1.0));
    }
    guides += i > 0 ? guide(iso.p(w, d, z), v, i) : "";
    const inner =
      box(iso, 0, 0, z, w, d, 8, { cls: i === 1 ? "acc-soft" : "" }) +
      extra +
      lab(edge, p.name, edge[0] + 44, edge[1] + 2, "r");
    s += `<g class="plate" data-plate="${i}">${part(i, v, inner, p.name.toLowerCase())}</g>`;
  });
  s += "</g>";
  s = s.replace('<g class="stage">', `<g class="stage">${guides}`);
  return {
    id: "defaults",
    rest: 0.92,
    hov: 1.12,
    no: "FIG.008",
    tag: "WHICH SETTING WINS",
    color: "#c47a00",
    title: "Three stacked priority plates showing setting precedence",
    desc: "Three clean layers from highest to lowest priority: a typed mode word, .wish.json, and full mode fallback.",
    svg: s,
  };
}

/* ------------------------------------------------------------------ 9. the visual report (log -> runs.json -> report) */
function viz(): Fig {
  const iso = new Iso(250, 330, 0.96, -22);
  const w = 176;
  const d = 118;
  const plates = [
    { id: "log", name: "LOG.MD", side: "r" as const },
    { id: "runs", name: "RUNS.JSON", side: "l" as const },
    { id: "report", name: "REPORT.HTML", side: "r" as const },
  ];
  let guides = "";
  let s = `<g class="stage">`;
  plates.forEach((L, i) => {
    const v = iso.v(0, 0, i * 78);
    const z = i * 6;
    let inner = box(iso, 0, 0, z, w, d, 5, { cls: i === 2 ? "acc-soft" : "" });
    const top = z + 5;
    if (L.id === "log") {
      // rows of a plain log table
      let rows = "";
      [0.9, 0.72, 0.84, 0.55, 0.78, 0.4].forEach((k, r) => {
        rows += stripe(16, 16 + r * 15, (w - 32) * k) + stripe(16, 22 + r * 15, 5, 1.2);
      });
      inner += onPlane(iso, [0, 0, top], [1, 0, 0], [0, 1, 0], rows);
    } else if (L.id === "runs") {
      // the structured twin: braces and a few keyed lines
      inner += onPlane(
        iso,
        [0, 0, top],
        [1, 0, 0],
        [0, 1, 0],
        `<text x="18" y="${f(d / 2 + 12)}" font-size="46" class="num">{ }</text>` +
          stripe(84, 28, 64) + stripe(84, 44, 48) + stripe(84, 60, 70) + stripe(84, 76, 40),
      );
    } else {
      // the report: a title bar, a rung level and blocks rising left to right
      inner += onPlane(
        iso,
        [0, 0, top],
        [1, 0, 0],
        [0, 1, 0],
        `<rect x="8" y="8" width="${w - 16}" height="13" class="ink-o"/>` + stripe(12, 11, 34, 1.2) + stripe(12, 15, 22, 1.2) + stripe(12, 18.4, 28, 1.2),
      );
      const heights = [66, 44, 44, 26, 10];
      heights.forEach((h, k) => {
        inner += box(iso, 20 + k * 30, 48, top, 21, 21, h, { cls: k === 4 ? "acc" : k === 2 ? "ghostbox" : "" });
      });
      const ra = iso.p(14, 78, top + 36);
      const rb = iso.p(w - 12, 78, top + 36);
      inner += pline([ra, rb], "hid");
    }
    const edgeR = rightmost([iso.p(w, 0, top), iso.p(w, d, top)]);
    const edgeL = leftmost([iso.p(0, 0, top), iso.p(0, d, top)]);
    inner += L.side === "r" ? lab(edgeR, L.name, edgeR[0] + 40, edgeR[1] + 2, "r") : lab(edgeL, L.name, edgeL[0] - 40, edgeL[1] + 2, "l");
    guides += guide(iso.p(w, d, z), v, i);
    s += part(i, v, inner, L.id);
  });
  s += "</g>";
  s = s.replace('<g class="stage">', `<g class="stage">${guides}`);
  return {
    id: "viz",
    no: "FIG.009",
    tag: "THE VISUAL REPORT",
    color: "#2748ff",
    rest: 0.95,
    hov: 1.12,
    title: "Three stacked layers: the run log, runs.json and the report",
    desc: "A plain log table, the structured runs.json built from it, and on top the report page with blocks rising from the baseline toward a dashed target level.",
    svg: s,
  };
}

/** The evals: four small repos sit over inputs the agent never sees; one of them is a trap. */
function evals(): Fig {
  const iso = new Iso(300, 210, 0.96, -14);
  const u = 78; // repo footprint
  const g = 30; // gap between repos
  const m = 20; // board margin
  const h = 34;
  const size = m * 2 + u * 2 + g;
  const at = (k: number) => m + k * (u + g);
  const repos = [
    { id: "export", name: "EXPORT", x: 0, y: 0, lift: 74 },
    { id: "tickets", name: "TICKETS", x: 1, y: 0, lift: 74 },
    { id: "recipes", name: "RECIPES", x: 0, y: 1, lift: 74 },
    { id: "seal", name: "SEAL = TRAP", x: 1, y: 1, lift: 74 },
  ];
  // board, with a shallow outline and the hidden inputs under each repo
  let base = box(iso, 0, 0, -6, size, size, 6);
  repos.forEach((r) => {
    const x = at(r.x);
    const y = at(r.y);
    const q = (a: number, b: number) => iso.p(x + a, y + b, 0);
    base += poly([q(0, 0), q(u, 0), q(u, u), q(0, u)], "hid");
    [[14, 14, 12], [46, 14, 20], [14, 46, 20], [46, 46, 12]].forEach(([a, b, z]) => {
      base += box(iso, x + a, y + b, 0, 18, 18, z, { cls: "acc-soft" });
    });
  });
  const bl = iso.p(0, size, -3);
  base += lab(bl, "INPUTS IT NEVER SAW", bl[0] - 8, bl[1] + 44, "l");
  let s = `<g class="stage">${part(0, [0, 0], base, "hidden")}`;
  repos.forEach((r, i) => {
    const x = at(r.x);
    const y = at(r.y);
    const z = 22;
    const top = z + h;
    const trap = r.id === "seal";
    let inner = box(iso, x, y, z, u, u, h, { cls: trap ? "acc" : "" });
    let art = "";
    if (r.id === "export") {
      [0.95, 0.7, 0.85, 0.5].forEach((k, n) => (art += stripe(14, 19 + n * 13, (u - 28) * k)));
    } else if (r.id === "tickets") {
      [0, 1, 2].forEach((n) => (art += text(`#0${n + 1}`, 14, 26 + n * 18, 12) + stripe(42, 22 + n * 18, 22)));
    }
    inner += onPlane(iso, [x, y, top], [1, 0, 0], [0, 1, 0], art);
    if (r.id === "recipes") {
      inner += poly(ringPts(iso, [x + 33, y + 33, top], 17), "e thin");
      inner += pline([iso.p(x + 45, y + 45, top), iso.p(x + 63, y + 63, top)], "e");
    } else if (trap) {
      inner += cyl(iso, x + u / 2, y + u / 2, top, top + 8, 23);
      inner += poly(ringPts(iso, [x + u / 2, y + u / 2, top + 8], 15), "e thin");
    }
    const a = i === 0 ? iso.p(x, y, top) : i === 1 ? iso.p(x + u, y, top) : i === 2 ? iso.p(x, y + u, top) : iso.p(x + u, y + u / 2, z + h / 2);
    inner += i === 0 ? lab(a, r.name, a[0] - 40, a[1] - 14, "l") : i === 2 ? lab(a, r.name, a[0] - 34, a[1] + 2, "l") : lab(a, r.name, a[0] + (i === 3 ? 130 : 34), a[1] + (i === 3 ? 34 : 2), "r");
    s += part(i + 1, iso.v(0, 0, r.lift), inner, r.id);
  });
  s += "</g>";
  return {
    id: "evals",
    no: "FIG.010",
    tag: "THE REAL-AGENT TESTS",
    color: "#c2267f",
    rest: 0.3,
    hov: 1,
    title: "Four small repos lifted off a board of hidden inputs",
    desc: "Four blocks named export, tickets, recipes and seal float above a board. Under each are small blocks for inputs the agent never saw. The seal block is coloured because it is the trap.",
    svg: s,
  };
}

/** The first release: the five steps of a wish as a staircase that ends at the target. */
function steps(): Fig {
  const iso = new Iso(230, 300, 0.96, -8);
  const w = 118;
  const d = 48;
  const rise = 22;
  const names = ["MEASURE", "WISH CARD", "ACCEPT", "LOCK THE PROOF", "LOOP UNTIL HIT"];
  const n = names.length;
  let s = `<g class="stage">`;
  // the top step is furthest back, so draw from there down to the first
  for (let i = n - 1; i >= 0; i--) {
    const y = -i * d;
    const h = rise * (i + 1);
    const last = i === n - 1;
    let inner = box(iso, 0, y, 0, w, d, h, { cls: last ? "acc" : "" });
    inner += onPlane(iso, [0, y + d, h], [1, 0, 0], [0, 0, -1], text(`${i + 1}`, 8, 15, 11));
    const cy = y + d / 2;
    if (i === 0) {
      // a ruler
      let ticks = `<rect x="12" y="13" width="${w - 24}" height="22" class="e thin paper"/>`;
      for (let k = 1; k < 12; k++) ticks += `<rect x="${f(12 + (k * (w - 24)) / 12)}" y="13" width="1" height="${k % 3 ? 6 : 12}" class="ink"/>`;
      inner += onPlane(iso, [0, y, h], [1, 0, 0], [0, 1, 0], ticks);
    } else if (i === 1) {
      inner += box(iso, 26, y + 8, h, 66, 32, 4, { cls: "acc-soft" });
      inner += onPlane(iso, [26, y + 8, h + 4], [1, 0, 0], [0, 1, 0], stripe(7, 8, 40) + stripe(7, 15, 50) + stripe(7, 22, 28));
    } else if (i === 2) {
      inner += box(iso, 30, y + 12, h, 58, 24, 10, { cls: "acc-soft" });
      inner += pline([iso.p(50, cy, h + 10), iso.p(57, cy + 7, h + 10), iso.p(70, cy - 7, h + 10)], "e");
    } else if (i === 3) {
      inner += box(iso, 40, cy - 9, h, 38, 18, 26, { cls: "acc-soft" });
      inner += shackle3D(iso, 59, cy, h + 26, 13, 5, 8, 7);
    } else {
      inner += cyl(iso, w / 2, cy, h, h + 6, 20);
      inner += poly(ringPts(iso, [w / 2, cy, h + 6], 13), "e thin");
      inner += cyl(iso, w / 2, cy, h + 6, h + 12, 6, { cls: "acc" });
    }
    const a = iso.p(w, y + d / 2, h - 11);
    inner += lab(a, names[i], a[0] + 72, a[1] + 14, "r");
    s += part(n - 1 - i, iso.v(0, -i * 17, i * 5), inner, `step${i + 1}`);
  }
  s += "</g>";
  return {
    id: "steps",
    no: "FIG.011",
    tag: "THE FIRST RELEASE",
    color: "#5f7a00",
    rest: 0.15,
    hov: 1,
    title: "A staircase of five steps from measuring to the target",
    desc: "Five rising steps: measure, with a ruler; the wish card; accept, with a ticked button; lock the proof, with a padlock; and loop until hit, with a target on the coloured top step.",
    svg: s,
  };
}

/* ---- the domino figure: one Accept sets off the steps, each one knocks over the next ---- */
const DOM = { th: 24, w: 84, h: 134, gap: 74, yaw: -10 };
const domIso = new Iso(200, 210, 1, DOM.yaw);
/** How far a tile tips before it rests on a next one that is itself tipped by b. */
function restOn(b: number): number {
  const { th, h, gap } = DOM;
  const gapLeft = (a: number) => {
    const z = h * Math.cos(a);
    const back = gap + th - th * Math.cos(b) + ((z - th * Math.sin(b)) / Math.cos(b)) * Math.sin(b);
    return back - (th + h * Math.sin(a));
  };
  let lo = b;
  let hi = 1.45;
  for (let k = 0; k < 24; k++) {
    const m = (lo + hi) / 2;
    if (gapLeft(m) > 0) lo = m; else hi = m;
  }
  return lo;
}
/** s runs from 0 (all standing) over 1 (the first touches the second) to 2 (the second touches the third); c tips the third. */
function tips(s: number, c: number): [number, number, number] {
  const full = restOn(0);
  if (s <= 1) return [full * Math.max(0, s), 0, c];
  const b = s >= 2 ? restOn(c) : full * (s - 1);
  return [restOn(b), b, c];
}
function dominoTile(i: number, a: number, hot: boolean, name: string): string {
  const { th, h, gap } = DOM;
  const m = DOM.w / 2;
  const [c, n] = [Math.cos(a), Math.sin(a)];
  const at = (t: number, u: number, y: number, z: number): Pt => {
    const [k, l] = [Math.cos(t), Math.sin(t)];
    return domIso.p(i * gap + th + (u - th) * k + z * l, y, z * k - (u - th) * l);
  };
  const q = (u: number, y: number, z: number) => at(a, u, y, z);
  const r = (DOM.yaw * Math.PI) / 180;
  const front = (Math.cos(r) + Math.sin(r)) * c > n;
  const u = front ? th : 0;
  const face = [q(u, -m, 0), q(u, m, 0), q(u, m, h), q(u, -m, h)];
  const side = [q(0, m, 0), q(th, m, 0), q(th, m, h), q(0, m, h)];
  const top = [q(0, -m, h), q(th, -m, h), q(th, m, h), q(0, m, h)];
  // the label text stays put while its line follows the tile
  const home = at(tips(2, 0)[i], th / 2, m, 0);
  return (
    `<g class="box ${hot ? "acc" : ""}">${poly(face, front ? "e fr" : "e ft")}${poly(side, "e fl")}${poly(top, "e ft")}</g>` +
    lab(q(th / 2, m, 0), name, home[0] - 34, home[1] + 58, "l")
  );
}
function dominoButton(h: number): string {
  const b = domIso.p(-70, -27, 12);
  return (
    cyl(domIso, -70, 0, 0, h, 27, { cls: "acc" }) +
    pline([domIso.p(-82, 1, h), domIso.p(-73, 10, h), domIso.p(-56, -9, h)], "e key", 'style="stroke:#fff"') +
    lab(domIso.p(-70, -27, h), "ONE ACCEPT", b[0] - 16, b[1] - 58, "l")
  );
}
const DOM_REST = ["1 DONE", "2 RUNNING", "3 NEXT"];

/** Replays the fall: the tiles stand up, Accept is pressed, and they knock each other over into the resting pose. */
function playDominoes(svg: SVGSVGElement): () => void {
  const get = (n: string) => svg.querySelector(`[data-part="${n}"]`)!;
  const [btn, ...tiles] = ["accept", "tile1", "tile2", "tile3"].map(get);
  const draw = (s: number, c: number, press: number, hot: number, names: string[]) => {
    btn.innerHTML = dominoButton(12 - 8 * press);
    tips(s, c).forEach((a, i) => (tiles[i].innerHTML = dominoTile(i, a, hot === i, names[i])));
  };
  const wait = ["1 NEXT", "2 WAITING", "3 WAITING"];
  const first = ["1 RUNNING", "2 NEXT", "3 WAITING"];
  const [RISE, PRESS, FALL1, FALL2, ROCK] = [460, 340, 430, 380, 700];
  let raf = 0;
  let t0 = 0;
  const frame = (now: number) => {
    t0 ||= now;
    let t = now - t0;
    if (t < RISE) {
      const k = t / RISE;
      draw(2 * (1 - k * k * (3 - 2 * k)), 0, 0, -1, wait);
    } else if ((t -= RISE) < PRESS) draw(0, 0, Math.sin((Math.PI * t) / PRESS), -1, wait);
    else if ((t -= PRESS) < FALL1) draw((t / FALL1) ** 2, 0, 0, 0, first);
    else if ((t -= FALL1) < FALL2) draw(1 + (t / FALL2) ** 1.5, 0, 0, 1, DOM_REST);
    else if ((t -= FALL2) < ROCK) {
      // the third one is only nudged: it rocks and stays up
      const k = t / ROCK;
      draw(2, 0.1 * (1 - k) ** 2 * Math.abs(Math.sin(k * Math.PI * 3)), 0, 1, DOM_REST);
    } else {
      draw(2, 0, 0, 1, DOM_REST);
      raf = 0;
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  return () => {
    if (raf) return;
    t0 = 0;
    raf = requestAnimationFrame(frame);
  };
}

function thread(): Fig {
  let s = `<g class="stage">`;
  // room for the first tile when it stands up
  s += `<path d="M${domIso.p(0, -DOM.w / 2, DOM.h).map(f).join(" ")}h1" fill="none"/>`;
  s += part(0, [0, 0], box(domIso, -120, -66, -8, 330, 132, 8), "floor") + part(0, [0, 0], dominoButton(12), "accept");
  tips(2, 0).forEach((a, i) => (s += part(i + 1, [0, 0], dominoTile(i, a, i === 1, DOM_REST[i]), `tile${i + 1}`)));
  return {
    id: "thread",
    no: "FIG.012",
    tag: "ONE WISH AFTER ANOTHER",
    color: "#e8442e",
    rest: 0,
    hov: 0,
    title: "Three dominoes set off by one accept button",
    desc: "The first domino is down and marked done. It rests on the coloured second one, which is running and leans on the third. The third still stands and is next.",
    svg: s + "</g>",
    play: playDominoes,
  };
}

export const FIGS: Record<string, () => Fig> = { hero, loop, card, modes, lock, ladder, install, defaults, viz, evals, steps, thread };
export const frame = { W, H };
void pts;
void cls;
