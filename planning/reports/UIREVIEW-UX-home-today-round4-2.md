# UIREVIEW-UX-home-today-round4-2

Agent: claude
Reviewer: independent second review (did not build the screen)
Verdict: **PASS** (0 high, 0 medium, 3 low; lows parked in queue-hold, no further fix round: review-loop cap)
Result: done

Evidence read: planning/designs/concept/HomeV7.png, planning/app/shots/fixtures/home-today-round4.png (1440x900, Mirage), planning/reports/UIREVIEW-UX-home-today-round4.md, planning/reports/FIX-UIREVIEW-UX-home-today-round4.md. No new shot taken. Limit: only the Mirage theme at 1440x900 is evidenced for this screen; other themes and 1366x768 were not re-shot by the fix.

## Round-1 rows: status
| # | Round-1 difference | Status | Evidence in the new shot |
|---|---|---|---|
| 1 | Help paragraphs under TOOLS and Storage (medium) | fixed | TOOLS and STORAGE titles carry an "i" InfoTip; no explanation paragraph in the body. Deviation "i" vs "?" accepted by the manager. |
| 2 | Duplicate Library/Jobs controls: pinned strip, tiles, right cards (medium) | fixed | No pinned strip. Tools grid shows Convert, Browser, Split / Trim, Media Player only; Library and Jobs open from the right-column cards (one entry each). Pins (star toggles) now sort first in the one grid. |
| 3 | Health badge collides with type chip (medium) | fixed | "Music" + "healthy" / "1 missing clip" sit side by side on both Recent cards, nothing clipped. Type label bottom-left, not top-left like the board: still open, low (Flexible tier: placement). |
| 4 | Flat black Recent thumbnails (low) | still open, low | Fix report says the placeholder uses the accent gradient; in the shot both thumbnails are still near-black with a music-note glyph and no visible gradient. Likely subtle on this dark theme or not applied to the shot's fixture. |
| 5 | Ragged tools grid (low) | fixed | One row of four equal tiles, aligned with the Create row edge. |

## New difference table (HomeV7 vs app now)
| element | board | app | difference | severity |
|---|---|---|---|---|
| Recent thumbnails | art/gradient thumbs, type label top-left | dark placeholder with note glyph, type label bottom-left | See row 4 above; Flexible tier (no art in fixture) | low |
| Hint text outside "?" | none | top-right "every command is also in Ctrl K" and a long status-bar hint ("Notification centre (bell) and Help (?) open as side panels...") | Against "Help text stays out of the way" (owner 2026-11-08 02:29): short hint only on first use / in large size. Pre-existing, not Round 4 | low |
| Right column | Templates, What's new, Library, Storage cards | Jobs, What's new, Library, Storage cards; no Templates | Out of Round 4 scope; Jobs card replaces the board's job-progress block (honest: no jobs running) | low |
| Create strip | mode chips row (Quick photo, Media fix, ...) and six tiles | three tiles + "Open project..." | Out of Round 4 scope (modes hidden until real: `HOME_MODE_BADGES_ENABLED = false`) | low (accepted) |
| Continue hero | waveform, "Resume at bar 43" | absent | See MISSING | MISSING |

## MISSING with stated reason (not a FAIL)
- Continue hero "Resume at bar N": the shot fixture has no open resume project and the harness cannot seed a real project with a stored resume position in this check (focus/open flow not available in the fixture harness). Covered only by the builder's DOM count (resume seeded) in `ux-home-today-round4.mjs`, 12/12 per the fix report. Not visually verified in any shot. Recorded in queue-hold as a follow-up; per the review-loop cap no fix task is created.
- Mode badges, Templates card, Create mode chips: prior or later Home work.

## Standing owner rules
- Menu row File Edit View Media AI Tools Window Help present: OK. The "DEV" badge is the dev-build marker.
- AI button present in the brand gradient, search, Customize, Lock: OK.
- "Music Video" naming on the Create tile: OK. Brand wordmark: OK.
- Honest UI: week chip real values (`01:01:01 · 2 projects`), health badges real, no fake mode badge: OK.

## UX check
- Next step obvious: Create tiles first, Recent next, Today, then Tools. Tools are now Secondary tier below Today, one pin-aware grid: matches the round-1 recommendation. Today is visible without scroll at 1440x900.
- One command = one registry implementation: Library and Jobs have one on-screen entry each; `home.pinTools` registered in src/shared/commands.ts (per fix report, command-search only). Not re-verified in code (Must-not-touch src/ is review scope only for reading; trusted from the fix report's test output 29/29).
- Clutter vs space: the Home body is balanced; lower third of the 1440x900 window is empty, acceptable.
- 1366x768 and other themes: not evidenced (see limit above). Recommend the manager-signed baseline refresh covers them.
- Keyboard/focus: DOM tab order Create < Recent < Tools < Today asserted by the harness (reading order is sensible); a real key walk could not be done in the harness.

## Follow-up
No fix task (review-loop cap: second round is the last). Remaining lows and the Continue-hero shot are parked in planning/queue-hold/3554h21c-UX-home-today-round4-leftovers.md. Home baselines (test/ui/baselines/home-*) still need the manager-signed refresh; not part of this review.
