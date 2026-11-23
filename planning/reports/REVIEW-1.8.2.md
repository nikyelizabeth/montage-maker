# REVIEW-1.8.2 (Pro ingest / interchange / conform first slice)
Agent: Claude
Result: done (no critical/high; 2 medium + 3 low recorded, no FIX file filed)

Reviewed: src/main/ingest/{offload,eject,ipc,syncWorker,conform}.ts, src/main/library/service.ts (conform section), library:conform* handlers in src/main/index.ts, src/shared/ingest/*, decoy allowlist, exposed-commands.json, AAF help/spec text. Tests re-run: conform, ingest-conform-main, ingest-conform, ingest-offload, ingest-proxies, ingest-sync-worker, ingest-sync, interchange-aaf-deferred, interchange: `tests 66, pass 66, fail 0`.

## Confirmed OK
| Check | Result |
|---|---|
| Offload never deletes/writes the source | Source opened `'r'` only; only our own `.mmpart` temp copies are `rm`'d; existing different files are left untouched (`exists-different`); reports go to destinations, never the card. |
| Eject never deletes | `ejectAfterVerify` refuses unless `ejectAllowed(report)` (all files verified on every destination); only the OS Eject verb; judged from main-side `lastReport`; drive letter regex-validated before the PowerShell string. |
| Protected / plaintext leak | Offload refuses when a protected project or audio protection domain is active (copies and report are plaintext). Waveform sync says "not available for protected media". |
| Decoy | `ingest:*` and `library:conform*` are not in `DECOY_PASS`/`DECOY_REPLIES`, so default-deny applies. |
| Conform safety | Folder is picked through the native dialog in main (renderer passes no path); matcher refuses ambiguous/missing/mismatch; apply is all-or-nothing, reference assets only, exact undo; no source file touched. |
| Proxies / project format | Binding by source hash, reel, start TC; `Asset.reel/tcStart` are optional additive fields; no migration. |
| Sync | ffmpeg decode to stdout only (no temp file); ambiguity refused; 200-item cap. |
| AAF honesty | Deferred: help, tutorial, README and `interchange-aaf-deferred` test all say not available; `.aaf` unrecognised; DEPENDENCIES/DEFERRED rows present. Not claimed done. |
| Slow-mo conform | Untouched (PF2-3 stays separate). |
| Commands | Nothing new in `docs/automation/exposed-commands.json` (only the older `clip.conformToProjectRate/undoConform`). |
| No network / GPL / OBS / RT | No network calls in the reviewed code; no new deps; no audio-thread code touched. |

## Findings (none blocking)
- **M1 (medium) ingest:run trusts renderer-supplied paths.** `ipc.ts` header says the window never names a path, but `ingest:run` takes `req.source` and `req.destinations` from the renderer and does not check they came from `ingest:pick`. A compromised renderer could read media from, and write copies plus reports to, any folder. Impact is limited (media-extension files only, never overwrites, source read-only). Fix later: remember picked paths in main and reject others.
- **M2 (medium) same for `ingest:syncPick`/`ingest:sync`:** safe (paths come from main dialogs and are kept in main). Listed only to say it is the pattern M1 should copy. No action.
- **L1 (low) eject targets any drive root.** `windowsEjector` does not check the drive is removable; the Eject verb is a no-op on fixed disks, so harmless, but add a removable-drive check.
- **L2 (low) conform undo/pending state outlives a library switch.** `pendingConform`/`lastConform` are module state; `conformUndo` saves `last.domains` against whatever library is current. Apply requires a matching token and an open library, so exposure is small; clear both on library close/lock.
- **L3 (low)** `scanSource`/`scanOriginals` use `readdir` with `catch(() => [])` on conform (silently skips unreadable folders); the preview report does not say folders were skipped.

## 90-DEFERRED items still out
AAF/OMF import/export (licence unverified), LTC/MTC machine sync, full multicam production course, cloud/relay offload. None advertised as available.

## Follow-ups
Medium items M1 (and L1/L2) fit one small task `FIX-REVIEW-1.8.2-ml`; not filed as a queue file (task says manager places it). Suggested scope: bind `ingest:run` paths to main-side picked paths, removable-drive check for eject, clear conform state on library close.

Commits: this report only.
