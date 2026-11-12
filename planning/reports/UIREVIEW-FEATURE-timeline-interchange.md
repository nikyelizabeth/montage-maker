# UI review — FEATURE-timeline-interchange (queue 3514gb1)

Agent: claude-opus (independent reviewer; did not build the feature)
Result: done
Verdict: **FAIL** (1 medium, 6 low) → fix task `planning/queue/3514gb1a-FIX-UIREVIEW-FEATURE-timeline-interchange.md`

Target: no mockup board exists for these dialogs. Judged against docs/spec/ux-guidelines.md, the shared `Dialog` / `ListRow` / `Button` components (same shell as the Export MIDI result dialog) and the owner UX philosophy (duplicate controls, labels, registry/Ctrl K, next step, small window, keyboard/focus, themes, honest UI).

## Evidence read (images opened and looked at)
- `planning/app/shots/timeline-interchange-menu-mirage-1366x768.png`, `…-menu-light-1440x900.png`
- `…-result-mirage-1366x768.png`, `…-result-hc-1366x768.png`
- `…-send-mirage-1366x768.png`, `…-send-light-1440x900.png`, `…-send-hc-1366x768.png`
- `…-send-result-mirage-1366x768.png`
- Help page `docs/help/video/timeline-for-other-editors.md`
- Code: `src/renderer/src/components/SendTimelineDialog.tsx`, `src/renderer/src/store/timelineInterchange.ts`, `src/main/interchange/ipc.ts` (send path), `src/shared/commands.ts:103-104`, `src/shared/menuModel.ts:43`, `src/renderer/src/ui/Layout.tsx` (`ListRow`).
- No "none found" shot exists (Resolve is installed here, so the harness can't show that state). Judged from code; not re-shot (would need a test hook to hide Resolve — out of this review's Owns).

## What passes
- Registry / Ctrl K: both rows are registry commands (`file.exportTimeline`, `file.sendTimeline`) with descriptions and short labels; the menu uses them; help says "Ctrl+K, type timeline". No duplicate on-screen controls.
- Shared components: both dialogs use `Dialog` + `Button`, the list uses `ListRow`; header, divider, footer and OK/Cancel focus ring match the MIDI result dialog in every theme shot.
- Themes: mirage, light and high contrast are all readable; HC adds the white dialog border and stronger focus ring; light menu/submenu readable with shadow.
- Small window: at 1366x768 both dialogs and the submenu sit fully inside the window with room to spare; no clipping.
- Honest UI: protected projects are refused with a reason (no silent no-op); Send failure to start the editor returns an error after the file is saved; harness never starts programs. Encoders are detected but not offered (nothing that does nothing).
- Send result names the exact next step ("choose File › Import › Timeline… there and pick this file (it is shown in Explorer)").
- Help page: truthful, links the four real shots, explains formats, what is kept / lost, protected rules, and the import menu per editor.

## Differences

| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Export timeline result dialog, next step | Says what to do in the other editor (task question: "does the user know to choose File › Import › Timeline?"); help page gives Resolve "File › Import › Timeline…" and Premiere "File › Import…" | "Open it in your editor; the media files are linked where they are now." | Next step is vague: "open it" is wrong for Resolve (a timeline is imported, not opened) and names no menu. Only the Send path names the import menu. | **medium** |
| 2 | Send dialog list row | Row says what picking it does (format + "starts it") without needing hover; ux-guidelines: primary info visible, explanations short | Row shows only "DaVinci Resolve"; the import hint is only in a hover `title` tooltip (not reachable by keyboard / screen reader) | User can't see which file type is written or that the editor will be started before clicking. Short secondary text (e.g. "OTIO file · starts Resolve") would fix it. | low |
| 3 | Send dialog initial focus | With one or more editors, focus on the first editor row (primary action); Cancel reachable by Tab/Esc | Focus ring on Cancel (all three themes) | Keyboard user must Tab back to the only meaningful choice. | low |
| 4 | Result dialog title vs menu label | Same words as the command ("Timeline for other editors" / short label "Export timeline") | Title "Export timeline" (= the command's shortLabel) | Consistent with shortLabel, so acceptable; noted only. | low |
| 5 | "None found" text | Full menu path like the help page ("File › Export › Timeline for other editors…") | "Use Export › Timeline for other editors to save a file…" | Missing "File ›" and the ellipsis; no shot of this state. | low |
| 6 | Help page menu arrows | Same separator as the app (›) | Help uses "→", app uses "›" | Cosmetic inconsistency between help and app. | low |
| 7 | Menu shot: File › Home tooltip | Menu opens without a tooltip covering New/Open | Tooltip "Show Home: new and recent projects…" covers the second/third File rows on open | Pre-existing menu behaviour (focus-on-open shows the tooltip), not this feature; outside 3514gb Owns. Not queued in the fix task; recorded for the menu owner. | low |

Duplicate controls: none. Missing from registry/Ctrl K: none.

## Follow-up
- Fix task: `planning/queue/3514gb1a-FIX-UIREVIEW-FEATURE-timeline-interchange.md` (items 1, 2, 3, 5, 6; item 4 accepted as is; item 7 out of Owns). Review-loop cap: no second review round.
- Manager: SIGNOFF line after the fix task (manager only).
