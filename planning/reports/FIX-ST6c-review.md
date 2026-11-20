# FIX-ST6c-review — Timecode sync section: Follow / Send LTC cards, aligned grid

Agent: claude-opus
Result: done

Re-promotion note (2026-11-20, claude-opus): the runner promoted this task again after completion. Fix 432c32167 is on HEAD (`git merge-base --is-ancestor` exit 0); review UIREVIEW-ST6c-fix 41ce6d84a PASS; polish stays in queue-hold/3587cb1c (loop cap). `test/timecodeSyncSettings.test.ts` re-run: 10 pass / 0 fail. No code change.

## Journey status
Music Studio sync journey unchanged and still passing: follow LTC in loopback locks at 01:00:01:xx, timecode − offset = playhead, back to Off ends the loopback (in-app check 27/27 at 1366x768). No behaviour change: same settings, same testIds, same disabled rules, MTC leader still hidden, varispeed still "video player only".

## What / why
Fixes the two medium rows of planning/reports/UIREVIEW-ST6c-timecode-sync-app-wiring-and-ui.md on Settings > Audio & MIDI > Timecode sync, against SettingsV2.png (latency-test card pattern).
- Touched modules: renderer music settings view (`components/music/TimecodeSyncSetup.tsx`, `AudioDeviceSetup.tsx` display wording only), `styles.css` (new `.mu-sync*` rules only), harness check `planning/app/checks/st6c-timecode-sync.mjs`, help images `docs/help/music/images/timecode-sync*.png`, `docs/MAP.md` (regenerated: inventory hash only).
- Reuses shared Card, Switch, Badge, Select, TextField, TimecodeField, Notice, Button, InfoTip; tokens only (`--space-*`, `--font-xs`, `--accent-2`, `--muted`, `--radius-pill`, `--hit-target-min`). No new component.

