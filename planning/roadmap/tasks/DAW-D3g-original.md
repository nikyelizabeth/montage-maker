# Task

Status: ready
Model: sonnet
Id: DAW-D3g
Release: 1.6.7

## Goal

D3f fixed actual existing audio recording loss before project:forget and old-domain project lock (read docs/spec/2026-11-06-project-key-recording-stop.md/report). Existing recording barrier now waits admitted operations, excludes new starts, drains before any explicit project-key removal, rechecks jobs/keys, rejects failed project stops/take errors and safely shares/retries mixed-reason stops. Actual harness16/16 and final JS2241pass/1skip. MIDI remains unexposed. NEXT safety prerequisite: investigate and fix immediate profile-lock racing an admitted audio start before writer/pump assignment; synchronous profile revocation must remain unchanged and borrowed final-flush key must not be extended to MIDI. Reproduce before changing code, independent review, encrypted disk scans and real native/harness proof. Keep all original MIDI authority/lifecycle/replay/loop/recovery acceptance below; split safely before3414.

D3e adds dormant planMidiJournalReplay (read docs/spec/2026-11-06-midi-replay.md and report). It validates generation/timing/punch, batches one undo, retains originals and unknown fields, and refuses loops/multi-pass/old missing generation. Actual native test-hook capture now reaches a replay operation, not production UI. Converter pedal bookkeeping is input/channel scoped; future scheduler must define audible merged-input channel behavior. Reuse these modules. Full original production authority/lifecycle/loop/placement/recovery acceptance remains below. Audit actual central project/lock/logout/quit ordering before changing production paths; a new caller-supplied predicate is not central authority. Keep recording hidden until complete.

D3d audit reproduced/fixed a pre-existing AUDIO final-flush failure on actual security lock (ordinary getDataKey already denied). Trusted beforeLock now provides borrowed app key only to existing writer final encrypted flush; domain match, immediate original zero and writer-copy wipe retained. Recovery UI refreshes after unlock with stale-response guards. Read D3d report/spec. This does NOT wire MIDI into that key capability or weaken midiRecordingStore provider revocation. Original production MIDI scope below remains pending.


D3c now provides dormant src/main/midiRecordingCapture.ts single-pass controller; read its spec/report. It uses actual native protocol7 capture/leases/clock, encrypted journal and bounded stop/drain, checks host grant and service incarnation after awaits, retains failure bytes. It is deliberately unexposed: a callback contract is not central production authority. Reuse it; do not duplicate or call recording done. Resolve central active project generation/armed routes and lock/logout/quit ordering before exposure. Production shutdown must not destroy native-only unpersisted data silently. All acceptance below remains unless explicitly proven in prior reports.


Continue original DAW-D3 and D3a acceptance (planning/roadmap/tasks/DAW-D3-original.md and DAW-D3a-original.md). Pure conversion, bounded journal storage and protocol7 retained native read/ack are implemented but unexposed. Read planning/reports/DAW-D3b.md; reuse midiInputCapture.ts and native input lease rather than destructive midiInputPull. Preserve each batch until successful fsync; retry ACK without duplicate append. Native process death before journal persistence remains a known limitation. Read both current specs and module contracts; do not duplicate them or call them working MIDI recording.

Implement actual native input capture/drain with verified monotonic clock anchors and immutable project/tempo/pass origins. Use central keyring/profile/project authority for journal root/protection, explicit input/track arm routing and project generation validation. Start/stop/drain handle partial failures/disconnect/overflow/unsupported counts without silent loss/reconnect. Close/flush safely on lock/logout/quit; queued ciphertext may flush, but no post-revocation plaintext or foreign-profile result can escape. Preserve pending raw events if persistence fails, and surface inability to record rather than continuing silently.

Replay verified journal passes into existing operation-backed clips with overdub/punch/loop preservation, one undo and no overwriting existing takes. Native loop/locate mapping needs actual evidence; do not infer it from renderer timers/status. Interrupted journals remain marked interrupted even with an end record. Recovery validates expected project/generation/key domain and retains bytes until explicit safe resolution. No deletion-only cleanup or old-data migration.

UI remains hidden until actual production path works; sound/instrument/playback D8+ remains separately gated. New exposed controls need current help and real harness screenshots, plus save-close-reopen. Full original note/controller/SysEx acceptance preserved; unsupported native SysEx/system remains explicit, never silently dropped. Split further before3414 for a safe1â€“3h checkpoint.

Checks: typecheck,targeted/full tests/build at final checkpoint, real native fixtures, process-death/lock/quit/overflow, protected disk/temp scans, tempo/punch/loop and old/newer/unknown data preservation. Keep video-only no audio start and RT callback no waits/allocations/IPC/disk/logs. Commit validated work on develop with "1.6.7 MIDI: DAW-D3g ... (Codex)" and report/log every checkpoint. No release/watch script/PAUSE/main-checkout edits or manual publication.
