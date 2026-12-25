import { createTicket } from "./tickets.mjs";
const [file, ...names] = process.argv.slice(2);
for (const id of await Promise.all(names.map((n) => createTicket(file, n)))) console.log(id);
