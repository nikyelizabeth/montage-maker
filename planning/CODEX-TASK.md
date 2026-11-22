## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-retime-map)
Done: checkpoints 1-3 (model, ops, migrate/requires, tests, typecheck)
Next action: none; TL-retime-ui / TL-retime-render are separate tasks
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: TL-retime-map
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: TL-adv-contract
Owns: src/shared/montage/speed.ts; src/shared/montage/edit.ts (speed-map ops only); src/shared/oplayer/ defs for remap curve; src/shared/montage/migrate.ts additive requires-features; test/speed*.test.ts / new pure speed-map tests; docs/spec only if contract fields documented
Must-not-touch: TimelineView.tsx (UI is TL-retime-ui); multicam/compound; optical-flow SDK; docs/automation/exposed-commands.json; stable checkout/data; runner scripts; lane B help files
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/speed.test.ts (and new map tests); full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **SF-1 speed-curve mapping** (pure model): non-destructive variable speed/time remapping on clips, monotonic segments, holds/reverse boundaries, additive project fields + `requires-features`. Reuse SF-2 graph model if present, else a simple curve. Constant `Remap.speed` remains valid; ramps extend it â€” never fork.

# Acceptance
- Pure tests: map time â†” source for multi-key curves; save/reopen/undo fixtures; old projects unchanged defaults.
- Protected: no plaintext; decoy denied for any new ops.
- Optical flow not required; frame-blend policy recorded (on/off or deferred).

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for map closed.

# Checkpoints
1. Audit TL-adv-contract + K4 Remap; design additive curve fields. Done when patch plan written.
2. Implement map ops + migrate/requires-features. Done when pure tests pass with quoted output.
3. Typecheck + targeted tests; commit.

# Manager rules (1.8.0 Advanced timeline part 1)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- No network calls, no new paid/GPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.0.

# Manager decisions
- Merge old 4817 acceptance into this Id; do not keep a parallel 48xx task.
- Optical flow deferred (90-DEFERRED).
