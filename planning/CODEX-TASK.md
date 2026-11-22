## STATE (updated 2026-11-22 by claude-opus)
Last commit: 048249d22 QA-1.7.4: gate run; fix 2 raw-colour fallbacks, regenerate MAP; qa:ui 1 env-blocked row (Bitdefender toast), follow-up 1600z2b (Claude)
Done: 1, 2, 3, 4, 5 (all in bc2dae3f7, already on HEAD; re-verified surroundPannerKeys 3/3 pass)
Next action: none; task closed (re-promotion of finished work).
Failing: none
Files in progress (uncommitted): none

Status: done
# Task
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-R12b-surround-panner
Release: 1.6.12
Lane: A
Size: small
Depends: UIREVIEW-R12b-surround-panner
Owns: src/renderer/src/components/music/SurroundPanner.tsx, src/renderer/src/store/musicShortcuts.ts (only if the dispatcher fix belongs there), the shortcut dispatcher file that runs music-scope shortcuts (only the focused-slider skip), test/surround*.test.ts(x), planning/app/checks/r12b-surround-pan.mjs, planning/app/shots/r12b-surround-*, docs/help pages for the surround panner, planning/reports/FIX-UIREVIEW-R12b-surround-panner.md
Must-not-touch: native/, audio graph/protocol, other Inspector sections
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/surround*.test.ts; harness planning/app/checks/r12b-surround-pan.mjs after npm run build (via planning/hw.ps1 check)

# Goal
Fix the high and medium findings of planning/reports/UIREVIEW-R12b-surround-panner.md (read its Findings table and probe results). The probe check planning/app/checks/uireview-r12b-surround-panner.mjs shows each defect; reuse its probes in r12b-surround-pan.mjs.

## Checkpoints
1. Finding 1 (high): arrow / Home keys on the focused pad must not run the music locate shortcuts. Done when the harness shows the transport ruler's aria-valuenow unchanged after Left, Left, Right, Home on the pad, and the pad still moves. Prefer a general rule (the dispatcher ignores keys whose target is a focused `role="slider"` that handled them / `stopPropagation` in the pad); record which one you chose and whether Strip/EqCurve sliders had the same problem.
2. Finding 2: Up/Down do nothing to elevation on a layout without heights (LCR/5.1/7.1); on 7.1.4 they still work. Done when a unit or harness check shows elevation stays 0 on 5.1 after ArrowUp.
3. Finding 3: a locked track's panner is visibly disabled (aria-disabled on the pad, dimmed, sliders disabled, "Track is locked" tooltip); no draft and no alert on input. Done when the harness shows no alert and the readout unchanged on a locked track.
4. Findings 4+5: the pad scales to the space it has (max 168 px, min about 120 px, keeps its viewBox), so the whole pad shows in the 1366x768 lower panel; the readout wraps, with no horizontal overflow at 200 %. Done with shots at 1366x768 100 % and 200 % (Mirage, Light, HC) read and listed in a UI self-review table.
5. Full `npm test` once, then the report, the log line, and Status done.

## Manager decisions
- Generic names only; tokens and shared components only (the raw-controls allowlist must not grow).
- Low findings 6-9 are in queue-hold/3713c1e2-POLISH-R12b-surround-panner.md; take them only if trivially in the same lines.
