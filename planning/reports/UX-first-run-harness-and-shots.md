# UX-first-run-harness-and-shots
Agent: Claude
Result: done

- cp1: `planning/app/checks/ux-first-run-setup-paths.mjs` (via planning/hw.ps1 check), isolated MONTAGE_USER_DATA under %TEMP%.
  - `skip`: log Next, Skip setup, home; homeBox true.
  - `full` (new mode): Next x6, reached Summary, Finish later, home; homeBox true. Deviation: it stops at "Finish later", not Apply, because Apply writes the default export folder (Videos\Montage Maker Dev) outside isolated data.
- cp2: shots of Setup Interface step and Help > Replay intro (What's new dialog; fixed the check to use the Help menu with pointer events) copied with `npm run help:shot` to docs/help/settings/images/first-run-setup-interface.png and first-run-replay-intro.png; page links both, "No screenshots yet" removed.
- No code or tests changed; no full npm test run (docs + harness script only).
