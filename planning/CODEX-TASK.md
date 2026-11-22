## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (STAB-music-daw-polish L-a)
Done: checkpoint 1 (checklist in planning/reports/STAB-music-daw-polish.md), 3589i1c N2 (harness-verified on fresh build), L-f; L-a REVERTED (nowrap overlapped Note value in Delay)
Next action: 3589i1c L-a proper fix (wider switch cell), N1/L-b..L-e/L-g, 3554n1b1c mixer items, 3511c1c, 3554eb1c; ALWAYS npm run build before hw.ps1 checks (help-panel bottom already landed, hold file stale).
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Id: STAB-music-daw-polish
Release: 1.7.4
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: none
Owns: Music/DAW UI paths for the **bounded polish subset** named below (exact symbols at activation); planning/reports/STAB-music-daw-polish.md; help shots only if already owned by those surfaces
Must-not-touch: new DAW features; plugin host redesign; docs/automation/exposed-commands.json; stable checkout/data; queues (manager moves hold files); weakening baselines; real-plugin scans without MM_REAL_PLUGIN_TESTS + owner
Tests: npm run typecheck; targeted music/mixer tests; relevant harness checks via hw.ps1
Patent: none

# Goal
Land a **bounded highest-impact Music/DAW polish batch** from `planning/queue-hold/*POLISH*` â€” not the whole hold pile. Target subset (adjust only if already fixed at activation):
- Mixer review / fader alignment leftovers (`3554n1b1c-POLISH-mixer-review`)
- Builtin FX dynamics/time editor polish (`3589i1c`)
- R12b VCA spill @1366 (`3712c1bc`)
- Export Normal+Advanced polish (`3511c1c`)
- Shared curve editor polish (`3554eb1c`)
- In-app help panel bottom leftovers (`3554c1c` / notification-centre help)

**No new Music features.** Remaining POLISH stays in queue-hold (see 90-DEFERRED).

# Acceptance
- Each pulled item either fixed with harness evidence or explicitly left in hold with reason.
- No new commands in exposed-commands.json; decoy unchanged.
- Typecheck + targeted tests/harness pass (quote output).

# Done when
Report lists pulled vs left-in-hold; UIREVIEW-STAB-music-daw unblocked; Status done.

# Checkpoints
1. Confirm which subset items still open; write checklist. Done when in report.
2. Fix open items in Owns. Done when typecheck + tests pass.
3. Harness for touched surfaces; write report.

# Manager rules (1.7.4 Stabilization)
- No new features, no new dependencies, no data-format changes (unless additive fix), no network calls.
- Real hardware checks only when planning/OWNER-PRESENT exists dated today; agents never create OWNER-PRESENT or QUIET.
- Test windows on desktops 2/3/4 only; nothing added to docs/automation/exposed-commands.json; decoy must not reach new channels.
- Do not weaken gates/baselines (health, qa:ui, decoy cap, no-plaintext tests).
- PREP task MUST bump package.json/package-lock.json to 1.7.4.

# Manager decisions
- Cap at the six named hold items; do not expand into the full ~37 POLISH pile in this task.
