# PLAN-draft-1.7.1

Agent: codex
Result: done
Journey status: planning only. J2 stage 5 streaming scenes and J7 live class with recording remain unverified; no newly passing product stage claimed.

Output: planning/roadmap/drafts/1.7.1/00-overview.md; 30 implementation/support tasks 4405..4434; REVIEW/QA/prep/runner-release 4445/4447/4448/4449; source-acceptance.txt/json; inventory-acceptance.csv; task-index.json. Full headers, concrete numbered checkpoints, dependency ordering, models, safety/help/platform acceptance and future implementation commit rules included. REVIEW covers all 30 implementation/support tasks.

What/why: preserve all LS-2, LV-1/2/12/13b, ST-8, SF-20/28, G9-LIVE-1 and PF2-6 acceptance: profiles/credentials, encoders, RTMP(S), reconnect/backup ingest, independent recording, health, calibration/wizard/adaptation, official own-account API/private test/markers, chat/alerts, schedules, safe OBS import, colour parity, debt/flags, journeys/benchmarks, help/onboarding, i18n and demo. All ten exact inventory rows and 37 full sources preserved with hashes. Later Live Pro/integration and unrelated addendum features remain future by current milestone.

Audit: clean lane-b baseline 1b064d3. Read authoritative PLAN/map/licensing decision, named addenda, MAP/readiness/programme, relevant inventory/UX/debt/flags/journey/benchmark material and predecessor Live/capture draft reports. Inventory has planned status/no broadcasting evidence. Predecessor drafts are not delivery or approval. Existing hardware/scheduler/private storage/shared redaction are reuse seams; src/main/keyring.ts wraps Library protection domains, not proof of OS stream credential storage. Existing OS sealing/password code still needs secure cross-platform broker audit. Activation must attach actual prerequisite reports/contracts/tests.

Readiness check: I04 shared colour/live-safe transforms and T03 journeys/rollback/soaks planned. I06 capture/writer production adoption requires scoped E05/G-CAPTURE evidence; process/engine adoption approval never inferred from roadmap. G-TEXT/G-DOCS/G-DATA/G-MIGRATE/G-MEDIA/G-GPU remain scoped. S1 per-profile keyed protection, S2 actual output plus recipe, S3 realistic protected/hidden/decoy/large/incomplete-recording restore fixtures preserved. Extension points recorded in overview (readiness source outside Owns): independent output sinks, capability-driven adaptation, credential references, safe import mappings, durable schedules/future calendar link. No new engine/programme/migration/cloud work.

Codex decision: 30 tasks exceed size target. Propose three useful slices (secure reliable broadcasting; guided/adaptive platform streaming; chat/schedules/import), each with its own PQ-8/support/full gates if activated. Lane B does not edit forbidden maps/queues or invent release versions; manager reconciles licensing-split/current-map numbering, exact file ownership/tests, dependencies and sizes at activation. Explicit PLAN override numbering wins over historical 5401..5499 and generic ...80 support convention. Each checkpoint max 1-3h; split oversized missing work before REVIEW without dropping acceptance.

Licensing/maintenance: no libobs/plugin execution or unapproved GPL/AGPL product dependency. SW fallback/FFmpeg/API SDK/imported assets require licence/provenance review; blocked features preserve interface and explicit DEFERRED-FEATURES reason/unblock/owner decision at activation. No dependency selected or new licence deferral asserted here; no default/build change, purchase/account/install/legal conclusion. PQ-8 first checks dated support/advisories and plans separate major upgrade if needed. Audit real debt/flags; unrelated debt does not justify refactor, D-005 path-specific safety evidence remains mandatory, no recovery fallback removed.

Actual successful validation output:

```text
WROTE 30 implementation/support tasks + 4 gates + overview; 37 complete source snapshots; 10 exact inventory rows
PASS: 34 unique draft tasks; required headers; 3 concrete numbered checkpoints each; exact override numbering; commit rules; acyclic dependencies; REVIEW covers all 30 implementation/support tasks
PASS: 37 complete source texts preserved; byte hashes match current sources
PASS: 10 exact inventory rows routed; 35 Markdown files including overview; required QA safety/platform/budget/health/journey/restore/map checks and release metadata present
PASS: lane-b; tracked tree unchanged; no queue/product/contract edits
```

Initial validation passed headers/dependencies then failed source preservation:

```text
File "...\planning\roadmap\drafts\1.7.1\_validate.py", line 21, in <module>
    b=(r/e['path']).read_bytes(); assert hashlib.sha256(b).hexdigest()==e['sha256']; assert b.decode('utf-8-sig').replace('\r\n','\n') in text
AssertionError
```

Raw CRLF source text written through Windows translation doubled carriage returns. Normalized source text before writing, retained original byte hashes, regenerated and passed full validation above. Generator assertion only, not flaky product test. Guessed src/main/redactUrl.ts was absent (`The system cannot find the file specified. (os error 2)`); actual src/shared/redactUrl.ts located/inspected. Exploratory shell credential wildcard rg paths were invalid; direct directory search located safeStorage/password adapter. Initial finalization patch failed matching BOM-prefixed task title (`apply_patch verification failed: Failed to find expected lines ... # Task`); no files changed in that failed patch, retried with BOM-aware task update.

Tests: none required (planning only). No product typecheck/full/native/build/hardware/harness/screenshot run or claimed. Future QA explicitly requires audit:release, bench:budgets, health:check, journeys, restore, full tests/build/native, local-ingest soak, separate physical/provider checklist, UX/help and all-platform artifact evidence. No source/contracts changed, so MAP regeneration inapplicable. Independent design/release reviews are future gates, not approvals obtained by draft planning. Temporary generator/validator removed after validation.

Commits/Output SHA: none. All deliverables/task/report/log ignored; task expressly forbids tracked-file edits. No force-add/commit/queue promotion/map edit/stable access/publication/external message. Baseline remains 1b064d3. Follow-up: Lane A refreshes completed prerequisites/scoped approvals and exact tests, reconciles split and maps at activation; unrun hardware/provider/platform checks stay untested. One task done; stop.
