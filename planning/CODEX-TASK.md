# Task

## STATE (updated 2026-11-09 by claude-opus)
Last commit: UIREVIEW-DAW-D16b report + fix task (this commit)
Done: 1, 2, 3
Next action: none (task done; runner promotes 3452b1a-FIX-UX-DAW-D16b-review.md)
Failing: none
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-D16b
Release: 1.6.9
Lane: A
Size: small
Depends: DAW-D16b
Owns: planning/reports/UIREVIEW-DAW-D16b.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this; review it strictly and independently. Screen: Music Studio piano roll, More section: the new "Bounce mode" list (Offline / Real-time), the forced-real-time hint, and "Recording in real timeâ€¦" + Cancel next to Freeze track / Bounce to audio.
Targets: no mockup board exists for these controls; judge against docs/spec/ux-guidelines.md, the surrounding piano-roll toolbar and the shared components (docs/design-system/).
Evidence: planning/app/shots/rt-bounce-recording-1280x800.png, rt-bounce-done-1280x800.png, docs/help/music/images/instrument-bounce-realtime.png, planning/reports/DAW-D16b.md. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/rt-bounce.mjs` (npm run build first) if a state is missing (mirage/light/hc; 1366x768).

UX check (planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): tier of the Bounce mode list (is a rarely used option too prominent?), label length ("Real-time (for plugins/hardware that cannot render offline)" in a narrow pane), Freeze/Bounce/Cancel not being registry commands (no Ctrl K / menu access; pre-existing for Freeze/Bounce), keyboard/focus order, 1366x768 fit, honest UI (no control that does nothing).

## Checkpoints
1. Read every shot yourself and the standing owner rules in planning/CURRENT-RULES.md. Done when: the report lists each image read.
2. Write planning/reports/UIREVIEW-DAW-D16b.md: verdict PASS or FAIL, a table element | expected | app | difference | severity, and a second usability table. Done when: the file exists with both tables.
3. If any high or medium finding: write ONE fix task `planning/queue/3452b1a-FIX-UX-DAW-D16b-review.md` (Status: queued, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer (bounce controls), src/shared/commands.ts, docs/help, test/; Depends: UIREVIEW-DAW-D16b) listing every finding with done-when (re-shoot + Read + compare), and a line that a new review `3452b1b-UIREVIEW-...` must follow it. Then Status: done. If PASS: Status: done; the manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).

## Manager decisions (from the builder, DAW-D16b)
- Offline stays the default; Real-time is forced (list disabled, short hint naming the processor) only when an active insert is real-time-only or a hardware insert.
- Looping on refuses a real-time bounce with a message (user state is never changed silently).
- Cancel sits next to the status text only while a real-time bounce runs; progress lives in Jobs.
