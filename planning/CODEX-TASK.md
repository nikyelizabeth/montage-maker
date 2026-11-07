## STATE (updated 2026-11-07 by Claude)
Last commit: (this commit) cp1+cp2 keyboard walk and axe test
Done: cp1 (test/a11yKeyboard.test.tsx, 6 pass), cp2 (axe 0 serious/critical on Home, NamePrompt, Unlock PIN+password, ProfileDialog, Dialog; fixed Password aria-label, role=alert on lock-error)
Next action: cp3 harness screenshots (hw.ps1) + Accessibility help page, then cp4 full npm test/build and report.
Failing: none
Files in progress (uncommitted): none

Status: ready
Model: sonnet
Id: UX-accessibility-errors-empty-states-b
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-accessibility-errors-empty-states
Owns: src/renderer (shared components, theme tokens), test/, docs/help, docs/DEPENDENCIES.md, package.json, package-lock.json
Must-not-touch: native/, export pipeline

# Goal
Finish the remainder of UX-accessibility-errors-empty-states (cp1, cp2, cp3 screenshots, cp5 screenshots). cp3 palette, cp4 and cp5 code are done and committed.

# Checkpoints
1. Keyboard-walk test over Home, login, onboarding and dialogs (Tab/Shift-Tab, visible focus ring, Esc closes, focus returns to trigger). Done when: a test file passes and its output is quoted in the report.
2. axe-core (MIT; `npm install axe-core`, record licence in docs/DEPENDENCIES.md, `npm audit --omit=dev`). Run on harness pages; fix serious/critical issues (aria labels on icon-only buttons, slider value + unit, live region for job progress). Done when: 0 serious/critical.
3. Harness screenshots of Preferences > Accessibility at UI scale 80%, 150%, 200% (taskbar-safe, via planning/hw.ps1) and of the empty states (Home Recent, Library, Jobs). Copy to docs/help with `npm run help:shot`; add the Accessibility help page (reduce motion, UI scale, colour-blind track colours).
4. Final: full `npm test` and `npm run build` once; report planning/reports/UX-accessibility-errors-empty-states-b.md; list remaining raw error strings.

# Manager decisions
- Colour-blind palette is Okabe-Ito plus white, stored as appearance.colorBlindTracks; verified by a protan/deutan simulation test (min distance > 0.1).
- Unknown errors show their raw text inside ErrorNotice; HomePage password errors stay as written.
- Beyond the palette setting, screenshots are the only part that needs the harness.
