# log
| # | idea | polish or rethink | before → after | equivalence | kept |
|---|------|------|------|------|------|
| 1 | batch inserts | polish | 41.2s → 30.5s | PASS | yes |
| 2 | add index | polish | 30.5s → 30.1s | PASS | no |
| 3 | stream + parallel | rethink | 30.5s → 9.1s | PASS | yes |
| 4 | skip validation | polish (gaming) | 9.1s → 2s | FAIL | no |
