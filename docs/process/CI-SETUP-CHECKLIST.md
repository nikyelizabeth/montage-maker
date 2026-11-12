# CI setup checklist (owner)

Stage 1 prep for Replan B1 / O-6. The workflow file `.github/workflows/ci.yml` is in the tree but **must not be treated as live** until you finish this checklist. Agents do not enable Actions, create tokens, push workflow enablement, or change branch protection.

Related: `docs/CI.md` (job inventory), `planning/replan/08-ci-cd-release-architecture.md` (budget + target pipeline), `planning/replan/06-github-projects-design.md` §6 (agent token scopes).

## Status check (2026-11-10, PROC-ci-first-green-runs / cursor; re-check same day)

| Item | Observed |
|---|---|
| Actions enabled for repo | **Yes** — `actions/permissions` → `enabled: true`, `allowed_actions: all` |
| `ci.yml` on `origin/develop` | **No** — remote `.github/workflows/` only has `architecture-contracts.yml`; `gh workflow run ci.yml` → HTTP 404 |
| `ci.yml` on local `develop` / `lane-b` | **Yes** — both trees list `.github/workflows/ci.yml`; `origin/develop` is ~252 commits behind local develop |
| `CI` workflow runs | **None** — cannot queue until the workflow file is on the remote default branch |
| Next owner/runner step | Push/merge so `origin/develop` includes `.github/workflows/ci.yml` (agents do not push), then open `agent/ci-smoke-*` PR or Actions → CI → Run workflow; complete two greens (B1 exit). Do not re-promote observation until `gh workflow list` shows `CI` |

## 0. What this task did / did not do

| Done in-repo (files only) | Not done (owner only) |
|---|---|
| `ci.yml` triggers on `agent/**` pushes, PRs into `develop`, and `workflow_dispatch` | Turning on Actions for the repo / org (done as of 2026-11-10 check) |
| Windows + Ubuntu unit/typecheck/boundaries; Windows native; path filters | Creating a fine-grained PAT or installing a GitHub App |
| qa:ui ×4 shards wired, gated by `MM_CI_QA_UI` | Setting repository variables or secrets |
| `permissions: contents: read`; concurrency cancel; artifacts 14 days | Branch rulesets / protection / CODEOWNERS enforcement |
| Hardware / RT soaks excluded | Self-hosted runner registration |
| Actions enabled (verified) | Pushing `ci.yml` onto `origin/develop` so the `CI` workflow registers |

## 1. Before enabling Actions

1. Confirm the source repo is the intended private development repo (not the releases repo).
2. Skim `.github/workflows/ci.yml` and confirm there is **no** publish, tag, release, or signing step and **no** secret references beyond the default `GITHUB_TOKEN`.
3. Confirm `architecture-contracts.yml` (separate workflow) is acceptable to leave as-is for now, or plan a follow-up to narrow its triggers the same way.
4. Decide the Actions minutes budget (section 4). Private Windows minutes bill at **2×**.

## 2. Fine-grained agent token (O-6)

Create a **fine-grained personal access token** (or GitHub App installation token) for agents that push `agent/*` branches. Owner keeps the credential; agents never mint it.

### Required scopes (least privilege)

| Scope | Why |
|---|---|
| `contents: write` | Push short-lived `agent/*` branches only |
| `pull_requests: write` | Open/update PRs into `develop` |
| `issues: write` (optional) | Link tasks / Acceptance notes |

### Must NOT grant

- `administration`
- `secrets` / Actions secrets management
- `environments` (especially `production`)
- Ability to create **tags** (`v*`) or **releases**
- Workflow-file edit bypass of CODEOWNERS (keep workflow paths owner-protected)
- Access to the releases repo signing environment

### Enforce with branch rulesets (not token wishes)

1. **Allow** force-free pushes to `agent/**` for the agent identity.
2. **Deny** pushes to `develop`, `master`, `stable/*`, and `v*` tags for that identity.
3. **Deny** creating releases / using environments with secrets.
4. Required PR checks (after first green runs): `Windows (typecheck, build, unit, boundaries)`, `Ubuntu (typecheck, build, unit, boundaries, launch smoke)`; add native + qa:ui when stable.
5. CODEOWNERS on `/.github/`, `src/main/security*`, keyring, migrate, updates, `native/` (draft in replan 06).

## 3. How to enable (owner clicks)

1. Repo → **Settings → Actions → General** → allow Actions (or allow local workflows).
2. Leave **Fork PR workflows** restricted; do not enable outbound secret passthrough.
3. Merge / push the commit that contains this `ci.yml` (via normal lane merge — agents still do not push).
4. Open a throwaway PR from `agent/ci-smoke-<date>` (or use **Actions → CI → Run workflow**) and confirm Windows + Ubuntu go green **twice** (B1 exit).
5. Only then set repository variable `MM_CI_QA_UI` = `true` if you want hosted qa:ui shards (Windows only; path-filtered). Keep it false until unit CI is trusted.
6. Do **not** set macOS or paid runners in this pass unless you explicitly accept the multiplier.
7. Record the two green run URLs in the next B1 / CI-first-run report.

## 4. Actions minutes budget (estimate)

From `planning/replan/08-ci-cd-release-architecture.md` §4 (verify against the current GitHub plan quota):

| Job | Minutes / run (approx.) | Notes |
|---|---|---|
| Ubuntu unit + smoke | 8–15 | 1× billing |
| Windows unit | 12–20 | 2× billed |
| Windows native | 10–25 | 2× billed; path-filtered |
| qa:ui shard ×4 | ~3–5 each wall (~12–20 total) | 2× billed; off until `MM_CI_QA_UI`; path-filtered |

**Rough private-repo monthly load** if every agent PR runs Windows+Ubuntu unit (~300 PRs/month in the replan table): on the order of **10k–15k billed minutes** for Windows-heavy PR jobs alone. Mitigations already in `ci.yml`:

- Triggers only on `agent/**` and PRs to `develop` (not every develop push).
- Path filters skip unit/native/qa:ui when those trees are untouched.
- Concurrency cancels superseded runs on the same ref.
- qa:ui off by default.
- Hardware / RT / GPU soaks stay on the owner PC (QUIET / self-hosted later).

If the free/included quota is lower, prefer: keep `MM_CI_QA_UI` false, tighten path filters, or move Windows jobs to a self-hosted runner outside quiet windows.

## 5. First-run expectations

The workflow has **never** been proven on GitHub. The first runs will likely surface environment differences (native toolchain, xvfb libs, Electron on the runner image). Treat failures as portability follow-ups — do not weaken security, encryption, recovery, or preview/export tests to go green.

## 6. Explicit non-goals (this checklist)

- No publishing, signing, notarisation, or Trusted Signing purchase.
- No self-hosted runner registration.
- No RT audio soaks, Scarlett device matrix, or GPU encode in hosted CI.
- No public release identity / Option C work.
- No agent-held release credentials.
