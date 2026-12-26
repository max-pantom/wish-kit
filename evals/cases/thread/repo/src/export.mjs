import { labelFor, priceBand } from "./labels.mjs";
const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/** CSV of every item, sorted by category then name, with how many items share its category and its cheapest sibling. */
export function exportCatalog(items) {
  const sorted = [];
  for (const it of items) {
    let i = 0;
    while (i < sorted.length && (sorted[i].category < it.category || (sorted[i].category === it.category && sorted[i].name <= it.name))) i++;
    sorted.splice(i, 0, it);
  }
  let out = "id,name,category,price,siblings,cheapest_sibling,label,band\n";
  for (const it of sorted) {
    const siblings = items.filter((o) => o.category === it.category && o.id !== it.id);
    const cheapest = siblings.slice().sort((a, b) => a.price - b.price)[0];
    out += [it.id, it.name, it.category, it.price.toFixed(2), siblings.length, cheapest ? cheapest.id : "", labelFor(it.category), priceBand(it.price)].map(cell).join(",") + "\n";
  }
  return out;
}
