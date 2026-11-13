# UI-builtin-fx-editors-dynamics-time-cp4
Agent: claude-opus
Result: done

Journey status: J1 (first audio song) gains a truthful tutorial step "Glue a drum bus and limit the master"; no passing journey stage regressed.

## What / why
Finishes the parent UI-builtin-fx-editors-dynamics-time (cp1-cp3 in 88eb4e77). Its dependencies are now met: MX5c mounted InsertStrip in the strip effects dialog (af116c4c), and UI-builtin-fx-editors-cp3 is done (db424ec0). Touched modules: renderer music/fx (FxVisual), test/insertEditor, docs/help/music, docs/help/tutorials, docs/DAW-FEATURE-MATRIX (row E only), planning/app/checks.

## Commits
- cp1 — harness `planning/app/checks/fx-editors-dyn-time.mjs` + reverb RT60 label fix: see git log `UI-builtin-fx-editors-dynamics-time-cp4 cp1`
- cp2 — help + tutorial: `... cp2`
- cp3 — matrix row E, MAP, report (this commit)

## Checks (real output)
- Harness, desktop mode, 1366x768 and 1440x900. Both runs output the same per-effect data:
  - compressor (preset Drum bus glue): transfer "Threshold -14.0 dB: -26 dB in gives -24.5 dB out", GR "–" (no data-live); 7 knobs, 2 segmented controls; 9 params, missing Tab stops [] ; Key input and Detector Right 0→1, Left back to 0, focus stays on the tab.
  - limiter (Master limiter -1 dBTP): "Ceiling -1.0 dBTP", True peak selected; Peak mode Right 1→0, Left back 1; missing [].
  - delay (Quarter echo): sync readout "1/4 = 500 ms at 120 BPM"; 5 knobs, 1 switch, 1 select; missing [].
  - reverb (Plate-ish, then the Decay knob raised to 2 s with ArrowUp key presses): aria "15 ms pre-delay, then 60 dB down after 2.00 s"; missing [].
  - utility: 3 knobs, 5 switches; missing [].
  - Every editor: widthInside true, clipped 0.
- Shots: planning/app/shots/fx-dyn-time-<type>-<theme>-<size>.png, 5 types x 7 themes (mirage, studio, hardware, light, gray, pink, hc) x 2 sizes = 70. The 1440x900 reverb shots predate the label fix (they show "2.02 s" at the old position); the 1366x768 ones were re-shot after it.
- `node --import ./test/ts-hooks.mjs --test test/insertEditor.test.tsx`: 12 pass, 0 fail (with the new RT60 label assertion).
- help.test.ts 6/6. typecheck ok. build ok.
- Full `npm test`: tests 4709, pass 4703, fail 0, cancelled 0, skipped 6.
- docs:map:check stale → `npm run docs:map` regenerated (4 lines).

## Self-review (Size small: no UIREVIEW; no board, MixerV2.png styling)
Shots read: compressor-mirage-1366, limiter-light-1366, delay-hc-1366, reverb-pink-1366, reverb-hc-1366 (after the fix), utility-gray-1440.

| element | expected | app | status |
|---|---|---|---|
| Compressor transfer curve | bend at threshold, knee | bend at -14 dB, soft knee | ok |
| GR meter | honest empty state | "GR –", no fake value | ok |
| Limiter Peak mode | segmented control, True peak selected | ok; "Sample peak" wraps to 2 lines in the 405 px editor | minor polish (backlog) |
| Limiter ceiling unit | dBTP in true-peak mode | curve says dBTP, knob says dBFS | minor; the knob's unit comes from audioInserts.ts (must-not-touch). Documented in help |
| Delay sync readout | names note, ms and BPM | "1/4 = 500 ms at 120 BPM" | ok |
| Delay Time knob while synced | clear that it is not used | knob still looks active (350 ms) | minor; help explains; polish backlog |
| Reverb decay curve label | matches the Decay knob, readable | was "2.02 s" (pre-delay added) on the tail line → now "RT60 2.00 s" top-right | fixed |
| Utility switches | readable | switches sit in the knob grid, labels wrap ("Invert left") | minor polish (backlog) |
| Themes | all 7 readable, focus visible | light/gray/pink/hc/mirage read ok; focus ring visible on Presets (hc) and Decay knob | ok |
| Keyboard | every knob/segmented/switch a Tab stop; Left/Right on segmented | all params reachable; Left/Right verified on 3 segmented controls | ok |

## Not done / follow-ups (polish backlog, minor — no queue file per the 03:33 rule)
- Live gain reduction: wiring Meter.grDb (Dsp.h) through the audio-service status (native + main + preload) into FxVisual `grDb` — separate lane A native task (proposed in the parent report too).
- Polish: limiter "Sample peak" segment wrap; dim or annotate the delay Time knob while tempo sync is on; give utility switches their own row; make the limiter's Ceiling knob show dBTP in true-peak mode (needs an audioInserts.ts formatting change).

## Manager
- planning/queue-hold/UIREVIEW-UI-builtin-fx-editors-dynamics-time-waiting.md: superseded by this self-review (Size small, owner 03:33 rule). Manager: delete or keep in hold.

## Dirty on entry
The worktree started with many modified planning/ files (check scripts, task/log files) from earlier sessions. None was committed except planning/CODEX-LOG.md: its uncommitted top line (SEC-scratch-intermediates, 7336a366d) was committed together with this task's log line, and planning/CODEX-TASK.md (this task's STATE).

## Deviations
- Reverb set to 2 s by applying "Plate-ish" (1.8 s) then pressing ArrowUp on the Decay knob until it read 2 s (no factory preset has exactly 2 s).
- The keyboard walk checks Tab stops structurally (tabIndex ≥ 0, enabled, visible, inside every parameter control) and dispatches Left/Right key events to the segmented tablists. CDP real-key Tab was not used (same method as fx-editors-cp3).
