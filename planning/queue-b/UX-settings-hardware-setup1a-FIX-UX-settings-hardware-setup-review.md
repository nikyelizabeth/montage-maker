# Task

Status: ready
Model: opus
Agents: claude-opus
Id: FIX-UX-settings-hardware-setup-review
Release: 1.6.11
Lane: B
Size: small
Depends: UIREVIEW-UX-settings-hardware-setup
Owns: src/renderer (Settings dialog, hardware setup wizard and AudioDeviceSetup components only), src/shared/settingsSections.ts, test/settingsSections.test.ts, planning/app/checks/ux-settings-hardware-setup.mjs, planning/reports/UX-settings-hardware-setup*.md
Must-not-touch: native/, security/encryption code, planning/reports/fidelity/SIGNOFF.md, any baseline

# Goal
Fix the differences from planning/reports/UIREVIEW-UX-settings-hardware-setup.md. Read it first; board: planning/designs/concept/SettingsV1.png.

## Checkpoints
1. (medium) Wizard rail, content and buttons must agree: the active rail step follows the visible section (Audio, MIDI, Cameras, Done), completed steps show a check, the primary button names the NEXT step ("Next: cameras" from MIDI), and a Back button exists. Done when: harness check asserts, on Cameras, that step 3 is active and the button reads the following step; Back returns to the previous step.
2. (medium) Remove the stale "Looking for audio devices..." line once devices are listed (show it only while enumeration is actually running; show an honest "No devices found" otherwise). Done when: a test or harness check covers loaded and empty states.
3. (low) Collapse the latency/dropout statistics block behind an Advanced disclosure (closed by default) so MIDI controllers (wizard step 2) are visible without scrolling at 1440x900; when the MIDI step is active, scroll the MIDI section into view. Nothing removed. Done when: harness shot shows MIDI inputs visible at 1440x900 and at 1366x768 (take both).
4. (low) Cameras: add a labelled empty state in the preview area ("Press Preview to start the camera").
5. (low) Reset section: add it if it can be done safely (resets only the visible section's settings with confirmation, undo-free but confirmed); otherwise record the decision in the report.
6. Re-shoot, then Read board and app shots and list remaining differences in the report. Run typecheck and the touched tests. Commit on lane-b with `(Claude)`.

Manager decisions: accent colour (pink vs purple) stays theme-driven; DMX step stays hidden; MIDI learn UI polish goes to queue-hold, not this task.

Require a new review `UX-settings-hardware-setup1b-UIREVIEW-UX-settings-hardware-setup.md` after this fix (Opus, template planning/templates/UIREVIEW-TEMPLATE.md).
