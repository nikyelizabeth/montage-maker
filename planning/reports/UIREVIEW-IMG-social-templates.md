# UIREVIEW-IMG-social-templates
Agent: Claude
Result: done
Verdict: PASS on safety and content (0 critical, 0 high). 3 medium layout/usability findings, so one FIX and one re-review are named: `1500b26a-FIX-IMG-social-templates-review` and `1500b26b-UIREVIEW-IMG-social-templates` (manager places them; no queue file written, per the task Owns).

## Evidence read
- App shot: planning/app/shots/image-social-templates-mirage-1366x768.png (Mirage, 1366x768 only; no other theme, scale or desktop was shot, and none were re-shot here).
- Source read from lane-b commit 894982ca3 with `git show` (the files are not in this develop worktree yet): src/shared/imageSocialTemplates.ts, src/renderer/src/components/image/imageSocialTemplatesUi.tsx, grep of src/main/imageSocialTemplates.ts and test/image-social-templates.test.ts. Also planning/reports/IMG-social-templates.md.
- No board exists for this gallery (builder cited none); judged against the 1.7.3 manager rules and the UX philosophy. No commands were run; test counts are the builder's, not re-run.

## Difference table
| Element | Expected | App | Difference | Severity |
|---|---|---|---|---|
| Template list rows | One readable card per template: title line, then "Category · size" line | Each card is about 30 px tall and holds two lines, so the title overlaps the caption. "Vertical cover" is clipped at the top edge and the captions sit on the next row's title | The list is unreadable at a glance | medium |
| Nested scrolling | One scroll area | The dialog has its own scrollbar and the list has a second one inside it | Two scrollbars side by side; the list shows 8 rows in a tiny window | medium |
| Live preview | Visible next to the list (the code lays it out beside the list at 320 px) | Not visible in the shot. Only the "Real size 1080 × 1920 px (preview ×0.19)" caption shows, centred below the fields, with empty space around it | The preview frame, band and title cannot be seen. The dialog is too narrow for the side-by-side layout, so the preview wraps below and is cut off | medium |
| Primary actions | "Open in Image Studio…" and "Export new file…" always reachable | Not visible without scrolling the dialog | The primary action is buried below the fold at 1366x768 | medium (grouped with the preview item) |
| Heading | One title | Dialog title "Social templates" and an inner "Social templates" label with a "?" | Duplicate heading | low |
| Brand and menu row | File Edit View Media AI Tools Window Help, AI button, Image/Video/Music/Music Video pills | Present | none | none |
| Controls | Shared components and tokens | Button, TextField, SegmentedControl, Popover, Notice, ErrorNotice from `../../ui`; the gallery wrappers use inline flex styles | Inline layout styles instead of token classes | low |

## UX table
| Check | Finding | Severity |
|---|---|---|
| Next step | After picking a template the user cannot see the result or the buttons in the shot | medium (above) |
| Explanation | Dated-size notice is a visible paragraph; the "?" popover holds the rest. Fits the help-text rule | none |
| Empty/no-picture state | Works without an open picture (blank starter); cover is optional. The builder states this; the shot is taken with no picture open and the gallery still works | none |
| Licence state | Licence table lives in code and tests. The UI has no licence/credits surface. Acceptable since only OFL fonts and first-party fills ship, but the OFL notices must stay in the shipped notices | low, note |
| Duplicate controls | Title and Subtitle fields duplicate nothing on screen. Thumbnail… and Templates… sit side by side in the Image bar; different jobs, reasonable | none |
| Keyboard/focus | Shared components give focus; the list uses `role="list"` on buttons with `role="listitem"`, so a screen reader hears list items that are buttons, and arrow-key navigation is not provided. Not verified | low |
| Registry/Ctrl K | Command `image.socialTemplates` registered. Nothing added to exposed-commands.json (grep of the commit shows only the new channels, not the exposed list) | none |
| Error state | `ErrorNotice` for refusals; protected destinations give plain-language messages | none |

## Acceptance checks
- Bundled-only assets: confirmed. The licence table ships Inter and Space Grotesk (OFL 1.1) and first-party geometric fills; logos, brand kits, network downloads and posting APIs are listed as forbidden. The eight starters use CSS/first-party fills only; the shot shows no logos.
- No network or post affordances: confirmed. No fetch, URL or share control in the pure module or the gallery. Buttons are Close, Export new file…, Open in Image Studio… only. A grep of the main module for fetch/net.request was not possible in this worktree (file absent), so this rests on the shared module, the UI source and the builder's test.
- Non-destructive: the draft and export dialogs ask for a NEW path; a draft written over the cover source is refused (builder test "cover source untouched"). Open picture is read only.
- Protected media: `isProtectedPath` refuses protected cover sources and destinations, with tests, so no plaintext is written there.
- Decoy deny: the builder's test iterates `IMAGE_SOCIAL_CHANNELS` against the decoy deny list. I did not run it.
- Sizes come from the dated platform table (as of 2026-11-22), with the date shown in the UI.

## MISSING / deferred (not failures)
- Other themes (Light, Gray, Pink, High contrast, Studio, Hardware), 125/150/200% scales and desktops 2/3/4 were not shot. The all-themes rule applies before manager SIGNOFF.
- Licence/credits surface in the UI: not built (low).
- Integration note: the build commits live on lane-b and were not in develop's tree at review time (`src/shared/imageSocialTemplates.ts` absent). The FIX task must start from the merged state.

## Follow-ups
- FIX `1500b26a-FIX-IMG-social-templates-review`: (1) give `.image-social-card` a column layout with enough height and a gap so title and caption never overlap; (2) remove the inner list scrollbar (let the dialog scroll once) or cap it with a sensible height; (3) make the dialog wide enough, or stack list above and preview with the preview at the top, so the frame is visible at 1366x768; (4) pin the Close/Export/Open row as a sticky footer. Done when a re-shot at 1366x768 (Mirage) shows list, preview and both actions without scrolling, and both images are read and compared.
- Re-review `1500b26b-UIREVIEW-IMG-social-templates` follows the FIX. Low items (duplicate heading, inline styles, list roles) go to the visual-polish backlog under the review-loop cap.
