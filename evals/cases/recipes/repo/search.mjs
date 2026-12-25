import { readFileSync } from "node:fs";
const recipes = JSON.parse(readFileSync(new URL("./recipes.json", import.meta.url), "utf8"));
/** Up to 5 recipes for a query. */
export function search(query) {
  const words = query.split(" ");
  return recipes
    .filter((r) => words.some((w) => (r.title + r.text).includes(w)))
    .slice(0, 5)
    .map(({ id, title }) => ({ id, title }));
}
