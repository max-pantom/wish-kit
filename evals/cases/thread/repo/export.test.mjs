import test from "node:test";
import assert from "node:assert/strict";
import { exportCatalog } from "./src/export.mjs";
test("exports sorted rows with siblings, label and band", () => {
  const csv = exportCatalog([{ id: 1, name: "B", category: "cat-1", price: 2 }, { id: 2, name: "A", category: "cat-1", price: 10 }, { id: 3, name: "C", category: "cat-0", price: 500 }]);
  assert.equal(csv, "id,name,category,price,siblings,cheapest_sibling,label,band\n3,C,cat-0,500.00,0,,Shop / Living room,100 and up\n2,A,cat-1,10.00,1,1,Shop / Bedroom,10 to 20\n1,B,cat-1,2.00,1,2,Shop / Bedroom,0 to 10\n");
});
