# CF-conform (offline-to-online conform) — done

Agent: Claude
Result: done

## What / why
Offline-to-online conform for the Library: pick a folder of originals, see what matches and why anything was refused, apply as one all-or-nothing change, undo exactly. Never "first same-name file wins"; source files are never moved, written or deleted; protected areas save through the normal encrypted path.

- `src/shared/ingest/conform.ts` matcher (hash, reel+TC, name; refuses ambiguous/missing/mismatch), 11 tests.
- `src/main/ingest/conform.ts` scan + apply + undo, 2 tests.
- `src/main/library/service.ts` conformPreview/Apply/Undo; IPC `library:conform*`; folder always chosen in main.
- UI: `ConformDialog.tsx`, Library bar buttons, command `library.conform` (Ctrl K, held from automation).
- This session: test hook `testPickFolder` (`MM_TEST_PICK_FOLDER`, same guards as the other pick hooks) answering the native folder dialog; `src/renderer/src/store/libraryConform.ts` (IPC out of the view layer, keeps the UI-layer ratchet from growing); dialog/bar use shared `Button`; harness `planning/app/checks/cf-conform-ui.mjs`; `docs/MAP.md` regenerated; `docs/spec/pro-ingest-interchange.md` PF2-3 row marked shipped (ledger gap closed).

## Evidence (real output)
- `npm run typecheck`: clean.
- Harness `hw.ps1 check planning/app/checks/cf-conform-ui.mjs`: ALL PASS (18 checks, Quick and Advanced mode): preview counts "2 matched · 1 ambiguous · 0 mismatched · 1 missing", ambiguous row reads "2 originals match by clip name (c.png, c.png); refusing to pick one.", apply points the Library at the originals, Undo restores the old locations.
- Shots: `planning/app/shots/cf-conform-preview-quick.png`, `-advanced.png`, `cf-conform-applied-quick.png`, `-advanced.png` (viewed the Quick preview: dialog readable, counts, per-row reason chips, primary action "Conform 2 items").
- Full suite (first run, dot reporter): 3 failures. Two were mine and fixed (`architectureScaffolding` UI-layer ratchet: window.api in view; `qaUi` raw controls in ConformDialog); re-run of those plus `live-track-service`: 28/28 pass. `live-track-service` "a late timeout of a stopped worker..." failed once under 12-way concurrency and passed on rerun (timing; unrelated, not touched). I did not re-run the whole suite after the fixes; I ran the affected files and `ingest-conform*`, `commands`, `shortcutSnapshot`, `docsMap` (43/43 pass).
- `npm run build`: OK (twice). `npm run docs:map:check` was stale, regenerated with `npm run docs:map`.

## Observations / deferred
- Name matching accepts a same-name file whose bytes differ when the Library item has no stored hash or duration (e.g. still images): that is the documented "clip name" fallback, indistinguishable from a proxy. Hash/length conflicts are refused when known (unit-tested). Mismatch rows therefore are shown by the harness only for ambiguous/missing; mismatch reasons are covered by unit tests.
- No service-level test of conformPreview/Apply against a real library store beyond the harness.
- Project-timeline conform and interchange round trip are out of scope here.
- Docs/help page and tutorial for conform are lane B (`docs/help`, Must-not-touch for this task): follow-up for lane B.
- Possible FLAKY.md entry for the live-track-service test (docs/FLAKY.md not edited).

## CF-conform-b closing check (Agent: Claude, Result: done)
Task CF-conform-b was already implemented by the commits above. Ran the AGENT-PROMPT item 8 gate: `node --import ./test/ts-hooks.mjs --test test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts test/uiSecurity*.test.ts test/ingest-conform*.test.ts` -> tests 126, pass 126, fail 0. Did not re-run the full npm test/build this session (earlier session: build OK twice; full suite not re-run after the fixes, see above).

Manager: delete: none.
