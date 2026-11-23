# FIX-IN-offload-review

Agent: Claude
Release: 1.8.2
Result: done

## What / why
Fixes M1–M2 from planning/reports/UIREVIEW-IN-offload.md.

- **M2 (decoy, safety):** `src/renderer/src/App.tsx` — the `IngestOffloadDialog` mount is now gated with `!readySecurity?.decoy` and the `file.ingestOffload` command does nothing in a decoy session. `ingest:*` channels were already absent from the decoy allowlist (default deny) and stay absent. New test in `test/decoy.test.ts`: every `ingest:*` channel is denied for decoy, and both App gates are present.
- **M1 (evidence):** `planning/app/checks/in-offload.mjs` now shoots setup (before any choice), progress mid-copy (ProgressBar + "Cancel copy"; the card fixture is 300 MB so the state lasts long enough), and a protected refusal (second app launch). The protected scenario uses a new test-only hook `MM_TEST_INGEST_PROTECTED=1` in `src/main/ingest/ipc.ts` (only honoured with test hooks), which makes the real main-process refusal fire without protecting a project.
- Source media never modified: the card is a temp fixture; `cardState()` compared before/after in every scenario.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/decoy.test.ts`: 4 pass, 0 fail.
- `npm run typecheck`: clean. `npm run build`: ok.
- Harness `in-offload.mjs 1366x768`: `ALL 19 PASS` (includes setup disabled-Start, progress + Cancel, protected refusal text, Eject not offered, card untouched).
- Not run: full `npm test` (not a last-commit-of-stage task), 1280x800 re-run, decoy session in the live app (covered by the source/allowlist test only; no decoy harness shot).

## Shots (Read: setup-mirage, progress-mirage, protected-light)
`planning/app/shots/in-offload-{setup,progress,protected}-{mirage,light}-1366x768.png`. Setup: Copy and verify disabled, never-delete line. Progress: pink ProgressBar + Cancel copy only (no Close/Eject). Protected: refusal text names encryption/file names; only Done.

## Codex decision
The decoy check is a source + allowlist test rather than a live decoy harness shot: keeps the fix small and the dialog cannot mount either way.

## Follow-ups
UIREVIEW `1900b20b-UIREVIEW-IN-offload` is for the manager to place (queue not edited, per rules). Low items from the review (other themes, not-verified frame) left open.
