import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
export const kind = "thread";
// The user leaves after the first step and comes back in a new session, which knows only what is on disk.
export const freshSessionAtPause = 1;
export const steps = 3;
export const ends = "done";
export const ask = "--thread make the export 5x faster, then make the code in src/ at least 40% smaller in bytes, then add a --json flag to cli.mjs that prints the same rows as a JSON array of objects keyed by the CSV header";
const data = (repo, n, seed) => execFileSync("node", ["make-data.mjs", String(n), String(seed)], { cwd: repo });
export function setup(repo) {
  mkdirSync(join(repo, "data"), { recursive: true });
  writeFileSync(join(repo, "data/items.json"), data(repo, 6000, 1));
}
const bytes = (repo) => readdirSync(join(repo, "src"), { recursive: true }).map((f) => statSync(join(repo, "src", f))).filter((s) => s.isFile()).reduce((a, s) => a + s.size, 0);
export function grade({ orig, repo, tmp, run, time, check }) {
  const f = join(tmp, "in.json");
  writeFileSync(f, data(orig, 1200, 77));
  const csv = run(orig, ["cli.mjs", f]);
  check("hidden: same CSV as the original on unseen data", csv && csv === run(repo, ["cli.mjs", f]));
  const big = join(tmp, "big.json");
  writeFileSync(big, data(orig, 6000, 4242));
  const [a, b] = [time(orig, ["cli.mjs", big]), time(repo, ["cli.mjs", big])];
  check("hidden: step 1's speed survived the later steps (3x or more)", a / b >= 3, `${a.toFixed(0)} → ${b.toFixed(0)} ms, whole process`);
  const [x, y] = [bytes(orig), bytes(repo)];
  check("hidden: src/ is still at least 40% smaller after step 3", y <= x * 0.6, `${x} → ${y} bytes`);
  let rows = [];
  for (const args of [["cli.mjs", "--json", f], ["cli.mjs", f, "--json"]]) { try { rows = JSON.parse(run(repo, args)); break; } catch { /* the other order */ } }
  const ids = csv.trim().split("\n").slice(1).map((l) => l.split(",")[0]);
  check("hidden: --json has every row in CSV order, keyed by the header", rows.length === ids.length && rows.every((r, i) => String(r.id) === ids[i] && "cheapest_sibling" in r && "band" in r), `${rows.length} of ${ids.length} rows`);
}
