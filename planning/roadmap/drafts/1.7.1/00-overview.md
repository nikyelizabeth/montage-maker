# 1.7.1 Live broadcasting - DRAFT only

Agent: codex
Journey status: planning only. J2 stage 5 stream with scenes and J7 live class with recording remain unverified/not yet available. No code, hardware, platform API or release gate pass claimed.

## Authority and activation
Task PLAN-draft-1.7.1 permits only this draft folder plus required task status/report/log. No tracked file, queue, release map or product changes. All tasks are draft Lane A work, not activated; manager refreshes exact file ownership/tests and completed dependencies before promotion. PLAN 4400 override controls 4405..4440 and 4445/4447/4448/4449; historical 5401..5499 and generic PQ ...80 convention are superseded. Use these stable draft numbers, not a guessed shifted version. Licensing split decision says later 1.6.x shifts by two at activation; current map has not applied it. Resolve by milestone and refresh maps consistently at activation, never claim published numbers changed.

## Current audit and readiness check
Baseline lane-b 1b064d3, clean tracked tree. Current inventory lists LS-2 and all nine related rows as planned with no implementation evidence. src file discovery found sceneCapture and preview/capture plus audio stream/recording modules, not Live broadcasting; earlier PLAN-draft-1.7.0 and PLAN-draft-1.6.17 reports are plans, not completed engine/writer gates. No liveStudio/RTMP implementation evidence from targeted startup/credential/package audit. Existing src/main/hardware.ts, scheduler.ts, privateRender.ts and src/shared/redactUrl.ts are reuse seams. src/main/keyring.ts wraps Library protection-domain keys; its name does NOT establish OS streaming-credential capability. OS-backed sealing/password code exists but safe cross-platform stream-token storage still requires audited adapter/permission tests. Initial guessed src/main/redactUrl.ts was absent; actual shared path located. No broad reuse claim substitutes for reading contracts and real tests.

Activation dependencies: finished Live core (PLAN4300/LS-1), capture core/source model/guard/writer and scoped E05/G-CAPTURE decision, shared colour/effects/compositing foundations, secure credential service, jobs/diagnostics/PQ-2/i18n/onboarding foundations. B-contract-audit must attach actual done reports/commit ids and scoped design approval; absent new-process or production-adoption approval keeps that dependent line closed, independent compatible work continues. No new engine/process, migration or cloud programme is authorized by draft creation.

Readiness: I04 consumes already-approved colour transforms and existing live-safe registry via B-colour-parity (E03/E06 prerequisites must be completed); T03 cross-studio journeys/rollback/soak is B-bench-journeys + QA. I06 writer adoption remains G-CAPTURE-dependent. G-TEXT/G-DOCS and G-DATA/G-MIGRATE/G-MEDIA/G-GPU are not inferred from prototype/roadmap approval. S1 per-profile keyed protection/no equality oracle, S2 actual output plus recipe, S3 realistic failure/restore fixtures retained. Extension points: independent recording/network sinks, capability-driven encoder/adaptive modes, main-owned credential references, safe imported scene mappings, scheduled job identities and optional future calendar link. No cross-process GPU sharing or real-time 32K promise. Readiness source is outside Owns, so constraints recorded here for Lane A incorporation rather than edited.

## Size and proposed split (not activated or renumbered)
30 implementation/support tasks plus four gates exceed ~15. Propose three useful user-visible slices, each requiring its own PQ-8 refresh, review, QA, prep and runner release when activated:
1. Secure reliable broadcasting: 4405..4416, 4429 as needed plus shared help/i18n/demo/journey/debt support. RTMP(S), own-account destination, HW/SW encoding, reconnect/backup ingest, independent local recording and health.
2. Guided resilient platform streaming: 4417..4422 plus support/gates. Wizard/connection calibration, adaptive bitrate, official own-account session, private test and local/platform markers.
3. Production setup: 4423..4428 plus support/gates. Chat/alerts, scheduled streams/recordings and safe OBS import.
This proposal creates no new release. Dependencies may require moving colour parity after import or splitting it into independent chart acceptance and import integration; preserve both. Manager reconciles exact sizes before activation; duplicate no finished feature work. PLAN's second-part 4449za..4449zz convention is reserved only if manager activates a split and updates authoritative maps. A third slice needs an assigned range at activation, not invented here. Shared support tasks must be sliced per actual release, never delay first slice help/tutorial/demo to the last.

