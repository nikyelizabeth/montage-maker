# UIREVIEW-R12b-surround-panner

Agent: claude-opus
Result: done

Re-promoted 2026-11-20 (claude-opus): the review (f2c17c37a) and its fix FIX-UIREVIEW-R12b-surround-panner (bc2dae3f7, findings 1-5 + 9) are both on HEAD (`git merge-base --is-ancestor` exit 0 for each). The fix's `test/surroundPannerKeys.test.ts` re-run: 3/3 pass, 0 fail. The low polish (findings 6-8) stays in queue-hold/3713c1e2. No second review, because of the loop cap. Harness not re-run (no UI change since the fix). No code change.

## What / why
One review round of the new surround panner (`src/renderer/src/components/music/SurroundPanner.tsx`: pad + Spread/Width/LFE/Elevation sliders in the track Inspector, Master format menu in Song) against docs/spec/ux-guidelines.md and the Mirage design standard. Read first: the UI self-review sections of R12b-surround-engine-ui and R12b-surround-lanes. No product code changed.

## How it was checked
- New harness check `planning/app/checks/uireview-r12b-surround-panner.mjs` (the existing r12b-surround-pan.mjs is outside Owns; this one copies its setup and adds the missing themes, scales, keyboard, undo and locked-track probes). `window.alert` is captured so a refusal cannot block the run.
- `npm run build`, then `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-r12b-surround-panner.mjs`: `PASS` (fails: []). The probe results below come from that run's JSON output.
- Shots (1366x768, all read): `planning/app/shots/uireview-r12b-surround-{mirage,studio,hardware,light,gray,pink,hc}-100.png`, `-mirage-150.png`, `-mirage-200.png`, `-format-mirage.png`, `-locked-mirage.png`.
- Screen reader: NOT run with a real screen reader (NVDA/Narrator), so this is **untested**. Only the attributes were checked: role=slider, aria-label "Surround position (5.1)", min -180 / max 180, aria-valuetext "5° left, elevation 0°".

## Probe results (verbatim from the run)
- Tab order: pad tabIndex 0, position 10 of 14 focusables in the Inspector; focused; `:focus-visible` true, outline `solid rgb(255, 143, 192)`.
- Keys: Left → "5° left"; Shift+Left → "6° left"; Up → "6° left, elevation 5°"; Right → "1° left"; Home → "front, elevation 0°".
- **Playhead `[ "0", "24000" ]`**: the transport ruler's aria-valuenow moved during the arrow presses on the pad.
- Undo: three repeated Left keydowns + one keyup → "Azimuth 15° left"; one Ctrl+Z → "Azimuth front". Undo label "Undo Change surround pan (Ctrl+Z)". One gesture = one step: OK.
- Sliders on 5.1: Spread, Width, LFE send (no Elevation slider, because 5.1 has no height layer).
- Zoom 150 %: pad 252 px, inside the window and the Inspector. Zoom 200 %: `padInside: false`, `readoutClipped: true` (the readout is wider than the 484 px Inspector).
- Locked track: pad has no aria-disabled; sliders `disabled: [false,false,false]`; readout "front" → "5° left" while the key is down → "front" after key up; alert `"Locked 2 is locked. Unlock the strip to change it."`.

