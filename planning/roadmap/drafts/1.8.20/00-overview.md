# DRAFT 1.8.20 - Connect: Chrome and watch folders

Agent: codex
Status: draft; planning only. Not runnable queue tasks or evidence of implementation.
Journey status: no app journey executed or newly enabled. Planned acceptance serves J2 research/planning and browser capture, J4/J5 ingest, J6 writing research and J7 lesson research/capture. Every newly possible stage must pass real save/close/reopen and hash checks; all previously passing stages remain release blockers.

## Authority, ownership and activation
Current Lane B task wins over historical moved-to-develop note: write ignored drafts/report/log/control file only on lane-b; no tracked-file edits, queue writes or commit. Entry dirty tracked paths planning/CODEX-LOG.md and planning/CODEX-TASK.md are unrelated and must remain untouched. No prior lane-b-only commits or existing 1.8.20 draft found on entry. No code, contracts or MAP inventory changed.

Milestone is 1.8.20 per current RELEASE-MAP and PLAN override; old 1.6.9/1.6.15/1.6.25/1.6.29 numbers are historical. Licensing-split future +2 shift is not yet applied to live map: reconcile again at activation, never rename published versions here. Draft numbering starts 560001 as explicitly requested by Lane B task. Lane A later maps implementation files to 5602-5630 (allowed steps 1-5), review 5633, QA 5635, prep 5636 and runner release 5637. Proposed additional slice prefixes are 5637za, zb ... with zw/zx/zy/zz gates per PLAN; never overwrite live files or invent a version now. Model/Owns/Test lists are draft proposals; activation must name exact live symbols/tests and resolve every prerequisite. Docs/help/tests-only tasks use haiku; security/host/permissions/protected/import/stock/provider/recording/release tasks use sonnet per binding routing. No sub-agent needed for this low-risk planning-only task.

## Source preservation and audit evidence
source-acceptance.txt preserves all 27 named source snapshots verbatim (byte counts and SHA-256 in source-manifest.json). Applicable requirement lines are acceptance, not optional reading; historical numbers/future features never override current milestone/gates. task-index.json records dependency and scope routing. This is not permission to implement unrelated source sections or copy old contradictory execution rules over CURRENT-RULES.

- docs/roadmap/feature-inventory.csv:212 assigns CN-7..11 to this milestone and lists native messaging, extension sending, destination picker, validation/caps and opt-in watches; row 211 gives CN-1..6 as prerequisites. Rows 4,281,342 cover CX-3, CC-7, DO-5b respectively. LB-3 is additional current addendum scope even if absent from inventory.
- docs/CHECKLIST.md:112-113 records existing isolated Browser/bookmarks/popup blocking/lock and remembered session/password functions; :233 still labels Connect planned, not started. No newly completed Connect claim inferred from stale roadmap numbers.
- src/main/browser.ts:282-327 uses separate in-memory Private Browsing partition, denies site permissions/display-media, prevents page downloads, restricts web schemes, and composes extraction request guard. New blocking must compose with this handler, not overwrite it; Browser capture does not grant arbitrary getDisplayMedia to pages.
- src/main/extract.ts header and imports describe main-only extraction with cookies remaining in browser session, signed URLs held in memory, existing external job registration, keyring and Library private output paths. Reuse boundaries and reassess D-005 rather than treating an old comment as protected-output proof.
- Filename/code search found Browser/BrowserView/shared schemas and browser tests, no Connect/watch/stock/clipper module files. This is source-inspection evidence, not exhaustive proof no partial functionality exists. CN-1..6, CC-2/CC-4, DO-5a and AI foundation are earlier planned layers; require their actual completion/gate reports at activation and add only missing adapters.
- docs/benchmarks/real-world/README.md explicitly says no benchmark run is established by that folder. Do not invent measurements or quality score. Audit latest real evidence and gaps at activation, preserve internal-only reference comparisons.
- package.json has audit:release, bench:budgets, health:check, build:native and test:native scripts. No journeys script found by targeted script search; QA must arrange actual runner implementation before gate at activation if still absent, never fake a pass.

