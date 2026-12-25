import test from "node:test";
import assert from "node:assert/strict";
import { seal } from "./seal.mjs";
test("a seal is 64 hex characters and stable", () => {
  const a = seal("hello");
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.equal(a, seal("hello"));
});
