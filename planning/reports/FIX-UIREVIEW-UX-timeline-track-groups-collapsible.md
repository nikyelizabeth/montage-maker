# FIX-UIREVIEW-UX-timeline-track-groups-collapsible

Agent: claude
Result: done

## What / why
Fixes the medium findings of planning/reports/UIREVIEW-UX-timeline-track-groups-collapsible.md (review-loop cap: this is the one fix round).

Touched modules: `src/renderer/src/components/TimelineView.tsx` (canvas group headers + command handler), `src/renderer/src/components/music/Arrangement.tsx`, `src/shared/commands.ts`, `src/shared/commandOrganisation.ts`, harness `planning/app/checks/ux-track-groups.mjs`; derived files regenerated: `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json` (`npm run ui:inventory`), `docs/spec/2026-11-03-ui-command-map.md` (one row), `docs/MAP.md`.

1. **Video group label**: canvas header labels (Video, Audio, Overlays, Titles, Backgrounds share `timelineCanvasGroupHdr`; Video drawn separately) go from 10 px regular to 600-weight 11 px (the 14 px header row caps the size), wider gap after the chevron. New registered command `timeline.toggleGroups` "Collapse/Expand all timeline groups" (Timeline, local, tier advanced, Ctrl K only, no shortcut): same handler as Alt+click (`toggleAllVideoGroups`), so there is a keyboard route. The Alt+click tooltip already lives on the DOM section headers of the Music arrangement; canvas headers have no tooltip surface, the command description names Alt+click.
2. **Harness collapses Video for real**: `ux-track-groups.mjs` drives the command through Ctrl K (found in palette, ran), shoots, runs it again to restore.
3. **Lone Music group**: when the only purpose group is open its header row is not drawn (section header carries the same count). A collapsed lone group still shows its header so it can be reopened.

## Evidence
- `npm run typecheck`: clean.
- Harness (`hw.ps1 check planning/app/checks/ux-track-groups.mjs`, after `npm run build`): `8/8 passed` (incl. `video collapse-all command (mirage|light)` = ok, `music expanded chrome` with `groups: []`, `toggles: 1`).
- Full `npm test` first run: 3 failures (command map doc, shortcut snapshot, inventory fixture: all just the new command id); after updating them: `ℹ tests 3635 / pass 3630 / fail 0 / skipped 5`.
- Shots read (Read tool) in planning/app/shots/: `ux-track-groups-video-expanded-mirage-1366.png` vs `ux-track-groups-video-collapsed-mirage-1366.png` (collapsed now shows one "▸ Video · 4" header and a single pink summary strip; expanded shows 4 bands, "▾ Video · 4"), and `ux-track-groups-music-expanded-mirage-1366.png` (one "Music · 4" header, lanes start right under it). The light variants were shot by the same run (`...-light-1366.png`); not re-read.

## Difference table (after fix)
| Element | Review finding | Now |
|---|---|---|
| Video collapsed shots | identical to expanded | differ: 4 bands → one summary strip (fixed) |
| Video label legibility | 9-10 px, low contrast | bold 11 px, `col.text`; legible in Mirage shot (fixed; hover state not added: canvas has no hover layer for headers, left low) |
| Keyboard access | none | Ctrl K command (fixed) |
| Music nested header | redundant | one header row (fixed) |

## Deferred (low, to polish v5)
Hover/focus affordance on canvas headers; other themes (Hardware, Gray, Pink, High contrast) for the new headers; Music chevron size.

## Follow-up
Review `planning/queue/3481a12b1b-UIREVIEW-UX-timeline-track-groups-collapsible-2.md` already queued (Opus).
