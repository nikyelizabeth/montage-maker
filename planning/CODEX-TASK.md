## STATE (updated 2026-11-21 by claude)
Last commit: see git log (BC-chat-alerts checkpoint 1+2 partial)
Done: cp1 audit; cp2 sanitizer + buffer + broker + live-chat.test.ts 10/10; help chat.md written (not yet indexed)
Next action: queue/1200z3-BC-chat-alerts-b.md wires IPC, overlay UI, help index, final full test + build.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: BC-chat-alerts
Release: 1.7.1
Lane: A
Model: sonnet
Agents: claude
Size: medium
Owner-present: yes
Overlap-ok: yes
Depends: BC-stream-core
Owns: main chat/alert broker (user-started OAuth only); sanitized shared chat events; overlay/alerts UI glue; docs/help/live/chat.md; adversarial fixtures/tests; RH-2 sandbox notes in report
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; purchases; shipping Mirage app-client secrets; paid API tiers; docs/automation/exposed-commands.json; OWNER-PRESENT; QUIET
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-chat*.test.ts (create or map at checkpoint 1); full npm test + build before final; adversarial markup/URL/spam fixtures required
Patent: Aâ€“E user-initiated only

# Goal
Ship stream chat overlay and alerts (SF-20) using **only** the userâ€™s own account via OAuth the user starts; tokens in secure OS storage only; sanitize text/URLs/events; bound payload/rate/history; moderation + disconnect/revoke. Provider outages must not block the stream.

# Acceptance
- Adversarial markup/URL/large payload/spam/cross-profile/revoke fixtures cannot execute code or leak data (RH-2).
- No arbitrary HTML/scripts, file access, credentials, or protected-capture capability passed to overlay.
- Platforms needing app registration, shipped client secrets, or paid tiers: dark interface + row in 90-DEFERRED â€” never register/buy in-session.
- Tokens never in projects/logs; chat disconnect does not stop RTMP.
- Help + harness shots; dark behind `liveStudio`.

# Done when
Adversarial tests pass with quoted output; deferred platforms listed; typecheck + targeted + final full test/build green; real OAuth evidence only with OWNER-PRESENT dated today (else untested).

# Checkpoints
1. Audit OAuth/secure-storage seams; list platforms that qualify vs 90-DEFERRED. Done when Owns/tests named.
2. Implement broker + sanitize + overlay for licence-clean user-OAuth path(s); fixtures. Done when acceptance tests quote real output.
3. Help/shots + typecheck + targeted + final full test/build; Owner-present optional.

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
- Prefer one qualifying adapter in-slice; additional platforms that need secrets stay deferred with preserved UI stubs.
- Chat network use is user-initiated connect â€” never auto-connect at Go Live without prior user enablement.