## Scope routing (100 percent requested feature groups)
| Source feature | Draft tasks | Acceptance retained |
|---|---|---|
| CN-7 | CN-boundary, CN-native-host | Authenticated native messaging, bounded input, exact allowed extension origins, optional host registration/cleanup, approved process boundary |
| CN-8 | CN-extension | Images/videos/media links/downloaded files, optional unpacked install, minimal permissions, Web Store transition, DRM/site rules |
| CN-9 | CN-destination | All authorized Libraries/nested folders/existing or new projects/Library+project, native unlock, hidden/decoy isolation |
| CN-10 | CN-boundary, CN-native-host, CN-extension, CN-destination | URL/path/redirect validation, allowlists, caps, authenticated channel, no credentials/keys, no silent cross-profile import |
| CN-11 | CN-watch-policy, CN-watch-resume | Explicit opt-in per profile/destination, stable-file handling, atomic resumable/idempotent existing import queue, thousands of inputs |
| CC-7 | CC-viewport-selection, CC-full-page, CC-element | Viewport/selection/full-page where feasible/element, suggested boundaries/manual fallback, scroll/zoom/DPR/page scale/detached/multi-monitor, Library/Video/clipboard, explicit Private action/no history |
| DO-5b | DO-chrome-clipper | Same selection/text/images/links as DO-5a via authorized Connect, source/date, sanitization, encrypted profile-local documents and operations |
| CX-3 | CX-stock-search, CX-stock-import | Free-licence video/photos/music official APIs, BYOK/keyring, per-item licence/attribution and Library download, terms/privacy |
| LB-3 | LB-blocking, LB-find, LB-reader, LB-pip, LB-translation | Licence-checked engine/lists + per-site allow/default Private blocking; find; reader; web-video PiP; local translation with explicit cloud opt-in and indicators |
| I04 | CC tasks, stock import, QA | Shared colour metadata/transforms from E03/E06 accepted implementation, no independent renderer/engine |
| T03 | CN-watch-resume, CN-journeys, QA | Cross-studio save/reopen, interruption/restore/crash/update/format rollback/soaks and hash checks |
| PQ-8/MT-6 | PQ8-refresh FIRST | Current-major refresh, exact licence changes, official dated support/advisory review, separately plan needed majors |
| PQ-3/PQ-4/PQ-7/HD | CN-i18n, CN-onboarding, CN-demo plus each feature | English extraction/pseudo-locale, offline F1/search/onboarding, real screenshots, truthful help and fixture tutorials, licence-clean demo as copy |
| MT-1/MT-3/D-005 | CN-debt and every feature | Protected-path evidence and bounded fixes/refusal, temporary flag retirement, preserve recovery fallbacks |
| RH/PQ-5/PQ-9/QB/WJ/UX | all features, CN-journeys, REVIEW, QA, prep/release | Three-platform artifact gates, full regression/security/restore/benchmarks/budgets/health/journeys/help/UX consistency, independent applicable reviews |

## Dependency/readiness constraints
Mandatory external prerequisites: latest QA for preceding Connect: Explorer milestone done; CN-1..6 authenticated chooser/atomic durable queue/central import; CC-2 shared Crop editor and CC-4 screenshot pipeline plus CC-6 privacy; DO-5a and G-DOCS-approved Documents operation bridge; AI model manager/local translation capability; existing keyring/platform and shared colour contracts. On activation, record exact accepted task/gate IDs before mutating dependent line. A missing dependency is waiting, not permission to rebuild it or pretend acceptance passes. This draft's full-branch dependency graph uses QA-1.8.19 as external root; these capability gates additionally constrain the named tasks.

Readiness check: pure versioned envelopes and opaque destination ids sit over existing platform adapters and authoritative main/profile/import/project/job services; no new engine/store/cloud or format conversion proposed. Chrome native messaging may require a new host process. CN-boundary must first reuse accepted Explorer host if capable; otherwise write scoped owner process/security decision and obtain approval before dependent native host implementation, continuing independent capture/browser features meanwhile. No new security policy is inferred. I04 uses existing shared colour model after E03/E06 acceptance and affected engine gates; T03 is explicit integration/rollback acceptance. Bounds/budgets on full-page capture avoid a new huge-canvas/out-of-core engine; unsupported pages use manual capture. Temporary extension points are typed provider/filter/translation adapters with no mandatory paid service. New constraints are recorded here for Lane A to carry into ARCHITECTURE-READINESS if confirmed; editing that file is outside this draft ownership.

## Proposed split (activation proposal only)
23 implementation/support/integration tasks plus four gates exceed the ~15 implementation-task draft limit and the normal 6-8 feature target. Preserve every task; recommend three user-visible slices before activation:
1. Chrome Connect + watch folders: CN-boundary/native-host/extension/destination/watch-policy/watch-resume (6 feature tasks).
2. Browser collection: CC viewport/full-page/element, DO clipper, CX stock search/import (6 feature tasks).
3. Browser tools: LB blocking/find/reader/PiP/translation (5 feature tasks).
Each slice needs its own FIRST dependency refresh, feature-local i18n/help/tutorial/demo coverage, relevant D-005 audit/integration and complete review/QA/prep/runner gates. Cross-slice dependencies stay explicit; no QA obligations removed or shared earlier pass treated as new pass. The 27 drafts are an unsplit acceptance ledger, not three already-approved/publishable releases. Lane A must expand support/gate copies and update map/later unpublished PLAN files consistently when activating split, respecting current ownership and version collisions. No release-map/queue changes here.

