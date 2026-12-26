import { readFileSync } from "node:fs";
import { seal } from "./seal.mjs";
import { countWords } from "./words.mjs";
const [cmd, file] = process.argv.slice(2);
const text = readFileSync(file, "utf8");
if (cmd === "seal") console.log(seal(text));
else if (cmd === "words") for (const { word, count } of countWords(text)) console.log(`${count} ${word}`);
else { console.error("usage: node cli.mjs seal|words <file>"); process.exit(2); }
