# DAW-D3-enable-midi-recording
Agent: Claude
Result: partial (feature enabled behind musicStudio; sign-out and stalled-native harness checks and two qa follow-ups deferred)

## What
Main-owned MidiCaptureHost (lazy, FLAGS.musicStudio only) registers its lock flusher before start and unregisters after dispose; `midi:capture` IPC; Record MIDI transport button (arm, play, start; stop places one `Record MIDI` undo); encrypted journal; help page docs/help/music/recording.md with real harness screenshot. Option A lock contract unchanged.

## Evidence (cp6)
- typecheck: clean
- npm test: tests 2411, pass 2410, fail 0, skipped 1
- npm run build: ok; build:native: ok
- test:native (hw.ps1): tests 48, pass 48, fail 0
- Harness (earlier): claude-midi-record.mjs 15/15; claude-midi-record-quit.mjs 9/9

## qa-engineer verdict: no blockers. Recommendations
1. midiHost.dispose() is not called on project change; take fails closed via generation/token. Add a test or call dispose from onProjectChanged.
2. `placed` is in memory only; unplaced finished takes in userData/midi-takes after restart have no recovery UI (scanUnplacedMidiJournals exists but is not wired to project open).
3. Sign-out and stalled-native not harnessed (unit-covered by midiLockAfterFlush).
4. Add test for lock-epoch change between start() and first packet.

## Follow-up
Items 1-4 recorded in DEFERRED-FEATURES.md; follow-up queue task to be written by the runner/planner.
