## STATE (updated 2026-11-16 by claude-opus)
Last commit: 512f3a12d (before this task's commit)
Done: cp1 masks/order/RF64 + layout chunk (src/shared/channelMask.ts, wired in src/main/audioRender.ts + audioPlaybackIpc.ts), cp2 reserved `objects` (schema comment, parser ignores unknowns); multichannelExport 8/8, related 32/32, typecheck clean; full npm test 5584/5576/0 fail/8 skip; build ok; help + offline help; report + log line
Next action: none (task done; follow-ups listed in planning/reports/R12b-multichannel-export.md)
Failing: none
Files in progress (uncommitted): none after the final commit

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-multichannel-export
Release: 1.6.12
Lane: A
Size: medium
Depends: R12b-monitoring; R12b-formats
Owns: src/main/**/export* (multichannel/RF64), src/shared/**/channelMask*, test/**/multichannel*, docs/help/**/export*, planning/reports/R12b-multichannel-export.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; enabling object-audio authoring UI; Atmos trademark
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Multichannel WAV/RF64 export with channel masks + layout metadata; reserve object fields without enabling authoring UI.

## Checkpoints
1. Export masks+metadata. Done when fixtures PASS.
2. Reserve object fields without authoring UI. Done when schema comment + tests ignore unknowns.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
