# AU-mix-tools report

Agent: Claude
Result: partial

## Journey status
Music Studio mixing: a track's level can now be staged from analysed material and applied/undone as one step; the Mix assistant is reachable from Mixer › Tools and Ctrl K. No existing journey stage changed.

## Done
- Checkpoint 1 (commit 9b5fc1dc7): `src/shared/music/mixTools.ts` pure planner (MX-11 gain staging, MX-12 masking, MX-13 ordered plan, `mixPlanToCommand` = ONE `batch`), `test/mixTools.test.ts`.
- Checkpoint 2: `src/shared/music/mixToolsMeasure.ts` (pure adapter: section + decoded cached analysis -> `MixTrackMeasure`s; locked/clip-less tracks left out), `test/mixToolsMeasure.test.ts`; `MixAssistant.tsx` + `MixAssistantData.ts` (in-memory decoded analysis store, same pattern as the beat map; shared Button/Checkbox/SegmentedControl/InfoTip); mounted in `MasteringPanel.tsx`; command `music.mixAssistant` (category AI so it stays held from automation; NOT in exposed-commands.json) with organisation entry, shortcut-snapshot entry, studioNav list entry, command-map doc row, regenerated ui-feature-inventory fixture and docs/MAP.md.
- Checkpoint 3: typecheck, full suite, build, in-app harness.

## Evidence (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/mixToolsMeasure.test.ts test/mixTools.test.ts`: tests 6, pass 6, fail 0.
- Required UI/command set (`qaUi`, `shortcutSnapshot`, `automation`, `uiSecurity`, plus `studioNav`): after fixes pass; first run failed `automation allow-list` (View category exposed it) -> moved to category AI; `studioNav` -> added the id to its reviewed list.
- Full suite `node --import ./test/ts-hooks.mjs --test --test-reporter=dot ... test/*.test.ts test/*.test.tsx test/ui/*.test.ts`: first run 3 failures (`commands.test` command map doc missing the id, `uxLabelsShortlabel` shortLabel equal to label, `trackInstrumentButton` stale regex from earlier commit 925de6551); all fixed, rerun ended with no failed tests (exit 0).
- `npm run docs:map:check` stale -> `npm run docs:map` regenerated. `npm run build`: built OK.
- Harness `planning/app/checks/mix-tools-ui.mjs` (hw.ps1), all pass: panel shown; "No track levels are available yet: analyse the clips first" with Apply disabled; after feeding analysis a "Level: Audio 1 0.0 dB -> -4.0 dB" suggestion; Apply status "Applied 1 suggestion as one step"; Undo -> "Mix suggestions undone."
- Shots: planning/app/shots/mix-tools-preview-1280x800.png, mix-tools-applied-1280x800.png (Read: panel renders in the Mirage theme, consistent with Reference match).

## Not done / deferred risks
- No production decoder feeds the in-memory analysis store yet (no renderer IPC returns rms/bands for a clip), so in a normal project the panel shows "analyse the clips first". The planner, adapter, apply and undo are proven; wiring the decoder is a separate task (needs a main-process analysis read API; protected audio must decode in memory only).
- Master-level suggestion is not fed (no master peak source passed); masking cuts are covered by unit tests only, not the harness (needs band data).
- Screens only checked in Mirage 1280x800; all-themes/size shots are with UIREVIEW-AU-mix-tools (queued 2200a12c).
- No provider/cloud path exists by design (local only), so per-use consent has nothing to gate.
- Band centres assume octave 63..8000 Hz (injectable); masking yielder = lower mean level track.

## Follow-ups
- planning/queue/2200a12c-UIREVIEW-AU-mix-tools.md (new). Production analysis feed: propose as a task for the manager.
- Manager: delete/move planning/queue/2200a12b-AU-mix-tools-ui.md (superseded, marked done).

Agent: Claude
