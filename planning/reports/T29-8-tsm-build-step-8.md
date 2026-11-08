Task: T29-8-tsm-build-step-8 (plan task 8 = B3) · Result: done (with one adjustment, below)

Changes:
- `src/shared/timelineLayout.ts`: `bottomLayout(h, bodies)` (header/body y's of Music, Overlays, Text, total height).
- `src/renderer/src/components/TimelineView.tsx`: headers (arrow, "Name (N)", "+") for Music, Overlays, Text; fold via `collapsedGroups` (`music`/`overlays`/`text`) to a merged-time summary strip (click seeks); draw, hit tests, wheel use `bottomLayout`. "+": Text -> `addTitle`; Overlays -> file picker + `addLayerFiles`; Music -> new `onAddMusic` prop.
- `App.tsx`, `ViewApp.tsx`: pass `onAddMusic` (editor: `fromLibrary` music picker; pop-out: `uiCmd` + focus editor).
- Tests: `timelineLayout.test.ts` +2, `timelineView.test.ts` +1 (source scan: no export/render/oplayer code reads the view state).
- Docs: HANDOFF, CHECKLIST, plan "Changes during build".

Commits: 5af8f2c TSM: plan task 8: Music, Overlays and Text group headers, fold and summaries (B3)

Checks: `npm run typecheck` clean. `timelineLayout` + `timelineView` tests: 28/28 pass. Full `npm test`/build not run (not the last task of the stage).

Agent findings: none consulted.

Deviations / open questions:
- The plan says to replace the pinned bottom bands and their scroll offsets so they scroll with the section stack. I kept them pinned with their own `textScroll`/`ovScroll`, as B2 did for Panels. Doing the full move is a larger canvas migration; left for B7. Noted in the plan.
- No Panels "+" placeholder drawn. Backgrounds fold (`bgOpen`) unchanged.
- The export-equality test is a source scan, not an arrangement comparison.

In-app checks: none (not stage-end).

Manual checks needed: header look; fold/unfold of Music, Overlays and Text; summary strip and click-to-seek; the three "+" actions (title at playhead, overlay picker, music Library picker) in the editor and the pop-out; wheel scrolling of text/overlay bands with headers present. These are planned for B7.
