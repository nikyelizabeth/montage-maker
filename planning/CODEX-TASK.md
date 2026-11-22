# Task

Status: done
Id: MC-model
Release: 1.8.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: TL-compound
Owns: src/shared/montage/model.ts additive multicam types; src/shared/montage/migrate.ts requires-features; src/shared/oplayer/ multicam model ops (new file under oplayer ok); test/ multicam model fixtures; docs/spec only if fields documented; planning/reports/MC-model.md
Must-not-touch: TimelineView multicam monitor UI (MC-switch-export); Music Video cmWave2Takes rewrite; docs/help; docs/automation/exposed-commands.json; stable data; runner
Tests: npm run typecheck; pure serialize/undo/migrate fixtures (1/2/9/32 angles); full suite before stage end if last model commit
Patent: none

# Goal
Add **multicam group/angle references**, reference-audio choice, source offsets, switch-event placeholders and stable ids inside the current sequence model. No fixed angle count; measured resource admission; retain original sources/metadata. Additive fields + `requires-features` only.

# Acceptance
- Fixtures 1/2/9/32 angles serialize/undo losslessly; unknown fields / newer-format / atomic migration tests pass.
- Absent angle / offline source gets explicit state â€” never silently substitutes another source.
- MV CM-3 takes remain a separate studio assist (document coexistence; do not delete).

# Done when
Pure tests quote real output; typecheck green; model ledger gap closed.

# Checkpoints
1. Audit TL-p2-contract + sequence model + CM-3 boundary. Done when additive schema plan written.
2. Implement types/ops/migrate. Done when fixture tests pass.
3. Typecheck + targeted tests; commit.

# Manager rules (1.8.1 Advanced timeline part 2 + multicam)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic); no OBS/libobs.
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.1.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge old 4854 into this Id.
- Machine LTC/MTC (`timecodeSyncSettings`) is not clip-angle sync â€” do not reuse as multicam model.
