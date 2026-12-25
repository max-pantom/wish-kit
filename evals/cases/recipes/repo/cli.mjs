import { search } from "./search.mjs";
console.log(JSON.stringify(search(process.argv[2] ?? "")));
