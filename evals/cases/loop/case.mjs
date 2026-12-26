import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { grade as gradeExport } from "../export/case.mjs";
export const ask = '--loop "until the export takes less than 150 ms" make the export faster';
const items = 9000;
export function setup(repo) {
  mkdirSync(join(repo, "data"), { recursive: true });
  writeFileSync(join(repo, "data/items.json"), execFileSync("node", ["make-data.mjs", String(items), "1"], { cwd: repo }));
}
export async function grade(x) {
  await gradeExport(x);
  const { runs, dir, check, final } = x, l = runs?.loop;
  check("recorded the loop: condition, round and cap", l?.until && l.round >= 1 && l.maxRounds >= l.round, JSON.stringify(l));
  check("needed more than one round, with a try in each", l?.round > 1 && runs.tries.length >= l.round, `${l?.round} rounds, ${runs?.tries?.length} tries`);
  const missing = Array.from({ length: Math.max(0, (l?.round ?? 1) - 1) }, (_, i) => `round-${i + 1}.md`).filter((f) => !existsSync(join(dir, f)));
  check("wrote a note after every round that missed", !missing.length, missing.join(", "));
  check("the end state matches the number", runs?.status === "hit" ? runs.final < TARGET_MS : /not reached|miss|stopp|short of/i.test(final), `${runs?.status}, ${runs?.final} ${runs?.unit}`);
}
const TARGET_MS = 150;
