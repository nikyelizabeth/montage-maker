# Task

Status: done
Id: PREP-1.7.1
Release: 1.7.1
Lane: A
Model: sonnet
Agents: claude
Size: small
Overlap-ok: yes
Depends: QA-1.7.1b, FIX-REVIEW-1.7.1-ml
Owns: planning/reports/PREP-1.7.1.md; static installer/check notes only (version strings, notices, CODEC-LICENSING / DEPENDENCIES if broadcast deps changed)
Must-not-touch: stable checkout/data; live install/uninstall; publishing; queues; OWNER-PRESENT; QUIET; docs/automation/exposed-commands.json
Tests: static installer checks only; typecheck if docs touched; no live install
Patent: distribution notices only

# Goal
Prep milestone 1.7.1: **static installer checks only** (NO live install/uninstall). Confirm notices/DEPENDENCIES cover any new licence-clean RTMP/chat deps; FFmpeg corresponding-source rules unchanged unless this cut touched the build (owner required for build changes).

# Acceptance
- Static checklist complete in report; no live install performed by agents.
- Any new third-party licence recorded; no GPL/libobs slipped in.
- QA-1.7.1 is Result: done with no critical/high open.

# Done when
PREP report committed; static checks listed; ready for runner R-release.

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
- Prep = static only (permanent CURRENT-RULES).
