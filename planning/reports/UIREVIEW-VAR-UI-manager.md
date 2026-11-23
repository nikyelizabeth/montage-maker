# UIREVIEW-VAR-UI-manager (1.8.4) — independent UI review

Agent: claude-opus
Result: done (verdict FAIL; one fix task queued: planning/queue/2100a111a-FIX-VAR-UI-manager-review.md)

## Verdict: FAIL
One high and four medium differences. The structure is right (one switcher built on the shared `Menu`, one command per action, manager reached from the studio bar, File › Variations and Ctrl K, help behind ⓘ, all 7 themes readable, fits 1366x768), but the conflict view, the thing a user needs most when the master and a variation disagree, names clips by internal id and doesn't show either version. The preview also says "Vertical 9:16" while it still shows a 1920×1080 frame.

No mockup board (platform-fit task, manager decision). Judged against docs/spec/ux-guidelines.md, the shared component library, CURRENT-RULES and ADDENDUM-UX-DESIGN-PHILOSOPHY.

## Evidence read (all Read as images by me)
- `planning/app/shots/var-bar-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`: 7 of 7 read.
- `planning/app/shots/var-manager-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`: 7 of 7 read.
- New conflict shots (taken in this review): `planning/app/shots/var-conflict-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png`. I read mirage, light, gray, pink and hc. Studio and hardware were not read one by one: in this screen they only re-map near-black surface tokens (see below).
- Studio/hardware shots look almost the same as Mirage. That is not a harness failure: `styles.css:92-106` shows those skins only re-map `--bg/--panel/--panel-2/--border/--muted` to near-black values close to Mirage's, and the harness does set `data-skin` (`var-ui-manager.mjs:31`).

