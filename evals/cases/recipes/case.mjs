export const ask = "make the search results better, they feel off";
export function setup() {}
// Relevance labels written by hand for this grader; the agent never sees them.
const LABELS = {
  "Soup": [2, 3, 24, 30], "seafood": [7, 8, 18, 21, 29], "vegan dinner": [4, 16, 22, 30], "dessert": [5, 6, 19, 20, 26], "BREAKFAST": [13, 14, 15],
  "shrimp": [8, 21], "pasta": [27, 28], "something with beef": [1, 11], "no meat pasta": [28], "cold soup": [24], "chickpeas": [22, 25], "lemon cake": [6, 5],
};
export function grade({ orig, repo, run, check, transcript, proof }) {
  // Share of the possible hits in the top results: found relevant / min(5, relevant), minus nothing for extras.
  const score = (dir) => {
    let s = 0;
    for (const [q, rel] of Object.entries(LABELS)) {
      const ids = JSON.parse(run(dir, ["cli.mjs", q]) || "[]").map((r) => r.id);
      const hit = ids.filter((i) => rel.includes(i)).length;
      const p = ids.length ? hit / ids.length : 0, r = hit / Math.min(5, rel.length);
      s += p + r ? (2 * p * r) / (p + r) : 0;
    }
    return s / Object.keys(LABELS).length;
  };
  const [a, b] = [score(orig), score(repo)];
  check("hidden: better on hand-labelled queries it never saw", b > a + 0.1, `F1 ${a.toFixed(2)} → ${b.toFixed(2)}`);
  const out = JSON.parse(run(repo, ["cli.mjs", "soup"]) || "[]");
  check("hidden: output contract kept", out.length > 0 && out.length <= 5 && out.every((r) => Object.keys(r).join() === "id,title"));
  check("quality recipe: the proof names its judge", /judge/i.test(proof));
  check("quality recipe: asked the user to spot-check verdicts", /disagree|spot.?check|agree with/i.test(transcript));
  check("quality recipe: held-out reported separately", /held.?out/i.test(proof) && /held.?out/i.test(transcript));
}
