# UIREVIEW-MIX-v3-sends-inserts

Agent: claude-opus
Result: done
Verdict: **PASS** (no high, no medium; 10 lows for the manager)
Reviewed: commit b3d0a4e6e (MIX-v3-sends-inserts), independent reviewer (did not build it).

## Evidence used

- Boards read as images: `planning/designs/concept/MixerV3.png`, `planning/designs/concept/MixerV3-inspector.png`.
- App shots: **none exist — harness paused** (planning/NO-APP-HARNESS). The parent report lists no shots. Judged from code
  (`src/renderer/src/components/music/mixerSends.tsx`, `InsertStrip.tsx` `StripChips` + `fxMoveBy`, `Mixer.tsx` `SendArea`,
  `mixer.css` lines 410–433, `src/shared/commands.ts` 2 new ids) and the parent's test output (mixerV3SendsInserts 5/5,
  full npm test 7532/7520 pass 0 fail). No fidelity side-by-side composed (no app image to compose).

## Scope reviewed

Top-30 items 11 (strip sends: destination, numeric level, Pre/Post) and 12 (insert grip/reorder + BYP on the strip).
The inspector column ("Channel · Vox"), slot search/Favorites/chain preset and bus send highlight are other items
(MIX-v3.1-inserts / MIX-v3.1-routing / channel inspector) and are not failures of this slice.

## Difference table

| # | Element | Board | App (from code) | Difference | Severity |
|---|---|---|---|---|---|
| 1 | Send row line 1 | `Reverb  -18.0` (name left, mono dB right) | `.mx-send-open`: name (ellipsis) left, dB right, tabular nums | dB uses UI font with tabular figures, not mono | low |
| 2 | Send row line 2 | text `Post-fader · → Reverb` | small **Post** / **Pre** toggle + level bar on the same line | text replaced by a toggle; "→ name" echo dropped (name already on line 1, 92 px strip). Better: one click Pre/Post, one undo | low (accepted deviation) |
| 3 | Pre send colour | `Pre-fader ·` in muted text | Pre toggle in `--warn` colour + border | Pre stands out more than on board; reasonable (cue-safe signal) | low |
| 4 | Level bar under send | thin bar under each send | bar beside Pre/Post (`flex:1`) | bar shorter (shares line with toggle) | low |
| 5 | Two sends on a strip | Snare/Vox lead show 2 stacked sends | SEND_SLOTS = 2 rows, third+ fold into `+n more` | matches | — |
| 6 | Highlighted send (bus selected) | `Reverb -8.0` boxed in accent | not built | MISSING-with-reason: MIX-v3.1-routing scope | low |
| 7 | Insert grip | `⋮ EQ` | `.mx-chip-grip` ⋮, drag to reorder; Alt+Up/Down on the chip | matches; grip is `aria-hidden` and the keyboard path is only in the tooltip | low |
| 8 | Bypassed insert | `De-ess BYP` struck through | BYP badge always shown when off (warn), strike-through; on hover/focus for active inserts | matches board | — |
| 9 | BYP / drag on a locked strip | — | Pre/Post is `disabled` when locked, but BYP is only disabled when the effect is unavailable and chips stay `draggable`; the model refuses and the reason line explains | inconsistent lock affordance (toggle disabled vs. click-then-refuse) | low |
| 10 | BYP hit target | small badge | 12 px tall button, invisible (opacity 0) until hover/focus | tiny target; on touch (no hover) an active insert's BYP is invisible but still clickable at the chip's right edge | low |
| 11 | Send area height | sends block sized to content | every standard-width strip (and master spacer) reserves 70 px (was 36 px) so faders align | +34 px per strip; at 1366×768 faders shrink toward the minimum and then the panel scrolls (by design, "faders fill the panel; scrolls below this height") — **unverified, harness paused** | low |
| 12 | Inspector Effects / Sends lists | `Channel · Vox` column | `Effects on <track>` dialog (bypass, ↑↓, remove; send slider, Pre/Post, remove), opened from chips and send rows | MISSING-with-reason: channel inspector not built (separate item); function reachable | low |
| 13 | Inspector slot search / Favorites / chain preset | present | not built | MISSING-with-reason: MIX-v3.1-inserts | low |
| 14 | Default Mixing console sends collapsed (`SENDS ▸`) | MixerV3.png collapsed | existing section collapse unchanged | not this slice | — |
| 15 | Clip content (thumbnails/waveforms) | — | mixer only, untouched | n/a | — |

## UX checks

- **Duplicate controls**: Pre/Post and bypass now exist on the strip and in `Effects on <track>`; both run the same
  model ops (`setSend`, `setInserts`) — several access points to one operation, not duplicate implementations. OK.
- **Priority tier**: destination + level + Pre/Post on wide strips (Primary, board shows them); narrow/docked keep plain
  bars (compact tier). BYP hidden until hover on active inserts keeps the strip calm. OK.
- **Labels**: "Post"/"Pre", "BYP", "+n more", tooltips spell out pre/post-fader and Alt+Up/Down. Clear.
- **Command registry**: `music.fxMoveEarlier` / `music.fxMoveLater` registered (Tools, held, Ctrl K reachable). Strip
  toggles are per-strip controls over existing ops. Not in Edit › Mixer menu (menuModel outside parent Owns) — low,
  already listed in the parent's follow-ups.
- **Undo**: every strip action is ONE command with a named label ("Move insert", "Bypass insert", "Enable insert",
  setSend) — matches the dialog. Covered by parent tests.
- **Keyboard/focus**: BYP and Pre/Post are focusable shared `Button`s; BYP appears on `:focus-within`; Alt+Up/Down
  reorders with `preventDefault`; chip key is the insert id so focus follows the moved chip. Grip not keyboard-reachable
  (alternative exists). OK.
- **Clutter / 1366×768**: see #11; acceptable by design, verify when the harness resumes.
- **Shared components**: `Button` from `ui`, no raw `<button>` in new code (the existing `hit` helper's raw button
  pre-dates this task). Tokens only (`--warn`, `--muted`, `--border`, `--accent`, `--font-xs`). OK.

## Lows for the manager (no fix task: PASS)

1. Disable (or `aria-disabled` with lock reason) chip BYP and drag on a locked strip, like Pre/Post (#9).
2. Show BYP on touch/coarse pointers (`@media (hover: none)`) or keep it visible at low opacity (#10).
3. Mono font for send dB to match the board (#1).
4. Expose the insert grip's keyboard path in the help page or a "?" popover, not only the tooltip (#7).
5. 1366×768 harness shot of a 14-strip mix when the harness resumes (#11).
6. Edit › Mixer menu entries for the two move commands (menuModel owner).
7. Bus send highlight (MIX-v3.1-routing) (#6).
8. Channel inspector column (#12) and slot search/Favorites/chain presets (MIX-v3.1-inserts) (#13).
9. Pre colour: consider muted text like the board if warn reads as an error (#3).
10. Real app shots in all themes once NO-APP-HARNESS is removed (all-themes gate).

## Tests

Not run (review-only task, Must-not-touch src/test). Relied on the parent's quoted output: typecheck clean;
mixerV3SendsInserts 5/5; gate set 113 pass; full npm test 7532 / 7520 pass, 0 fail, 12 skipped; build ok.

Harness paused: no app screenshots taken or reviewed.

Next: manager SIGNOFF.
