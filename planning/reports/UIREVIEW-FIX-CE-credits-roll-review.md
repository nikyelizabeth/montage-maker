# UIREVIEW-FIX-CE-credits-roll-review

Agent: claude-opus
Reviewer: independent (did not build). Verdict: **FAIL** (2 medium, 1 partial-medium, 4 low). Review-loop cap reached: no new fix round; remaining items written to `planning/queue-hold/0400b041c-HOLD-CE-credits-roll-polish.md`.
Result: done (review complete)

## Evidence read (all six images opened and viewed by the reviewer)
- planning/app/shots/ce-credits-mirage-1366x768.png
- planning/app/shots/ce-credits-light-1366x768.png
- planning/app/shots/ce-credits-hc-1366x768.png
- planning/app/shots/ce-credits-crawl-1366x768.png
- planning/app/shots/ce-credits-ctrlk-1366x768.png
- planning/app/shots/ce-credits-media-menu-1366x768.png
- Builder report planning/reports/FIX-CE-credits-roll-review.md; prior FAIL planning/reports/UIREVIEW-CE-credits-roll.md. No concept board (generator feature).

Note on integration: the credits code (CreditsEditor, `nullSourceClipLabel`, "Insert credits roll") is not on `develop` yet (`Grep` in `src/` finds no "Insert credits roll" / `nullSourceClipLabel`; `docs/help/video/images/ce-credits*` absent on develop). The shots come from the lane B build (fix commit 4e63a9c92, cursor). This review judges the shots. The help-image check has to be repeated after lane B merges.

## Difference table vs prior FAIL
| # | Prior finding | Now (shots) | Status | Severity now |
|---|---|---|---|---|
| 1 | CreditsEditor not visible in inspector | Header reads "Clip: Credits roll"; Video tab shows "Paste rows" textarea with TITLE/Directed by/Edited by/Music by rows in all 3 themes. The "Credits" group header, **timing (roll/crawl, speed/duration) and column controls are not visible in any shot**: they are scrolled out of the ~110 px inspector viewport. The Properties panel also shows a **horizontal scrollbar** (content wider than the panel at 1366x768) | Partly fixed: paste fixed; timing/columns still not shown | medium (timing/columns clarity not assessable; horizontal scroll in an inspector) |
| 2 | Timeline clip labelled "black" | Clip on Main lane reads "Credits roll" in Mirage/Light/HC | Fixed | — |
| 3 | Preview showed placeholder, no rows | Mid-roll frame at 00:00:29:12 shows "Credits" title + 5 name rows; crawl shot shows the block entering from the right edge (horizontal crawl), clipped by the frame edge as expected mid-crawl | Fixed (at Fit 11% the rows are too small to read, which is acceptable for preview zoom) | — |
| 4 | Help images missing | Builder says copied via help:shot; not present on develop (lane B not merged) | Unverified on develop | low (re-check after merge) |
| 5 | HC playhead label overlap (pre-existing) | Unchanged | Pre-existing, out of scope | low |

## New / remaining findings
| # | Element | Expected | App | Severity |
|---|---|---|---|---|
| 6 | Ctrl K "Insert credits roll" | Available while a Video project with a timeline is open (the exact context where you insert credits) | Shown greyed out with "Not available right now" in the Video studio with Demo Video open and a timeline. The builder calls this a harness limitation, but no evidence supports that. To the user the main keyboard entry looks broken | medium |
| 7 | Media menu entry | Prior review asked for a Media-menu entry (owner philosophy: one command, several access points) | Media menu shows only Import files…, Library, Media Player, Play a file…; no generator/credits entry. The builder omits unavailable generators by design, so this depends on #6 | medium |
| 8 | Ctrl K ranking | Typing "Credits" puts the matching command first | First (highlighted) result is "Timeline from other editors…"; "Insert credits roll" is 4th under Media | low |
| 9 | Media-menu shot quality | One overlay at a time | Media menu shot was taken with the Ctrl K palette still open underneath and the "Import files" tooltip covering it. The evidence is cluttered | low |
| 10 | Keyboard (Tab/Enter/Delete) | Visible evidence | Only harness log (`before 7, mid 8, after 7`) is quoted, with no shot of focus on a row. That is acceptable for row add/remove. Tab order through timing/column controls is not evidenced | low |

## Standing owner rules
| Rule | Result |
|---|---|
| Menu row File Edit View Media AI Tools Window Help | Present in all 6 shots |
| Single page selector on the left (studio pill) | Present |
| Export estimate chip before Export; AI button in brand gradient | Present (~6–23 s chip, AI button) |
| Brand mark + MONTAGE MIRAGE wordmark | Present |
| Honest UI | Greyed "Not available right now" is honest, but see #6 |
| Tokens / shared chips | "Credits roll" chip matches the other Generator chips; inspector tabs/group use shared styles |
| No help paragraphs in working UI | OK |

## Usability table
| Area | Finding |
|---|---|
| Discoverability: Library Generators | Good: "Credits roll" chip beside the other generators, all themes. |
| Discoverability: Ctrl K | Command is found, but it is disabled in the normal editing context (#6) and ranks below unrelated results (#8). |
| Discoverability: Media menu | Missing (#7). |
| CreditsEditor clarity | Paste box is clear and pre-filled with readable two-column rows (role / name aligned). Timing and columns cannot be judged (#1). At 1366x768 the inspector is very short, so the editor needs scrolling and also scrolls sideways. |
| Timeline label | "Credits roll" fixed and readable in all themes. |
| Preview roll / crawl | Roll mid-scroll and horizontal crawl both evidenced. |
| Keyboard | Row add/remove proven by harness assertion only (#10). |
| Themes | Mirage, Light and HC all readable: inspector text, timeline label and preview contrast OK. HC uses a white outline on the selected clip. |

## Verdict
FAIL: #1 is only partly fixed (timing/columns not shown, plus a horizontal scrollbar), and #6 and #7 (Ctrl K disabled, no Media-menu entry) are medium. Per the review-loop cap (Manager decisions: this was the one fix round), no fix task is queued. Remaining items go to `planning/queue-hold/0400b041c-HOLD-CE-credits-roll-polish.md` for visual polish. The manager writes SIGNOFF.

## Commits
- this commit: report + queue-hold file (claude-opus)
