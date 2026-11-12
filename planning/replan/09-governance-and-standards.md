# 09 — Engineering governance and quality standards (lightweight, enforceable)

Most of the rules already exist: CLAUDE.md, CURRENT-RULES.md, docs/MAP.md, docs/SECURITY.md, ADRs in `planning/adr/`, and FIDELITY-GATE. The problem is not missing rules but **enforcement by text**. CURRENT-RULES.md has grown to about 200 lines, appended to by the owner and manager, and every session re-reads it. This proposal turns rules into checks where possible and shrinks what agents must read.

## 1. Standards and how each is enforced

| Standard | Rule (short) | Enforcement |
|---|---|---|
| ADRs | Any change to a shared contract, format, process, IPC surface or security policy gets an ADR in `docs/adr/` (move from `planning/adr/`). Status: Proposed, Accepted or Superseded. | PR check: paths in CODEOWNERS high-risk groups require an `ADR:` link or `ADR: n/a (reason)` in the PR |
| Module ownership | `docs/MAP.md` modules map to CODEOWNERS. One active writer per module. | CODEOWNERS plus the runner refusing overlapping `Owns:` |
| Stable interfaces | Public module APIs are listed in module READMEs. Breaking changes need an ADR. | `architecture-contracts.yml` (boundary lint, MAP check) required |
| Dependency boundaries | Existing boundary lint (renderer ↛ main internals, shared stays UI-free, engine logic outside Electron per the MONTAGE RUNTIME rule) | Required CI check |
| Performance budgets | `bench:budgets` thresholds (startup, open, scrub, export) | Nightly. More than 10 % regression opens a P1 issue automatically. |
| Real-time audio safety | No IPC, disk, lock, allocation or renderer waits on the audio thread. Soaks only on a quiet PC. | `test:rt`, native static checks, hw-nightly soak, Opus review on `native/` |
| Security and encryption | docs/SECURITY.md. Protected media never touches disk unencrypted. These tests are never quarantined. | Required tests. CODEOWNERS on security paths. CodeQL. |
| Project compatibility | Integer format versions. Migrations never overwrite the only copy. Newer files open read-only. | Golden project corpus on every PR (all versions since 1.4) |
| Test coverage by risk | Critical: unit + integration + journey + recovery. High: unit + integration. Medium: unit. Low (docs/UI copy): none or a screenshot. | PR template risk class plus the reviewer check. Coverage floor stays ≥ 90 % lines (today 94.5 %). |
| Documentation | User-visible feature means a help page plus real shots plus a tutorial step (HD-1/2) | PR check: a renderer feature PR touches `docs/help/**` or carries `docs: follow-up #issue` |
| Definition of Done | §2 | PR template checklist |
| Regression prevention | Each fixed bug gets a regression test. A flaky test is a bug and gets an issue within 24 h (FLAKY.md). | Nightly flake detector (rerun failures ×3, record) |
| PR review | 06 §5 | Branch protection |

## 2. Definition of Done (one list for all agents)

1. Acceptance items in the issue are met, with **pasted** command output or artifact paths.
2. Required CI checks are green. No new flaky tests.
3. Tests added at the risk-class level.
4. Help, docs and tutorial are updated for user-visible changes. The feature inventory is updated.
5. UI changes follow the fidelity gate and all-themes rule, and have UIREVIEW when the screen changed.
6. ADR for contract, format or security changes.
7. Merged to develop (squash) with a `Task:` trailer. The issue is closed by the PR.
8. "Done" means merged and green, not committed on a side branch.

## 3. One authoritative roadmap and task state

- **Roadmap**: GitHub Project milestones (06), generated from `03-roadmap-and-versions.md` once approved. `RELEASE-MAP.md` becomes a pointer to the Project. Its version list is retired (13).
- **Task state**: the GitHub issue (06 §2). Queue files are execution copies only.
- **Rules**: CURRENT-RULES.md is split into:
  - `RULES-CORE.md`, at most 60 lines: owner red lines, stable 1.2.0 protection, security and RT invariants, commit and evidence rules, permission rules. Always read.
  - `rules/*.md` topic files (UI fidelity, brand, audio, legal and codecs, release, lanes). These are read only when a task's `Contracts:` lists them.
  - Owner and manager decisions go to `docs/decisions/YYYY-MM-DD-<slug>.md`, one file per decision with an index. They are no longer appended to the rules file.
