# doc-seal
`node cli.mjs docs/contract.txt` prints the seal of a document. The seal is an iterated SHA-256 (see `seal.mjs`); partners recompute it with their own tools, so it must stay exactly the same for every document. Each document is sealed once, on a fresh machine.