## Conflict-view shot (asked for by the task)
Copy of the check: `planning/app/checks/var-ui-conflict.mjs`. It creates a variation, overrides the clip length to 1.5 s, shows the master and Lifts that clip (master edit), shows the variation again, then presses Check against master.
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/var-ui-conflict.mjs 1366x768 all` (verbatim):
```
PASS create form opens from Ctrl K ""
PASS inspector Variation section visible ""
PASS variation overrides the clip length to 1.5 s {"master":{"id":"h1p0.0","duration":3,"clips":1},"v":{"id":"h1p0.0","duration":1.5,"clips":1}}
PASS master shown (original length) {"id":"h1p0.0","duration":3,"clips":1}
PASS master edit applied (Lift changed the master clip) {"lifted":true,"m":{"id":"h1p0.0","duration":3,"clips":1},"m2":{"id":null,"duration":null,"clips":0}}
PASS manager opens ""
PASS Check against master lists a conflict "Master vs mineClip h1p0.0 — Removed from the master, but this variation still has its own versionKeep mineTake master"
PASS dialog fits the window {"top":198.453125,"bottom":569.546875,"left":409.140625,"right":956.84375,"vw":1366,"vh":768}
{"size":"1366x768","shots":7,"pass":true}
```
Evidence gap in the builder's harness: the header of `planning/app/checks/var-ui-manager.mjs:3-4` says it edits the master, raises a conflict and resolves it with Take master. The script never does: it only checks "No conflicts" while the master is unchanged (lines 90-93). Raising a conflict is now covered by my copy. Resolving one (Keep mine / Take master) in the real app is still covered only by the unit test.

## Differences
| # | element | expectation | app | difference | severity |
|---|---|---|---|---|---|
| H1 | Conflict row (manager, "Master vs mine") | names the clip so a user can tell which one (media name, track, time) | "Clip h1p0.0 — Removed from the master, but this variation still has its own version" (all themes) | shows an internal clip id to the user | **high** |
| M1 | Preview while "Vertical 9:16" is shown | the preview frame matches what the switcher says, or the UI says honestly that the frame size is not applied yet | switcher and inspector say "Vertical 9:16", preview header says "1920×1080 · 30 fps", the 16:9 guide is selected and the frame is landscape. `previewProject` (`store/variations.ts:48-53`) drops `r.canvas` from `resolveVariation`, and the overlay stores `{ w: 1080, h: 1920 }` | the UI says vertical but shows landscape (not honest UI) | **medium** |
| M2 | Conflict row content | "master vs mine" shows both versions so the choice isn't blind (e.g. Master: removed · Mine: length 1.5 s) | only a sentence plus Keep mine / Take master, no values | the user has to choose without seeing what each choice keeps | **medium** |
| M3 | Studio-bar conflict count | a labelled warning ("1 conflict") with a tooltip/accessible name that opens the conflict list (`variation.resolveConflict`) | bare amber "1" badge next to the switcher (`VariationsHost.tsx:62`), no label, no tooltip, does nothing when clicked | a number on its own isn't discoverable, and screen readers announce only "1" | **medium** |
| M4 | Inspector "Variation: Vertical 9:16" section at 1366x768 | state badge (Inherited/Overridden), Length and Reset to master visible without scrolling; at most one short honesty line | only the title and a two-line paragraph show. The badge, Length and Reset are below the fold. The paragraph ends with a stray kind label: "…reach every variation. Vertical 9:16." (`VariationsHost.tsx:84`) | the key controls are hidden. The paragraph breaks the "no explanation paragraphs in working UI" rule (owner 2026-11-08 02:29) and has a stray fragment | **medium** |
| L1 | Manager row "Vertical 9:16" | name and kind not repeated | "Vertical 9:16 [Vertical 9:16] [Showing]": the default name equals the kind label, so the kind badge repeats it | duplicated text | low |
| L2 | Manager rows | look selectable (hover/selected state), since ⓘ says "Pick a row to show it" | flat text rows. The current row has only a "Showing" badge, with no row highlight | weak click affordance | low |
| L3 | Manager dialog width | stable | dialog widens from about 441 px (left 462) to 547 px (left 409) when the conflict list appears | layout jump | low |
| L4 | Conflict card | inner padding on every side | the sentence runs into the right border of the card ("…its own version|") | tight padding | low |
| L5 | Evidence | manager shots show the dialog itself | all 7 manager shots were taken with the ⓘ popover open, which covers the right part of the rows | evidence quality only | low |
| L6 | Preview frame in gray/hc bar shots | frame centred, selection outline on the frame | at "Fit 10%" the green frame and the pink outline are offset, with a black strip on the right (gray, hc). Mirage/light at "Fit 8%" are fine | probably pre-existing preview fit/scrollbar behaviour after a skin swap, not caused by variations. Record it only | low (not this task) |

### Checked and OK
| element | expectation | app |
|---|---|---|
| Duplicate controls | switcher, File › Variations and Ctrl K reach ONE implementation | switcher uses the shared `Menu`. Its "Variations…" entry runs `variation.manage` through `commandId` (`VariationsHost.tsx:56`). 7 `variation.*` commands defined once in `shared/commands.ts` |
| Page selector | no second page/studio selector | the switcher is a control next to undo/redo. The studio pill on the left is the only page selector |
| Priority tier | switcher secondary, manager secondary, create/duplicate/delete/conflicts advanced | switcher only when variations exist. Create/duplicate/delete/check live in the manager dialog and Ctrl K |
| Placement / taskbar-safe | dialog inside the window | centred. The harness measured top 198 / bottom 570 at 1366x768 |
| 1366x768 fit | switcher fits the bar | yes, no overflow (builder harness + shots) |
| Help | behind "?"/ⓘ only | ⓘ InfoTip in the dialog title |
| Themes | readable in all 7 | text, badges, buttons and focus/primary colours readable in all read shots. HC has white outlines. Light dialog is correct |
| Honest UI | inspector says other sections still change the master | yes (wording to shorten, M4) |
| Delete safety | confirmation names the master as safe | builder harness: "master project and all media stay" (text check, no shot) |

## MISSING (not judged from images)
- Delete confirmation dialog and New variation form: no shot. Text-checked in the builder harness only.
- Keep mine / Take master resolution in the real app: no harness step (unit-tested in `test/variationsUi.test.ts` only).
- Keyboard/focus walk (Tab order in the manager, Esc closes, focus returns to the switcher): not shown.
- 125/150 % scale and 1440x900: not shot.

## Fix task
`planning/queue/2100a111a-FIX-VAR-UI-manager-review.md` (H1, M1–M4, plus the low items that are cheap in the same files, and the missing shots). Review-loop cap: no second UIREVIEW round. Anything left at low severity goes to queue-hold for polish.

## Commits
- see CODEX-LOG line (report + conflict check copy + 7 conflict shots + fix task)

## Deviations
- The task's Owns lists only the report and one queue file. The task text also asks me to "extend a copy" of the harness and take conflict shots, so I added `planning/app/checks/var-ui-conflict.mjs` and `planning/app/shots/var-conflict-*` / `var-ui-conflict-1366x768.json`. No product code changed.
- The working tree had many unrelated modified/deleted planning files on entry (runner/manager). They are not part of this commit.
