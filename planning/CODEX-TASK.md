# Task

Status: done
Model: opus
Id: UIREVIEW-CE-waveform-meters
Release: 1.6.17
Lane: A
Size: small
Depends: FIX-CE-waveform-meters-review
Owns: planning/reports/UIREVIEW-CE-waveform-meters-fix.md, planning/app/shots/uireview-ce-waveform-meters-*
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline
Patent: none known
Tests: harness review only (desktop mode); Read shots yourself

# Goal
Independent UI review (template planning/templates/UIREVIEW-TEMPLATE.md) of the FIX-CE-waveform-meters-review round. You did NOT build this screen. No concept board (display-only chrome). Evidence: builder report `planning/reports/FIX-CE-waveform-meters-review.md`, prior review `planning/reports/UIREVIEW-CE-waveform-meters.md`, and shots `planning/app/shots/ce-waveform-meters-{mirage,light,hc,150,zoomed}-1366x768.png` (re-shoot via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ce-waveform-meters.mjs 1366x768` if needed).

Verify every prior finding is fixed:
1. Music/panel header meters visible during playback (Mirage shot + meter probe).
2. 150% shot uses real root zoom (controls larger than 100%).
3. Zoomed shot after W+ shows taller waveform ink than W1.
4. Waveform height group aria-label + button titles.
5. Light past-end waveform readable.

UX check: second table for discoverability of Wâˆ’/W1/W+, duplicate controls, 1366 usability, keyboard/Ctrl K access already claimed by builder.

## Checkpoints
1. Read EVERY app shot yourself (Read the images). Write `planning/reports/UIREVIEW-CE-waveform-meters-fix.md`: verdict PASS or FAIL + difference table + usability table.
2. Review-loop cap: this is the last round. High/medium leftovers â†’ queue-hold (visual polish), not another fix. If PASS: Status done; manager SIGNOFF.

## Manager decisions (builder)
- One fix round only (0400b042a); further differences go to queue-hold.
- Meter probe canvas is harness-only (off-screen); visible meters stay in lane headers.
- Past-end wash drawn under waveform ink; Light uses text-coloured ink.


## Moved from lane B (2026-11-19T14:31:15)
Reason: no lane B agent available until ?. Lane B may already have commits for this task on branch lane-b: check `git log develop..lane-b` first and continue from them (do not redo verified work). Commit on develop as usual.