- **No stale plans**: a task issue records the commit sha of the plan or ADR it was written against. The runner warns if a referenced ADR was superseded after the issue was created.

## 4. Decision recording and communication

| Kind | Where | Who decides |
|---|---|---|
| Product, licensing, purchase, public release, version/identity | `owner-decision` issue → `docs/decisions/` | Owner |
| Gates G1–G4, architecture inside approved direction | ADR (Accepted by the manager plus a `senior-engineer` review) | Manager (delegated) |
| Implementation choices inside a task | PR description "Decisions" section | Implementing agent |

Agents learn decisions from the issue's `Contracts:` list and the RULES-CORE file only. Nothing is passed on by chat memory.

## 5. Planning discipline (stops the planning loop)

- A RESEARCH, PLAN or ARCH task needs: the decision it feeds, a decision owner, a deadline, and a cap (default: one session, maximum 3 deliverable files).
- No more than **3 open planning tasks** at once across both lanes. Today there are 50 PLAN files plus 6 ARCH in the queue (04 §9).
- Version-slot PLAN files for 1.6.12–1.9.x are archived (13). Future planning happens per milestone, after the previous milestone exits.

## 6. Release-readiness scorecard (evidence-based)

Each row is computed from CI and harness artifacts (nightly writes `planning/scorecard.json`, later `docs/scorecard.md`). There are no subjective scores.

| # | Metric | Source | Alpha bar | Beta bar | 1.0 bar |
|---|---|---|---|---|---|
| 1 | Open P0/critical/high bugs | GitHub issues | ≤ 5 high, 0 critical | 0 critical, ≤ 2 high | 0 |
| 2 | `npm test` fail count (last 3 runs) | CI | 0 | 0 | 0 |
| 3 | Flaky rate (14 d) | flake detector | < 2 % | < 1 % | < 0.5 % |
| 4 | Journeys passing in packaged build (J1 8 stages, J2, J4, 3462i) | hw-nightly JSON | J1 ≥ 6/8, 3462i | all except J2 polish | all, × 5 runs |
| 5 | qa:ui pr fail / high | CI | 0 / 0 | 0 / 0 | 0 / 0 + nightly all-themes 0 high |
| 6 | Real-time 1 h @128 overruns | hw-nightly | ≤ 1 | 0 | 0 (3 runs) |
| 7 | bench:budgets regressions > 10 % | nightly | ≤ 2 | 0 | 0 |
| 8 | Recovery suite (kill during save/export/record/encrypt) | CI + hw | 80 % | 100 % | 100 % |
| 9 | Project corpus opens (all versions) | CI | 100 % | 100 % | 100 % |
| 10 | Install / upgrade / uninstall tests | CI | pass | pass + Win10 | pass + physical Win10/11 |
| 11 | Security: audit high, secret scan, protected-media leak test | CI | 0 | 0 | 0 + threat model review |
| 12 | Legal gates (PUBLIC-RELEASE-OK, EULA, FFmpeg source, codec profile) | files | n/a (invited) | EULA + source | all |
| 13 | Help coverage for 1.0 features | COVERAGE.md | 60 % | 90 % | 100 % |
| 14 | Hardware matrix rows tested | 07 §3 | NVIDIA + 1 audio | + AMD or Intel, + USB interface | all rows tested or explicitly "unsupported" |

## 7. Benefit, cost, risk, impact

- **Benefit**:
  - It reduces per-session reading. CURRENT-RULES alone is about 200 lines per session; at about 800 sessions per 3 days that is significant.
  - It turns text rules into checks.
  - It gives one place for decisions.
- **Cost**: a one-time rules split (1 task) and a decisions-folder migration (1 task). The PR checks come with 08.
- **Risk**: a rule could be lost in the split. Mitigation: a diff-review task that checks every old rule maps to core, a topic file or a decision record.
- **Impact on 1.0**: medium. The scorecard is the go/no-go instrument.
