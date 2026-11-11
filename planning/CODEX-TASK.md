## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) UIREVIEW-DAW-ASIO2c-settings-audio: FAIL (3 medium), fix task queue/3513ba1a (Claude)
Done: 1, 2, 3
Next action: none (task done); runner promotes planning/queue/3513ba1a-FIX-DAW-ASIO2c-settings-audio-review.md
Failing: none (review only, no commands needed)
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: UIREVIEW-DAW-ASIO2c-settings-audio
Release: 1.6.11
Lane: A
Size: small
Depends: DAW-ASIO2c-roundtrip-action-and-channel-choice
Owns: planning/reports/UIREVIEW-DAW-ASIO2c-settings-audio.md, planning/reports/fidelity (review images only), planning/queue (one fix task file only)
Must-not-touch: src/, native/, test/, scripts/, planning/reports/fidelity/SIGNOFF.md (manager only), any baseline

# Goal
UI reviewer (owner 2026-11-08 17:30 PT). You did NOT build this screen; review it strictly and independently. Screen: Settings â€º Audio (Audio device setup dialog) after DAW-ASIO2c: the "Round-trip latency" row (Measured / Reported / not measured), the secondary "Measure round tripâ€¦" button with its ? tip, the no-loopback warning notice, and the ASIO "Output channels" stereo-pair Select (shared Select; one pair on the Scarlett Solo, so disabled).
Targets: there is no dedicated board for this dialog; judge against docs/spec/ux-guidelines.md, the shared component library (docs/design-system/) and the previous review planning/reports/UIREVIEW-DAW-ASIO2b-settings-audio.md (its fixed rows must not regress).
Evidence: planning/app/shots/asio2c-roundtrip-<mirage|studio|hardware|light|gray|pink|hc>-1366x768.png, asio2b-wasapi-*-1366x768.png, asio2b-asio-*-1366x768.png and asio2b-asio-rows-*-1366x768.png, and the report planning/reports/DAW-ASIO2c-roundtrip-action-and-channel-choice.md. If a needed shot is missing (for example 1440x900), take it with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/asio2b-audio-settings.mjs 1440x900`.

UX check (owner philosophy 2026-11-08, planning/roadmap/ADDENDUM-UX-DESIGN-PHILOSOPHY-2026-11-08.md): beyond the guidelines, also judge and report in a second table: duplicate controls; look-alike buttons with different behaviour; control in the wrong priority tier (Measure is meant to be secondary-tier); unclear labels/tooltips; next step not obvious (does the user understand they need a cable?); clutter vs wasted space; 1366x768 usability; keyboard/focus; every theme readable.

## Checkpoints
1. Read EVERY listed app shot yourself (Read the images; do not rely on the builder's report). Check the standing owner rules in planning/CURRENT-RULES.md that apply (help text behind ? buttons, shared components/tokens, warning vs error tone, all-themes gate, honest UI: no control that does nothing).
2. Write planning/reports/UIREVIEW-DAW-ASIO2c-settings-audio.md: verdict PASS or FAIL, then a table: element | expected | app | difference | severity (high = clearly visible / wrong layout or missing element; medium = noticeable styling; low = pixel-level).
3. Review-loop cap (manager 2026-11-10 04:20): at most ONE fix round. If any high or medium difference: write ONE fix task `planning/queue/3513ba1a-FIX-DAW-ASIO2c-settings-audio-review.md` (Status: ready, Model: opus, Agents: claude-opus, Lane: A, Owns: src/renderer/src/components/music/AudioDeviceSetup.tsx, styles.css (audio block only), planning/app/checks/asio2b-audio-settings.mjs, docs/help/music/devices.md (+ images), planning/reports; Depends: UIREVIEW-DAW-ASIO2c-settings-audio) listing every difference, the done-when (re-shoot + Read the images + compare). Further polish goes to queue-hold. Then set Status: done.
4. If PASS: set Status: done. The manager writes the SIGNOFF line.
Never change product code in this task. Commit the report (git add -f).