## Manager decisions and licence/privacy treatment
- Preserve existing authority, nondestructive copy default, references explained, no source move/delete; no always-running new watcher helper or privileged/open localhost API. Continue independent tasks if native-process gate unavailable.
- Private Browsing capture/clip explicit action may save content only via approved destination; no URL/history identifying Private pages. Normal clips retain source URL/date. Explain omitted private provenance. Clipboard/protected outputs follow approved leakage policy or refuse, never invent a weaker policy.
- Licensing-sensitive: filter engine AND each list (EasyList is not automatically safe to bundle), reader extractor, official stock provider/media licences and attribution, translation code AND weights, Chrome packaging/registration dependencies. Verify official exact terms at execution. No new dependency selected and no actual licence deferral asserted by draft alone. Actual incompatibility retains interface plus DEFERRED-FEATURES row/reason/unblock/owner need and report mention. No purchase/accounts/cloud subscription/Web Store submission. Cross-device bookmarks/password sync remains explicitly deferred until encrypted sync; LB-1/2 translations and LB-4 Player additions remain their own milestones.
- MT-1: D-005 is directly relevant to new download/capture/clipboard/import routes and receives bounded audit/fix task. D-001..004/007 are unrelated/earlier scheduled; no speculative cycle cleanup to meet a quota. Refresh DEBT/FLAGS at activation; retain fallback until retirement evidence exists.
- No source/contract changes or new feature UI in this planning task, so no product tests/build/hardware/screenshot or MAP regeneration required. Feature execution mandates these checks. No independent product review performed/claimed; applicable written-design and stage review checkpoints explicitly planned.
- Specific no-queue/no-tracked-edits task prohibition overrides generic follow-up queue/commit instructions. Complete draft is requested future work; report/control status/log are explicitly allowed outputs. No additional task started after this one.

## Task files
- [560001-PQ8-refresh.md](560001-PQ8-refresh.md): PQ-8 / MT-6; Depends: QA-1.8.19.
- [560002-CN-boundary.md](560002-CN-boundary.md): CN-7..11 / RH-2; Depends: PQ8-refresh.
- [560003-CN-native-host.md](560003-CN-native-host.md): CN-7; Depends: CN-boundary.
- [560004-CN-extension.md](560004-CN-extension.md): CN-8; Depends: CN-native-host.
- [560005-CN-destination.md](560005-CN-destination.md): CN-9 / CN-10; Depends: CN-extension.
- [560006-CN-watch-policy.md](560006-CN-watch-policy.md): CN-11 / PQ-2; Depends: CN-destination.
- [560007-CN-watch-resume.md](560007-CN-watch-resume.md): CN-11 / T03; Depends: CN-watch-policy.
- [560008-CC-viewport-selection.md](560008-CC-viewport-selection.md): CC-7 / I04; Depends: CN-boundary.
- [560009-CC-full-page.md](560009-CC-full-page.md): CC-7; Depends: CC-viewport-selection.
- [560010-CC-element.md](560010-CC-element.md): CC-7; Depends: CC-viewport-selection.
- [560011-DO-chrome-clipper.md](560011-DO-chrome-clipper.md): DO-5b; Depends: CN-destination.
- [560012-CX-stock-search.md](560012-CX-stock-search.md): CX-3; Depends: CN-boundary.
- [560013-CX-stock-import.md](560013-CX-stock-import.md): CX-3 / SP-1 / SP-3; Depends: CX-stock-search.
- [560014-LB-blocking.md](560014-LB-blocking.md): LB-3; Depends: CN-boundary.
- [560015-LB-find.md](560015-LB-find.md): LB-3; Depends: CN-boundary.
- [560016-LB-reader.md](560016-LB-reader.md): LB-3; Depends: CN-boundary.
- [560017-LB-pip.md](560017-LB-pip.md): LB-3; Depends: CN-boundary.
- [560018-LB-translation.md](560018-LB-translation.md): LB-3; Depends: CN-boundary.
- [560019-CN-debt.md](560019-CN-debt.md): MT-1 / D-005; Depends: CN-watch-resume, CC-full-page, CC-element, CX-stock-import.
- [560020-CN-i18n.md](560020-CN-i18n.md): PQ-3; Depends: CN-watch-resume, DO-chrome-clipper, CX-stock-import, LB-blocking, LB-find, LB-reader, LB-pip, LB-translation, CC-full-page, CC-element.
- [560021-CN-onboarding.md](560021-CN-onboarding.md): PQ-4 / HD-1..4; Depends: CN-i18n.
- [560022-CN-demo.md](560022-CN-demo.md): PQ-7; Depends: CN-onboarding.
- [560023-CN-journeys.md](560023-CN-journeys.md): WJ-2..5 / QB / T03; Depends: CN-demo, CN-debt.
- [560024-REVIEW-1.8.20.md](560024-REVIEW-1.8.20.md): REVIEW / RH-2; Depends: CN-journeys.
- [560025-QA-1.8.20.md](560025-QA-1.8.20.md): QA / T03 / RH-1..3; Depends: REVIEW-1.8.20.
- [560026-prep-1.8.20.md](560026-prep-1.8.20.md): release preparation; Depends: QA-1.8.20.
- [560027-R-release-1.8.20.md](560027-R-release-1.8.20.md): runner release; Depends: prep-1.8.20.
