# FIX-MIX-v3-meters-loudness-review

Agent: claude-opus
Result: done

## What and why
Fixes from planning/reports/UIREVIEW-MIX-v3-meters-loudness.md (boards MixerV3.png, MixerV3-mastering.png).
Touched modules: renderer music mixer (mixer.css, mixerViews.tsx), help docs/help/music/mixer-views.md, test/mixerV3MetersLoudness.test.tsx. No engine, main or protocol change.

1. **(medium) Pk / RMS row never clips** — `.mx-pkrms` (mixer.css) no longer uses `nowrap; overflow: hidden` on the row. It is `flex-wrap: wrap` with `justify-content: space-between`; each value stays on one line (`white-space: nowrap`). On wide strips (>= ~104 px) Pk and RMS sit side by side as on the board. On slimmer strips (84 px Mix-page minimum at 1366x768, the 92 px master) RMS wraps under Pk rather than being cut. `.mixer.narrow .mx-pkrms` is now hidden (60 px strips), the same as `.mixer.docked`. This matches the parent report's "hidden on docked/narrow".
2. **(low) One Measure on screen** — dropped the Measure button from `LoudnessHistoryCard` (Mastering console). Clear history stays there. The LUFS card's Measure (`mixer-loudness-measure`, command `music.masteringScopes`) is the only one left.
3. Re-shoot: **harness paused** (planning/NO-APP-HARNESS). Judged from code and tests. The longest value text, "RMS -18.2" at --font-xs (about 55 px), fits a single line on 84 px and 92 px strips. When both values don't fit on one line, the wrap puts them on two.
4. Help updated: the row wraps on slim strips and is hidden on narrow and docked; the Mastering card has Clear history, and Measure is on the LUFS card.

## Commits
See git log: `FIX-MIX-v3-meters-loudness-review: ... (Claude)`.

## Tests (real output)
- `npm run typecheck`: `tsc --noEmit` with no errors.
- `node --import ./test/ts-hooks.mjs --test test/mixerV3MetersLoudness.test.tsx`: tests 5, pass 5, fail 0. New: "Pk / RMS row never clips: wraps on slim strips, hidden on narrow and docked" (CSS rule assertions). The card test also asserts that no `mixer-loudness-history-measure` renders and that Clear history does render.
- AGENT-PROMPT UI gate set (qaUi, shortcutSnapshot, automation*, uiSecurity*): tests 113, pass 113, fail 0.
- Full `npm test` (CSS change rule): tests 7544, pass 7532, fail 0, cancelled 0.
- `npm run docs:map:check` reported stale, so I ran `npm run docs:map` (3248 inventoried files) and committed the result.

## Decisions
- The follow-up re-review already exists, written by the manager: planning/queue/2160a09b-UIREVIEW-MIX-v3-meters-loudness-b.md (Depends: this task). I did NOT write planning/queue-hold/2160a09b-UIREVIEW-MIX-v3-meters-loudness-fix.md, because two reviews for the same fix would break the review-loop cap. That makes checkpoint 5 done by the existing file.
- I chose wrap over a value-only form so the "Pk"/"RMS" labels stay readable on every strip that shows the row (the safest option for the board's look).

## Follow-ups
- None new. Out-of-scope items from the review (reference comparison, mon-bar/VCA loudness readouts) stay with their own tasks.
