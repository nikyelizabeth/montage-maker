# Capture 4K60 budget (G9-CAP-4)

Admission for capture sessions uses F06-style **admit / fallback / refuse**. The app never silently keeps a requested quality the budget cannot hold: fallback notices name both the request and the stepped-down size.

## Evidence status

| Field | Value | Evidence |
|---|---|---|
| maxWidth × maxHeight | 3840 × 2160 | **estimated** (synthetic CI clamp) |
| maxFps | 60 | **estimated** |
| maxDiskMBps | 40 MiB/s | **estimated** |
| maxCpuOneCorePercent | 85 % of one core | **estimated** |
| preferHwEncoder | true | planning default when a verified encoder exists |

There is **no** owner-present 4K60 capture soak in this worktree yet. Numbers above are planning ceilings for `admitCaptureSession` (`src/shared/captureBudget.ts`) and for the `capture` profile rows in `budgets.json`. They must not be quoted as measured performance.

## Fallback ladder

When a request is outside the budget, admission tries in order: 1440p (capped fps) → 1080p60 → **1080p30** → 720p30 → **refuse**. Each fallback notice includes the evidence tag (`estimated` / `measured`).

## Register field ids

Stable ids for budgets tooling:

- `capture.4k60.maxWidth`
- `capture.4k60.maxHeight`
- `capture.4k60.maxFps`
- `capture.4k60.maxDiskMBps`
- `capture.4k60.maxCpuOneCorePercent`

## Updating after a real soak

1. Run the capture harness on a quiet PC with owner present.
2. Replace estimated rows in `docs/benchmarks/budgets.json` (`profiles.capture`) with `status: "measured"` and a source path.
3. Keep field ids stable; adjust `CAPTURE_4K60_BUDGET` only when the measured ceiling changes.

Tests: `test/capture-budget.test.ts`.
