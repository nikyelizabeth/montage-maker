## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (REVIEW-1.7.0 report)
Done: REVIEW-1.7.0 (PASS, 0 critical/high)
Next action: none; task closed.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Overlap-ok: yes
Id: REVIEW-1.7.0
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: large
Depends: LIVE-contract, LIVE-scenes-sources, LIVE-browser, LIVE-filters, LIVE-privacy, LIVE-templates, LIVE-blur-frame, LIVE-virtual-cam, UIREVIEW-LIVE-scenes-sources, UIREVIEW-LIVE-browser, UIREVIEW-LIVE-privacy, UIREVIEW-LIVE-templates, R-release-1.6.24, LIVE-blur-frame-model-pack-wiring, LIVE-blur-frame-model-pack-frame-path, FIX-INTEG-live-merge, FIX-LIVE-privacy-review, UIREVIEW-LIVE-privacy-2, LIVE-blur-frame-path-harness-shot, LIVE-tracker-track-reply-timeout, FIX-decoy-live-track, POLISH-LIVE-privacy-notify-warn
Owns: planning/reports/REVIEW-1.7.0.md; FIX-REVIEW-1.7.0-ml follow-up file only if needed (manager places)
Must-not-touch: stable checkout/data; publishing; queues except naming FIX Ids; weakening security/recording-safety gates; OBS/libobs introduction
Tests: review every commit since previous release against this task set; security first; typecheck/tests only if filing tiny fixes
Patent: confirm Aâ€“E user-initiated only; no DRM/anti-cheat bypass; no network program send slipped in

# Goal
Independent review of Live Studio core first slice: privacy (explicit start, indicator+Stop, curtain really hides, no protected leakage), Capture extension not fork, no libobs/GPL, browser sandbox, filters live-safe only, virtual-cam user-mode only (no signed-driver purchase), no RTMP/broadcasting.

# Acceptance
- Critical/high findings fixed or FIX tasks filed before QA; medium capped per review-loop rule.
- Confirm null-device CI paths exist; Owner-present real-device not faked.
- Confirm no RTMP/RTMPS/network program send in shipped code paths for this cut.
- Report lists deferred items still dark (90-DEFERRED) including signed vcam drivers.

# Manager decisions (2026-11-21 20:05 UTC)
- Agents must NEVER create planning/OWNER-PRESENT or planning/QUIET. Real-device steps only if planning/OWNER-PRESENT already exists and is dated today; otherwise null-device path only and report real-device evidence as not done.
- Never change hardware/driver settings, gain, INST, Focusrite Control. Test windows on desktops 2/3/4; never close the owner's apps.
- No network sending, no RTMP/RTMPS, no OBS/libobs, no kernel driver, no AWS/hosting, no purchases, no GPL/AGPL (LGPL only dynamically linked). Browser sources load only URLs the user explicitly adds (no default remote URLs). Local AI models: no download or network call without explicit user opt-in.
- Capture/Live: explicit user start, always-visible indicator + one-click Stop; dark behind dev flag; nothing added to docs/automation/exposed-commands.json.
- No install/uninstall of any Montage Maker installer (installer HOLD).
