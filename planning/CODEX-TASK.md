## STATE (updated 2026-11-10 by Claude)
Last commit: see git log (ARCH-B0 commit, subject starts "ARCH-B0-framework-safety-prereqs")
Done: B0 items 1 (shortcut snapshot), 3 (key catalogue), 4 (playerActions->Thumb via store/thumbRefreshBus.ts, allowlist shrunk), 2 partial (fixtures + shared-normalizer test)
Next action: Manager deletes untracked src/renderer/src/thumbRefreshBus.ts; then run queue file 3511zz1-ARCH-B0b-settings-loader-test (loadSettings end-to-end test + qa:ui pr).
Failing: lint:boundaries / architectureScaffolding allowlist test fail only because of the untracked stub src/renderer/src/thumbRefreshBus.ts
Files in progress (uncommitted): src/renderer/src/thumbRefreshBus.ts (stub to delete)

# Task

Status: done
Model: sonnet
Id: ARCH-B0-framework-safety-prereqs
Release: 1.6.11 (moved 2026-11-10: 1.6.10 is now a smaller, faster checkpoint)
Lane: A
Size: small
Depends: G1 approved
Owns: test/ (new snapshot/fixture tests), test/fixtures/settings-shapes/, docs/ARCHITECTURE-UI.md (localStorage key catalogue section), the playerActionsâ†’Thumb import fix only
Must-not-touch: any visible behaviour, settings/project formats, shortcut values

# Goal
B0 from planning/reports/arch/AUDIT-STUDIOS-2026-11.md Â§7 (G1 approved, planning/MANAGER-DECISIONS/G1-studio-framework.md). No behaviour change:
1. Shortcut snapshot test (every command id â†’ shortcut, menu path) so any change fails loudly (D7).
2. Settings-shape fixtures for saved settings written by 1.6.6, 1.6.7, 1.6.8 and a test that today's loader reads them unchanged.
3. Catalogue every localStorage key (name, owner, shape) in docs/ARCHITECTURE-UI.md.
4. Fix the runtime modelâ†’view import (playerActions â†’ Thumb) found by the boundary ratchet; shrink the ratchet allowlist.
Done: typecheck, npm test, build, lint:boundaries; qa:ui pr 0 diffs.

## Platform fit
- Reuses: existing tests, boundary ratchet
- Registers: none
- Specialised: none
- Tests: snapshot + fixture tests; qa:ui 0 diffs
- New shared pattern?: no
- Workflow: none (safety net)
- Priority tier: unchanged
- Map: none
- Deviations from the board: none (parity)
