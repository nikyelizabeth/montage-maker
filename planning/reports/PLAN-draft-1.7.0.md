# PLAN-draft-1.7.0

Agent: codex
Result: done
Journey status: planning only; no newly passing app stage claimed. Draft serves J2 screen/camera/mic recording -> Library -> Video and J7 document/teleprompter -> recorded lesson/local rehearsal. Actual network broadcasting/class remains unavailable until 1.7.1.

Output: planning/roadmap/drafts/1.7.0/00-overview.md, 36 implementation/support tasks 4305..4340, gates 4345/4347/4348/4349, source-acceptance.txt/json, inventory-acceptance.csv and task-index.json. Each task includes full headers, numbered concrete done-when checkpoints, dependencies, models, safety/help/platform acceptance and commit rule. Independent design/security and release review/QA are future explicit gates, not approvals obtained by this planning task.

What/why: preserve all 12 current core feature inventory rows (LS-1, MX-16, NF-13, ST-7, LV-4/6/7/10/13a, G9-LIVE-2/3, PF2-6) and cross-cutting requirements while exposing unfinished predecessor work. Scope includes scenes/sources/layouts, shared mixer/tap, crash-safe encrypted local recording/recovery, screen+webcam+teleprompter, rehearsal, privacy/failover, browser isolation, shared filters, vision, templates, virtual output, Send-to, help/onboarding/i18n/demo/tutorials, benchmarks/debt/journeys and release gates. Full PF2-6 original preserved; broadcast reconnect/backoff/backup ingest tracked to 1.7.1. Later pro/integration scope retains current milestone mapping rather than stale addendum numbers.

Audit: clean tracked tree on entry, branch lane-b, baseline 7f7df3d. MAP and authoritative PLAN/release map/readiness/programme/addenda read. Inventory supplies no implemented evidence for Live core; src search found no liveStudio/Live Studio/teleprompter entry point. Existing scene/preview capture and audio recording stores are reuse candidates, not proof of live video writer. Shared layout/VOR/colour, keyring/redaction, recording protection, Library, jobs, documents and lifecycle are preserved. Activation must audit finished predecessors/reports and exact file contracts; no tests/in-app behavior asserted from static search.

Readiness check: I04 shared colour transforms and T03 cross-studio regression integrated. Capture I06 production adoption requires E05/G-CAPTURE scope, existing writer and source guard; text and Documents require completed E06/E07 decisions/G-DOCS as applicable. Dedicated hidden Chromium Live renderer is specified by the approved source, but implementation must identify scoped owner approval for the new process/engine before mutation; roadmap/target approval alone is insufficient. G-DATA/G-MIGRATE/G-MEDIA/G-GPU remain scoped gates, no production migration inferred. S1 keyed profile domains, S2 durable actual output+recipe, S3 realistic protected/hidden/decoy/large/incomplete-recording kill/restore fixtures retained. New extension points recorded in overview because readiness source is outside Owns: bounded independent program sinks, future source supervision, permission brokers, shared timestamps/colour/projection, optional budgeted AI. CPU-only core with measured tiers; no real-time 32K claims, no new architecture programme.

Codex decision: preserve the complete scope as a draft and flag size rather than silently remove acceptance or mutate forbidden release maps. Propose three user-visible slices (secure local core/rehearsal; creator/privacy/failover/templates; overlay/filter/vision/virtual output), pending Lane A release-size and unpublished-number reconciliation before activation. This draft creates no new release. Explicit 4300 override controls task/gate numbering; PQ support kept inside 4305..4340 instead of historical ...80 convention, matching the explicit range. Models haiku for suitable UI/docs, sonnet for security/process/audio/encoders/IPC/vision/virtual output/review/gates.

Maintainability/licensing: first PQ-8 task refreshes within current majors and performs dated support/advisory/licence audit; major upgrades planned separately. Current support state is not claimed. D-001..004 target earlier foundations and do not justify an invented Live refactor; bounded debt/flags task audits actual seams or explains skip. D-005 protected-path evidence required before exposure. No libobs, unapproved GPL/AGPL, model or driver licensing assumption, purchases/installs/accounts/legal conclusions. No codec/build/default change performed. Driver signing/licence gaps can block only dependent adapter work, not independent core planning.

Validation (actual command output):

```text
WROTE 36 implementation/support tasks + 4 gates + overview + acceptance ledgers/index
PRESERVED 29 complete source documents and 12 inventory rows
PASS: 40 draft tasks; unique IDs; all headers; concrete numbered checkpoints; exact override numbering; release metadata; commit rules
PASS: internal dependencies resolve and are acyclic; REVIEW explicitly depends on all 36 implementation/support tasks
PASS: 29 complete source texts and byte hashes match current files
PASS: 12 exact inventory rows preserved and routed; required QA safety/budget/health/journey/native/map commands present
lane-b
7f7df3d
```

`git status --short` and `git diff --stat` produced no output. Tests: none required (planning-only task); no typecheck/product/full/native/build/hardware/harness/screenshot check run or claimed. Structural and source-preservation assertions ran with Python; temporary generator/validator removed afterward. An initial guessed Capture addendum filename was absent; file discovery located and read ADDENDUM-CAPTURE-2026-11-04.txt. No change to tracked source/contracts, so no MAP regeneration required. No independent agent review needed for draft-only planning; mandated future design/release reviews remain explicit.

Commits/Output SHA: none. All deliverables/status/report/log are ignored planning files; task expressly forbids any tracked-file change. No force-add, commit, queue promotion, map renumbering, stable access, publication or external messages.

Follow-ups: Lane A refresh against completed 1.6.18 QA and named foundation/gate evidence; narrow exact Owns/test files, split oversized missing checkpoints and reconcile release size/maps before queue promotion. Execute all feature-specific product/security/recording/RT/harness/platform/benchmark/journey/help tests then. Unavailable physical hardware remains untested, not fabricated support. Planning task done; one task only, stop.
