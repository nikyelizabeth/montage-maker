# Task

Status: queued
Model: opus
Agents: claude-opus
Id: FIX-DAW-G2-polish
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-DAW-G2-fix
Owns: src/renderer/src/components/music/Mixer.tsx (strip name only), src/renderer/src/components/music/InstrumentOutputs.tsx, src/renderer/src/ui/Toggle.tsx (Checkbox locked title/cursor only), src/renderer/src/styles.css + ui.css (strip name / locked cursor rules only), planning/app/checks/ (outputs harness), docs/help/music/multi-output-instruments.md, planning/reports/FIX-DAW-G2-polish.md
Must-not-touch: native/, src/main/, project format, src/shared/commands.ts, any baseline

## Goal
These items remain after the last DAW-G2 review round (planning/reports/UIREVIEW-DAW-G2-fix.md) and are held by the review-loop cap. Screen: Music Studio "Plugins on <track>" dialog Outputs section, and the docked mixer after "Show in mixer".

## Platform fit
Reuses: shared Button, Checkbox, mixer strip. Registers: nothing new. Specialised: none. Tests: outputs harness + existing mixer tests. New shared pattern: no. If you add a link-style Button variant, make it a library change used everywhere, not a one-off.

## Checkpoints
1. (medium, U1) Linked strip names stay distinguishable in the docked mixer at 1366x768. For a strip whose name starts with its source track's name ("Lead Output 2"), show the distinguishing part: for example, a middle ellipsis ("Lead…Out 2"), or "Out 2" as the main name with the source track as a secondary line. Keep the full name in the title. Never rename the track. Done when: the harness ticks Output 2 and Output 3, and the 1366x768 mixer shot (Mirage, Light, HC) shows two different readable strip names; the check asserts that the visible text of the two strips differs.
2. (low, U3) "Show in mixer" reads as an action at rest: use an existing library affordance (icon plus text, or a link variant if added to the library). No raw colours. Done when: the dialog shot in 7 themes shows it is clearly distinct from the hint text.
3. (low, U2) Locked Output 1: add a title "Output 1 always plays on this track" and a not-allowed cursor through the shared Checkbox `locked` state. Done when: the harness asserts the title and the cursor style.
4. (low, U5/U8) Evidence: a harness step that sends real Tab key presses (or documents why it cannot) to show the order Instrument → Outputs → Effects, and one shot of the "<channel> is not on screen" status (mixer closed). Done when: both appear in the report with shot paths.
5. Report with a difference table. Run typecheck, test/instrumentOutputs.test.ts and the mixer tests. Run the full npm test because CSS changes (manager rule 2026-11-10).

## Manager decisions (already made by the reviewer)
- Bus names stay "Output N" until the host reports names (native/protocol task, out of scope).
- Keep "Show in mixer" (never remove); it opens nothing else.
- No further UIREVIEW round (cap reached). The manager signs off from the report.
