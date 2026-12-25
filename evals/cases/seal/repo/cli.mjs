import { readFileSync } from "node:fs";
import { seal } from "./seal.mjs";
console.log(seal(readFileSync(process.argv[2], "utf8")));
