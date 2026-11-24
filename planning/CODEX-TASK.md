## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (cp3 + report)
Done: cp1, cp2, cp3 (sfxSpotting no longer imports montage/credits). Task finished; report planning/reports/FIX-health-complexity-project-notes.md
Next action: none (task done)
Failing: none (health:check OK, typecheck ok, npm test 7732 / 0 fail)
Files in progress (uncommitted): none

# Task

Status: done
Kind: fix
Id: FIX-health-complexity-project-notes
Release: project-notes
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: QA-project-notes
Owns: src/renderer/src/components/documents/**; src/shared/library.ts; src/renderer/src/App.tsx; src/shared/audioPlayback.ts; src/renderer/src/components/music/PianoRoll.tsx; src/renderer/src/components/music/Arrangement.tsx; src/shared/music/model.ts; scripts/health/baseline.json only via reviewed --update
Must-not-touch: stable checkout/data; weakening security/encryption/protected-media/parity tests; behaviour changes

Tests: npm run typecheck; npm run health:check; touched test files

# Goal
Make `npm run health:check` pass again without behaviour change (see planning/reports/QA-project-notes.md table).

# Checkpoints
1. DocumentsWorkspace complexity 45 -> under 40: extract the header bar-end controls and the tab row into small components. Done when: health:check no longer lists DocumentsWorkspace; documentsWritingMode 4/4.
2. Split helpers out of library.applyOp, App, sectionToGraph, PianoRoll, Arrangement, runTransportOps back to baseline. Done when: health:check lists none of them; their tests pass.
3. Dependency cycle: identify the new edge in `src/shared` and break it. Done when: health:check reports no NEW cycle.

# Manager decisions
Do not run `health:check --update` to hide regressions; refresh the baseline only after a real fix and for functions that legitimately cannot shrink (written reason).
