# UIREVIEW-R12b-EP2-modulation-follower-engine — Audio follower card (Modulation dialog)

Agent: claude-opus
Result: done (verdict PASS; no fix task queued)

## Journey status
Music Studio mixer → Modulation… → Audio follower: add, pick source, set attack/release, pick target, read notices.
No regression; every stage works on the current develop HEAD (19a12e2b9 + build).

## Context
The follower card was first reviewed in UIREVIEW-R12b-combined-1 (FAIL medium: F1 raw effect id, F2 unplayable
targets offered, F3 unboxed "plays before" notice), then fixed in FIX-R12b-combined-review (7ba1a238d) and
extended by R12b-EP2-follower-effect-targets (effect / master targets). This review re-checks the
card on current HEAD, including the longer picker with a High pass on Pad and on Master (the manager decision). The
existing check `planning/app/checks/uireview-mixer-modulation-follower.mjs` already covers checkpoint 1
(Kick → Pad volume; later-track and removed-track followers; card in all 7 themes at both sizes), so it was re-run
unchanged rather than duplicated.

## Evidence (real output)
- `npm run build` → ok (renderer built in 1.30 s).
- `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-mixer-modulation-follower.mjs 1366x768`
  → 10/10 PASS, `passAll` (dialog [373,93,620,583] inside win [1366,768], scrollW 571 = clientW 571).
- Same at `1440x900` → 10/10 PASS, `passAll` (dialog [410,129,620,642] inside win [1440,900]; the window really is
  1440x900 now, harness note H1 from the earlier review is fixed).
- `npm run typecheck` → clean.
- `node --import ./test/ts-hooks.mjs --test test/modulationFollowerDialog.test.tsx test/offlineHelp.test.ts` → tests 4, pass 4, fail 0.
- Shots (re-shot this session): `planning/app/shots/uireview-mixer-modulation-follower-{top,later,removed}-mirage-{1366x768,1440x900}.png`,
  `...-card-{studio,hardware,light,gray,pink,hc}-{1366x768,1440x900}.png`, JSON `...-{1366x768,1440x900}.json`.
  Read: top-mirage-1366, later-mirage-1440, card-hc-1366, card-light-1440, card-pink-1366, card-hardware-1366.

## Difference table
| Element | Expectation | App | Fixed / reason |
| --- | --- | --- | --- |
| Type badge | names the type like the Type list | "Audio follower" pill (was "Follower", low hold) | ok (fixed earlier) |
| Header row | name, badge, On, Bipolar, Remove modulator | as expected, one row, no wrap at 620 px | ok |
| Listens to / Attack / Release | one row, one label baseline | labels on one baseline (earlier ~7 px offset, low hold, gone) | ok |
| Source picker | tracks only, plain names | Kick, Pad, Later vocal; removed source reads "Removed track" | ok |
| Modulate picker | only playable targets, plain effect names | Kick follower: Pad · Pan, Pad · High pass · Frequency/Slope/Dry-wet, Later vocal · Volume/Pan, Master · Volume, Master · High pass · …; no "Kick ·", no "highpass"; last-track follower: Master only | ok |
| "Plays before" notice | shared boxed notice | `ui-notice is-inline ui-tone-neutral` with ⓘ, inside card width | ok |
| Removed-source notice | shared boxed notice | boxed ⓘ "The track this follower listens to was removed. Choose another source track." | ok |
| Dialog fit | inside window, no horizontal overflow | inside at both sizes; vertical scroll only (list 757 px in 461/520 px) | ok |
| Themes (mirage, studio, hardware, light, gray, pink, hc) | readable text, visible sliders/toggles/selects | all readable; light has good contrast; hc keeps strong borders on the bar; pink tints the card surface | ok |
| Target label ("Pad · Volume") | reads as the row's heading | regular weight label above Depth; readable but not visually grouped with its Remove button | low, hold (no fix: review-loop cap, no confusion in use) |
| Help | real shot of the follower card | `docs/help/music/images/modulation-follower.png` already in docs/help/music/modulation.md (light, boxed notice visible), offline help test passes | ok (no change needed) |

## Verdict
PASS. No high or medium differences; one low item held. No fix task queued (review-loop cap also already used by
FIX-R12b-combined-review).

## Deviations
- Checkpoint 1: the existing follower check already did everything the checkpoint asks; re-run instead of extended.
- Checkpoint 2: help shot + offline help were done in UIREVIEW-R12b-combined-1; verified, not re-generated.

## Not done / follow-ups
None.
