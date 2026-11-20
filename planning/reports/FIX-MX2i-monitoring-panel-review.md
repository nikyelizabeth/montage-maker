# FIX-MX2i-monitoring-panel-review
Agent: claude-opus
Result: done

## Stale re-promotion closed (2026-11-20, Agent: claude-opus)
The runner re-promoted this task; all checkpoints 1-8 already shipped in e8d47a22a (2026-11-13), later extended by 4f4f5e700 (MX2j Solo mode), 07a864672 (speaker setup) and lane B 9002c807b (POLISH-MX2i leftovers). Verified on develop 542f302a0: MonitorPanel.tsx has the box headings, silent-cue/no-input lines (cueHints), Talk release on button/window blur + hidden visibility (releaseTalkOnFocusLoss), tooltips and collapsible Talkback; Mixer.tsx:1055 Tools title names monitoring. `node --import ./test/ts-hooks.mjs --test test/musicMonitorPanel.test.ts`: tests 2, pass 2, fail 0. `npm run typecheck`: clean. No product code changed, nothing redone. Result: done.

Journey status: Music Studio recording/monitoring journey unchanged in scope; the Monitoring panel now explains silent cues, names its boxes and cannot leave a momentary talkback on. No journey stage regressed (full npm test green).

## What and why
Fixes all 10 findings of planning/reports/UIREVIEW-MX2i-monitoring-panel.md (FAIL, 5 medium / 5 low). Touched modules: renderer Music mixer (MonitorPanel.tsx, one summary line in Mixer.tsx), renderer store musicMonitor.ts (2 pure helpers), styles.css (monitor rules only), help page, in-app check. No main/native/shared change.

| # | finding | fix |
|---|---|---|
| 1 | Tools title hides monitoring | Mixer.tsx summary now "Tools: recorder, monitoring, metronome, tuner" |
| 2 | silent "No output" cue | muted status line "Not sent anywhere: choose an output" under Output (`cueHints`) |
| 3 | no inputs, no sends, no hint | muted line "Add record inputs to send them to this cue" when the recorder has 0 inputs |
| 4 | Talk can stick on | Talk releases on button blur; while a momentary (non-latched) talkback is on, window `blur` and `visibilitychange` (hidden) release it (`releaseTalkOnFocusLoss`); disabled Talk has title "Choose a talkback mic first" |
| 5 | tooltips | titles on Main, Alt, trim, Mono check, Mute speakers, Mute on feedback, Latch, Talk; Pre reads "Send before the input's fader: the cue level does not follow the mix" (the shared Checkbox ignores `title`, so it sits on a wrapper — the old Pre title never rendered) |
| 6 | panel too long | Talkback is a `<details>` box, closed by default, heading opens it in one click (shows "Talkback (on)" while talking); panel 784 -> 613 px at 1366x768 |
| 7 | mixed label sizes in cue box | "Cue mix" is the box heading; the cue selector no longer shows its own small label |
| 8/9 | no box headings / Main-Alt unexplained | small-caps headings Speakers / Cue mix / Talkback using the mixer's `mx-cap` style (same as SENDS/GR on MixerV2) |
| 10 | evidence | check extended (below) |

Codex decisions:
- Window blur also releases a talkback started from Ctrl K in momentary mode (safest: a mic is never left open by accident; Latch keeps it on by choice).
- Tooltip wrappers (`.monitor-tip`) are real flex boxes, not `display: contents`: the shared tooltip layer (help/tooltips.ts) positions by the element's rect, which is 0x0 for `display: contents` (first build had that; caught by the check, fixed).
- No "?" help button: no shared help-button component exists and the task made it optional; the help page is reachable from Help and covers it.

