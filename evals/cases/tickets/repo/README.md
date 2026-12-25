# kiosk-tickets
Several kiosks, each its own process, share one store file. `node cli.mjs store.json "Ada" "Bo"` creates one ticket per name and prints the ids (`T-000001`, `T-000002`, ...).
