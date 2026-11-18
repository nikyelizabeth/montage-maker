# R14-transpose-b — Mount Transpose UI (MIDI + whole-clip audio)

Agent: cursor
Result: done

## What / why
- `TransposeControls.tsx`: Inspector group **Transpose** with interval stepper (−/+), MIDI-only **Fold out-of-range notes by octaves**, **Apply**, inline refusal/summary.
  - MIDI → `transposeMidiCommand` + `musicCommand` (one undo).
  - Audio → `planAudioTranspose` then `applyClipStretch` (existing DAW-E9 path).
- Mounted in `MusicInspector` (audio ClipBody + MIDI notes body) and `PianoRoll` (toolbar).
- Command `music.transpose` / label **Transpose…** in `commands.ts`; handler registered in TransposeControls (focus interval field). Ctrl K lists it.
- Help `docs/help/music/transpose.md` updated with real steps + shots; COVERAGE row → present/tested.
- Harness `planning/app/checks/r14-transpose.mjs`: audio + MIDI Apply, Ctrl K, shots.

## Owns companions (decision)
Owns listed only `commands.ts` for the one command id. Full suite also needs:
- `test/studioNav.test.ts` CLIP_EDITS allowlist entry for `music.transpose`
- `test/fixtures/ui-feature-inventory.json` via `npm run ui:inventory`
Recorded here; no separate follow-up. Automation: id not added to exposed-commands (focus-only, same class as Stretch and pitch).

## Commits
- `373e46b1f` cp1+2 code + harness script + registry
- (this) cp3 help/shots/COVERAGE/report/log + harness scope fix; full suite

## Tests (verbatim)
- `npm run typecheck` → clean
- `node --import ./test/ts-hooks.mjs --test test/transpose.test.ts` → tests 8, pass 8, fail 0
- `node --import ./test/ts-hooks.mjs --test test/studioNav.test.ts test/uiReachability.test.ts` → tests 21, pass 21
- Harness (after build): ALL PASS (9/9) — audio Stretch summary + pitch 2; MIDI pitches [62,66,69]; Ctrl K finds Transpose…
- Full `npm test` / `npm run build`: see Final suite below

## UI self-review
| Check | Shot | Notes |
| --- | --- | --- |
| Shared UI only | audio + midi | Button, TextField, Checkbox, InspectorGroup; no raw colours |
| Interval + Apply visible | both | After Apply interval resets to 0; summary line under controls |
| Fold only for MIDI | midi | Checkbox present in piano roll; absent on audio Clip Transpose |
| Themes | mirage (+ light midi) | Mirage readable; light shot taken for contrast |
| Menus / brand | both | Menu row + MONTAGE MIRAGE wordmark present |
| vs Stretch & pitch | audio | Same InspectorGroup pattern; Transpose sits under Stretch & pitch |

No high/critical UI issues. Minor: lower panel is short at 1366×768 so Transpose may need a scroll into view (harness scrolls before shot).

## Screenshots
- `planning/app/shots/r14-transpose-audio-mirage-1366x768.png`
- `planning/app/shots/r14-transpose-midi-mirage-1366x768.png`
- `planning/app/shots/r14-transpose-midi-light-1366x768.png`
- Help: `docs/help/music/images/transpose-audio.png`, `transpose-midi.png`

## Follow-ups
None required for this task.

## Final suite
- First full `npm test`: 5992 tests, 3 fail (exposed-commands missing `music.transpose`; command map missing id; shortcut-snapshot id set). Fixed companions + re-ran failing files 54/54.
- Final full `npm test`: tests 5992, pass 5982, fail 0, skipped 10.
- `npm run build`: ✓ (earlier this session; UI already built for harness).
- Automation: **added** `music.transpose` to `docs/automation/exposed-commands.json` (same focus-only class as `music.clipStretch`; stated here per release rules).

## Leave-clean
Committed this task's files (Owns + necessary command companions + help images + shots via `git add -f`). Did not restore pre-existing dirty planning shots from other agents.
