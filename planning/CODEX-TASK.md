## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (TL-freeze-reverse-b boomerang export + harness)
Done: CP1 harness 9 PASS, CP2 export chain == remapTime (real FFmpeg test), CP3 MAP regenerated
Next action: none (task done; full npm test + build left for the stage's last A task)
Failing: none
Files in progress (uncommitted): none after commit

# Task

Status: done
Id: TL-freeze-reverse-b
Release: 1.8.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: TL-freeze-reverse
Owns: planning/app/checks/tl-boomerang-ui.mjs; harness shots tl-boomerang-*; ClipInspector boomerang row polish; test/boomerang*.test.ts; docs/MAP.md regeneration
Must-not-touch: constant freeze/reverse; docs/automation/exposed-commands.json; stable data; runner; lane B help bodies
Tests: npm run typecheck; test/boomerang.test.ts; one harness check via hw.ps1; full npm test + build if last A of stage
Patent: none

# Goal
Finish TL-freeze-reverse: prove boomerang in the real app (preview and export agree, save/reopen/undo) and polish the inspector row.

# Checkpoints
1. Harness check: add boomerang to a video clip, shots tl-boomerang-on / tl-boomerang-reopened; undo restores plain play. Done when PASS quoted and shots Read.
2. Preview vs export frame compare for a boomerang clip (same remapTime). Done when the compare is quoted.
3. Regenerate docs/MAP.md (npm run map if present); full npm test + build if last A of stage.

# Manager decisions
- Boomerang is NOT materialized: it is a recipe (`boomerang` = source seconds per leg) evaluated by remapTime in preview and export, so no derived media exists and protected projects write nothing new. Original media and in point untouched; clearing restores plain play.
- Audio policy: silent. Seam: whole-frame ping-pong (period 2N-2), turn-around frames shown once.
- Help body handoff goes to TL-help-tutorials.
