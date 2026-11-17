Status: ready
Model: sonnet
Agents: cursor
Id: R14xab-record-on-signal-renderer-wiring
Release: 1.6.14
Lane: B
Size: small
Depends: R14xa-record-on-signal-native
Owns: src/preload/index.ts (audio.rec.track change type only), src/renderer/src/store/musicRecord.ts, src/renderer/src/store/musicTrackCommands.ts, src/renderer/src/components/music/Arrangement.tsx (arm click only), src/renderer/src/components/music/Mixer.tsx (arm click only), test/recordOnSignalWiring.test.ts (new), docs/help/music/record-safe.md (Limits bullet only)
Must-not-touch: native/, src/main/, src/shared/audioProtocol.ts, package-lock.json
Tests: typecheck, test/recordSafe.test.ts, new small pure test
Patent: none known (threshold-triggered record with pre-roll, PATENT-CHECKLIST safe form already used by R14x)

## Goal
R14xa made the audio service honour record-safe and record-on-signal (recTrack fields `recordSafe?: boolean` and `recordOnSignal?: { enabled, thresholdDb, preRollSamples }`, accepted by `audio:rec:track`; status tracks report `recordSafe`, `recordOnSignal`, `waitingForSignal`). The renderer does not send them yet, so the Track Inspector settings have no effect on capture. Wire them, behind the existing labs.recordSafe flag.

## Checkpoints
1. Preload: widen the `audio.rec.track` change type with `recordSafe?` and `recordOnSignal?` (type `RecordOnSignalSettings` from src/shared/music/recordSafe.ts). Done when: typecheck clean.
2. One pure helper (e.g. in musicRecord.ts) maps a music track to the change to send: `{ recordSafe: track.recordSafe === true, recordOnSignal: sanitizeRecordOnSignal(track.recordOnSignal) }` (send `enabled: false` when absent). Every arm path (Arrangement, Mixer, musicTrackCommands, musicRecord rearm) sends this together with `armed: true` in the SAME request, so the service applies the settings before arming. Only when Labs `labs.recordSafe` is on; otherwise unchanged requests. Done when: small pure test covers absent/invalid/enabled settings and the Labs-off case.
3. The service refuses record-on-signal changes while recording: send them only with an arm (or when not recording); a refusal must show the existing arm-reason text path, never a silent drop. Done when: noted in the report.
4. Help: replace the last Limits bullet of docs/help/music/record-safe.md ("In this Labs build the Track Inspector settings do not reach the recorder yet …") with a true sentence; run `npm run help:offline:gen`. Done when: help accurate.
5. Optional, only if cheap: show "Waiting for signal" on the armed strip from `waitingForSignal` in the recording status (shared components only). Otherwise put it into queue-hold.

## Manager decisions
- Safest: settings missing or invalid → send `enabled: false` (ordinary armed record; a take is never silently dropped).
- RecordInputs.tsx / inputPresets.ts arm paths (Record inputs panel) may stay as they are if they do not know the music track; record that in the report.
