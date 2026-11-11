# UIREVIEW-UX-timeline-track-groups-collapsible

Agent: claude
Reviewer: independent (did not build). Read all 8 app shots in planning/reports/UX-timeline-track-groups-collapsible/ (Mirage + Light, expanded + collapsed, Music and Video, 1366 wide). Reviewed against Preferences collapse pattern + owner taxonomy (no board exists). Product code not changed.

## Verdict: FAIL (one medium, rest low) — one fix task queued

## Difference table
| Element | Expected | App | Difference | Severity |
| --- | --- | --- | --- | --- |
| Video collapsed shots | Collapsed state visibly different from expanded | `video-collapsed-*` are pixel-identical to `video-expanded-*` (all 4 bands/rows still shown) | The collapse behaviour for the Video timeline is not evidenced; the report admits canvas headers are not DOM-clickable. Cannot confirm it works or looks right | medium |
| Video group label "Video · 4" | Legible, clear hit target like Preferences headers | ~9 px text, tiny ▾ chevron, low-contrast grey on the dark ruler; no hover/focus affordance visible; canvas-drawn so no keyboard/focus route | Hard to read and to click; not keyboard reachable | medium |
| Music nested headers | One header per level that adds information | "Music · 4" immediately followed by "Audio · 4" (both ▾), same count, when the only purpose group is Audio | Redundant two-row header stack costs ~50 px of a small arrangement; second header is a smaller font than the first so hierarchy is inverted-looking | low |
| Music chevrons | Preferences-style chevron button with a comfortable target | ~5 px chevrons left of 15 px bold labels | Small target; the label itself is presumably clickable but nothing shows that | low |
| Music collapsed (Audio) | Summary lane clearly labelled, restore obvious | Summary row "Audio · 4" + clip bar shown; arrangement panel shrinks, leaving the lower editor region very large and empty (Mirage and Light) | Works; wasted space is the user's collapse choice. Summary label is smaller/lower contrast than headers | low |
| Themes | Readable Mirage + Light | Both fine for Music; only Mirage/Light shot (CURRENT-RULES all-themes gate asks for every theme) | Other themes (Hardware, Gray, Pink, High contrast) not shot for the new headers | low |
| Command registry / shortcuts | Collapse-all reachable via Ctrl K | Not evidenced; only Alt+click for Video "all bands" (hidden gesture) | No discoverable command or tooltip shown; priority tier (Secondary) not recorded in report | low |
| Duplicate controls / look-alike buttons | None | None seen; Music headers do not duplicate toolbar controls | OK | — |
| Naming (Music Video, menu row) | Per rules | Menu row and tabs correct (Video / Music / Music Video) | OK | — |

## Fix queued
`planning/queue/3481a12b1a-FIX-UIREVIEW-UX-timeline-track-groups-collapsible.md` (medium items only; follow-up review `3481a12b1b`). Per review-loop cap: this is the one fix round; the low items go to visual polish v5 (queue-hold) if left.

Result: done
