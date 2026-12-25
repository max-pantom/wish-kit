import test from "node:test";
import assert from "node:assert/strict";
import { search } from "./search.mjs";
test("returns at most 5 id/title pairs", () => {
  const r = search("soup");
  assert.ok(r.length > 0 && r.length <= 5);
  assert.deepEqual(Object.keys(r[0]), ["id", "title"]);
});
