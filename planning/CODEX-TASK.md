## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (MC-sync)
Done: 1, 2, 3
Next action: none; task complete (worker wiring belongs to MC-switch-export).
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: MC-sync
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: MC-model
Owns: src/shared/ montage/oplayer multicam sync analysis (timecode + audio correlation) pure helpers; profile-scoped analysis cache paths under existing protected media rules; test/ sync fixtures; planning/reports/MC-sync.md
Must-not-touch: multicam monitor UI (MC-switch-export); TimelineView exclusive chrome; docs/help; docs/automation/exposed-commands.json; stable data; runner; GPL sync libraries
Tests: npm run typecheck; pure timecode-offset + audio-correlation fixtures; no live Scarlett unless OWNER-PRESENT; full suite before stage end
Patent: none

# Goal
Ship **multicam sync**: timecode-based offsets and licence-clean audio correlation to align angles; store offsets on the MC model; explicit fail/partial states. Fold old 4855 + 4856. Prefer in-tree / MIT-BSD implementations; inventory any new dep before add.

# Acceptance
- Synthetic fixtures: known offsets recovered within recorded tolerance; missing TC / silent audio â†’ explicit partial, not silent wrong lock.
- Analysis results profile-scoped and encrypted when derived from protected media.
- RT audio thread never runs correlation; off RT / job path only.
- OWNER-PRESENT hardware optional follow-up â€” not required to close this task if synthetics pass.

# Done when
Quoted pure tests; typecheck green; sync ledger gaps closed.

# Checkpoints
1. Audit MC-model fields + licence options for correlation. Done when algorithm + dep decision recorded (or in-tree only).
2. Implement TC + audio sync helpers + tests. Done when fixtures pass.
3. Typecheck + targeted tests; commit.

# Manager rules (1.8.1 Advanced timeline part 2 + multicam)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.1.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge 4855+4856 into this Id.
- Do not treat ST6c machine timecode sync settings as angle sync.
