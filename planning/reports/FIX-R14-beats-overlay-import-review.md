# FIX-R14-beats-overlay-import-review (Release 1.6.16, lane A)
Agent: claude-opus
Result: done
Journey status: Music Studio > Sampler > Sample library > analysed sample > beat strip: select / add / move / delete / make bar start now works with a real mouse; no journey stage regressed (full npm test green).

## What / why
Fixes the findings of planning/reports/UIREVIEW-R14-beats-overlay-import.md (1 high, 3 medium, low items).
Touched modules: renderer `components/music/BeatOverlay.tsx`, `styles.css` (beat-* rules), `components/music/pianoRoll.css` (1 property, deviation), `components/usePopoverPlace.ts` (shared popover hook, 3 lines, deviation), test `musicAnalysisPanel.test.tsx`, harness check `claude-music-analysis-panel.mjs`, help page + COVERAGE + help image, docs/MAP.md (regenerated).

| cp | change | evidence |
| --- | --- | --- |
| 1 HIGH mouse selection | pointerdown selects and records the press; the click that follows a press on the same beat (detail >= 1) no longer toggles it off; a second plain click deselects; after a drag the moved beat stays selected (re-keyed to the new list from `editMoveBeat`'s beats); a drag whose click lands on the empty strip adds nothing; pointer capture on the pressed beat. Keyboard / programmatic clicks (detail 0) still toggle. | unit test "FIX-R14 cp1/cp2" (pointerdown, pointerup, click on `beat-a1-1` -> `beat-bar-start-a1` enabled; second click deselects; drag pointerdown/move/up/click -> moved [0,21600,32000], still selected; drag ending on strip -> nothing added). Fails on the old code (old onClick toggled after pointerdown). Harness: real PointerEvent sequence -> `{"pressed":"true","barStart":true}`. |
| 2 stale selection | selection is stored with the beat list it belongs to (`beats.join(',')`); any change of the list (add, delete, Halve, Double, Reset, undo) drops it; "Undo beat edit" also clears it explicitly. | unit: select, Undo -> both buttons disabled; select, Halve (list rebuilt) -> disabled. |
| 3 strip fits | strip now sits in `.beat-scroll` (min-width 0, max-width 100 %, own horizontal scroll, 4 px side padding so end beats do not create a scrollbar); `.piano-more-body > .sampler-editor` gets `min-width: 0` (the Sampler panel used to grow to ~1180 px because of the zones table). Also fixed in the shared `usePopoverPlace`: every placement lifted `max-height` for a measurement, which clamped the popover's own scroll to 0 - any scroll inside the More popover jumped back to the top (this is why the strip was always cut off at the bottom edge). scrollTop is now kept. | harness 15/15 in all themes: `the whole beat strip (48 px incl. onset ticks) is inside the visible popover body` strip [65,258,528,308] inside visible area [5,5,548,694], scrollTop 408 kept; `samplerEditorW 527 <= bodyClientW 543`, `stripOverflowX 0`. |
| 4 density | Codex decision: a Zoom Select (Fit / 2x / 4x / 8x, shared `Select`) plus a minimum strip width of `MIN_BEAT_PX` (10 px) per drawn beat: at Fit a long file never squeezes beats under 10 px apart, the strip scrolls sideways inside itself, every beat stays a real button (mouse + keyboard reachable). Chosen over "lines + nearest-beat click" because it keeps every beat a focusable button and keeps click-to-add working. | unit "FIX-R14 cp4": 360 beats, 1000 px -> min-width 3600 px, smallest gap 10 px >= 7 px button width, 360 buttons, zoom 4x -> width 400 %. |
| 5 low items | onset ticks dotted (`border-left: 1px dotted`) instead of a solid muted line; focus ring inset (`outline-offset: -2px`) so the scroller never clips it; "Set bar start here" -> "Make bar start" (+ title); "Undo beat edit" title says it undoes strip edits only, not project undo; help page says Ctrl+Z does not undo strip edits. | shots; help page updated. |
| 6 themes | check takes theme (`argv[2]`) and DPR (`argv[3]`); theme applied as skin + light/dark + contrast like the other checks (the old `dataset.theme = <name>` only worked for Light). | runs below. |
| 7 checks | typecheck, test file, full npm test, build. | below. |

## Tests (real output)
- `npm run typecheck` -> `tsc --noEmit` clean.
- `node --import ./test/ts-hooks.mjs --test test/musicAnalysisPanel.test.tsx` -> `tests 6, pass 6, fail 0`.
- `npm test` -> `tests 6018, suites 7, pass 6008, fail 0, cancelled 0, skipped 10`.
- `npm run build` -> built (main, preload, renderer).
- `npm run docs:map:check` was stale after the change -> `npm run docs:map` regenerated (2573 files).
- Harness `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-music-analysis-panel.mjs <theme>`: mirage 15/15, light 15/15, hc 15/15, gray 15/15, studio 15/15, hardware 15/15, pink 15/15, `mirage 1.5` 15/15.

## Shots (read by me)
planning/app/shots/music-beat-overlay-{mirage,light,hc,gray,studio,hardware,pink,mirage-150}.png; help image refreshed with `npm run help:shot -- planning/app/shots/music-beat-overlay-mirage.png docs/help/music/images/detect-tempo-key-chords-beats.png`.

## Difference table (after the fix)
| element | expected | app | status |
| --- | --- | --- | --- |
| mouse selection | click selects, second click deselects | selected after press+click (unit + harness) | fixed |
| stale selection | cleared on list change | cleared (unit) | fixed |
| strip in popover | whole 48 px strip visible | fully visible incl. dotted onset ticks, all 7 themes + 150 % | fixed |
| strip width | follows the popover | 463 px strip in a 543 px body, no strip scrollbar at Fit | fixed |
| popover horizontal scrollbar | none | still there: the Sampler **zones table** (`table.sampler-zones`, caption + row ~1180 px) is wider than the popover | not fixed - outside this task's scope (Sampler zones table, not the strip/waveform); see follow-up |
| density | usable beats on long files | >= 10 px per beat + Zoom, scroll inside the strip | fixed |
| onset vs beat | distinguishable | onsets dotted bottom ticks, beats solid | fixed |
| focus ring | not clipped | inset ring | fixed (not shot: keyboard focus not driven by the check) |
| labels | "Make bar start", undo title | done | fixed |
| selected vs bar start in Mirage/Pink | clearly different | selected 3 px `--accent-2` vs bar 2 px `--accent`; both pink-ish in Mirage/Pink | not fixed (low; theme accent tokens, not a strip rule) |
| HC / Gray / Studio / Hardware / Pink | readable | HC: white-on-black, pink bars visible; Gray, Pink: readable; Studio, Hardware look like Mirage in this popover (skins mostly change other surfaces) | ok |

## Deviations (Codex decision)
- Owns: edited `src/renderer/src/components/music/pianoRoll.css` (one property `min-width: 0` on `.piano-more-body > .sampler-editor`) and the shared `src/renderer/src/components/usePopoverPlace.ts` (keep the popover's scrollTop across the measurement). Both were required for cp3's done-when (strip fully visible) and are minimal; the hook fix also stops every anchored popover from jumping to the top on scroll. Also `docs/help/music/detect-tempo-key-chords.md`, `docs/help/COVERAGE.md`, `docs/help/music/images/detect-tempo-key-chords-beats.png` (label change needs the help page, cp7 allowed the image) and `docs/MAP.md` (regenerated).
- The check file on disk was found rolled back to an earlier draft of my own edits during the session (debug lines, old theme switch); I re-applied the final version and re-ran mirage 15/15 before committing.
- Working tree was dirty on entry (planning shots, CODEX-TASK, others): not committed by this task except the files above.

## Not done / follow-ups
- Sampler zones table wider than the More popover (horizontal scrollbar in the popover). Not a beat-strip issue; listed for the review / queue-hold (review-loop cap).
- Selected-beat vs bar-start colour in Mirage/Pink (low).
- Follow-up review queued: planning/queue/0200a1b1b-UIREVIEW-FIX-R14-beats-overlay-import.md.
