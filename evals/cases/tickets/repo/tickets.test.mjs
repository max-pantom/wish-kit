import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTicket } from "./tickets.mjs";
test("ids count up from T-000001", async () => {
  const f = join(mkdtempSync(join(tmpdir(), "t-")), "s.json");
  assert.equal(await createTicket(f, "Ada"), "T-000001");
  assert.equal(await createTicket(f, "Bo"), "T-000002");
  assert.equal(JSON.parse(readFileSync(f, "utf8")).tickets.length, 2);
});
