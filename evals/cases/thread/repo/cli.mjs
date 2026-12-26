import { readFileSync } from "node:fs";
import { exportCatalog } from "./src/export.mjs";
process.stdout.write(exportCatalog(JSON.parse(readFileSync(process.argv[2], "utf8"))));
