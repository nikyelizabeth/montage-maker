# 06 — GitHub as the engineering control centre (PROPOSAL with exact settings; nothing applied)

## 1. Today

- GitHub is used for tags and the private draft releases repo `nikyelizabeth/montage-maker-releases`.
- `.github/` holds two workflows that have **never run**. Agents may not push.
- There are no issues, Projects, CODEOWNERS or templates.
- Task state lives in about 155 queue markdown files, CODEX-TASK.md STATE blocks, CODEX-LOG.md and about 927 report files.

## 2. One authoritative task state (decision)

**Recommendation (O-7): GitHub Issues + one GitHub Project are authoritative for backlog, roadmap and status. Queue files become a generated execution copy.**

- The **issue** holds the handoff spec (05 §3) in an issue form. Status, milestone and fields live on the Project.
- The **runner** picks the top `Status=Ready` issue for its lane. It writes `planning/CODEX-TASK.md` from the issue body; the existing agents read it unchanged.
- At session end, the runner posts the report as an issue comment and sets Status.
- **The issue body is the source of truth for the spec**:
  - Agents never edit queue files directly.
  - Follow-ups become new issues (`gh issue create` by the runner from a `FOLLOWUP:` block in the report). That stops the "write a queue file named 3444f9a…" naming rules.
- **Migration**:
  - One-time script imports open queue files as issues (Id → title prefix). The files move to `planning/queue-archive/` (copy, not delete).
  - During migration, a one-way sync keeps them in step.
- **Cost**: about 2–3 tasks (runner changes plus import). **Risk**: runner breakage, mitigated by a dry-run mode and by keeping the old path for one week.
- **Fallback if not approved**: keep queue files authoritative and add a read-only mirror to a Project for visibility (lower value).

## 3. Project "Montage Mirage 1.0" — fields

| Field | Type | Values |
|---|---|---|
| Status | single select | Inbox, Ready, In progress, In review, Blocked, Done, Won't do |
| Priority | single select | P0 (release blocker), P1, P2, P3 |
| Milestone | GitHub milestone | M0 … M6, Post-1.0 |
| Target release | single select | 1.6.9-internal, 1.0.0-alpha, 1.0.0-beta, 1.0.0, 1.1, Later |
| Area | single select | Video, Music, MusicVideo, Library, Export, Projects/Recovery, Security/Profiles, Native audio, Updater/Install, Help/Docs, CI/Tooling, Legal, Platform/Foundations |
| Agent | single select | claude, claude-opus, cursor, owner, manager |
| Risk | single select | low, medium, high, critical |
| Size | single select | S, M, L |
| Depends on | GitHub sub-issues / "blocked by" relationships | — |
| Acceptance | single select | not started, partial, passing, verified-in-packaged-build |
| Platform | multi-select-like labels | win, mac, linux, hw-required |

**Views**:
- **Board** (by Status, filter `Milestone = current`)
- **Roadmap** (by Milestone/Target release)
- **Release blockers** (`Priority = P0`, `Status != Done`)
- **Agent queue** (by Agent, Status Ready)
- **Owner actions** (`Agent = owner`)
- **Regressions** (label `regression`)

**Overhead cap**: only Status, Priority, Milestone, Agent and Risk are required. The other fields are optional.

## 4. Issue and PR templates

- `.github/ISSUE_TEMPLATE/task.yml`: the 05 §3 handoff fields as form inputs. Acceptance and Tests are required.
- `.github/ISSUE_TEMPLATE/bug.yml`: version and build sha, OS, GPU, audio device, steps, expected and actual, diagnostics bundle attached (08 §7), severity, regression yes/no.
- `.github/ISSUE_TEMPLATE/owner-decision.yml`: question, options, recommendation, deadline, impact on path.
- `.github/pull_request_template.md`: `Closes #`, risk class, Owns/modules touched, tests run with **pasted output**, screenshots for UI, migration/format impact, rollback note.

## 5. Branches, protection and merge policy

| Branch | Purpose | Protection (exact settings) |
|---|---|---|
| `master` | Stable lineage, Maker 1.2.0 historical | Locked: no direct push, no force-push, no deletion. Admin only. |
| `develop` | Integration | Require PR; status checks `ci / windows`, `ci / ubuntu-unit`, `architecture-contracts`, `task-lint`; require branches up to date; **squash merge only**; linear history; no force-push; no deletion; 1 approving review required for paths in CODEOWNERS high-risk groups. |
| `release/1.0` (cut at M4) | Stabilization | As develop + require `release-qa` workflow + owner approval (CODEOWNERS `@nikyelizabeth`). |
| `agent/<agent>/<issue-id>-slug` | One branch per task | Unprotected; auto-deleted after merge. |
| `lane-b` | Retire after migration | — |

- **Revert safety**: squash merges give one commit per task. `git revert` of a PR is the standard rollback, and the PR template carries the rollback note.
- **Review rules (AI-assisted)**:
  - A PR authored by Cursor or Codex in high-risk paths needs a Claude Sonnet review comment **and** a human-or-manager approval.
  - Low-risk paths (docs, help, tests-only) merge on green CI.
  - Claude PRs in high-risk paths need `senior-engineer` design sign-off linked in the PR.
- **CODEOWNERS (draft)**:
```
/src/main/security*           @nikyelizabeth
/src/main/keyring*            @nikyelizabeth
/src/main/library/access.ts   @nikyelizabeth
/src/shared/montage/migrate.ts @nikyelizabeth
/src/main/updates.ts /src/shared/updates.ts /src/main/channel.ts @nikyelizabeth
/native/                      @nikyelizabeth
/.github/ /planning/release-auto.ps1 /scripts/dist.mjs @nikyelizabeth
```
  For these paths, the "owner" approval can be given by the manager session via a bot account if the owner prefers. That is decision O-8.

## 6. Agent permissions (least privilege)

- Agents get a **fine-grained token** scoped to the source repo:
  - `contents: write` only for `agent/*` branches (enforced by a branch ruleset that restricts pushes to that pattern);
  - `pull_requests: write`;
  - `issues: write`.
- **No**:
  - `administration`
  - `secrets`
  - `environments`
  - release creation
  - tag creation (a tag ruleset restricts `v*` to the release workflow)
  - workflow-file edits without CODEOWNERS approval
- Codex and Cursor local permissions must be narrowed:
  - Codex `workspace-write` instead of `danger-full-access`.
  - Cursor without `--force`, where the CLI allows it.
  - Both behind the same deny-list wrapper as Claude.
- **Releases** are published only by a protected `release.yml` workflow (08). It runs in the GitHub environment `production`, which has required reviewer = owner, and holds the signing secret. No agent holds signing keys.

## 7. Traceability

Each commit trailer carries `Task: MM-<id>`; squash-merge titles include the issue number. Project milestones map to 03 milestones. Release notes are generated from merged PR labels (`feature`, `fix`, `security`, `docs`).

## 8. Benefit, cost, risk, impact

- **Benefit**: one shared state for owner, manager, Claude and Cursor. CI runs off the PC. Branch-per-task removes the lane-B conflict storm. The risky operations become technically impossible for agents, not just forbidden by text.
- **Cost**: initial setup of about 1–2 days of agent work plus owner clicks for settings, the token and the environment. Runner changes.
- **Risk**: GitHub Actions minutes on a private repo (Windows runners bill at 2× and macOS at 10× per minute), so the matrix must be budgeted (08 §4). The runner rewrite could stall agents, so migrate in phases.
- **Impact on 1.0**: CI and branch protection are prerequisites for credible release gates (M1).