## Commits
- see CODEX-LOG line (single checkpoint-group commit; all 8 checkpoints validated together).

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/musicMonitorPanel.test.ts`: tests 2, pass 2, fail 0 (new: focus-loss release rule, cue status lines).
- `npm run typecheck`: clean (no errors).
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts".
- Full `npm test` (CSS changed): tests 4435, pass 4432, fail 0, cancelled 0, skipped 3.
- `npm run build`: ok. `npm run docs:map:check` was stale -> `npm run docs:map` regenerated (inventory hash, root files 675->676 for the new test, foundations/ 3->2 from the current tree).

## In-app check (planning/app/checks/mx2i-monitor-panel.mjs via planning/hw.ps1, fresh isolated profile)
Printed (abridged, verbatim values):
- toolsTitle "Tools: recorder, monitoring, metronome, tuner"; headings ["Speakers","Cue mix","Talkback"]; talkbackOpenByDefault false
- noInputsLine "Add record inputs to send them to this cue"; silentBefore "Not sent anywhere: choose an output"
- dim {main true, aria "true"}; cue1 {outL 2, outR 3, limiter true, ceilingDb -6, silentLine null}; cue2 {out "none", silentLine "Not sent anywhere: choose an output"}
- tipBoxes ["371x30","371x32"]; tooltips: main "Main speakers", alt "Alternative speakers: a second pair to compare the mix on", trim "Matches the loudness of this speaker pair to the other one", mono, mute, fbGuard, limiter, latch, talk "Choose a talkback mic first"
- talkbackOpen {open true, talkDisabled true, talkTitle "Choose a talkback mic first"}
- talkBlur {mic 0, afterPress true, afterBlur false, again true, afterButtonBlur false, talkTitle "Hold to talk to the cue mixes (mouse, Space or Enter)"} — Space keydown on Talk turns talkback on in main; a window blur (no keyup) releases it; button blur releases it too. Exercised through main's MonitorControl without an audio device (state path, no service).
- ctrlK speakers/talkback commands still found.
- panel-1440x900 {h 887, overflowX false}; panel-1366x768@150 {dpr 1.5, overflowX false}

Shots (planning/app/shots/): mx2i-monitor-{mirage,studio,hardware,light,gray,pink,hc}-1366x768.png, mx2i-monitor-cue-nooutput-mirage-1366x768.png, mx2i-monitor-talkback-mirage-1366x768.png, mx2i-monitor-mirage-1440x900.png, mx2i-monitor-mirage-1366x768@150.png. Help shot refreshed: docs/help/music/images/monitoring-panel.png.

Not shot: send rows / Pre tooltip, feedback alert, latency readout — they need a running recorder with real inputs (onRecorderInputs comes from the audio service status); a fresh profile has none, so the "Add record inputs" line is shot instead. Recorded as polish leftover.

## Board vs app (read MixerV2.png and the shots)
MixerV2 has no monitoring section, so the comparison is about consistency with the mixer.

| element | board (MixerV2) | app | status |
|---|---|---|---|
| section labels | small caps muted (SENDS, GR, WIDTH) | SPEAKERS / CUE MIX / TALKBACK in the same `mx-cap` style | fixed |
| boxes | rounded bordered strips | rounded bordered boxes, same border token | fixed (unchanged, matches) |
| accent toggles / slider thumbs | brand pink accent | brand pink accent in every theme | ok |
| mono readouts | mono dB values | "0.0 dB" mono readouts | ok |
| Tools title | n/a | names monitoring | fixed |
| silent cue / no inputs | n/a | muted one-line status | fixed |
| Talkback | n/a | collapsible, closed by default | fixed |
| Speakers + full Cue box visible together at 1366x768 | n/a | Speakers + cue down to Hearing limiter visible; ceiling/no-input line need a short scroll in the 495 px dock | MISSING (partly): dock height; 2-column switch grid left as polish |
| all 7 themes | n/a | headings, switches, select, status lines readable in mirage/studio/hardware/light/gray/pink/hc | ok |

## Not done / leftovers (review-loop cap: polish, queue-hold)
- planning/queue-hold/3586b4e1b-POLISH-MX2i-monitor-leftovers.md: send-row/feedback/latency shots with real inputs; optional 2-column Speakers switches; docs/help/music/controllers.md still says "Tools: recorder, metronome, tuner" (outside this task's Owns).

## Deviations
- None from Owns. New test file test/musicMonitorPanel.test.ts (cheap pure-logic test, allowed by the check rules) and the regenerated docs/MAP.md.
