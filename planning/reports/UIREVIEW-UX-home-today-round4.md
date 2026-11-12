# UIREVIEW-UX-home-today-round4

Agent: claude
Reviewer: independent (did not build the screen)
Verdict: **FAIL** (3 medium, 2 low differences; one fix task queued)
Result: done

Evidence read: planning/designs/concept/HomeV7.png, planning/reports/fidelity/home-today-round4-v7.png, planning/app/shots/fixtures/home-today-round4.png, planning/reports/UX-home-today-round4.md. No new shot taken (the harness shot exists). Limit: the fixture has only 2 recent projects and no Continue hero, so "Resume at bar N" was never seen in a real shot; it is covered only by the builder's harness count (8/8).

## Standing owner rules
- Menu row File Edit View Media AI Tools Window Help present: OK.
- "Music Video" naming on the Create tile: OK. The "DEV" badge is a dev-build marker, not a brand change.
- Honest UI: week chip shows real values (`01:01:01 · 2 projects`); no fake mode badge: OK.
- Tokens: no raw-colour regressions reported (appearance 18/18).

## Difference table
| element | board | app | difference | severity |
|---|---|---|---|---|
| Tools section help text | none; Create/Recent have no explanation lines | "These work without a project. Pin favourites to keep them first." paragraph under TOOLS; Storage card has a "Clean-up never deletes source media or project files." paragraph | Breaks "Help text stays out of the way" (owner 2026-11-08 02:29): explanations belong behind a "?" popover/tooltip | medium |
| Duplicate controls | Library and Jobs appear once (right column cards) | "★ Library ★ Jobs" pinned strip, Library and Jobs tool tiles, AND right-column Jobs / Library cards all open the same pages | Several on-screen controls for one command (UX philosophy: duplicate on-screen controls are not fine). Pinned strip plus tile stars is also two ways to show the same pin | medium |
| Health badge on Recent cards | "✓ healthy" sits on the thumbnail beside the Music chip, with a "Music production" type label top-left | "✓ healthy" / "⚠ 1 missing clip" overlaps a stray pink sliver (the type chip, clipped behind the badge); the top-left type label ("Music production") is absent | Badge collides with the type chip and hides it; card loses the type/mode label | medium |
| Recent card thumbnails | gradient/art thumbnails | flat black thumbnails | Fixture has no art; unclear whether a fallback gradient exists. Not Round 4 scope but makes the badges look broken | low |
| Pinned tool tiles | star toggles top-right, one row | three rows, uneven widths (Convert wider than Browser; second row misaligned) | Ragged grid at 1440 | low |

## MISSING with stated reason (not a FAIL)
- Mode badges on Recent cards: intentionally hidden until modes exist (`HOME_MODE_BADGES_ENABLED = false`); builder did not show a fake mode badge.
- Continue hero with waveform and "Resume at bar N": not in the fixture shot, so unverified visually. The fix task must re-shoot with a stored resume.
- Create tile strip (Quick photo, Media fix, ...) and Templates/What's new density: prior Home work, out of Round 4 scope.

## UX check
- Next step: Create tiles first, Recent next: obvious. The Today card is below the fold at 1440x900 (usable by scroll). Not re-checked at 1366.
- Priority tier: the pin strip and 5-7 tool tiles sit at Primary level above Today; tools are Secondary. Recommend collapsing tools into one pinned row.
- Registry: pins and the week chip could not be checked from the shots; fix task asks the builder to confirm a "Pin tool" command exists in src/shared/commands.ts.
- Keyboard/focus: not evidenced in the shots. The fix task asks for a Tab-walk line in its harness.

## Follow-up
planning/queue-b/3554h21a-FIX-UIREVIEW-UX-home-today-round4.md, then a new review 3554h21b-UIREVIEW-UX-home-today-round4 must follow (review-loop cap: one fix round, then queue-hold).
