Task: T42-2-ui-build-step-2 (plan P2) · Result: partial (all of P2 except the Preview pop-out/rail, which cannot be built yet)

## Changes
- `src/renderer/src/components/DetachedRail.tsx` (new): 24 px rail/strip/row with Focus + Dock buttons (role=group, tooltips, aria-labels).
- `src/renderer/src/components/AdvancedView.tsx`: regions use DetachedRail (vertical rail, or horizontal strip for the bottom and the short-row strip mode); a detached section becomes a header-only row; scroll memory on the Library, Preview and Properties bodies.
- `src/renderer/src/scrollMemory.ts` (new) + `test/scrollMemory.test.ts` (new, 2 tests).
- `src/main/workspaceWindows.ts` `focusWindow`, `src/main/index.ts` `workspace:focus`, `src/preload/index.ts` `workspace.focus`; `test/windows.test.ts` lists the channel as editor-only.
- `src/renderer/src/styles.css`: `.detached-rail*`.
- Docs: HANDOFF (Completed + Verification log), CHECKLIST, `docs/spec/2026-11-03-ui-plan-build-notes.md` (P2 section).

## Commits
498f755 UI: plan task 2: DetachedRail, section rows, workspace.focus, scroll memory

## Checks
- `npm run typecheck`: clean.
- `scrollMemory`, `windows`, `workspace`, `advancedLayout` tests: 34/34 pass.
- `npm run build`: ok. Full `npm test` not run (this is not the stage-end task; P3 is).

## Agent findings
none consulted.

## Deviations / open questions
- **Preview pop-out and Preview rail not built.** The monitor windows draw one panel's content only; the full-composition draw ("Crop of final composition") does not exist, so a Preview window would need a second preview renderer, which the plan forbids. The Preview keeps its docked region with no pop-out button, and `preview` stays out of `VIEW_READY`. Noted in the build notes. Decision for the planner: leave until a full-composition view exists, or schedule that work.
- `workspace.focus` is also refused while the app is locked (extra safety, same as popOut).
- The `Detached` block in `PopOut.tsx` is no longer used by `AdvancedView` but is kept for other views.

## In-app checks
`planning/app/checks/t42-2-run.mjs`, 8/8 pass:
- Timeline detached = 24 px strip; Preview grew 636 -> 788 px (looked at by eye: `planning/app/shots/t42-2-timeline-rail.png`).
- Focus works (button click returns true); Dock restores Preview to 636 px exactly.
- Library detached = 24 px wide vertical rail (looked at by eye: `planning/app/shots/t42-2-library-rail.png`).
- Sound section = 24 px header-only row (measured; `planning/app/shots/t42-2-section-row.png` was not looked at by eye).

## Manual checks needed
- Focus actually raising a pop-out that sits behind other windows (the in-app check only confirmed the click and the IPC result).
- Scroll position restore after hiding/detaching the Properties or Library panel (unit-tested, not checked by eye).
- Multi-monitor behaviour: not tested.
