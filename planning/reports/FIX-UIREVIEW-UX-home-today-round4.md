# FIX-UIREVIEW-UX-home-today-round4

Agent: claude
Result: done (Continue-hero re-shot not possible with this fixture; carried to the review, see Not done)

## What changed
| Checkpoint | Change |
|---|---|
| 1 Help text | The TOOLS paragraph and the Storage "Clean-up never deletes..." paragraph are gone from the Home body. Both now sit behind the shared `InfoTip` (src/renderer/src/components/InfoTip.tsx) next to the section titles. Deviation: the shared component draws an "i" button, not a "?"; I reused it instead of adding a new control. |
| 2 Duplicate controls | Removed the "★ Library ★ Jobs" pinned strip. Pinned tools already sort first inside the single tools grid (`pinsFirst`), stars stay as the toggle. Library and Jobs tiles are filtered out of the Home tools grid, so each page opens from the one right-column card (live info + button). Choice recorded: keep the cards (they show content), drop the tiles. New command `home.pinTools` ("Pin tools to Home...") in src/shared/commands.ts, run in App.tsx: opens Home and focuses the first tool star; the star calls the single `toggleHubToolPin` store function. Command-search only (no menu), listed in docs/spec/2026-11-03-ui-command-map.md and the shortcut snapshot fixture. |
| 3 Health badge vs type chip | Already fixed by the existing wrapping `.hub-recent-badges` row: re-shot shows "Music" and "healthy" / "1 missing clip" side by side, no clipped sliver. No code change. Type label stays bottom-left of the thumbnail (not top-left like the board): left as is, low. |
| 4 Tools grid | `.hub-tiles` is now a CSS grid (`repeat(auto-fill, minmax(190px, 1fr))`), tiles fill their cell: harness measured four equal 207 px tiles. Recent-card placeholder (no art) now uses the accent gradient instead of flat black (locked cards stay black). |
| 5 Re-shoot + Tab check | Re-shot planning/app/shots/fixtures/home-today-round4.png (read; badges, tools, Today, info tips all visible, nothing clipped). Added a DOM tab-order check (Create 15 < Recent 23 < Tools 28 < Today 36). A synthetic key walk was tried first, but focus does not take in the harness window, so the check reads the tabbable sequence instead. |

## Difference table (re-check)
| element | board | app now | status |
|---|---|---|---|
| Tools help text | none | behind "i" | fixed |
| Duplicate Library/Jobs | once | once each (card) | fixed |
| Health badge vs chip | side by side | side by side | fixed |
| Recent thumbnails without art | gradient | gradient | fixed |
| Tools grid alignment | one grid | equal tiles | fixed |
| Continue hero + "Resume at bar N" | present | not shown (needs a real project open + resume file) | MISSING, not verified in a shot |
| Type label top-left | top-left | bottom-left | left as is (low) |

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/homeTodayCard.test.ts test/commands.test.ts test/shortcutSnapshot.test.ts test/hubToolPins.test.ts`: tests 29, pass 29, fail 0.
- Full `npm test` (CSS changed): tests 3863, pass 3860, fail 0 (3 skipped: native toolchain absent). First full run had 3 failures (command map doc, snapshot fixture, homeTodayCard source assertions); all three updated for the new command / removed strip and now pass.
- `npm run docs:map` regenerated docs/MAP.md; `npm run ui:inventory` regenerated the inventory fixture ("no missing menu items or shortcuts").
- Harness: `hw.ps1 check planning/app/checks/ux-home-today-round4.mjs` after `npm run build`: 12/12 PASS (no strip, one Library and one Jobs entry point, help text gone and 2 info tips, equal tile widths, tab order, mode badges hidden, week hideable).

## Not done
- Checkpoint 5 Continue hero: the harness fixture has no open project/resume hero, so the "Resume at bar N" view was not re-shot. Existing harness count (resume seeded) is unchanged. Per the review-loop cap this goes to the next review / queue-hold, not a new fix round.
- Home UI baselines (test/ui/baselines/home-*) were already dirty before this task and are Must-not-touch; Home visuals changed (tools grid, no strip), so a manager-signed baseline refresh is needed before the next `qa:ui`.
- Pre-existing dirty files (planning/*, baselines, MAP-unrelated reports) were left uncommitted.

## Follow-ups
- Review `3554h21b-UIREVIEW-UX-home-today-round4` must follow (queue file not created by me: the task text names it and the runner owns queue order; if missing, manager adds it).
