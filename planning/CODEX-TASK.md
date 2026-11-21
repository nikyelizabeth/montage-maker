## STATE (updated 2026-11-21 by Claude)
Last commit: (see git log) LIVE-scenes-sources cp1+cp2a scene/source/layout model
Done: cp1 (ledger audited, planning/reports/LIVE-contract.md); cp2a pure model src/shared/live/scene.ts + test/live-scenes.test.ts (6/6 pass, typecheck clean, MAP regenerated)
Next action: cp2b: extend CaptureController/captureIpc for Live program record (null-device), liveStudio flag in testHooks+FLAGS.md, indicator reuse; then audio tap adapter (drop-on-full), help docs/help/live, final full npm test + build.
Failing: none
Files in progress (uncommitted): none of mine (pre-existing dirty planning/shots untouched)

# Task

Status: ready
Overlap-ok: yes
Id: LIVE-scenes-sources
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Owner-present: yes
Depends: LIVE-contract
Owns: Live scene/source model + compositor layouts reusing shared layout maths; Capture extension for Live program preview/local record (captureController / capture IPC); recording/live indicator + one-click Stop; mic/system audio meters/mute/gain/sync offset via shared mixer tap (non-blocking); docs/help/live/*; tests with null-device dry-run; narrow symbols at activation from LIVE-contract ledger
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; ASIO/AAX; purchases; second capture pipeline; DAW RT thread waits; RTMP/RTMPS/network program send; hardware/driver settings; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-scenes*.test.ts (create or map at checkpoint 1); full npm test + build before final; recording-safety never quarantined; hw.ps1 only when Owner-present
Patent: Aâ€“E user-initiated only

# Goal
Ship Live Studio Stage 1 core (LS-1): scenes/sources (up to 2 cameras + display/window + image/text), simple layouts (single, side-by-side, PiP, grid) from shared layout definitions, device discovery + preview, mic + system audio with meters/mute/gain/sync offset, local program recording into Library (encrypted when protected), crash recovery, open in Video Studio, protected-content guard, always-visible live/recording indicator + immediate Stop. Extend Capture â€” never fork. No broadcasting.

# Acceptance
- Explicit user action + OS permission to start; revoke/disconnect pauses with notice â€” never silently captures the wrong area.
- Indicator + one-click Stop always visible while live/recording; privacy fail-closed with lock.
- Protected captures encrypted at rest; no plaintext temp/shared-cache; no protected-profile leakage.
- Recovery retains recoverable segments; never delete the only copy; kill/lock fixtures pass.
- Live audio never waits on DAW RT (lock-free drop-on-full tap only).
- Help + COVERAGE + harness shots; unfinished controls stay dark behind `liveStudio` (or equivalent) until real.
- Null-device/dry-run CI path green; real camera/mic/screen evidence only when Owner-present â€” never claim untested hardware.
- No GPL/libobs; no RTMP/network send; no brand names in UI.

# Checkpoints
1. Audit LIVE-contract ledger; name Owns/tests/fixtures; null-device harness design. Done when no verified work repeated.
2. Implement smallest missing scene/source/layout/writer/indicator slice. Done when acceptance tests quote real output; CI dry-run green.
3. Help/shots + typecheck + targeted + final full test/build; Owner-present real run optional evidence only.

# Manager decisions
- Extend captureController path; dedicated Live process only if addendum owner approval + PQ-1 registration are evidenced â€” do not invent a second engine programme.
- Teleprompter / rehearsal / watchdogs / send-to â†’ 90-DEFERRED / 1.7.0b if they do not fit this Idâ€™s 1â€“3h checkpoints.
- Real matrix stays in queue-hold LIVE-HW-owner.

# Manager decisions (2026-11-21 20:05 UTC)
- Agents must NEVER create planning/OWNER-PRESENT or planning/QUIET. Real-device steps only if planning/OWNER-PRESENT already exists and is dated today; otherwise null-device path only and report real-device evidence as not done.
- Never change hardware/driver settings, gain, INST, Focusrite Control. Test windows on desktops 2/3/4; never close the owner's apps.
- No network sending, no RTMP/RTMPS, no OBS/libobs, no kernel driver, no AWS/hosting, no purchases, no GPL/AGPL (LGPL only dynamically linked). Browser sources load only URLs the user explicitly adds (no default remote URLs). Local AI models: no download or network call without explicit user opt-in.
- Capture/Live: explicit user start, always-visible indicator + one-click Stop; dark behind dev flag; nothing added to docs/automation/exposed-commands.json.
- No install/uninstall of any Montage Maker installer (installer HOLD).
