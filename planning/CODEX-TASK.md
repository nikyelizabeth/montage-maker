## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (cp3 commit after 1b0b9c59b)
Done: cp1, cp2 (1b0b9c59b), cp3 (Go Live panel, help + shots, harness 15/15, FLAGS/MAP, report planning/reports/BC-stream-core.md)
Next action: run planning/queue/1300a05b-BC-stream-core-b.md (RTMPS TLS loopback proof, audio track, backup UI, record+stream harness).
Failing: test/profilePrivacy.test.ts "no trace of a hidden profile..." failed once in a full run, passes alone (flaky, not from this task; see report)
Files in progress (uncommitted): none (pre-existing dirty planning/*, docs/journeys, docs/benchmarks, test/monitorDeviceSoak.test.ts are not mine)

# Task

Status: done
Id: BC-stream-core
Release: 1.7.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Owner-present: yes
Overlap-ok: yes
Depends: BC-contract
Owns: main stream-credential broker + RTMP/RTMPS sink via existing FFmpeg path (or licence-clean library); broadcast profile model (custom URL typed by user); Go Live / Stop / LIVE on-air indicator wiring; reconnect+backoff; optional backup ingest; record-while-streaming continuity; broadcast panel UI glue; help docs/help/live/* for Go Live; tests with local loopback RTMP + null-device; narrow symbols at activation from BC-contract ledger
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; purchases; paid services; AWS/hosting/CDN; second live/broadcast pipeline; DAW RT thread waits; hardware/driver settings; docs/automation/exposed-commands.json; OWNER-PRESENT; QUIET; default public endpoints
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-broadcast*.test.ts (create or map at checkpoint 1); full npm test + build before final; recording-safety + credential-redaction never quarantined; hw.ps1 / real ingest only when Owner-present AND OWNER-PRESENT dated today
Patent: Aâ€“E user-initiated only

# Goal
Ship Live broadcasting Stage 2 core (LS-2 + PF2-6 broadcast side): secure stream-key storage, user-typed RTMP/RTMPS destination, explicit Go Live, distinct LIVE/on-air indicator + one-click Stop, reconnect with backoff, optional backup ingest, local recording continues independently of the broadcast, privacy curtain applies to broadcast output. Extend Live/Capture â€” never fork.

# Acceptance
- No network traffic until explicit Go Live; destination must be user-typed (no default endpoints; no telemetry).
- Stream keys/tokens only in secure OS storage (main); never in projects, logs, argv, or diagnostics plaintext; use redactUrl/logRedact.
- RTMP/RTMPS via existing FFmpeg path or licence-clean library only; no GPL/AGPL new deps; no purchases.
- Indicator + Stop + LIVE/on-air always visible while broadcasting; privacy curtain fail-closed on broadcast frames.
- Local recording continuity independent of sink drop; kill/abort leaves bounded memory and no credential leak.
- Loopback RTMP CI green; real platform evidence only with OWNER-PRESENT dated today â€” never claim untested.
- Help + COVERAGE + harness shots; unfinished controls stay dark behind `liveStudio`.
- No brand names; nothing in exposed-commands.json.

# Done when
Loopback Go Live/Stop tests pass with quoted output; credential scans clean; typecheck + targeted tests green; final full test/build before last commit; help/shots present.

# Checkpoints
1. Audit BC-contract ledger; name Owns/tests/fixtures; loopback RTMP harness design. Done when no verified work repeated.
2. Implement smallest credentials + sink + Go Live/Stop + reconnect + record-continuity slice. Done when acceptance tests quote real output; CI loopback green.
3. Help/shots + typecheck + targeted + final full test/build; Owner-present real run optional evidence only (OWNER-PRESENT required).

# Manager rules (1.7.1 broadcasting)
- Network traffic ONLY after explicit user Go Live, to a destination the user typed; no default endpoints; no telemetry.
- Stream keys/tokens only in secure OS storage (main); never logged, never in project files, argv, or diagnostics plaintext.
- No OBS/libobs embedding. OBS import = parse user-exported scene-collection JSON only (no OBS binaries/plugins).
- RTMP/RTMPS via existing FFmpeg path or licence-clean (MIT/BSD/Apache; LGPL dynamic only) library; no GPL/AGPL; no purchases; no paid services; no AWS/hosting/CDN.
- Platform chat/alerts only via userâ€™s own account + OAuth they start; platforms needing app registration/secrets/paid tier â†’ 90-DEFERRED (keep interface).
- Stay dark behind `liveStudio`; always-visible recording/live indicator + one-click Stop + distinct LIVE/on-air indicator; privacy curtain applies to broadcast output.
- CI: null-device / local loopback RTMP test server only. Real platform streaming evidence only when `planning/OWNER-PRESENT` exists dated today. Agents never create OWNER-PRESENT or QUIET.
- Nothing added to docs/automation/exposed-commands.json.

# Manager decisions
- Custom user-typed RTMP(S) URL is the first-class path; â€œTwitch/YouTube profileâ€ = preset URL templates the user still confirms â€” never auto-fill a stream key.
- Deep multi-path backup ingest matrix â†’ 90-DEFERRED / BC-HW-owner if it does not fit 1â€“3h checkpoints.
- Official platform session APIs that need app secrets â†’ 90-DEFERRED.
