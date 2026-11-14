# MX2i-monitoring-solo-feedback-ui (Agent: claude-opus)
Result: done (cp1c, cp2, cp3a, cp3b committed). AFL/PFL selection + playback tap wiring split to queue/3586b4ea-MX2j (scope outside this task's Owns); UIREVIEW queued as queue/3586b4e1-UIREVIEW-MX2i.

## Journey status
Music Studio recording journey: unchanged and not regressed (full npm test green). New reachable stage: a musician can set up speakers dim/mono/mute, a headphone cue mix on its own output pair with a hearing limiter, and talkback, from Mixer > Tools > Monitoring or Ctrl K. Physical audio through a real interface was not tested in this session (no Scarlett run; the engine side was tested natively in cp1c/cp2).

## What / why
- cp1c AFL/PFL solo bus tap (ca7310d8) and cp2 feedback guard (6b79c744): see the earlier sections of this task's history (MX2i-cp1c-design.md).
- cp3a (1bb6bec0) `src/main/audio/monitorControl.ts` `MonitorControl`: holds speaker section, feedback auto-mute, 4 cues, talkback; `cleanMonitorPatch` validates/clamps renderer input; only changed requests are sent; everything re-sent after a service restart; nothing sent below protocol 22 (so a video-only project never starts the service, `get` never starts it). IPC `audio:monitor:get/set/talkback/status/clearFeedback`, preload `audio.monitor`. `monitorBridge` gets `registerMonitorControl`/`setMonitorSoloActive`. Recorder `configure` now sends `graphTracks` (input N -> the N-th audio track) via `store/musicRecord.recordingGraphTracks`, so monitored inputs follow that track's plugin latency.
- cp3b (this commit): cue sends (per input level, Pre, -60 dB = off) added to MonitorControl; `store/musicMonitor.ts` (all window.api calls, UI-layer rule); `components/music/MonitorPanel.tsx` in the mixer Tools disclosure (Speakers / Cue mix / Talkback boxes, feedback alert with "Resume speakers", warnings, latency), shared ui components + tokens only; Ctrl K commands `music.monitorDim`, `music.monitorMono`, `music.monitorMute`, `music.talkback` (no default keys); help page docs/help/music/monitoring.md (+ real screenshot) linked from help README and recording.md; command map spec row; ui:inventory regenerated; shortcut snapshot fixture + studioNav allow-list updated for the 4 commands.

## Commits
- ca7310d8 cp1c; 6b79c744 cp2; 1bb6bec0 cp3a; cp3b = the commit carrying this report.

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/monitorControl.test.ts` -> tests 8, pass 8, fail 0.
- monitorBridge + monitorClient + monitorControl together: tests 17 pass 17 (before sends were added).
- commands.test.ts 22/22; shortcuts/designCheck/help/commands/monitor* batch 55 tests: 54 pass, 1 fail (command map doc missing the new ids) -> fixed, then 22/22.
- Full suite, first run: 3 failures, all from this change: (1) UI layer ratchet "view calls IPC (window.api) directly" in MonitorPanel.tsx (2 hits) -> moved into store/musicMonitor.ts; (2) studioNav "no DAW command is registered before it works" -> the 4 working commands added to its allow-list; (3) shortcut-snapshot "command id set changed" -> fixture entries added (shortcut null, scope music). Final full run `node --import ./test/ts-hooks.mjs --test --test-reporter=dot --test-timeout=60000 --test-concurrency=8 test/*.test.ts test/*.test.tsx test/ui/*.test.ts`: exit 0, no failures.
- `npm run typecheck` clean; `npm run build` ok; `npm run lint:boundaries` only pre-existing WARNs; `npm run docs:map` regenerated; `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts".

## In-app check (planning/app/checks/mx2i-monitor-panel.mjs via hw.ps1, desktop mode, 1366x768, fresh isolated profile, musicStudio flag)
Output: panel shown (x 954, w 389); Dim before false -> click -> main state `dim: true`, aria-checked "true"; Cue 1 output select "Out 3/4" -> main `outL 2, outR 3, limiter true, ceilingDb -6`; Talk disabled with no mic; Ctrl K "speakers" lists "Speakers dim on/off", "talkback" lists "Talkback on/off".
Shots: planning/app/shots/mx2i-monitor-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png. Help image: docs/help/music/images/monitoring-panel.png.

## Self-check against the board
| element | board (MixerV2/MainV3) | app | status |
|---|---|---|---|
| Monitoring section | not on any board | Tools disclosure, 3 bordered boxes | new; Flexible placement recorded in planning/design/DESIGN-DECISIONS.md |
| Cue selector | n/a | first shot: "Cue 1..Cue 4" wrapped + clipped at 389 px | fixed: "Cue mix" label + 1-4 segments, re-shot and compared |
| Sliders | n/a | first shot: two narrow columns, labels wrapped | fixed: boxes flex-basis 220 px (one column in the dock), re-shot |
| Themes | all themes readable | mirage, light, hc read and compared; all 7 shot | ok |

## Decisions (Claude decisions)
- Hearing limiter ON by default for every cue (-6 dB ceiling): safest for headphones (engine default is off; the TS control sends it on).
- Feedback auto-mute ON by default (matches engine).
- Monitoring settings are per window session in main, not saved in the project.
- Output pair list offers Out 1/2..15/16; the engine refuses a pair the device lacks (error shown in the panel).
- AFL/PFL mode selection and playback tap wiring need src/shared/audioPlayback.ts and src/main/audioPlaybackIpc.ts, outside this task's Owns -> follow-up 3586b4ea-MX2j. The help page does not claim AFL/PFL until then.
- Small out-of-Owns edits required by the change: src/renderer/src/store/musicRecord.ts (recordingGraphTracks), src/shared/commands.ts + store/musicShortcuts.ts (registry), docs/spec command map, test fixtures/allow-lists, styles.css monitor rules, Mixer.tsx mount line, docs/help README + recording.md link.

## Not done / follow-ups
- queue/3586b4ea-MX2j-afl-pfl-solo-playback-wiring.md (solo mode setting, setTrack tap + solo-active from playback, solo-mode UI, help section).
- queue/3586b4e1-UIREVIEW-MX2i.md.
- Not tested: real interface audio (Scarlett) for cues/talkback; 1440x900 and 150% scale shots.
