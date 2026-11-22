## STATE (updated 2026-11-21 by Claude)
Last commit: see git log (LIVE-virtual-cam cp1-3 commit)
Done: cp1 audit, cp2 sink interface + null sink + curtain/Stop/lock coupling (7/7), cp3 help + DEPENDENCIES + deferred row; full npm test 6740 pass 0 fail, build ok
Next action: none for this task (real OS adapters deferred; LiveWorkspace wiring is a separate UI follow-up)
Failing: none
Files in progress (uncommitted): none from this task

# Task

Status: done
Overlap-ok: yes
Id: LIVE-virtual-cam
Release: 1.7.0
Lane: A
Model: sonnet
Agents: claude
Size: medium
Owner-present: yes
Depends: LIVE-scenes-sources, LIVE-privacy
Owns: platform virtual-camera capability interfaces + licence-clean **user-mode** adapter only; sink lifecycle tests; docs/DEPENDENCIES.md; docs/help/live/*; safety coupling with privacy curtain / Stop; narrow symbols from LIVE-contract
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; kernel driver install/sign; paid SDK purchase; RTMP/network send; hardware/driver settings changes; docs/automation/exposed-commands.json
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/live-virtual-cam*.test.ts (create or map at cp1); full npm test + build before final; hw.ps1 only when Owner-present
Patent: AÃ¢â‚¬â€œE user-initiated only

# Goal
Ship virtual camera output (ST-7) via a **licence-clean user-mode** path only: explicit start/stop, output indicator, privacy curtain applies to vcam frames, Stop/lock revoke output. Where a platform needs a signed kernel driver, paid SDK or purchase Ã¢â‚¬â€ mark unavailable honestly and leave the path in `90-DEFERRED.md` (never purchase/sign in-session).

# Acceptance
- Automated sink lifecycle, capability-unavailable, permission denial and device-loss fixtures pass.
- Privacy curtain + Stop hide/stop vcam output; no frame leak after curtain/Stop/lock.
- Receiving-app geometry/colour/fps measured on named platform **only** when Owner-present and adapter exists; never claim three-platform completion without evidence.
- Help documents unavailable platforms truthfully; DEPENDENCIES licence rows present for any adapter.
- Null-device CI path green without a real vcam receiver.
- No GPL; no kernel driver; no brand names of third-party vcam products as shipped features.

# Checkpoints
1. Audit LIVE-contract + drafts LIVE70-virtual-camera-*; decide user-mode adapter vs unavailable per OS. Done when deferred driver paths listed and Owns pinned.
2. Implement user-mode adapter + safety coupling. Done when lifecycle/privacy tests quote real output.
3. Help/shots + typecheck + targeted + final full test/build; Owner-present receiver evidence optional.

# Manager decisions
- **Codex decision:** signed-driver / paid-SDK / cert purchase stay deferred (90-DEFERRED). Core Live progresses with user-mode or honest unavailable.
- Real receiver matrix Ã¢â€ â€™ LIVE-HW-owner.

# Manager decisions (2026-11-21 20:05 UTC)
- Agents must NEVER create planning/OWNER-PRESENT or planning/QUIET. Real-device steps only if planning/OWNER-PRESENT already exists and is dated today; otherwise null-device path only and report real-device evidence as not done.
- Never change hardware/driver settings, gain, INST, Focusrite Control. Test windows on desktops 2/3/4; never close the owner's apps.
- No network sending, no RTMP/RTMPS, no OBS/libobs, no kernel driver, no AWS/hosting, no purchases, no GPL/AGPL (LGPL only dynamically linked). Browser sources load only URLs the user explicitly adds (no default remote URLs). Local AI models: no download or network call without explicit user opt-in.
- Capture/Live: explicit user start, always-visible indicator + one-click Stop; dark behind dev flag; nothing added to docs/automation/exposed-commands.json.
- No install/uninstall of any Montage Maker installer (installer HOLD).


## Runner 2026-11-21T15:01:19: held â€” agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.

