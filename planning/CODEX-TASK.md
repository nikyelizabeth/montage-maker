## STATE (updated 2026-11-18T07:20:00Z by cursor)
Last commit: (this commit) PREP-1.6.13 done
Done: package/lock 1.6.13; dist Setup-1.6.13.exe; NSIS vault hash match + vault dark; HANDOFF/CHECKLIST/PREP+RELEASE; typecheck clean; full npm test 5890/5880/0 fail/10 skip; Status done.
Next action: none (runner R-release-1.6.13)
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Agents: claude-opus,cursor
Id: PREP-1.6.13
Release: 1.6.13
Lane: A
Size: medium
Depends: QA-1.6.13; FIX-REVIEW-1.6.13-ml; FIX-QA-1.6.13-mixer-tokens-music; QA-1.6.13-rerun
Owns: docs/HANDOFF.md; docs/CHECKLIST.md; planning/reports/PREP-1.6.13.md
Must-not-touch: publishing; stable checkout
Patent: none known
Tests: QA Result done
Placed-from: PLAN-lane-a-placement-1.6.12-1.6.13 (Lane C cursor)
Cursor-suitable: no

# Goal
Prep 1.6.13 for release-auto.

## Checkpoints
1. Docs + notes refreshed. Done when report lists QA sha.
2. No critical/high open.


## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- No trademark product names in UI/help; Patent: line required when checklist applies; build only patent-safe forms from planning/legal/PATENT-CHECKLIST.md.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial.
- Commit rule: after relevant tests pass, commit on develop with "<release> <area>: <Id> ... (<Agent>)".
- Unfinished controls stay dark/labelled; never mark mocks done.

## Manager note 2026-11-17 19:33
Repeat the 1.6.12 installer check: silent-install the NSIS installer to a %TEMP% test folder on desktop 2/3/4 (never over the
owner's install, profiles or keys), confirm resources\vault\mm-vault.exe + .sha256 match, vault stays dark without MM_KEY_VAULT=1,
then silent-uninstall and remove the temp data. Record it in the prep report.
