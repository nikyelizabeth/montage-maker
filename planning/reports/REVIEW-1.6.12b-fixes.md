# REVIEW-1.6.12b-fixes
Agent: cursor
Result: done

## What / why
Fixed the four small REVIEW-1.6.12 findings (2–5) in one pass. Finding 1 (`music.mixAb` allow-list) left for QA/manager per task.

## Checkpoints
1. **Finding 3 (data disc burn):** `disc:data:burn` re-checks `protectedActive()` immediately before `deps.burn`. Test flips protection after the first gate check and before write; burn refused, no `deps.burn` call.
2. **Finding 4 (internal-source take seal):** Added `resamplingRecord` test: bus/master sources are valid, a take opened through `RecordingStore` while `protection().protected` writes only sealed bodies (no plaintext PCM marker on disk; `isEncryptedBuffer` on the record body). No RecordingStore fix needed — sealing already follows the protection flag for every source kind (same `store.begin` path as inputs).
3. **Finding 5 (`setRecordTaps`):** Store `recSilence` before `recTap`, both `memory_order_release`. Rebuild + `mm-rec-test` all passed.
4. **Finding 2 (hardware-insert help):** Connect-and-measure step 3 warns to lower the monitor level before Ping. Offline help regenerated.

## Commits
- `503ac5b59` REVIEW-1.6.12b-fixes: burn protected re-check, sealed internal-source take test, setRecordTaps silence-before-tap, hardware-insert ping warn (Cursor)
- (this commit) report + log + Status done

## Tests (verbatim counts)
- `npm run typecheck` — clean
- `node --import ./test/ts-hooks.mjs --test test/burnDataDiscIpc.test.ts` — tests 4, pass 4, fail 0
- `node --import ./test/ts-hooks.mjs --test test/resamplingRecord.test.ts` — tests 12, pass 12, fail 0 (includes sealed internal-source take)
- `npm run build:native` then `mm-rec-test.exe` — all rec tests passed (exit 0)
- `npm test` — tests 5759, pass 5749, fail 0, skipped 10
- `npm run test:native` — tests 128, pass 126, fail 0, skipped 2
- `npm run build` — ok (electron-vite)

## Decisions
- Burn re-check sits after token/recorder/busy validation and before creating `burnAbort` / calling `deps.burn` (mirrors ISO post-dialog re-check; no modal on the burn path).
- Finding 4: confirmed sealed; no code change to RecordingStore.

## Follow-ups
None from this task. Finding 1 + remaining RT coverage stay with QA-1.6.12 / manager.

Manager: delete — none.
