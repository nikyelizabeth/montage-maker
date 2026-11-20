## STATE (updated 2026-11-20 by Claude)
Last commit: see git log (1.6.17: FIX-QA-1.6.17-journeys done)
Done: cp1 stage 4 22/22, cp2 d18 45/45, cp3 reference production 58/58, cp4 report planning/reports/FIX-QA-1.6.17-journeys.md
Next action: none for this task; runner promotes 0400z2z QA-1.6.17 rerun
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Agents: claude-opus,claude,cursor
Id: FIX-QA-1.6.17-journeys
Release: 1.6.17
Lane: A
Size: large
Depends: QA-1.6.17
Overlap-ok: yes (manager 04:16)
Owns: src/ (only what a verified journey bug needs); planning/app/checks/; scripts/journeys.mjs; planning/reports/FIX-QA-1.6.17-journeys.md; planning/CODEX-TASK.md; planning/CODEX-LOG.md
Must-not-touch: native/; encryption/key vault; runner/release scripts; stable data
Tests: npm run journeys; typecheck; relevant unit tests; full npm test once before the last commit

# Goal
QA-1.6.17 `npm run journeys` gave 27/46 and REGRESSION J1 stage 4 pass -> fail (12/21). Triage every FAIL (see planning/reports/QA-1.6.17.md): decide product bug vs stale harness, fix each. Never weaken a check to pass.

## Checkpoints
1. Stage 4 regression: find the first failing check and the commit that broke it (git log); fix. Done when stage 4 is pass again.
2. d18 music journey: recorded pitches empty, piano-roll edit, MIDI strip edit, project saved, Mix as FLAC/MP3 ("file must end in .flac"), ENOENT in daw-d18-journey.mjs walk (temp dir missing). Done when stages 1-3 and 8 stay pass and these checks pass or are shown stale with evidence.
3. Music Video reference production (export "Add at least one photo, gif or video first", Frame rate select, sync clip). Done when no regression vs previous journeys result; J4 timeline edit passes.
4. Report with before/after counts.

## Manager decisions
Prefix 0400z2a sorts after QA-1.6.17 and before 0400z2z rerun / PREP.
