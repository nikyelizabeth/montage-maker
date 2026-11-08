Task: QA-1.6.7 (continuation d)
Agent: Claude
Result: partial
Commits: none (no source change)

## Attempted (real output)
- `hw.ps1 check planning/app/checks/codex-daw-soak.mjs` -> exit 1: "SyntaxError: The requested module '../../../src/main/audioEngine.ts' does not provide an export named 'AudioEngineSession'". The export exists (audioEngine.ts:24 `export class AudioEngineSession`).
- `hw.ps1 check planning/app/checks/codex-music-visibility.mjs` -> exit 1: same error for `newInsert` from src/shared/audioInserts.ts.
- Both are harness-loader failures importing .ts exports, not product failures. Earlier passes of other checks (QA-1.6.7) used a different path; cause not yet found (suspect hw.ps1 check runs plain node without ./test/ts-hooks.mjs).

## Still unverified
Privacy/layout harness re-run, audio soak benchmark, real 1.6.6 project open, hardware items (unchanged from QA-1.6.7c).

## Follow-up
Fix how hw.ps1 `check` loads .ts imports (or run those checks with the ts hook), then re-run soak and privacy checks. No critical/high found.
