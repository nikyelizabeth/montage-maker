## STATE (updated 2026-11-22 by Claude)
Last commit: (this commit) IN-sync: pure sync core + tests
Done: checkpoint 1 (audit), core of 2 (src/shared/ingest/sync.ts, 6 tests pass), typecheck green
Next action: task closed as partial; worker/IPC/panel continue in queue/IN-sync-b-worker-and-panel.md
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: IN-sync
Release: 1.8.2
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: IN-offload
Owns: src/shared/ingest/sync.ts (new); src/main/ingest/ sync/match workers; renderer sync inspector/panel (new â€” named in IX-contract; not Music TimecodeSyncSetup rewrite); commands for clip sync only; test/ingest-sync*.test.ts; planning/reports/IN-sync.md; planning/app/checks/ optional harness; planning/app/shots/in-sync-*
Must-not-touch: Music LTC/MTC machine-link product rewrite; CF-conform apply UI; AAF; docs/help (lane B); docs/automation/exposed-commands.json; stable data; runner; paid/optical-flow SDKs
Tests: npm run typecheck; targeted ingest-sync tests (TC + waveform/BWF fixtures); full suite before final if last A feature of stage
Patent: none

# Goal
Ship **clip ingest sync**: source timecode alignment + waveform / external-recorder matching (BWF/iXML where present). Fold old 4897+4898. Reuse timebase helpers; do **not** replace Music `timecodeSync.*` machine link. Synthetic fixtures default; OWNER-PRESENT hardware only if explicitly scheduled.

# Acceptance
- Fixtures: matching TC, offset TC, missing TC, duplicate reels, BWF match/mismatch, ambiguous correlator â†’ refuse or report; never pick first same-name blindly.
- Protected media: analysis artefacts encrypted; no plaintext shared cache.
- RT audio thread never waits on sync jobs.

# Done when
Targeted tests quote real output; typecheck green; ledger gap for ingest sync closed.

# Checkpoints
1. Audit IX-contract + Music timecodeSync boundary + multicam sync notes. Done when Owns confirmed disjoint.
2. Implement TC + recorder/waveform match + report. Done when fixtures pass.
3. Typecheck + targeted tests; commit.

# Manager rules (1.8.2 Pro ingest / interchange / conform)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs; AAF only where licence allows.
- Offload/eject never deletes source media.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.2.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge 4897+4898 into this Id.
- No optical-flow / paid SDKs; in-tree correlation only.
