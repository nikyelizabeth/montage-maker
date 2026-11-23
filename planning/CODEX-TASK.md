## STATE (updated 2026-11-22 by Claude)
Last commit: see git log (FIX-mixer-tools-float-move-resize)
Done: code, unit tests, full npm test, harness check mixer-tools-float-ui.mjs (4/4 pass), Mirage + Light shots, qaUi/shortcut/automation/uiSecurity 113/113
Next action: none (task done)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-mixer-tools-float-move-resize
Release: 1.8.4b
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Owns: src/renderer/src/components/music/Mixer.tsx (undocked tools float only); src/renderer/src/components/music/mixer.css (.mixer-tools-float); the mixer tools layout store (mixerTools state: add optional position/size); a shared floating-panel helper in components/ui if one exists or is added there; tests + one harness check/shots
Must-not-touch: native/; audio engine; docs/automation/exposed-commands.json; stable data; other floating panels (unless reusing a shared helper)

## Why (owner report 2026-11-22 21:53)
Mixer > More tools > Undock: the floating "More tools" panel cannot be moved or resized. It is `position: fixed` with a fixed top-right spot and fixed size (mixer.css .mixer-tools-float), and the head has no drag handle.

## Fix
1. Move: drag the panel by its header (pointer events; not by the buttons). Keyboard alternative: when the header is focused, arrow keys move it (Shift = bigger steps).
2. Resize: a visible resize grip at the bottom-right (and edges if cheap), with min size so content stays usable and a max of the window.
3. Keep it on screen: clamp position/size to the app window, also after the app window is resized or the display changes.
4. Remember position and size per profile (additive optional fields in the existing mixer tools state); Dock/Close/reopen keep it; a "Reset position" item or double-click on the header returns it to the default spot.
5. Reuse a shared floating/draggable panel helper if the app already has one (search components/ui and other floating panels first); otherwise add a small one in components/ui so other floats can use it later.
6. Tests: drag/resize/clamp/remember logic (pure helpers), keyboard move. Harness: undock, drag, resize, reopen -> same place; shots Mirage + Light at 1366x768.
Shared ui components only; before finishing run test/ui/qaUi.test.ts and the mixer tests; typecheck; full npm test once at the end. On-screen checks in the background or on desktop 2-4 only.
