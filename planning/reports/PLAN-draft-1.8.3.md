# PLAN-draft-1.8.3

Agent: codex
Result: done
Journey status: no product journey executed; draft serves captions J2/J4/J7, podcast J3, storyboard/script J6 and musical takes J1. No feature implementation or new journey pass claimed.

Created planning/roadmap/drafts/1.8.3/00-overview.md, 37 numbered task files (33 implementation/support + REVIEW/QA/prep/release), source-acceptance.txt and source-hashes.json. Overview lists every file and all 16 scoped feature IDs. Five original held tasks remain verbatim in primary tasks and source ledger; current stricter licensing/protected rules and milestone routing are explicit.

Codex decision: propose three user-visible slices rather than one oversized release. Lane A activation must refine exact ownership/prerequisite evidence, apportion support tasks and add dependency refresh/gates to each shipped slice, reconcile version/map renumbering together, and translate six-digit draft numbering into the active PLAN range. No queue/map edits or feature activation performed. Historical task note saying commit on develop conflicts with current explicit Lane B assignment; retained lane-b per user/current rules.

Readiness check: reuse existing timed text/SRT, player VTT helpers, imported/installed font loader, Transcriber hook and shared document link types. The latter explicitly are not wired to the app, and CHECKLIST calls transcription hook-only; no completion inferred. I04 integrates existing shared colour after E03/E06; T03 owns cross-studio journeys/restore/rollback/soaks. Replacement/adoption requires explicit applicable owner gate; no new engine or migration authorized. New constraints/extension points are recorded in draft overview for Lane A carry-forward because architecture files are outside ownership.

Licence-sensitive engines, models/weights, fonts, provider TTS/translation and demo/template media are flagged. No new licence/availability claim or selection made, no downloads/purchases. Deferral keeps interface and requires DEFERRED-FEATURES reason/unblock/owner decision at implementation, no silent omission. Protected unsupported media paths fail closed. Debt/flags check targets only relevant current register entries with measured justification; recovery fallbacks remain.

Validation (actual output):
```text
PASS: 37/37 draft task headers, checkpoints and commit rules
PASS: 37/37 dependency nodes resolve; dependency graph acyclic
PASS: 35/35 preserved source SHA-256 hashes match
PASS: 5/5 original held task bodies preserved verbatim
Planning-only: product tests/typecheck/build/harness not run (Tests: none).
```
No in-app checks/screenshots apply to this planning-only deliverable. Generated future tasks require actual harness/help/tutorial evidence and full release gates.

Entry dirty path: planning/CODEX-TASK.md (pre-existing; untouched and not committed). No prior develop..lane-b commits were listed. Git HEAD: db47e5f 1.6.7 MIDI: FIX-1.6.7-test-gaps six test gaps closed; placeRecovered honours placed marker, sealPlainRollingBackups seals good copies past a corrupt one (Claude). Commits: none; task forbids tracked-file edits and planning output is ignored, consistent with PLAN planning-output exception. No code/contracts changed, so docs:map regeneration not applicable.

Follow-ups: Lane A activation audits latest code/contracts and benchmarking evidence; finalizes per-task file allowlists and specific added fixture test commands; refines slice size and prerequisite availability; carries new constraints to readiness document. No owner approval is requested for this completed draft.
