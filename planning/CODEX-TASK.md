## STATE (updated 2026-11-10T15:10 by claude-opus)
Last commit: (this commit) 1.6.10 plugins: DAW-E5 cp1 editor window design + registry/layout/placement + broker
Done: cp1 design section 15 + senior-engineer review; shared editorWindows.ts; main pluginEditors.ts broker; test/pluginEditors.test.ts 15/15
Next action: none in this task; remainder is planning/queue/3550a (native editor surface, wiring, IPC, UI, in-app checks) and 3550a1 (UI review)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Model: opus
Agents: claude-opus
Id: DAW-E5

## Goal
Open plugin editors in detachable native windows through the EXISTING docking and window framework (UI13 registry, C10 view-window pattern), not a new window framework.

## Scope
- Plugin editor opens as a registered panel/window kind in the UI13 docking registry; it can be detached, moved, redocked, and restored from the per-profile saved layout.
- The native editor surface is hosted by the plugin-host process (DAW-E1). The renderer never gets a plugin handle or raw window handle; main brokers open/close.
- Editor windows use the narrow view-window IPC allowlist from C10: no new audio invokes beyond transport.
- Closing the editor does not unload the plugin or stop audio. Profile lock or logout closes all editors and keeps audio state consistent.
- Multi-monitor: reuse UI13 disconnected-monitor recovery; an editor on a missing monitor is brought back on screen.

## Acceptance criteria (from the addendum, copied)
- "plugin editors in detachable/native windows"
- Section 0D journey 6: "Detach Mixer, Piano Roll, Timeline, Preview and Library to multiple monitors -> save workspace -> relaunch / disconnect monitor -> ensure window recovery, focus, shortcut dispatch and synchronized state all work." (slice: plugin editor only)
- Section 7: "Test detached windows across monitors, accessibility, hidden/private profiles, decoy/locked states, saved layouts and project portability."

## Tests
- Unit: editor window registry, open/close/restore state, layout save and load with an editor kind, disconnected-monitor placement (pure logic).
- IPC: an editor view cannot invoke anything outside the allowlist (test).
- Run the touched test files plus `npm run typecheck`.

## In-app checks (the two that matter)
1. Open the stub plugin editor, detach it to a second window, close the app, relaunch: editor restored in the saved place.
2. Lock the profile while an editor is open: editor closes, no plugin content visible, no crash. Screenshot both.
Multi-monitor disconnect: user check on real hardware (report as manual).

## Security notes
No protected titles in window titles when locked; editor window cannot reach key material; allowlist enforced in main.

## Depends on
DAW-E3 (3530), DAW-C10 (3385 view-window pattern), UI13 (2160).

## Rules
- Read CLAUDE.md first; docs win on conflicts. Never touch the stable 1.2.0 checkout or real user data.
- Track B: add a short "Readiness check" to the report.
- Commit rule: when the task is done, commit your work on develop with a message in the style of git log ("1.6.10 plugins: DAW-E5 ..."), after the relevant tests pass. Never leave finished work uncommitted.
