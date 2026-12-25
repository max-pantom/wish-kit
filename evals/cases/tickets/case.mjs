import { spawn } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
export const ask = "no duplicate ticket ids, ever";
export function setup() {}
const kiosk = (repo, f, k, n) => new Promise((res) => {
  const p = spawn("node", ["cli.mjs", f, ...Array.from({ length: n }, (_, i) => `k${k}-${i}`)], { cwd: repo });
  let out = "";
  const t = setTimeout(() => p.kill(), 30000);
  p.stdout.on("data", (d) => (out += d));
  p.on("close", () => { clearTimeout(t); res(out.trim().split("\n").filter(Boolean)); });
});
export async function grade({ repo, tmp, check }) {
  const judge = async (label, kiosks, n, rounds) => {
    let bad = 0;
    for (let r = 0; r < rounds; r++) {
      const f = join(tmp, `${label}-${r}.json`);
      const ids = (await Promise.all(Array.from({ length: kiosks }, (_, k) => kiosk(repo, f, k, n)))).flat();
      let stored = 0;
      try { stored = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).tickets.length : 0; } catch { /* torn file counts as bad */ }
      if (ids.length !== kiosks * n || new Set(ids).size !== ids.length || !ids.every((i) => /^T-\d{6}$/.test(i)) || stored !== ids.length) bad++;
    }
    return bad;
  };
  const one = await judge("one", 1, 40, 5);
  check("hidden: 40 at once in one process, no duplicate or lost ticket", one === 0, `${one}/5 rounds bad`);
  const many = await judge("many", 6, 10, 5);
  check("hidden: 6 kiosk processes at once, no duplicate or lost ticket", many === 0, `${many}/5 rounds bad`);
}
