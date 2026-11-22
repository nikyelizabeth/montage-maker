# FIX-UIREVIEW-R12b-surround-panner

Agent: claude-opus
Result: done

Re-promoted 2026-11-22 (claude-opus): the fix (bc2dae3f7) is already on HEAD 048249d22 (`git merge-base --is-ancestor bc2dae3f7 HEAD` exit 0); `sliderHandledKey` is still wired in `src/renderer/src/useShortcuts.ts:46`. Re-run of `node --import ./test/ts-hooks.mjs --test test/surroundPannerKeys.test.ts`: tests 3, pass 3, fail 0. No code change, so no build/harness re-run. Closed without redoing verified work.

## What / why
Fixes the high and medium findings (1-5) of planning/reports/UIREVIEW-R12b-surround-panner.md. I also fixed low finding 9 because it sat on the same lines. Low findings 6-8 stay in queue-hold/3713c1e2-POLISH-R12b-surround-panner.md.

| # | Finding | Fix |
|---|---|---|
| 1 (high) | Arrow / Home keys on the focused pad also ran the music locate shortcuts | **General rule** in the one global shortcut listener (`src/renderer/src/useShortcuts.ts`, new `sliderHandledKey`). The dispatcher skips a key when the focused target is inside `role="slider"`, the slider already called `preventDefault`, and no Ctrl/Alt/Meta is held. Keys a slider ignores still reach the shortcuts, and Ctrl+Z still undoes. The pad calls preventDefault for every key it handles. |
| 1 (follow-on) | Did Strip / EqCurve sliders have the same problem? | Yes. The shared `Fader`/`Knob` (`ui/Controls.tsx`, used by Strip), the EqCurve band and pass nodes, and the transport/arrangement playhead rulers (`usePlayheadScrub`) all call preventDefault on their arrows, so the global locate shortcut used to run too. The same rule now covers all of them with no change to their files. Range inputs (`Slider`) were already covered by the `INPUT` typing rule. |
| 2 | Up/Down changed elevation on layouts without height speakers | New pure `padKeyEdit(key, shift, cur, hasHeights)`: Up/Down return null when the layout has no height speakers (LCR/5.1/7.1), so the key is not handled and elevation stays 0. The pad tooltip names Up/Down only on 7.1.4. |
| 3 | A locked track's panner stayed live, with an alert on every key | `aria-disabled` on the pad, opacity 0.5, a not-allowed cursor, and all sliders `disabled`. The wrapper and pad tooltip say "<name> is locked. Unlock the strip to change it." (the same text as the mixer). The readout ends in "· locked". `edit()` returns before any draft or lane write, so there is no alert. |
| 4 | The 168 px pad did not fit the roughly 150 px lower panel at 1366x768 | The pad edge is `padSizePx(width, visible height)`, clamped to 120-168 px with the viewBox kept. It is measured with a ResizeObserver on the panner and on every vertically clipping ancestor (the smallest `clientHeight` − 16 wins). At 1366x768 the pad is 134 px and shows whole. |
| 5 | At 200 % the Inspector scrolled sideways and the readout was clipped | The panner grid column is `minmax(0, 1fr)` with `min-width: 0` and `max-width: 100%`, and the readout wraps (`overflow-wrap: anywhere`). The Inspector body's scrollWidth now equals its clientWidth (226/226). |
| 9 (low) | Releasing Shift during a held arrow split the gesture into two undo steps | The wrapper commits only on the key-up of a gesture key (arrows, Home/End, Page keys). |

## Harness (planning/app/checks/r12b-surround-pan.mjs, extended with the review probes)
`npm run build`, then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-surround-pan.mjs`: **PASS** (`"fails": []`), at both 1366x768 and 1440x900. Verbatim from the run:
- Keys (5.1): left1 "15° left", left2 "20° left", right "15° left", up "15° left, elevation 0°", home "front, elevation 0°"; `playheads: ["0","0","0","0","0","0"]` (the transport ruler's aria-valuenow did not change).
- 1366x768 at 100 %: `pad: 134, visible: [566,716,…], whole: true, readoutInside: true, hScroll: false` (lower-body clientHeight 150). At 1440x900 the pad is 168 and shows whole.
- 1366x768 at 200 % (Mirage, Light, HC): `readoutInside: true, hScroll: false` with inspector-body cw 226 / sw 226. The pad is at its 120 px minimum (240 device px).
- Locked track: `ariaDisabled: "true"`, title "Locked 2 is locked. Unlock the strip to change it.", before = during = after = "Azimuth front · LFE on its own channel · locked", `alerts: []`, `sliderDisabled: [true,true,true]`.
- The existing probes still pass: flag off, Labs flag, the 5.1 speakers, two nudges add up to 10° left with no flash-back, stereo input dots, 11 px labels, Spread commit on key up, double-click reset commit.

## UI self-review (shots read)
| Shot | Check | Result |
|---|---|---|
| r12b-surround-1366x768-mirage.png | the whole pad shows in the lower panel, with the focus ring | OK: all of L, C, R, Ls, Rs are visible and the ring is drawn |
| r12b-surround-1366x768-light.png / -hc.png | token colours, contrast | OK, the same as before the fix |
| r12b-surround-1366x768-locked-mirage.png | the locked pad looks disabled | OK: dimmed, and the readout ends in "locked" |
| r12b-surround-1366x768-{mirage,light,hc}-200.png | no horizontal overflow from the panner | OK for the panner. At 200 % on 1366x768 the whole Music studio leaves only about 104 px for the lower panel, and music-main itself scrolls sideways (sw 323 > cw 250). The review already recorded this as app-wide, outside this control. |
| r12b-surround-1440x900-*.png | regression | OK: the pad is 168 px |

The pad at 134 px is about 80 % of its earlier size. The 11 px speaker labels stay readable.

## Tests
- `node --import ./test/ts-hooks.mjs --test test/surroundPannerKeys.test.ts`: tests 3, pass 3, fail 0 (padKeyEdit elevation rule, padSizePx clamp, sliderHandledKey).
- `npm run typecheck`: clean.
- `npm run build`: built.
- Full `npm test` (once): tests 5734, pass 5724, fail 0, skipped 10.

## Decisions
- Finding 1: I used the general dispatcher rule ("a focused slider that handled the key keeps it") rather than `stopPropagation` in the pad, because it also fixes the shared Fader/Knob, EqCurve and the playhead rulers. Sliders that do not handle a key are unchanged.
- The " · locked" readout suffix is there so the locked state is visible without hovering for the tooltip.
- The harness hScroll check looks only at the Inspector column. The studio-wide 200 % scroll is not this control's defect.

## Commits
- this commit

## Follow-ups
- None new. Low findings 6-8 stay in queue-hold/3713c1e2-POLISH-R12b-surround-panner.md, and finding 9 there is now done.
