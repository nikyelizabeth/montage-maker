# v2 / 06 — Private-build + private-release process

## 1. Goals

Let the owner **try integrated work quickly** while keeping distribution private and recoverable.

## 2. Dev builds (fast channel)

| Step | Rule |
|---|---|
| Trigger | Meaningful merge to develop (coalesce trivial merges); or on-demand |
| Checks | Essential: typecheck; tests proportional to risk; never skip encryption/recovery/RT safety suites |
| FFmpeg | Self-built `montage-mirage` binary; attach corresponding-source `.tar.gz` + `.sha256` |
| Publish | Draft / pre-release on **private** `nikyelizabeth/montage-maker-releases` only |
| Visibility | Repo stays private; no agent may change visibility or publish publicly |
| Profile | Prefer isolated dev profile when schema risk is high |

Measured objective: ~45 minutes merge → installable when coalescing allows.

## 3. Milestone releases (checkpoint channel)

| Step | Rule |
|---|---|
| Trigger | Manager/owner chooses a numbered private checkpoint |
| Checks | Fuller QA (full npm test, build, relevant harness, scorecard engineering refresh) |
| Notes | Changelog of integrated features since last milestone |
| Rollback | Prior milestone reinstall keeps projects/settings/keys usable |
| Publish | Still private draft until/unless owner later authorises public prep |

## 4. What “release” means privately

- Tag + artifact + notes inside the private repo.  
- **Not** public download pages, public feeds, or SmartScreen-facing wide installs.  
- Signing investigation may proceed on paper; **purchase and production signing** wait for owner (O-3).

## 5. Runner / automation

`release-auto.ps1` remains the only publisher (agents never push/tag by hand). Dev-build helper tasks (e.g. 3481d lineage) propose scripts into `planning/replan/proposed-tasks/`; manager places them. Lane C does not run builds.
