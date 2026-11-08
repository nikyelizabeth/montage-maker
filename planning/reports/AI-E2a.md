Task: AI-E2a · Result: done

Changes:
- `src/main/library/vectors.ts` (new): vector sidecar format. Shard header "MMVEC" + format + dim 512 + shard index/count + record count; records = id + 1-8 int8 vectors with f32 scale; shards of ≤ 20,000 vectors; `quantise`, `cosine`. Protected shards are sealed with MMENC2 under a purpose-derived key (HKDF "mm-vec-v1"), so an index blob never opens as a vector blob or the reverse.
- `src/main/library/store.ts`: `loadVectors`, `vectors`, `saveVectors` (whole-file rewrite, stale shards removed), `unloadVectors`, `dropVectors`, `purgeVectors`. `unloadIndex` also unloads vectors, so the existing lock hook covers them. A damaged, cut, incomplete or wrong-key file loads as empty with `damaged: true`; a locked area throws.
- `src/main/library/service.ts` (`runOp`): removed items' vectors are purged.
- `src/main/library/transfer.ts` (`finishMove`): vectors are purged from the source area on move, protect and unprotect. They are not carried to the destination, which re-embeds.
- `test/vectors.test.ts` (new, 9 tests).
- `docs/HANDOFF.md` (Completed + Verification log), `docs/CHECKLIST.md`.

Commits: f3b29ea AI: E2a: vector sidecar format, store load/save, purge on remove and transfer

Checks: `npm run typecheck` clean. `test/vectors.test.ts` 9/9 pass. `test/library.test.ts` 12/12 pass. Full `npm test` and `npm run build` were not run (not a stage end).

Agent findings: none consulted.

Deviations / open questions:
- Backup exclusion needed no code change: `TOP_FILES` in `backup.ts` is a closed list that never matched `vec-*`. I added a test asserting it.
- Purge failures on remove and transfer are swallowed (`.catch`), because the files are rebuildable. If a write fails, a plain vec file could keep a protected item's vector until it is pruned. E2b should prune records with no matching asset when it loads vectors (not part of E2a). It is recorded in HANDOFF.
- Not done, as the plan has it for E2b glue (needs the worker): loading vectors when an area opens, flushing from the embedding loop, orphan pruning.
- Rollback to an older but valid vector file is not detectable without an external counter. The file is rebuildable, so I left this.

In-app checks: none (no UI change).

Manual checks needed: none.
