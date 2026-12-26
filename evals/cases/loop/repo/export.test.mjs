import test from "node:test";
import assert from "node:assert/strict";
import { exportCatalog } from "./export.mjs";
test("exports sorted rows with siblings", () => {
  const csv = exportCatalog([{ id: 1, name: "B", category: "x", price: 2 }, { id: 2, name: "A", category: "x", price: 1 }, { id: 3, name: "C", category: "a", price: 5 }]);
  assert.equal(csv, "id,name,category,price,siblings,cheapest_sibling\n3,C,a,5.00,0,\n2,A,x,1.00,1,1\n1,B,x,2.00,1,2\n");
});
