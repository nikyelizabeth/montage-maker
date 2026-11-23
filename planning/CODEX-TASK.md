## STATE (updated 2026-11-23 by claude)
Last commit: see git log (NOTES-contract)
Done: 1-5 (types, requires-feature, legacy note preserved, MAP, report)
Next action: none; task done.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: sonnet
Agents: claude,cursor
Id: NOTES-contract
Release: project-notes
Lane: A
Size: medium
Depends: R-release-mixer-v3
Owns: src/shared/music/model.ts (additive optional notes fields only), src/shared/ (project feature flags / requires-features for notes only), test/ (notes contract tests only), docs/MAP.md (if contract paths change), planning/reports/NOTES-contract.md
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json; inventing ship versions; weakening security/encryption/protected-media/parity tests; controller/OSC/Mackie (not Phase 1); talkback/HW without OWNER-PRESENT; planning/queue/ and queue-b/ existing files (new hold files OK); destructive migration of MusicTrack.note; src/renderer UI; docs/automation/exposed-commands.json; network/AI

# Goal
Additive optional project-notes fields + requires-features. Legacy track `note?: string` preserved. No destructive migration.

## Checkpoints
1. Additive optional fields for track notes v2 / timeline notes / lyrics meta per planning/designs/concept/ProjectNotes-NOTES.md (data model sketch). Done when: TypeScript types + round-trip tests; old projects load unchanged.
2. requires-features (or equivalent) so older builds refuse unknown writes cleanly. Done when: tests cover flag present/absent.
3. Legacy `MusicTrack.note` still reads/writes; display-migrate path documented for UI slices (no delete). Done when: tests assert legacy field preserved.
4. MAP updated if public contracts change. typecheck + targeted tests green.
5. Report planning/reports/NOTES-contract.md.

# Safety
Notes never in logs/errors/automation descriptors; no network/AI.

# Manager decisions
- Owner approved concept 2026-11-22. Order: after Mixer V3 release (Depends R-release-mixer-v3).
- Lane B pure-TS contract. No UIREVIEW.

# Done when
Checkpoints green; Status done.
