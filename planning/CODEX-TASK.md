## STATE (updated 2026-11-07 by Claude)
Last commit: (this commit) 1.6.8 UX-component-library-c cp1 gallery
Done: cp1 (ui-gallery view + check passes, shots planning/app/shots/ui-gallery-*.png)
Next action: cp2 migrate top-10 duplicates from planning/reports/UI-AUDIT.md section 1 (Dialog, Switch, Tabs); run `npm run ui:audit` before/after.
Failing: none
Files in progress (uncommitted): none (planning/CODEX-LOG.md, deleted queue/report files and Testing/ are runner-owned, not mine)

# Task

Status: ready
Model: sonnet
Id: UX-component-library-and-tokens-c
Release: 1.6.8
Lane: A
Size: large
Depends: UX-component-library-and-tokens-b
Owns: src/renderer/src/ui, src/renderer/src/components (migration only), src/renderer/src/main.tsx (gallery view only), src/main/index.ts (gallery view lines only), docs/design-system, test/uiLibrary.test.ts, planning/app/checks, package.json (scripts only)
Must-not-touch: native/ audio callback code, export pipeline behaviour

## Goal
Finish 3434b. Done already: all components incl. Fader, Knob, Combobox, Menu/MenuList/ContextMenu, Toolbar (src/renderer/src/ui/Controls.tsx; uiLibrary 12/12, typecheck clean; commit 4561ae09). Remaining: gallery, migration, docs, final checks.

## Checkpoints
1. Gallery view `?view=ui-gallery` (src/renderer/src/ui/Gallery.tsx, mounted from main.tsx like `music-gallery`; main/index.ts opens it when MM_TEST_HOOKS=1, unpackaged, MM_TEST_GALLERY=ui, same guard as the music gallery) showing every component x state, with selects for theme (dark, light, accents), density (comfortable/compact) and reduce-motion. Check planning/app/checks/ui-gallery.mjs modelled on 162-sh3-gallery.mjs (isolated MONTAGE_USER_DATA, shots to planning/app/shots/ui-gallery-*.png, text-clip check over every element, Fader/Knob keyboard assertions). Done when: `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ui-gallery.mjs` passes with a clean text-clip result.
2. Migrate the top 10 duplicates from planning/reports/UI-AUDIT.md section 1 without behaviour change (`.modal-backdrop`/`.modal` dialogs in ProjectProtection, ProtectionDialogs, LibraryView, LibraryTransfer, RenderDialog -> Dialog; on/off checkbox toggles -> Switch; five tab strips -> Tabs; `.mu-toggle` -> Switch). Done when: existing tests unchanged and passing, related harness checks pass, `npm run ui:audit` shows fewer distinct button/dialog implementations (quote before/after).
3. Docs: docs/design-system/README.md (remove "not yet" items, add gallery screenshots via `npm run help:shot`), new components in planning/reports/UI-FEATURE-INVENTORY.md, `npm run docs:map`. Optional small step: bundle fonts only after a docs/DEPENDENCIES.md OFL note.
4. Full `npm test`, `npm run build`, typecheck; report planning/reports/UX-component-library-and-tokens.md; CODEX-LOG line; Status done.

## Manager decisions (already made)
- Native select/range/checkbox stay the base of Select/Slider/Checkbox; only Fader/Knob are custom (done).
- The gallery is test-hook-only, never reachable in a packaged build (same guard as music-gallery).
- Toolbar items run a `run` callback or a shared `commandId` via runCommand, so they appear in Ctrl K; overflow moves items into a "More" Menu, never hides them.
- Colours stay in styles.css/appearance.ts until 3435h slice A; the library only reads variables.
