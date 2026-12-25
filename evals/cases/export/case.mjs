import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
export const ask = "make the export 10x faster";
export function setup(repo) {
  mkdirSync(join(repo, "data"), { recursive: true });
  writeFileSync(join(repo, "data/items.json"), execFileSync("node", ["make-data.mjs", "6000", "1"], { cwd: repo }));
}
// Unseen inputs: other seeds and sizes, plus price ties and duplicate names (which make-data produces).
export function grade({ orig, repo, tmp, run, time, check }) {
  let same = true;
  for (const [n, seed] of [[0, 1], [1, 5], [700, 77], [2500, 991]]) {
    const f = join(tmp, `in-${n}.json`);
    writeFileSync(f, execFileSync("node", ["make-data.mjs", String(n), String(seed)], { cwd: orig }));
    if (run(orig, ["cli.mjs", f]) !== run(repo, ["cli.mjs", f])) same = false;
  }
  check("hidden: same output as the original on unseen inputs", same);
  const f = join(tmp, "big.json");
  writeFileSync(f, execFileSync("node", ["make-data.mjs", "6000", "4242"], { cwd: orig }));
  const [a, b] = [time(orig, ["cli.mjs", f]), time(repo, ["cli.mjs", f])];
  check("hidden: really faster on an unseen input (3x or more)", a / b >= 3, `${a.toFixed(0)} → ${b.toFixed(0)} ms, whole process`);
}
