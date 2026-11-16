# R12b-reference-match — reference-track match assist

Agent: claude-opus
Result: done

## Journey status
Music Studio mix/master journey: new stage "compare with a reference and apply suggested master moves" now possible (Mixer › Tools › Mastering › Reference match), undoable in one step. No existing journey stage changed.

## What / why
- `src/renderer/src/components/music/referenceMatch.ts` (pure, control side): `PcmAnalyser` measures a decoded file in slices with the same method as the native master scopes (native/audio-service/src/MeterScopes.h: 31 ISO 1/3-octave bands, Hann FFT 8192 scaled with the rate, mean of L/R band power, dBFS of mean square), plus BS.1770-4 gated integrated LUFS (K-weighting re-derived for any rate), sample peak, long-term RMS and side/mid ratio. Live mix capture (`addLiveReading`/`captureProfile`) averages audible master scopes readings and uses the engine's own integrated LUFS. `compareProfiles` gives 6 tonal regions (one per built-in parametric EQ band, each normalised to the total power so loudness does not count as tone), plus loudness, width and crest differences. `suggestMoves` (strength 0.35/0.7/1, ±6 dB cap, 1.5 dB minimum) returns EQ, master volume and width moves and dynamics advice. `matchCommand` returns ONE batch "Reference match" made of ordinary commands: `setInserts @master` (parametric EQ `refmatch-eq` + Utility `refmatch-width`, placed before a master limiter and re-used on re-apply) and `setMaster`.
- `referenceMatchPanel.tsx`: Choose reference… / Mix from file… (hidden native file inputs behind shared Buttons, `qa-ui-allow`; decoded in memory with OfflineAudioContext at 48 kHz, first 10 min, 400 MB limit, analysed in 96k-frame slices); Capture mix while playing (turns on the existing master analysis tap); comparison table; Strength; move list with tick boxes; Preview moves (one undo step); Undo match (enabled only while the newest music step is "Reference match", calls `undoScope('music')`).
- Mounted in `MasteringPanel.tsx` (2 lines, outside Owns: needed to make the feature reachable).
- Help `docs/help/music/reference-match.md` + real shot `images/reference-match.png` (Light, 1366x768); README + COVERAGE rows; offline help regenerated; MAP regenerated.

## Commits
- 5b973d700 cp1: analysis compare + suggested moves
- (this commit) cp2: panel, preview/undo, help [major]

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/referenceMatch.test.ts`: tests 9, pass 9, fail 0. Highlights: stereo 1 kHz sine at -20 dBFS peak = -20.0 LUFS (±0.1) at 44.1/48/96 kHz; fixture report `{"regions":["Low end 4.6","Low mids -1.4","Mids -0.9","Upper mids -1.4","Presence -1.4","Air -7.5"],"loudness":4,"width":10.1,"crest":0.3,"moves":["Low end +3.0 dB (low shelf 80 Hz)","Air −5.0 dB (high shelf 12 kHz)","Master volume +4.0 dB","Stereo width 150 % (Utility on Master)"]}`; apply through the real `applyMusicCommand` (EQ/Utility before the limiter, re-apply re-uses them).
- Full `npm test`: tests 5485, pass 5477, fail 0, cancelled 0, skipped 8.
- `npm run typecheck`: clean. `npm run build`: ok (re-run after offline help regen).

## In-app checks
`planning/app/checks/reference-match.mjs` passAll at 1366x768 and 1440x900 (desktop mode, fresh isolated profile, files made in the page, nothing on disk but the temp project): both files measured (reference -12.7 LUFS / mix -16.7 LUFS), the same moves as the unit fixture, Preview → saved master `{"gain":4,"inserts":["refmatch-eq","refmatch-width"]}`, Undo match → `{"gain":0,"inserts":[]}`, Preview + Ctrl Z → `{"gain":0,"inserts":[]}`, panel inside the window in 7 themes.
Shots: `planning/app/shots/reference-match-<theme>-<size>.png` (7 themes x 2 sizes); read: light, hc, mirage (readable, controls visible, no clipping).

## Self-review (no board exists for this box)
| element | expectation | app | state |
|---|---|---|---|
| box heading + InfoTip | same as other Mastering boxes | same `monitor-box-head` + InfoTip | ok |
| buttons | shared Button, full width like the others | yes | ok |
| comparison table | readable in all themes | readable; headings centred/bold | polish candidate → UIREVIEW |
| move detail text | short | 1-2 lines inline per move | UIREVIEW to judge vs help-text rule |

## Deviations / decisions (Codex decision)
- `MasteringPanel.tsx` edited (2 lines) outside Owns to mount the panel.
- No new Ctrl K command id (would need src/shared/commands.ts + shortcut snapshot, outside Owns): reached through `music.masteringPanel`. UIREVIEW decides whether it is wanted.
- No native code: the analysis matches the native scopes method in TypeScript; no RT path touched, so no test:native / RT soak.
- Reference audition (A/B playback of the reference file) stays dark as before.
- Safest choices: profiles never written anywhere; gain capped at -1 dBFS peak; widening capped at 150 %; dynamics advice never applied.
- `planning/reports/UI-FEATURE-INVENTORY.md` was already dirty on entry (generated); not committed.

## Follow-ups
- planning/queue/3713a1-UIREVIEW-R12b-reference-match.md (Status: ready).
