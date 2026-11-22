## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (FIX-QA-1.7.1-health)
Done: 1, 2, 3
Next action: none; task complete
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-QA-1.7.1-health
Release: 1.7.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: QA-1.7.1
Owns: src/renderer/src/App.tsx; src/renderer/src/components/MediaPlayer.tsx; src/renderer/src/components/live/LiveWorkspace.tsx; new pure helper files beside them; docs/MAP.md; planning/reports/FIX-QA-1.7.1-health.md
Must-not-touch: stable checkout/data; scripts/health baseline (never `--update` to make it pass); publishing; QUIET; OWNER-PRESENT
Tests: npm run typecheck; npm run health:check; tests covering the touched components (live-*, player, app shell); full npm test before the last commit; npm run docs:map:check
Patent: none

# Goal
`npm run health:check` failed in QA-1.7.1 with 3 new serious regressions (verbatim):
- FAIL Complexity grew in already-high function: src/renderer/src/components/MediaPlayer.tsx::MediaPlayer#1 59 -> 63 (from IMG-core-c "Edit in Image Studio")
- FAIL NEW high-complexity function: src/renderer/src/App.tsx::appShellPages#1 = 40 (threshold 40)
- FAIL NEW high-complexity function: src/renderer/src/components/live/LiveWorkspace.tsx::LiveWorkspace#1 = 40 (threshold 40) (from the 1.7.1 chat/alerts + schedule panels)

Lower each below its baseline by extracting pure helpers / nested slices (same technique as ARCH-complexity-paydown-1.6.9). No behaviour change, no feature removal.

# Checkpoints
1. MediaPlayer#1 back to <= 59; done when health:check no longer lists it.
2. appShellPages#1 and LiveWorkspace#1 < 40; done when health:check lists neither.
3. `npm run health:check` passes; regenerate MAP; full npm test green before the last commit.

# Manager decisions
- Do not refresh the health baseline: the QA gate requires no NEW serious regression.