Changes
1. Two shared `Card` groups, each a `role="group"` labelled by its eyebrow: **Follow** (Follow, LTC input / MTC input, Frame rate, Start offset; then Source offset (i), Freewheel, Jump threshold, Resolve (i) when following) and **Send LTC** (Switch in the card header on the right, LTC output channel, LTC level, User bits, main-mix Notice).
2. Footer row under the cards: status chip (shared Badge with a dot, tone idle neutral / locking accent / locked ok / freewheel warn) + details text on the left, Test loopback on the right (like the board's "Run again").
3. Aligned grid: Follow card 4 columns (3 × 1fr + 1.25fr so "Jump (music and video)" fits beside its (i) at 1366), Send LTC card 3 equal columns. Inputs fill their column (number fields as wide as the selects: 179 px = 179 px measured). Each (i) sits 4 px right of its own field (measured).
4. 12 px (`--space-2` + section gap) more space under the TIMECODE SYNC heading. NOT BUILT YET "Clock-source selection" now reads "Audio clock source (word clock)" (display mapping in AudioDeviceSetup; `src/shared/audioDevices.ts` is Must-not-touch).
5. Harness: new layout assertion (2 cards, switch in leader card header, (i) ≤ 16 px from field, number field width = select width, footer row), live "Locked" chip shot during loopback, Follow=Off and Follow=MTC shots, keyboard focus ring on a field (mirage + hc). Shots now scroll only the Settings pane, so the dialog title stays in frame.

## Commits
See CODEX-LOG line / git log (single commit for this task).

## Tests (real output)
- `npm run typecheck`: pass (tsc --noEmit, no output).
- `node --import ./test/ts-hooks.mjs --test test/timecodeSyncSettings.test.ts`: tests 9, pass 9, fail 0 (no DOM assertions there; nothing to update).
- Full `npm test` (CSS changed, manager rule 2026-11-10 00:50): tests 4465, pass 4462, fail 0, skipped 3.
- `npm run build`: ok. `npm run docs:map:check` was stale after the source edits; `npm run docs:map` regenerated it (only the inventory SHA line changed).

## In-app checks (MM_TEST_WINDOW_MODE default = desktop)
- `hw.ps1 check planning/app/checks/st6c-timecode-sync.mjs 1366x768`: **27/27 ALL PASS** (incl. "footer status chip shows Locked with the timecode": `Locked 01:00:01:20 · drift -79.6 ppm · Leader sending 01:00:01:21`; layout `{"cards":2,"switchInHead":true,"tips":[4,4],"free":179,"rate":179,"footer":true}`; focus ring solid 2px in mirage + hc).
- `hw.ps1 check ... 1440x900 --shots`: **16/16 ALL PASS** (first run 15/16: mirage focus-visible false because focus was read before the shot turned on DevTools focus emulation; the check now focuses → shoots → reads; rerun green).
- Shots (planning/app/shots/): `st6c-sync-{mirage,studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png`, `st6c-sync-locked-mirage-1366x768.png`, `st6c-sync-follow-off-mirage-*.png`, `st6c-sync-follow-mtc-mirage-*.png`, `st6c-sync-focus-{mirage,hc}-*.png`.
- Help images refreshed: `docs/help/music/images/timecode-sync.png` (mirage 1440x900), `timecode-sync-light.png` (light 1440x900).

## Board vs app (SettingsV2.png vs st6c-sync-mirage/hc/light shots, read by me)
| element | board | app | status |
|---|---|---|---|
| Sub-feature grouping (was MEDIUM) | Latency test in its own bordered card, eyebrow title, action on the right | "FOLLOW" card (reader + chase) and "SEND LTC" card (leader + main-mix warning), each a shared Card with an accent eyebrow | **fixed** |
| Status + action row | "Round trip … " text left, "Run again" right | Status chip (dot + "Waiting for timecode" / "Locked") + details left, Test loopback right, one row under the cards | **fixed** |
| Grid alignment / empty cells (was MEDIUM) | Rows filled edge to edge, inputs full width | Follow card 4 aligned columns, both rows full when following; Send LTC 3 full columns. Number fields fill their column. No row with 2 empty cells | **fixed** |
| (i) next to its field (was MEDIUM) | n/a | Source offset (i) and Resolve (i) 4 px right of their field | **fixed** |
| On/off control in card header | Switch toggles, right-aligned | Shared Switch at the right of the SEND LTC header (hidden label "Send LTC (leader)") | fixed |
| Heading spacing (low) | ~16 px under sub-heading | ~12–16 px gap before the Follow card | fixed |
| Status chip with dot (low, optional) | "Saved" chip with dot | Badge chip with dot, colour by state, words always shown | fixed |
| NOT BUILT YET wording (low) | n/a | "Audio clock source (word clock): planned" | fixed |
| Section heading style (low, accepted) | Sentence-case sub-heading | Uppercase "TIMECODE SYNC" like the other Audio pane headings | MISSING by manager decision (keep uppercase) |
| Follow = Off | n/a | Follow, Frame rate, Start offset remain (they also drive the leader); one empty cell in that row | accepted (one cell, not two) |
| Themes | — | mirage, light, hc read at 1366 and 1440: text, borders, switch, chip, warning readable; HC white borders on cards and fields; focus ring visible in mirage and hc | pass |
| Menu row | — | File … Help visible in every shot | pass |

## Codex decision
- Switch instead of Checkbox for Send LTC: shared control, fits the card header with no new control (allowed by the task's manager decision), matches the board's switches. testId `sync-leader-on` kept.
- Help text `docs/help/music/timecode-sync.md` step 4 still says "tick **Send LTC (leader)**"; Owns allowed help images only, so the wording fix is carried in the review file (3587cb1b) for the polish note.

## Follow-ups
- planning/queue/3587cb1b-UIREVIEW-ST6c-fix.md (Opus, independent review; review-loop cap: leftovers go to queue-hold, no new fix round).

## Deviations
- None beyond the Codex decisions above. docs/MAP.md regenerated (hash line only) because CLAUDE.md requires a current map after source changes.
