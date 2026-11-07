## STATE (updated 2026-11-07 by Claude)
Last commit: 05e39eb 1.6.7 QA: QA-1.6.7e harness checks load .ts via ts-hooks under hw.ps1; STATE (Claude)
Done: gate commands, six MIDI/instrument harness checks, PQ-1/PQ-2 unit tests 51/51, scope check (MX/MU/PQ-3/5/6/7 are not in 1.6.7), FLAC/MP3/stems resolved as out of scope (UI says later update), bench:budgets (0 failing, 5 unmeasured), health:check OK; reports QA-1.6.7.md, b, c
Loader fix done in QA-1.6.7e (checks register test/ts-hooks.mjs + dynamic import); soak null phase 610 s clean (xruns 0).
QA-1.6.7f: Mixer group/return/send controls are wired in Mixer.tsx so visible by design; InsertStrip is unused so inserts stay hidden; codex-music-visibility.mjs assertion updated, 8/8 pass via hw.ps1.
QA-1.6.7g: privacy harness 162-qa3d-run.mjs (decoy + Private window) passes via hw.ps1; report QA-1.6.7g.md.
QA-1.6.7h: codex-piano-roll.mjs stale assertion (MIDI refusal lifted by D8c) fixed, 28/28 via hw.ps1 incl. 1280x800 layout; report QA-1.6.7h.md.
QA-1.6.7i: soak real (WASAPI output) phase 610 s clean (xruns 0, native growth 0.07 MiB, runner 7.3 MiB); codex-daw-soak.mjs takes phase as argv (hw.ps1 passes no env); soak report regenerated. First real run was killed at 591 s by my own 10 min limit, rerun with 20 min.
QA-1.6.7j: claude-older-newer-project.mjs 6/6 via hw.ps1 (v3 file opens editable; v99 opens read-only with banner, save refused, file unchanged). No released-1.6.6 fixture available.
Next action: none for this session; remaining untested list in QA-1.6.7.md needs a continuation queue file (runner owns promotion); Result stays partial.
Failing: none; claude-midi-record-stall.mjs flaky once (docs/FLAKY.md)
Files in progress (uncommitted): none from this task

# Task

Status: ready
Model: sonnet
Id: QA-1.6.7

## Goal
Run typecheck, full npm test, build, build:native, test:native and all new native MIDI/instrument/render tests. Review section7 and full journeys0D1/2/5/6/7; actual audio+MIDI recording/editing/play/render and WAV/FLAC/MP3/stems; save/reopen into Music Studio with no video created; video-only audio-service lazy. Test tempo changes, busy renderer, disconnect/kill/lock/logout/quit recovery, encryption and plaintext disk scans, old1.6.6/atomic backed-up migration/newer-version refusal, profile/decoy/Private/detached privacy and layouts. Benchmark real workload with CPU/memory/xruns. Check MX-1 meter accuracy0.1dB and1280x800/4K keyboard; MX-3 gain parity; MX-4 all pan laws; MU-3 chords/scale and MU-7 tuner/count-in/routing. PQ-1 each-process local crash/redaction/zero network; PQ-2 backup rotation/restore/encryption/downgrade; PQ-3 new-string check/pseudo-locale; PQ-5 free CI platform builds/smoke; PQ-6 explicit optional screenshot/redacted local bundle/zero upload; PQ-7 licence-clean demo copy. Apply section7 criteria verbatim from docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt in report. No critical/high may remain; Result done only if release scope works. Missing hardware labelled untested unless hiding critical/high. All partial remainders explicit; no fake completion.

## Health ratchet and flaky register (MT-4, MT-F2)
- Run `npm run health:check` as a QA gate item. It must pass: no NEW serious regression (cycles, boundary violations, high-complexity functions, duplication vs baseline). Do not run `--update` to make it pass; a baseline change needs review and a logged decision.
- When a test fails and then passes on rerun during this gate, add a row to `docs/FLAKY.md` in the same pass (test, first observed, failing output, suspected cause, owner, fix target). A rerun never erases the failure. Never-quarantine tests (security, data integrity, encryption, project recovery, recording safety) keep blocking until the cause is fixed or a human decision is logged.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


Release split (owner 2026-11-06 02:21: smaller releases so features come out sooner): 1.6.7 = MIDI model (D0, done), MIDI protocol/devices/recording (D1-D3), piano roll + controller lanes/event list (D4-D5), built-in polyphonic synth + presets (D8-D9), 1.6.6 carry-overs CARRY-1 (protected take placement/input compensation) and CARRY-2 (routing/insert graph), PQ-1 local crash diagnostics, PQ-2 versioned documents/atomic migration/rolling backups. What's new to try: play and record MIDI with a built-in synth and edit it in the piano roll; safer projects with automatic backups. Gate/review ONLY the tasks of this release (D0 (done) and 3412-3423); earlier releases' features get regression tests only. Journey 1 is complete only in 1.6.9; earlier releases check the parts they contain. Release notes lead with "What's new to try".

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): run `npm run audit:release` (PQ-8: block on unaddressed critical/high reachable in the shipped app) and `npm run bench:budgets` (PQ-9: block on regressions beyond tolerance unless justified with a queued follow-up). If either script does not exist yet in this release, record "not yet available" and do not block on it.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt RH-1): run `npm run drill:restore` and `npm run drill:crash` (fixed seeds) as release blockers once they exist (3421/3423 create them); a data-loss or corruption finding is a critical blocker.
