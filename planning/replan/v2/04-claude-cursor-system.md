# v2 / 04 — Claude Ultra + Cursor Ultra system (measured)

Base: replan `05`. Adjustments for Lane C + SPEED (maximise integrated work; speed over token thrift within reason).

## 1. Lanes (current)

| Lane | Worktree / branch | Agent mix | Allowed work |
|---|---|---|---|
| A | montage-maker-dev / develop | Claude primary (Sonnet/Opus per task) | Native/RT, UI fidelity, security, reviews, features |
| B | montage-maker-laneb / lane-b | Cursor + Claude | Features/tests/docs with disjoint Owns; large Cursor sessions OK |
| C | montage-maker-lanec / lane-c | Cursor (concurrent with B) | **planning/ + docs/ only**; no builds, npm test, qa:ui, native, GPU |

One agent identity is never busy in two lanes at once (runner busy flag).

## 2. Division of labour

| Work | Primary | Review |
|---|---|---|
| Security, crypto, protected media, migrations, RT audio | Claude | senior-engineer once per design |
| UI fidelity / mockup match | Claude or Cursor | UIREVIEW |
| Well-scoped renderer features, tests, harness scripts | Cursor (B) | Claude PR/integration review when touching main/shared/native |
| Docs, help, research, replans, design briefs | Cursor (C or B) | Haiku/Sonnet as risk warrants |
| QA-* / REVIEW-* gates | Claude | never Opus for QA gate |

## 3. Shared backlog (SPEED)

- Single dependency-aware backlog; any lane may take a ready task when Depends + Owns allow (pre-cut rule removed).  
- Small clearly owned tasks; automatic promotion to ready work.  
- Short-lived branches/PRs preferred once GitHub Actions is enabled (Stage 3); until then lane B/C integration paths stay as runner-defined.  
- Do **not** add parallelism that increases conflicts or CPU contention without measured throughput gain.

## 4. Metrics to log (not vanity)

Integrated features; request→testable/installable time; blocked/waiting time; merge throughput; test turnaround; rework/regression rate; working-build frequency. Record in PILOT-METRICS / scorecard companions — **not** LOC, commit count, or agent count.

## 5. Permission asymmetry (open risk)

Only Claude CLI has a hard deny list (no push/tag/rm/…). Cursor/Codex rely on text rules. Mitigation until hardened wrappers: integration REVIEW on develop, lane C path filter (planning/docs only), no agent publish.
