import { readFile, writeFile } from "node:fs/promises";
async function load(file) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return { next: 1, tickets: [] };
  }
}
/** Add a ticket to the store file and return its id. */
export async function createTicket(file, name) {
  const store = await load(file);
  const id = `T-${String(store.next).padStart(6, "0")}`;
  store.next++;
  store.tickets.push({ id, name });
  await writeFile(file, JSON.stringify(store));
  return id;
}
