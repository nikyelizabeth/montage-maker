Status: queued
Model: haiku
Agents: claude
Id: HELP-round-trip-input-picker
Release: 1.6.11
Lane: A
Size: small
Depends: HW-SCARLETT-2f-xrun-counter-input-picker-soak
Owns: docs/help/music/devices.md, docs/help/music/images/round-trip-confirm.png, planning/app/checks/help-round-trip-input.mjs, planning/app/shots/help-round-trip-input*.png, planning/reports/HELP-round-trip-input-picker.md
Must-not-touch: src/**, native/**, drivers, Focusrite Control

# Goal
HW-SCARLETT-2f cp2 (143cd6d8f) added a **Record input** select (Input 1..8, remembered per input device) to the Measure round trip confirm in Audio device setup. docs/help/music/devices.md "Round-trip latency" still says "connect output 1 to input 1" and the confirm screenshot predates the picker. Bring help in line with the real UI.

# Checkpoints
1. Text: devices.md steps 2-3 say the cable goes from the output to the input chosen in **Record input** (default Input 1, remembered per input device), and quote the confirm text exactly as the app shows it (read AudioDeviceSetup.tsx around the `Record input` field). Done when the help text matches the component strings (grep both).
2. Screenshot: a harness check (stub/no real device; isolated MM_DATA) opens Audio device setup > Measure round trip… and shoots the confirm with the Record input select in Mirage at 1440x900; copy it over docs/help/music/images/round-trip-confirm.png with `npm run help:shot -- <shot> <dest>`. Done when the image shows the Record input select and the alt text names it.
3. Commit (typecheck only; docs-only diff), report, CODEX-LOG line.

# Manager decisions
- Picker list stays fixed 1..8 (device state has no input channel count; service refuses a channel the device lacks) — document that, don't change code.
- No real device needed; never play the click on real hardware for the shot.
