## STATE (updated 2026-11-07 by Claude)
Last commit: see git log (cp4b)
Done: cp4a (friendlyError + 11 tests), cp4b (ErrorNotice accepts error + onFix), cp4c (JobsPanel), cp4d (ConvertView, JobsCleanup, LibraryBackup, AudioDeviceSetup use ErrorNotice; unknown errors show raw text; typecheck ok). HomePage lock-error left as is (intentional password messages).
cp5 (Home Recent uses EmptyState RECENT_EMPTY; Library/Jobs/Timeline already did; Library no-results already has Clear button; no Templates list exists yet; screenshots not taken).
cp3 partial: Preferences > Accessibility has Reduce motion (follow Windows/on/off) + UI scale 80-200% (CSS zoom on root, per profile appearance); tests pass, no screenshots yet. Colour-blind track palette NOT done.
cp3 colour-blind track palette DONE (Okabe-Ito+white, Accessibility checkbox, Mixer uses it, test/track-palette-cb.test.ts passes protan/deutan sim).
Next action: cp3 screenshots 80/150/200% (optional), cp1 keyboard-walk test, cp2 axe-core (needs npm install axe-core, MIT, record in docs/DEPENDENCIES.md), then cp6 report
Failing: none
Files in progress (uncommitted): none

# Task

Status: ready
Model: sonnet
Id: UX-accessibility-errors-empty-states
Release: 1.6.8
Lane: A
Size: medium
Depends: UX-app-wide-design-standard
Owns: src/renderer (shared components, theme tokens, error/empty-state components), src/main (error dialogs), test/, docs/help
Must-not-touch: native/, export pipeline

## Goal
Owner 2026-11-07 04:56 PT (roadmap/ADDENDUM-UX-QUALITY-2026-11-07.md UQ-4 + UQ-6). Make the redesigned app usable by everyone and make every failure and blank screen point to a next step.

## Checkpoints
1. Keyboard: every hub page, dialog, Home section and editor toolbar reachable by Tab/Shift-Tab/arrows with a visible focus ring (theme token); Esc closes dialogs; focus returns to the trigger. Done when: automated keyboard-walk test over Home, login, onboarding, dialogs.
2. Screen readers: aria labels/roles on icon-only buttons, sliders/faders expose value + unit, live regions for job progress. Done when: axe-core (MIT) run on harness pages has 0 serious/critical issues.
3. Settings > Accessibility: Reduce motion (honours OS setting by default), UI scale 80-200% (layout stays taskbar-safe and follows the responsive table), colour-blind-safe track palette option (checked with a deuteranopia/protanopia simulation in tests). Done when: tests + harness screenshots at 80%, 150%, 200%.
4. Errors: shared ErrorNotice component: what happened, why (plain words), one-click fix where possible (e.g. "Audio device disconnected - switch to speakers?", "Disk full - choose another export folder", "Missing media - relink"). Replace raw error strings in touched areas; list remaining ones in the report. Done when: unit tests for the top 10 error paths.
5. Empty states: Library, Recent, Templates, Jobs, search no-results, each editor with no project: illustration-free card with a next-step button. Done when: harness screenshots.
6. Report planning/reports/UX-accessibility-errors-empty-states.md, Status: done.


Owner UI/UX directive 2026-11-07 05:05 (roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md) is binding: use the 3435f2 component library/tokens and 3435f3 registries; preserve every feature (reachability test passes).
