# UIREVIEW-ui-owner-pass-studios

Agent: claude
Result: done
Verdict: FAIL (medium): two checks cannot be confirmed from the shots, one contrast problem, one unexplained banner.

## First finding: shots
The task note says shots may be missing. They are present: `planning/app/shots/owner-pass-*.png` (Mirage + Light, 1366x768 / 2560x1440 / 5120x1440), made by `planning/app/checks/owner-pass-studios.mjs` in FIX-ui-owner-pass-studios-repro2. I Read the owner shots documents-editor.png and video-quick.png and the app shots documents-created (Mirage 1366, Light 2560), video-quick (Mirage 1366, Mirage 5120). I did not Read every size/theme variant.

## Checks from the task
| Check | Owner shot | App shot | Result |
|---|---|---|---|
| Page gutter, Documents | "Documents" title and list clipped at x=0 | 24px gutter at 1366 and 2560 | Fixed |
| Page gutter, Video Quick | "1 · Add media", step pills and Back button clipped at x=0 | 24px at 1366; ~24px at 5120 | Fixed |
| Documents tools collapsed | Outline/Backlinks/Tasks/Versions/Chord stacked open, dim orange toggles | one collapsed "Tools: outline, lyrics, links, tasks, versions, chords" row | Collapsed: fixed. Pressed-look toggles: NOT VERIFIED (no shot with Tools open) |
| Quick shows one step | step 1 and step 2 side by side at 2560 | step 1 only at 1366 and 5120 | Fixed |
| Duration value + unit on one row | value, then "sec" on its own line, full-width inputs | step 2 never shot | NOT VERIFIED |
| Stale-rebuild banner only when needed | "Library or settings changed · Rebuild..." with 1 item | banner shows in every Quick shot of a fresh two-photo fixture | Unexplained (see F1) |
| 1-item preview layout/background | white/black halves with 1 item | fixture has 2 items, never reproduced | NOT VERIFIED; builder decision "keep" is recorded |

## Findings
| # | Element | Difference | Severity |
|---|---|---|---|
| F1 | Rebuild banner | Visible on a fresh fixture (Mirage 1366 and 5120). The builder says it needs `arrangement.edited` true, so either the fixture is edited or the condition is wrong. Not checked. | medium |
| F2 | Documents list item + active doc tab (Light) | White text on pale pink fill ("Untitled.txt"), low contrast. All-themes gate says readable text. | medium |
| F3 | Step 2 duration row and Tools-open state | No shot, so two of the owner's items are unverified. | medium |
| F4 | 1-item layout | Never reproduced with 1 item; owner shot unresolved. | low |
| F5 | Documents/Quick at 5120 and 2560 | Large empty area below content, editor stretches full width. Acceptable, not a regression. | low |

## UX table
No duplicate controls introduced. Moving "Created ..." to the notification centre means no visible feedback (bell badge only); acceptable, but check that the badge is noticed. Tools collapsed puts rare actions in the right tier.

## Fix task
`planning/queue/1600t9e-FIX-ui-owner-pass-studios-review.md` (one fix round, then done).
