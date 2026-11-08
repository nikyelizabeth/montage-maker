## STATE (updated 2026-11-08 by claude)
Last commit: see git log (QA-1.6.8 report)
Done: automated gates run (typecheck, npm test, build, build:native, test:native, audit, budgets, drills); report planning/reports/QA-1.6.8.md
Next action: none; follow-ups 3446b-QA-1.6.8-fixes and 3446c-QA-1.6.8b queued
Failing: health:check (19 complexity regressions); qa:ui launch 1920x1080@150 and profile-light@150 visual (high)
Files in progress (uncommitted): none of mine

# Task

Status: done
Model: sonnet
Id: QA-1.6.8

## Goal
Run typecheck, full npm test, build, build:native, test:native and all new native MIDI/instrument/render tests. Review section7 and full journeys0D1/2/5/6/7; actual audio+MIDI recording/editing/play/render and WAV/FLAC/MP3/stems; save/reopen into Music Studio with no video created; video-only audio-service lazy. Test tempo changes, busy renderer, disconnect/kill/lock/logout/quit recovery, encryption and plaintext disk scans, old1.6.6/atomic backed-up migration/newer-version refusal, profile/decoy/Private/detached privacy and layouts. Benchmark real workload with CPU/memory/xruns. Check MX-1 meter accuracy0.1dB and1280x800/4K keyboard; MX-3 gain parity; MX-4 all pan laws; MU-3 chords/scale and MU-7 tuner/count-in/routing. PQ-1 each-process local crash/redaction/zero network; PQ-2 backup rotation/restore/encryption/downgrade; PQ-3 new-string check/pseudo-locale; PQ-5 free CI platform builds/smoke; PQ-6 explicit optional screenshot/redacted local bundle/zero upload; PQ-7 licence-clean demo copy. Apply section7 criteria verbatim from docs/roadmap/ADDENDUM-DAW-v2-2026-11-04.txt in report. No critical/high may remain; Result done only if release scope works. Missing hardware labelled untested unless hiding critical/high. All partial remainders explicit; no fake completion.

## Rules
Work only on develop in montage-maker-dev. Never edit watcher/release-auto/start-watcher or PAUSE. Preserve saved data and unknown fields; no mock or inert feature marked complete. Video-only never starts audio. Protected source/derived/analysis data never persists plaintext or enters shared caches. Audio callback never waits on IPC/disk/locks or allocates. Use existing service, ops, docking, Library/Player/jobs and timebase.ts. UI says Private Browsing / Private window. Keep unavailable controls hidden/labelled until production playback/render is verified. Isolated TEMP data only. Use PQ-3 text layer when available; logical CSS. Document tested versus unverified platforms/hardware. Any task exceeding a safe 1-3h checkpoint is split into a numbered follow-up before review/QA, preserving its complete acceptance. Commit validated work on develop with '<release> <area>: <Id> ... (Codex)' (or watcher equivalent), write report, update feature matrix honestly. Never leave finished work uncommitted. Full npm test/build at final task checkpoint; typecheck and focused tests while working; native tests for native/protocol/audio changes.


Release split (owner 2026-11-06 02:21: smaller releases so features come out sooner): 1.6.8 = quantize/humanize/swing/groove (D6), chord pads/scale lock/arpeggiator (D7), sampler + multisample mapping (D10-D11), drum rack/step editor (D12), shared sample browser + slicing (D13), CARRY-3 audio clip edit controls/take lanes, CARRY-4 derived audio actions, MX-1 mixer strip basics, MX-3 clip gain, MX-4 pan law, MU-7 tuner/metronome. What's new to try: sampler, drum machine, chord pads, a proper mixer strip. Gate/review ONLY the tasks of this release (3430-3441); earlier releases' features get regression tests only. Journey 1 is complete only in 1.6.9; earlier releases check the parts they contain. Release notes lead with "What's new to try".

UI gate (owner 2026-11-07, UX-ui-qa-gate): run `npm run qa:ui` (full, not `--static`) and copy planning/reports/qa-ui-<version>.md into the QA report; a critical/high failure or untested high-severity check blocks the release. Baseline changes need `--update-baselines` in the same commit as the deliberate UI change.

Release hygiene (owner 2026-11-06 02:38; planning/roadmap/ADDENDUM-RELEASE-HYGIENE-2026-11-06.txt): run `npm run audit:release` (PQ-8: block on unaddressed critical/high reachable in the shipped app) and `npm run bench:budgets` (PQ-9: block on regressions beyond tolerance unless justified with a queued follow-up). If either script does not exist yet in this release, record "not yet available" and do not block on it.

Review hardening (owner 2026-11-06 04:00; planning/roadmap/ADDENDUM-REVIEW-HARDENING-2026-11-06.txt RH-1): run `npm run drill:restore` and `npm run drill:crash` (fixed seeds) as release blockers once they exist (3421/3423 create them); a data-loss or corruption finding is a critical blocker.


UI/UX excellence gate (owner 2026-11-07 05:05; roadmap/DIRECTIVE-2026-11-07-ui-ux-excellence.md): run `npm run qa:ui`; review planning/reports/qa-ui-1.6.8.md; any critical/high failure (lost feature, broken shortcut, inaccessible control, clipped/hidden control, theme breakage, pop-out/dock regression) blocks release. Check acceptance items 1-10 of the directive across major workspaces and record evidence.

GATE (manager 19:58 PT): before doing anything else, read planning/reports/fidelity/SIGNOFF.md. If Brand (logo/app icon), Home, Login, Onboarding, Video, Music, Combined, Documents, Browser or Player has no latest line with PASS, set Status: blocked, write "needs manager sign-off: <screens>" in the report and stop. Never edit SIGNOFF.md.

Manager 08:57 PT (gate scope): Documents studio is NOT part of 1.6.8 (deferred to 1.6.12, owner-approved). Its SIGNOFF line "MISSING, planned 1.6.12" satisfies the gate; do not block on it. All other gate screens have a latest PASS.
