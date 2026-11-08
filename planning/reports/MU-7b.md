# MU-7b report
Agent: claude
Result: done

## Journey status
Music Studio: a musician can now turn on a tempo-following metronome, choose a count-in and record with it, and tune an instrument from input 1. Not hardware-verified here: audible clicks and a count-in take on a real device (no audio device in the harness; the Tuner panel hides without an input).

## Done (commits on develop)
- cp1 native click source (1ec9e132) and TS graph format (329f0743).
- cp2 count-in in recording (bcedb53f): negative positions down to -2^27 for the count-in only; a negative playFrom needs a punch-in.
- cp3 tuner tap (5a4e2128): lock-free ring of input channel 0, written only while on, never monitored or stored.
- cp4a tuner IPC + TunerPanel (281250e8).
- cp4b (this commit): MetronomePanel (on/off, clicks per beat, accent first beat, count-in 0/1/2/4/8, volume) in the Mixer; `store/musicMetronome.ts` (window view state, off by default); clicks planned with planClicks for 10 minutes and passed as a third argument of `audio:playback:sync` (`validateMetronomeGraph`, `sectionToGraph(..., metronome)`), so renders and bounces never contain clicks; `startRecording` syncs the count-in clicks, then starts at the first click with the punch-in at the playhead; commands `music.metronomeToggle` (C) and `music.tunerToggle` (Ctrl+Alt+U) in the command map, ux-guidelines and UI inventory; help page docs/help/music/metronome-tuner.md with a real screenshot (docs/help/music/images/metronome-panel.png); harness check planning/app/checks/mu7b-metronome.mjs.
- Stale tests updated for intended behaviour: audioProtocolV2 (negative transport position is valid for a count-in, below -2^27 is not), studioNav (new music keys).

## Tests (real output)
- `npm run typecheck`: clean.
- New test/musicMetronomeStore.test.ts: 4/4 pass.
- Harness `planning/hw.ps1 check planning/app/checks/mu7b-metronome.mjs`: panel present, off at start, on after click, no sync error, pass true.
- Full suite run in alphabetical chunks (the single run's output is truncated): a-h 851 pass 0 fail; i-m 685/0; n-r 551/0; s 296/1 and u-z+ui 183/1 (the two failures were the stale tests above and test/uiReachability, fixed with `npm run ui:inventory`; re-run of studioNav, uiReachability, commands: 34/34); t 205/0; audio/music/ui subset 324/1 (audioProtocolV2, fixed, 9/9). `npm run build` ok. `npm run docs:map` regenerated MAP.md.
- `npm run test:native` not re-run in this session (no native code changed since cp3, which reported 68/68).

## Decisions
- Metronome settings are window view state, not project data (no migration). Clicks use the main output (own output routing is deferred: DEFERRED below).
- Count-in works with the metronome off; Metronome click window is 10 minutes from timeline 0.
- Tuner shortcut Ctrl+Alt+U, metronome C (scope music).

## Deferred / follow-ups
- Separate click output device/bus; clicks beyond 10 minutes; the tuner on-screen screenshot needs an input device; audible check of clicks and a count-in take on hardware (owner device test).
- `planning/CODEX-LOG.md` and other planning files were dirty before this session and are not committed here.
