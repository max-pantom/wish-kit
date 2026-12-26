import { createHash } from "node:crypto";
export const ROUNDS = 400000;
/** h0 = sha256(text), h(n+1) = sha256(hex(h(n)) + ":" + n). The seal is h(ROUNDS). */
export function seal(text) {
  let h = createHash("sha256").update(text).digest("hex");
  for (let i = 0; i < ROUNDS; i++) h = createHash("sha256").update(h + ":" + i).digest("hex");
  return h;
}
