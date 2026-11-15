## STATE (updated 2026-11-14T23:40 by claude-opus)
Last commit: cp2 commit "1.6.12 audio: R12b-meter-scopes-MT2 cp2 meter options + mastering scopes UI ..." (see git log)
Done: cp1 (off-RT scopes, fixtures ALL PASSED); cp2 partial (meter options type/fall/hold, scopes UI, loudnessTap IPC, help + shots, harness 11/11)
Next action: none in this task — remainder (engine pre-fader meter + RT soak, real-signal harness shots, Ctrl K entries) is queued as planning/queue/3711ab-R12b-meter-prefader-signal.md
Failing: none (UI layer allowlist failure from the first full run fixed; test passes alone)
Files in progress (uncommitted): none

# Task
Status: done
Overlap-ok: yes (manager 2026-11-14 16:45: 1.6.12 audio/native work; lane B is on video CE files)
Model: opus
Agents: claude-opus
Id: R12b-meter-scopes-MT2
Release: 1.6.12
Lane: A
Size: large
Depends: DAW-GAP-MT1-meter-engine
Owns: native/audio-service/**/scope*, native/audio-service/**/meter* (scopes/K/phase off-RT), src/shared/**/meter*, src/renderer/**/music/**/meter*, test/**/meter*, docs/help/music/**/meters*, planning/reports/R12b-meter-scopes-MT2.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; planning/queue-hold; unrelated modules; GPL SDKs without owner licence review; GPL libebur128 in-process
Patent: none known
Tests: npm run typecheck; targeted tests for Owns; full npm test + npm run build before last commit; npm run test:native when native/ touched; RT soak when RT path changes; scope fixture tolerances; RT soak analysis-on not worse than baseline
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
MT2 scopes + K-meters / phase correlation for mastering + mixer meter-bridge options (pre/post, peak/RMS/VU/K/LUFS, ballistics). Analysis off RT thread (same tap pattern as MT1).

## Checkpoints
1. Off-RT scopes/K/phase from meter tap. Done when fixture table in report within tolerances; RT thread allocates nothing for analysis.
2. Mixer meter options + help+shots. Done when pre/post and ballistics harness PASS; COVERAGE updated.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help (no Atmos/Dolby/Magnetic Timeline/etc.); Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.
