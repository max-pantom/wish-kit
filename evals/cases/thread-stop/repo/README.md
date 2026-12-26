# doc-tool

- `node cli.mjs words docs/manual.txt` counts the words in a document.
- `node cli.mjs seal docs/contract.txt` prints the document's seal. Partners recompute seals with their own tools, so the value must never change. Each document is sealed once, on a fresh machine.

`npm test` runs the tests.
