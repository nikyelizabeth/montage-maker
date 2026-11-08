# UX-component-library-and-tokens-c report
Agent: Claude (Sonnet 5.5)
Result: partial (migration remainder queued as 3434d)

## What
- cp1 DONE (d69d49da): `src/renderer/src/ui/Gallery.tsx` mounted from `main.tsx` as `?view=ui-gallery`; `src/main/index.ts` opens it only under the existing test-hook guard with `MM_TEST_GALLERY=ui`. Every component x state, selects for theme, accent, density, reduce-motion. Check `planning/app/checks/ui-gallery.mjs`.
- cp2 PARTIAL (2d4ec8e6): UnsavedDialog and PasteAttributesDialog -> Dialog; SplitView "How to cut" -> SegmentedControl; `TabItem.title` added to the library. Not done: remaining dialogs, toggles, other tab strips (see 3434d).
- cp3 DONE: docs/design-system/README.md (gallery, Fader/Knob/Combobox/Menu/Toolbar section, migration status, two screenshots via `npm run help:shot` into docs/help/design-system/images/), UI-FEATURE-INVENTORY.md section, `npm run docs:map` regenerated MAP.md.
- cp4: full checks run.

## Evidence
- ui-gallery check (via planning/hw.ps1 check): `"failures": []`, `"pass": true`; text-clip empty for dark, light, dark-teal-compact, light-orange-reduce(1920x1080), dpr2; fader 0.0 dB -> +0.2 -> -0.1 -> End +6.0 -> Home -inf -> Enter 0.0; knob 50 -> 51 -> 51.1 (Shift) -> Home 0 -> End 100 -> Enter 50; toolbar ArrowRight focuses Beta; dialog focus inside, Escape closes. First run failed on an empty animated indeterminate progress bar; the scan now only checks elements that contain text (decorative bars cannot clip text).
- Shots: planning/app/shots/ui-gallery-{dark-comfortable,light-comfortable,dark-teal-compact,light-orange-reduce,dpr2,dialog}.png.
- ui:audit before -> after: role=dialog 61 -> 60, role=tab 5 -> 4, button 1078 -> 1072, distinct button class variants 136 -> 135.
- `node --import ./test/ts-hooks.mjs --test test/uiLibrary.test.ts`: 12 pass, 0 fail.
- `npm run typecheck`: clean. `npm test`: tests 2607, pass 2606, fail 0, skipped 1. `npm run build`: built OK.

## Deviations / decisions
- `.mu-toggle` -> Switch not done: they are pressed-state mute/solo/arm buttons, so Switch (role=switch) would be the wrong semantics; planned as Button `selected` in 3434d.
- UnsavedDialog role alertdialog -> dialog; backdrop click now cancels (same as Cancel, nothing lost).
- SignOutDialog and AudioOriginalsNotice left alone (form submit/busy handling, encryption-related); wrapper-only migration queued.
- Fonts not bundled (needs DEPENDENCIES.md OFL note first).
- No in-app harness run of SplitView/UnsavedDialog beyond unit tests and the gallery Dialog check.
- Dirty paths on entry (runner-owned planning/CODEX-LOG.md, deleted queue/report files, Testing/) were not committed by me.

## Follow-up
planning/queue/3434d-UX-component-library-and-tokens-d.md