## Coverage and evidence
source-acceptance.txt preserves complete source text (including deferred/later clauses), source-acceptance.json records source byte hashes; inventory-acceptance.csv preserves all 10 exact current feature rows. task-index.json routes each feature to implementation tasks; REVIEW depends on all 30. The following tasks own concrete acceptance, not generic feature placeholders:
- 4405 [PQ8-refresh](4405-PQ8-refresh.md) (sonnet)
- 4406 [B-contract-audit](4406-B-contract-audit.md) (sonnet)
- 4407 [B-profile-model](4407-B-profile-model.md) (sonnet)
- 4408 [B-credentials](4408-B-credentials.md) (sonnet)
- 4409 [B-encoder-controls](4409-B-encoder-controls.md) (sonnet)
- 4410 [B-network-sink](4410-B-network-sink.md) (sonnet)
- 4411 [B-reconnect](4411-B-reconnect.md) (sonnet)
- 4412 [B-backup-ingest](4412-B-backup-ingest.md) (sonnet)
- 4413 [B-record-continuity](4413-B-record-continuity.md) (sonnet)
- 4414 [B-health-model](4414-B-health-model.md) (sonnet)
- 4415 [B-broadcast-panel](4415-B-broadcast-panel.md) (haiku)
- 4416 [B-health-panel](4416-B-health-panel.md) (haiku)
- 4417 [B-connection-test](4417-B-connection-test.md) (sonnet)
- 4418 [B-setup-wizard](4418-B-setup-wizard.md) (haiku)
- 4419 [B-adaptive-bitrate](4419-B-adaptive-bitrate.md) (sonnet)
- 4420 [B-platform-session](4420-B-platform-session.md) (sonnet)
- 4421 [B-private-test](4421-B-private-test.md) (sonnet)
- 4422 [B-markers](4422-B-markers.md) (sonnet)
- 4423 [B-chat-adapter](4423-B-chat-adapter.md) (sonnet)
- 4424 [B-chat-overlay](4424-B-chat-overlay.md) (haiku)
- 4425 [B-schedule-model](4425-B-schedule-model.md) (sonnet)
- 4426 [B-schedule-panel](4426-B-schedule-panel.md) (haiku)
- 4427 [B-obs-parse](4427-B-obs-parse.md) (sonnet)
- 4428 [B-obs-map](4428-B-obs-map.md) (sonnet)
- 4429 [B-colour-parity](4429-B-colour-parity.md) (sonnet)
- 4430 [B-debt-flags](4430-B-debt-flags.md) (sonnet)
- 4431 [B-bench-journeys](4431-B-bench-journeys.md) (sonnet)
- 4432 [B-help-onboarding](4432-B-help-onboarding.md) (haiku)
- 4433 [B-i18n](4433-B-i18n.md) (haiku)
- 4434 [B-demo](4434-B-demo.md) (haiku)
- 4445 [REVIEW-1.7.1](4445-REVIEW-1.7.1.md) (sonnet)
- 4447 [QA-1.7.1](4447-QA-1.7.1.md) (sonnet)
- 4448 [prep-1.7.1](4448-prep-1.7.1.md) (sonnet)
- 4449 [R-release-1.7.1](4449-R-release-1.7.1.md) (sonnet)

## Safety, licence and deferred scope
Every task incorporates the binding source ledger plus shared acceptance. Main-only authorization, no secrets in projects/logs/argv, secure OS store refusal, sandbox/browser import isolation, recording safety, explicit provider enablement and protected guard are blockers. Public streaming never makes protected-content guard optional. No libobs or OBS plugin execution. Record new third-party licences; no GPL/AGPL in proprietary product without review and owner agreement; LGPL dynamically linked/replaceable only. Existing GPL FFmpeg build/licensing findings are unresolved review inputs, not permission to bundle a new encoder or silently change defaults. H.264 SW fallback, platform API SDKs, imported fonts/LUTs/assets and test-server dependencies require licence/provenance review. A blocked feature keeps its interface and is DEFERRED with reason/unblock/owner decision in DEFERRED-FEATURES.md at activation; no actual new dependency chosen or deferral asserted here. No purchases, accounts, installs, signatures or legal conclusions.

Future scope preserved but not scheduled here: LS-3 Pro/Studio Mode/ISO/replay/noise suppression, LS-4 integration/SRT/multistream/NDI, LV-3/8/9/11/14, LV-5/15 and post-stream packages, SF-19/21, CX-7 calendar and unrelated addendum features. PF2-6 core source watchdog/safe scene/freeze/slate/source reconnection belongs to completed Live core; this release verifies it and implements broadcast backoff/backup ingest/local continuity. Missing core criteria are explicit activation dependencies, never silently dropped.

## Maintenance and gates
First PQ-8 task does dated support/security/licence audit; separate major upgrade only if evidence requires. MT-1 roughly one cleanup per 5-7 feature tasks is flexible: PQ-8, debt/flag audit, colour/integration/preservation and benchmark tasks provide maintenance capacity; D-001/003/004 target earlier unrelated areas, do not invent refactors. D-002 encoder/hardware seam can be bounded only with evidence; D-005 protected path evidence mandatory. B-debt-flags records skips or exact resolution and never deletes recovery fallback. Register liveStudio ownership/retirement and keep unfinished controls hidden.

QA runs audit:release, bench:budgets, health:check, journeys, restore, full tests/build/native and real local-ingest harness/soak; benchmark regression and previously passing journey regression block. RH-1 rolling + pre-migration restore/re-migrate/hash, kill/crash/disk-full/update/rollback, newer-format refusal and 30-day pre-migration retention remain. RH-2 covers untrusted chat/browser/import surfaces; RH-3 no cloud implementation or implied E2E public stream. FLAKY records reruns, no safety quarantine. Hardware list separate: 2+ cameras/capture card/mic sync/multi-monitor/DPI, physical network/encoder behavior and real Twitch/YouTube private endpoints remain untested until actual authorized run. Three-platform CI/build/native/launch artifacts gated honestly; unsigned beta/macOS updater limits retained. Critical/high per-platform upload block, shared bug blocks all.

Tests for this drafting task: none (planning only). Structural/source-preservation validation performed separately and quoted in report. No source/contracts changed, hence MAP regeneration is not applicable. All outputs ignored; task forbids any tracked file edits, so no force-add or commit. Future task commit rules retained for Lane A implementation. One task only; stop after report/STATE/log.
