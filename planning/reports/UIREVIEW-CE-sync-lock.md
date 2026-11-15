# UIREVIEW-CE-sync-lock

Agent: claude (Opus-slot review, run as Sonnet 5.5)
Reviewed: lane-lock-headers-{mirage,light,hc}-1366x768.png (all three Read). The docs/help images were not re-read: same harness output. No mockup board exists; judged against UX philosophy, CURRENT-RULES and the CE-sync-lock report.
Verdict: **FAIL** (2 medium, 3 low)
Result: done

## Difference table

| # | Element | Expected | App | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Header L/Y/M/S next to the toolbar "S M L" group | Lock must not look like or collide with another control | Lane header "L" (Lock) sits near toolbar "S M L" (size). Same letter, different meaning, same flat style | Look-alike; "Y" for sync lock is cryptic | medium |
| 2 | Locked lane state (Main, L and Y lit) | A locked lane is visible on the lane itself (lock glyph, dimmed or hatched clips, header tint) | Only the tiny L chip turns pink. Clips, header and lane look identical to unlocked ones | A locked lane is easy to miss and the edit refusal looks arbitrary | medium |
| 3 | Chip size and contrast (all themes) | Hit target about 18 px or more; legible inactive state | About 12 px chips, 10 px text. Inactive L/Y on the Music row is very dim in Light and Mirage | Hard to hit and read at 1366 | low |
| 4 | Scope | Lock and sync lock on every lane type | Video main and Music have chips. Titles/Captions lanes show none | Inconsistent, undocumented | low |
| 5 | Evidence | Shots of the refusal message, the Ctrl K commands, keyboard focus, 150% scale | Only static headers in 3 themes | Not shown. I did not verify them | low |

Themes: Mirage, Light and HC all render the chips with a visible lit state. HC lit and unlit states differ only by fill, which is acceptable. Menu row is present in every shot, and no brand regressions are visible.

## MISSING
- Refusal toast or statusbar text when editing a locked lane: no shot, not verified.
- Ctrl K entries `timeline.laneLock` / `timeline.laneSyncLock`: the report claims them, I did not see them.
- Screen-reader labels: the report claims aria via hover helpers, not verified here.

## Follow-up
Fix task: planning/queue/3799a061a-FIX-CE-sync-lock-review.md. A new review `3799a061b-UIREVIEW-CE-sync-lock-fix` must follow it. The review-loop cap applies: this is the one fix round, so further polish goes to queue-hold.
