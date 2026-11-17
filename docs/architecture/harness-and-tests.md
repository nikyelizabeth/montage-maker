# Harness and tests

## Where to start

1. Unit/contract contract: [`test/README.md`](../../test/README.md)
2. In-app harness: [`planning/app/README.md`](../../planning/app/README.md), `planning/app/start.ps1`, `planning/app/checks/`
3. Hardware / RT gate: [`planning/hw.ps1`](../../planning/hw.ps1)
4. UI matrix: `npm run qa:ui` → [`scripts/qa-ui/run.mjs`](../../scripts/qa-ui/run.mjs)
5. Native audio: [audio-engine.md](audio-engine.md)

Lane C (this docs lane) does **not** run builds, `npm test`, `qa:ui`, native, or GPU — this page documents them for other lanes.

## `test/` vs `planning/app` checks

| Kind | Location | Purpose |
|---|---|---|
| **Unit / contract** | `test/*.test.ts`, `test/ts-hooks.mjs` | Pure logic, IPC invariants, migrations — isolated `MONTAGE_USER_DATA` / `MM_DATA` under `%TEMP%` |
| **Native Node wrappers** | `test/native/*.test.ts` | Spawn/talk to built `mm-audio-service` |
| **C++ RT / DSP** | `native/audio-service/test/`, `mm-rt-test.exe` | Alloc guards, soaks, device soaks |
| **In-app harness** | `planning/app/checks/*.mjs` (hundreds of checks) | Real Electron behaviour unit tests cannot show |
| **Screenshots / fidelity** | `planning/app/shots/`, `npm run harness:shot` / `help:shot` | Help + UI fidelity evidence |
| **Drills** | `npm run drill:crash`, `drill:restore` | Recovery paths |

Product code must never import tests. Fixtures under `planning/` must not be mutated by checks — copy to temp first.

## Commands (usual)

```
npm run typecheck
node --import ./test/ts-hooks.mjs --test test/<file>.test.ts
npm test                          # full suite (stage/release)
npm run test:native
npm run test:rt
npm run soak:rt                   # and soak:rt:* variants
npm run qa:ui                     # UI visual/regression matrix
npm run lint:boundaries
npm run health:check              # release QA health
npm run audit:release
```

Targeted tests while editing; full `npm test` + build before the last commit of a stage/release-prep task.

## `qa:ui` shards / matrices

- Implementation: `scripts/qa-ui/run.mjs`
- PR matrix is a **release gate** once required by the release’s QA task; nightly (all themes × sizes × scales) is tracked separately when the manager says so.
- Long PR matrix: run in foreground with the wait helper (`planning/app/wait-qa-ui.mjs`) — never end a session while it still runs.
- Baseline updates: commit only deliberate rows; restore accidental rewrites with `planning/app/restore-baselines.mjs`.

## Window modes

| Mode | Env | Use |
|---|---|---|
| **desktop** | `MM_TEST_WINDOW_MODE=desktop` | Default for lane A/C (and B after merge of 3499t): windows on virtual Desktop 2/3/4, not activated |
| **hidden** | `hidden` | Off-screen / non-activating; used when desktop mode unavailable |
| **background** | (harness default family) | Must not steal focus from the owner’s work |
| **foreground** | `foreground` | **Only** for real OS-input / real-click checks — agents must not set this by hand otherwise |

Lane mapping (owner): Desktop 2 = lane A, 3 = lane B, 4 = other. Chrome mode via `MM_CHROME` / `src/shared/chrome.ts`.

## Hardware gate (`hw.ps1`)

- `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 <test-native|test-rt|soak-rt|ctest …|check planning/app/checks/…>`
- Takes the HW lock; `planning/app/start.ps1` also cooperates with the lock.
- Real Scarlett / device measurements: QUIET PC (no parallel builds); record driver versions; never change drivers/firmware without approval.

## Opt-in suites (never part of plain `npm test`)

| Env / script | Purpose |
|---|---|
| `MM_REAL_PLUGIN_TESTS=1` | Real installed third-party plugins (manager + owner scheduled; dialogs possible) |
| `MM_WEB_E2E=1` + `npm run test:web` | Mirage Web / headless Edge e2e — hard timeouts required |
| `MM_REAL_DISC_TESTS=1` | Real optical disc burn/read — owner-attended |
| `MM_RT_DEVICE_SOAK_*` | Real audio device soaks |
| `MM_RT_TIMING=1` | `mm-rt-test`: wall-clock budgets FAIL (worst multicore join < 5 ms, perf-timing overhead, denormal tail CPU). Default: timings print, over-budget only warns. Bit-identical output at 0/1/2/3/7 workers and no-allocation checks are always on. Use on a quiet PC / soak jobs. (`MM_RT_PERF_STRICT=1` = overhead only.) |
| `--test-hooks` on audio service | Virtual devices / null clock — tests only |

Routine CI uses stubs only for plugins. Opt-in flags may be documented in CURRENT-RULES before every script exists in-tree — treat missing scripts as “not wired yet,” not as permission to enable in default CI.

## Rules you must not break

- Isolated temp user data only — never Stable/Dev real profiles.
- Never quarantine security, encryption, recovery, recording-safety, or preview/export-parity tests.
- Quote actual command output; never claim a pass you did not see.
- Do not leave harness/build/test processes running at session end.
- Copy shared fixtures before opening; never protect/rename shared `planning/spikes` projects.
