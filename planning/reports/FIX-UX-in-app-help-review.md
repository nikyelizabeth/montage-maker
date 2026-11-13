# FIX-UX-in-app-help-review

Agent: claude-opus
Result: done
Journey status: no journey stage regressed; Help/Show me on Home, Video and Music Arrange work (harness below).

## What / why
Fixes the two medium findings and three lows of planning/reports/UIREVIEW-UX-in-app-help.md against NotifyHelpV1/V2.
Touched modules: renderer help (`src/renderer/src/help/TutorialPanel.tsx`, `TourOverlay.tsx`), help rules in `src/renderer/src/styles.css`, shared tour texts `src/shared/tours.ts` (text only), `test/help.test.ts`, `docs/help/settings/in-app-help.md`, new harness check `planning/app/checks/ux-in-app-help-fix.mjs`.

1. Search field under the tabs on every tab (For this screen, Guides, Shortcuts), `data-testid="help-search"`. Typing on any tab lists matching guides (`help-search-results`), Enter opens the first one, Esc clears; "← Results" returns from an opened guide. Guides tab without a query keeps the full list. Placeholder `Ask or search help… e.g. “how do I export?”` as on the board.
2. Show-me callout: Back / Next only (right-aligned) plus one ✕; Esc still ends it. Removed Skip tour and Restart, and the `title` tooltips on Back/Next (the duplicate "Next step" tooltip); ← → stay as `aria-keyshortcuts`. Card width 340 → 300 px. All 39 tour step texts rewritten to one short sentence (≤ 80 chars); the not-found note shortened. New assertion in help.test.ts keeps it that way.
3. Lows: footer "Works offline · guides ship with the app"; boxed keycaps in SHORTCUTS HERE / Shortcuts tab (border, radius-sm, panel-2 tokens).

## Codex decisions
- `src/shared/tours.ts` and `test/help.test.ts` are outside the Owns line, but checkpoint 2 explicitly asks to tighten the step texts, which live there. Text-only edit; `git diff develop...lane-b` shows no lane B change to these files.
- `docs/help/settings/in-app-help.md` updated (help rule: user-visible change needs its help page).
- Ran the full npm test because styles.css changed (manager rule 2026-11-10 00:50), although the task asks for help tests only.

## Checks (real output)
- `npm run typecheck`: ok (twice, last after the final edit).
- `node --import ./test/ts-hooks.mjs --test test/help.test.ts`: tests 6, pass 6, fail 0.
- `npm test`: tests 4039, pass 4036, fail 0, skipped 3.
- `npm run build`: ok.
- `npm run docs:map:check` reported stale; `npm run docs:map` regenerated (1776 files), committed.
- hw.ps1 check `ux-in-app-help-fix.mjs` (1366x768): 16/16 PASS — search under tabs on all 3 tabs, footer, keycaps boxed, typing on For this screen shows 15 results, Enter opens "Export, estimates and equal parts", callout buttons [✕, Back, Next] with no tooltips on Back/Next, body one sentence, card 300×164 inside the window, Esc closes, Music Arrange help heading "Music Studio · Arrange" with search + footer. (First two runs failed only on the check's own Music-navigation selector; fixed in the script.)
- hw.ps1 check `ux-in-app-help.mjs` (1440x900): 8/8 PASS, re-shot the review's five 1440 shots.
- The final placeholder text change was made after the shots (shots show `Ask or search help…`); typecheck re-run after it.

Screenshots: planning/app/shots/ux-in-app-help-fix-{screen,search,show-me,music-arrange}-mirage-1366x768.png, ux-in-app-help-{screen,guides,shortcuts,show-me,ctrlk-help}-mirage-1440.png.

## Board vs app (read both images: NotifyHelpV1.png, NotifyHelpV2.png vs the shots above)
| Element | Board | App | Status |
|---|---|---|---|
| Search field | under the tabs, every tab | under the tabs, every tab, filters + Enter jumps | fixed |
| For this screen (Music Arrange) | Music Studio · Arrange: Record a take, Comp, Loop, Freeze | same four items and heading | match |
| Shortcut keycaps | boxed keys in 2 columns | boxed keys in 2 columns | fixed |
| Footer | Works offline · guides ship with the app | same text at panel bottom | fixed |
| Show-me callout | SHOW ME · STEP n OF m, title, one sentence, Back / Next | same; plus one ✕ (task: "close via Esc or one X") | fixed |
| Show-me spotlight | glowing ring on target, dimmed page | accent ring + dim | match (colour = accent token) |
| Panel header | title and tabs on one row | title row, then tab row | low, Flexible (placement), not changed |
| Panel chrome | inset rounded card | flush dock | low, Flexible, not changed |
| Show me / Open the demo project buttons | not on board | kept | intentional (never remove features) |
| Notifications column | beside Help | deferred to 3554d | MISSING (manager decision) |
| 1366 width | — | Help panel covers the right end of the studio bar | known Home/studio header overflow, not this task |

Only the Mirage theme was shot (task asks for one studio + 1366; all-themes review belongs to the follow-up review).

## Follow-ups
- planning/queue/3554c1b-UIREVIEW-UX-in-app-help1a.md (already queued) reviews this fix; review cap: last round.

## Not committed (dirty on entry, not mine)
package-lock.json, planning/CURRENT-RULES.md, planning/roadmap/RELEASE-MAP.md, planning/app/shots/daw-e3b-*.png, deleted planning/queue/* files, Testing/, test/j2kProbe.scratch.test.ts, vendor/ffmpeg-public-safe/.
