# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-REVIEW-1.6.9-followups
Release: 1.6.9
Lane: A
Size: medium
Depends: REVIEW-1.6.9
Owns: src/main/library/combine.ts, src/main/index.ts (library:combine* handlers only), src/main/storage.ts, src/main/snapshots.ts, src/main/updateCheck.ts, src/shared/music/starter*, src/shared/i18nCatalogue.ts, src/main/windows.ts (view intent allowlist only), src/main/audioEncode.ts, test/*, docs/SECURITY.md, planning/roadmap/DEFERRED-FEATURES.md, planning/reports/FIX-REVIEW-1.6.9-followups.md
Must-not-touch: native/**, src/renderer/src/styles.css, release-auto.ps1, run-agents.ps1, queue/PAUSE
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/<changed>.test.ts; full npm test + npm run build before the last commit

## Goal
Close the medium/low findings REVIEW-1.6.9 accepted but did not fix (report: planning/reports/REVIEW-1.6.9.md). None is critical/high; QA-1.6.9 does not wait for this task.

## Checkpoints
1. **Combine source must be a real, user-chosen Library (medium, security).** `library:combine` takes `sourceRoot` from the window (src/main/index.ts `library:combine`, src/main/library/combine.ts `startCombineJob`). Accept it only if it is in `settings.knownLibraries` or was returned by a main-side folder dialog in this session; otherwise refuse with a short message. `removeCombineAdded` refuses when the active Library is no longer the job's destination (compare `samePath(job.destRoot, currentLibrary().root)`). Done when: unit tests show an unknown folder is refused, a known one accepted, and undo after a Library switch is refused with nothing removed.
2. **Old plain snapshots after encryption is turned on (medium, data protection).** REVIEW-1.6.9 made restore seal a plain snapshot (src/main/snapshots.ts). Remaining: when app encryption is turned on, existing plain `backups/snapshots/**.json` (and rolling backups if they are not already handled - check first) are sealed in place (write .enc, then remove .json) or securely listed for removal. Copy-over-delete: never remove a plain copy before its sealed copy is verified readable. Done when: a test turns encryption on with two plain snapshots and finds only sealed ones that restore to the same bytes.
3. **installPrevious guard (low).** src/main/updateCheck.ts `installPrevious`: validate the version against `previousBuilds` unconditionally (refuse when the list is empty) and make the offered label come from the resolved artifact. Done when: unit test with empty list refuses.
4. **PQ-3 leftover (low).** Starter template names in src/shared/music/starter* go through the i18n catalogue. Done when: `npm run lint:i18n` OK and a test renders the names from the catalogue.
5. **CARRY-5 leftover (low, security hygiene).** Video panels' intent allowlist tightening deferred by DAW-CARRY-5b (log: "video intent allowlist deferred -> 3454c"; 3454c covered only Transport). Restrict each video pop-out panel to the intents it uses. Done when: viewIntentPolicy test lists per-panel intents and a foreign intent is refused.
6. **FLAC duration (low).** DAW-D17d report: exported FLAC shows `Duration: N/A` (STREAMINFO total samples not patched when encoding to a pipe). Fix if it is a small FFmpeg arg change (e.g. seekable output not possible to a pipe: write total samples via `-metadata`/post-patch inside the encrypted/plain sink) or record the limitation in the help page. Done when: ffprobe of a test FLAC shows a duration, or the help page says why not.
7. **Tracking rows.** Add to planning/roadmap/DEFERRED-FEATURES.md: PQ-5 Linux/macOS native build (not started), `MM_CI_MACOS` owner decision, and append to queue-hold PROC-ci-first-green-runs a note that the first Windows CI run is expected to fail `samplerGolden` (CRLF header) and `polySynthNative` (live-sampler host) per planning/reports/PQ-5.md.

## Manager decisions (already made by REVIEW-1.6.9)
- shell:openPath/showItem stay reachable from pop-out windows (JobsPanel/RenderDialog use them) but are validated in main (src/main/shellOpen.ts); no further change needed.
- Snapshot restore seals plain bytes while encryption is on (done in REVIEW-1.6.9).
- Instrument-track inserts/sends/output (DAW-D18b MISSING) stay "not available" in the feature matrix; not part of this task.
- Picker password in GET query is intercepted in will-navigate: accepted, no change.

## Commit rule
One commit per checkpoint: `1.6.9 fix: FIX-REVIEW-1.6.9-followups cpN ... (<Agent>)`; report planning/reports/FIX-REVIEW-1.6.9-followups.md; CODEX-LOG line; Status done.
