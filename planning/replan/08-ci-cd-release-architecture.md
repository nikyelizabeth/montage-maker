# 08 — CI/CD, release and distribution architecture (PROPOSAL; production pipeline not altered)

## 1. Today

- `release-auto.ps1` runs locally on the owner PC.
  - It accepts plain `x.y.z` only.
  - It refuses to release without the self-built FFmpeg and the source archive (`:201-209`).
  - It builds `dist:stable`, tags, pushes, and creates a GitHub release that stays a draft until `PUBLIC-RELEASE-OK` exists (`:313`).
- The 4-stage agent chain REVIEW → QA → prep → R-release runs as separate agent sessions.
- CI workflows exist but have never run. Builds are unsigned.

## 2. Target pipeline

```
PR (agent/* → develop)
  ├─ ci/windows        typecheck · build · npm test (sharded ×2) · build:native · test:native (null device) · golden projects
  ├─ ci/ubuntu-unit    typecheck · npm test · xvfb launch smoke
  ├─ ci/qa-ui          qa:ui pr matrix sharded ×4 on windows-latest (each ≤ 5 min)
  ├─ architecture-contracts   boundary lint · MAP check
  ├─ task-lint         PR links an issue with Acceptance + Tests
  └─ security          npm audit --omit=dev (fail on high) · licence allowlist (3514d manifest) · gitleaks secret scan · CodeQL (JS/TS) weekly + on PR for src/main
merge to develop
  └─ nightly (02:00)   full matrix: qa:ui nightly (all themes×sizes×scales) · macOS unit · packaging + silent install/upgrade/uninstall test · project-compat corpus · unsigned nightly artifact (14-day retention)
self-hosted (owner PC, scheduled quiet window, HW-LOCK)
  └─ hw-nightly        soak 128/64 frames · GPU encoder exports · J1/J4/3462i journeys on packaged build → results JSON uploaded as artifact
release (manual dispatch, environment "production", required reviewer = owner)
  └─ release.yml       inputs: product (maker|mirage), version (semver incl. pre-release), channel (alpha|beta|stable)
                        verify: tag not existing · develop/release branch green · latest hw-nightly ≤ 48 h green · PUBLIC-RELEASE-OK for public channels
                        build (pinned toolchain, npm ci, self-built FFmpeg from cache, build:native) · sign (Azure Trusted Signing / cert in environment secret) · checksums + SBOM (CycloneDX) · FFmpeg corresponding-source archive
                        smoke: install signed build on runner, launch, open golden project, export 2 s, uninstall
                        publish: GitHub release (draft→published for the channel feed), latest.yml / beta.yml / alpha.yml, release notes from PR labels
```

## 3. Elements

- **Reproducibility**:
  - `npm ci` with the lockfile.
  - Pinned Node, MSVC and CMake versions in workflow files.
  - FFmpeg built once from pinned source and cached by hash (the lane-B scripts already exist).
  - `SOURCE_DATE_EPOCH` set for archives.
  - Each build records the toolchain manifest in About and diagnostics.
- **Quality gates**:
  - PR checks are required by branch protection (06).
  - A release requires green nightly and hw-nightly results, plus the 09 §6 scorecard.
- **Dependency and security scanning**:
  - Dependabot weekly, grouped, with no auto-merge for majors.
  - npm audit.
  - Licence allowlist (CURRENT-RULES proprietary-safe policy).
  - Secret scanning and push protection on.
- **Artifact retention**:
  - PR artifacts 3 days; nightly 14 days.
  - Releases keep forever, plus FFmpeg source for 3 years or more (owner rule).
  - Old private Maker drafts stay in the private repo.
- **Installer testing**: a silent NSIS install, upgrade-from-N-1 and uninstall-keeps-data script on the Windows runner. This replaces the never-run "packaged dist unattended" item from QA-1.6.5.
- **Code signing**:
  - Recommended: **Azure Trusted Signing** (about $10/month, works from GitHub Actions, no hardware token) or an OV certificate. EV certificates on hardware tokens cannot be used from hosted CI.
  - macOS: Apple Developer ID plus notarization, only when macOS ships.
  - **Owner purchase O-3.**
- **Version metadata and notes**: version comes from the release input. The `+sha` build metadata goes in About. Notes are generated from labels and edited by the owner in the draft.
- **Channels (new identity)**:
  - `alpha` (invited)
  - `beta` (opt-in; RCs go here)
  - `stable`
  - Nightly is never on an update feed.
  - Updater filter changes: accept `-alpha.N`/`-beta.N`/`-rc.N` according to the channel, and fix the same-version pre-release compare (`src/shared/updates.ts:327`) with tests.
- **Staged rollout and rollback**:
  - electron-updater supports `stagingPercentage` in `latest.yml`: 10 % → 50 % → 100 % over 72 h, watching crash and feedback reports.
  - Rollback means pulling the release (stop the rollout) and publishing N+1 with the revert. Downgrades stay disabled (`allowDowngrade=false`), because data formats only move forward.
- **Update compatibility**: an "update from N-1 and N-2" test in nightly. The project corpus checks that a newer format opens read-only in older builds.
- **Crash diagnostics**:
  - Electron `crashReporter` writes minidumps locally (no upload URL by default).
  - The "Send feedback" bundle (07 §4) uploads only with consent.
  - Optional opt-in automatic crash upload post-1.0, with a privacy policy update.
- **Credentials isolation**:
  - Agents and PR jobs never see signing secrets. Secrets live only in the `production` environment.
  - Agents verify their work through PR CI and unsigned nightly artifacts.

## 4. CI minute budget (estimate; verify against the plan's quota)

| Job | Minutes per run | Runs per month | Billing multiplier | Billed minutes per month |
|---|---|---|---|---|
| Windows PR jobs (tests, native, qa-ui shards) | about 25 | about 300 PRs | 2× | about 15,000 |
| Nightly (incl. macOS unit) | about 60 | 30 | mixed | about 4,000 |

The total exceeds most private-repo free quotas.
- **Options**: run qa-ui shards only when renderer paths change (path filters cut about 50 %), or move PR Windows jobs to the self-hosted runner outside quiet windows.
- **Decision O-6** covers allowing pushes, CI and the budget.

## 5. Transition (no change until approved)

1. Turn on `ci.yml` for `agent/*` PRs (Windows + Ubuntu). Fix what fails. This is the first time it has ever run.
2. Add qa-ui sharding and the installer test.
3. Write `release.yml` and do a dry run for an internal Maker 1.6.x draft alongside `release-auto.ps1`, comparing artifacts.
4. Once two releases match, retire `release-auto.ps1` (owner approval) and the 4-session release chain (see 13).

## 6. Benefit, cost, risk, impact

- **Benefit**:
  - It takes test load off the PC.
  - Release goes from 4 agent sessions to 1 workflow plus 1 owner click.
  - Signed builds.
  - It is technically impossible for an agent to publish.
- **Cost**: CI minutes, a signing subscription, about 5–8 agent tasks.
- **Risk**: the first CI runs will surface environment-specific failures (expected). A pipeline bug could publish wrongly; mitigated by the environment approval and dry-run parity.
- **Impact on 1.0**: required. Signing and a protected release are 1.0 gates.
