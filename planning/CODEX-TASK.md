## STATE (updated 2026-11-21 by claude)
Last commit: see git log (PREP-1.7.0)
Done: cp1 release notes, cp2 gate confirmation, cp3 report planning/reports/PREP-1.7.0.md
Next action: none; runner may run R-release-1.7.0.
Failing: none
Files in progress (uncommitted): none from this task

# Task

Status: done
Overlap-ok: yes
Id: PREP-1.7.0
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: small
Depends: QA-1.7.0
Owns: docs/whats-new / release notes for 1.7.0, planning/reports/PREP-1.7.0.md, version bump files only as release-auto expects
Must-not-touch: stable checkout/data; publishing by hand; runner/release-auto internals except documented prep inputs; **NO live install/uninstall** (manager hold) â€” static installer checks only; never run npm install that drops node_modules/electron/dist
Tests: npm run typecheck; npm test; npm run build (prep evidence); static installer/package inspections only (no live install/uninstall)
Patent: none

# Goal
Prep 1.7.0 for release-auto: whatâ€™s new / release notes covering Live Studio core (scenes/sources, browser sources, filters, privacy curtain, templates, blur/auto-framing, user-mode virtual camera); confirm QA Result done and no critical/high. Static installer checks only.

# Acceptance
- Release notes truthful (no mock features; no â€œbroadcastingâ€ / RTMP claims; signed-driver vcam not claimed).
- Deferred items (1.7.1 broadcast, signed vcam drivers, Live pro) stated if UI could imply them.
- Confirm no GPL/libobs; licences recorded for browser/vcam/models.
- PREP report green before R-release.
- No live install/uninstall performed by the agent.

# Checkpoints
1. Collect release notes from feature reports.
2. Confirm QA gate + health; static package checks only.
3. Report ready for R-release-1.7.0.

# Manager decisions (2026-11-21 20:05 UTC)
- Agents must NEVER create planning/OWNER-PRESENT or planning/QUIET. Real-device steps only if planning/OWNER-PRESENT already exists and is dated today; otherwise null-device path only and report real-device evidence as not done.
- Never change hardware/driver settings, gain, INST, Focusrite Control. Test windows on desktops 2/3/4; never close the owner's apps.
- No network sending, no RTMP/RTMPS, no OBS/libobs, no kernel driver, no AWS/hosting, no purchases, no GPL/AGPL (LGPL only dynamically linked). Browser sources load only URLs the user explicitly adds (no default remote URLs). Local AI models: no download or network call without explicit user opt-in.
- Capture/Live: explicit user start, always-visible indicator + one-click Stop; dark behind dev flag; nothing added to docs/automation/exposed-commands.json.
- No install/uninstall of any Montage Maker installer (installer HOLD).