## Findings
| # | Severity | Where | Finding | Fix |
|---|---|---|---|---|
| 1 | high | SurroundPanner.tsx `onKey` | Arrow keys on the focused pad also run the music locate shortcuts. The playhead moved 0 → 24000 samples (net one beat forward after Left, Left, Right). Keyboard-only and screen-reader users scrub the transport every time they place a track, and during playback it would jump. `preventDefault` alone does not stop the dispatcher. | Have the pad own its keys: `stopPropagation` for handled keys, or have the shortcut dispatcher skip focused `role="slider"` targets. Check that Strip/EqCurve sliders follow the same rule. Add a test (harness: playhead unchanged after pad arrows). |
| 2 | medium | `onKey` ArrowUp/Down on a layout without heights (LCR, 5.1, 7.1) | Up/Down change elevation even though no Elevation slider is shown. The dot moves inward with no visible value and no reset control (only Home). The shot shows a 5° elevation that is invisible apart from the dot. | Ignore Up/Down when `layout.height.length === 0` (or clamp elevation to 0), and say so in the title. |
| 3 | medium | locked track | The pad and sliders stay live. Every gesture shows a draft, then a blocking `window.alert` on key up, then snaps back. A modal alert on every arrow press breaks keyboard use, and nothing shows the control is locked. | When `track.locked`, set `aria-disabled` on the pad, dim it, ignore input (no draft) and disable the sliders, with a "Track is locked" tooltip, like the other locked strip controls. |
| 4 | medium | layout at 1366x768 (all themes) | The lower panel is about 150 px tall, so the 168 px pad cannot be seen whole: the top ("C" label and front speaker) is cut off even after scrolling it into view, and the readout and sliders are below the fold. | Let the pad scale down to the space available (`width: 100%`, `max-width: 168px`, `min-width` about 120 px, using the viewBox), and/or put the readout beside the pad when the Inspector is wider than about 420 px. |
| 5 | medium | 200 % scale | The pad has a fixed 168 px width, so the Inspector gets a horizontal scrollbar. The readout "Azimuth front · LFE on its own channel" overflows the Inspector (`readoutClipped: true`). | Use the same responsive pad as #4, and let the readout wrap (`overflow-wrap: anywhere` / normal wrapping). |
| 6 | low | pad, source at front | At azimuth 0 the source dot (r 7) sits on the C speaker and covers its label (locked-mirage shot: "C" is hidden). Same for any speaker the source lands on. | Draw speaker labels above the source (render order) with a `--panel-2` halo (paint-order stroke), or push the label outward along the radius. |
| 7 | low | Master format (Song) | The Select stretches the full Inspector width (about 880 px) for 5 short options, while the NumberFields above it are compact. | Give it the compact field width the NumberFields use. |
| 8 | low | drag (code read) | No Escape to cancel a drag (guideline "Esc cancels ephemeral preview"). `pointercancel` / `lostpointercapture` leave the draft on screen without a commit. | Esc during a drag: drop the draft and release lanes. On pointercancel, do the same. |
| 9 | low | Shift (code read) | `onKeyUp` on the wrapper commits on ANY key up, so releasing Shift while still holding an arrow splits one held gesture into two undo steps. | Commit only on the key up of a handled key (arrows / Home). |

Not findings (checked OK): token-only colours read correctly in all 7 themes (Mirage, Studio, Hardware, Light, Gray, Pink, HC). Speaker labels are 11 px and readable in HC and Light. The focus ring is visible. One undo step per gesture, with a named label. Double-click reset and the stereo input rings work as the lanes report says. At 150 % the pad fits.

Observation outside this control: at 200 % on 1366x768 the whole Music studio layout leaves about 90 px for the lower panel (the transport readout wraps to four lines), so no lower-panel control is usable. This is app-wide, not the panner, so no task was created here. The manager may want a qa:ui row for "Music studio at uiScale 200 on 1366x768".

## Follow-ups
- `planning/queue/3713c1e-FIX-UIREVIEW-R12b-surround-panner.md` (Status: ready): findings 1-5, which are the high and medium ones.
- `planning/queue-hold/3713c1e2-POLISH-R12b-surround-panner.md` (Status: ready): findings 6-9, the low polish.
- No re-review needed after the fix, except finding 1 (high): the fixer proves it with the harness playhead probe. One round per the rules: the fixer self-checks with shots.

## Decisions
- Owns allowed only the report and `uireview-r12b-surround-*` shots. The added check file `planning/app/checks/uireview-r12b-surround-panner.mjs` is a new review-only harness file (the same pattern as uireview-daw-e4a/e5a). The task asked to "add the missing themes/scales", and the owned check could not be edited.

## Commits
- this commit (review only: report, check, shots, fix + polish task files, log line, task done)

## Tests
- `npm run build`: built (renderer, main, preload)
- harness `uireview-r12b-surround-panner.mjs`: PASS (fails: [])
- No code changed, so no npm test was run.
