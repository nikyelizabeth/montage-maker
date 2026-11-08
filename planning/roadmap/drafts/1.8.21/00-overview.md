# 1.8.21 Project management and extensions — DRAFT

Agent: codex
Result: done (planning deliverable only)
Activation: Lane A refresh required; no queue promotion, implementation or release authorized by these files.

## Journey status first

This session ran no app journey. J1 stage 8 is currently documented as partial and J4 stage 8 as not yet available: full portable archive must reopen with all permitted dependencies at a fresh isolated path/profile, with original locations inaccessible. These are the primary completion targets. Review/approval improves J4 editing/delivery; script breakdown and shot lists improve J6 script-to-storyboard and J2 planning; rights checks improve J4/J2/J5 delivery; settings/templates/automation support several journeys. Availability is not a runtime pass. Do not raise a studio score without benchmark evidence.

## Scope and delivery

45 draft tasks, numbered 564001–564045 as requested by PLAN-draft-1.8.21. task-index.json provides the complete file/ID/dependency/acceptance listing. 41 pre-gate tasks plus REVIEW, QA, prep, runner release. Every task has full headers, three numbered checkpoints with concrete done-when criteria, current shared safety acceptance and a commit rule. Feature tests named in Owns are proposed tests to create, not evidence that they exist or pass. Source/contract changes require MAP regeneration/check; this planning session changes neither.

The active draft instruction's six-digit numbering wins for this output. At activation, map files to the parent PLAN override's live 5642–5670 range with 5673 REVIEW, 5675 QA, 5676 prep and 5677 release, or its permitted split prefixes 5677za/zb… and zw/zx/zy/zz gates. Do not directly promote these six-digit files without that reconciliation. The parent PLAN's old 1.6.30/5110–5199 notes are historical. The explicit current milestone and RELEASE-MAP win. The licensing-split decision also records a pending +2 shift of later 1.6.x releases: re-resolve those prerequisite milestones at activation; this draft does not renumber anything.

## Proposed split (not applied)

This exceeds both the draft's ~15-task threshold and the parent PLAN's smaller release target. Recommend six user-visible slices; do not ship all 41 pre-gate tasks as a single checkpoint:

| Slice | Draft task numbers | Creator outcome |
|---|---|---|
| A — portable projects | 564001–564011 | Versions, chosen-folder relink, usage/cleanup, collect and verified encrypted portable restore |
| B — offline review | 564012–564016 | Watermarked review, marker feedback, drawing/version approval, encrypted expiring package and free review mode |
| C — production planning | 564017–564023 | Script breakdown/shot lists, rights checks, settings/template packs, linked calendar |
| D — operations and automation | 564024–564031 | Stable API, reviewed extension containment/broker/UI, adversarial evidence and resumable visual recipes |
| E — isolated OpenFX | 564032–564034 | Licence-cleared scanning/quarantine and truthful Preview/export integration |
| F — optional cloud backup | 564035–564036 | Local encryption before user-authorized backup and actual verified restore |

564037 maintenance, 564038 help/onboarding, 564039 i18n, 564040 demo and 564041 T03 integration are cross-cutting templates: distribute their work into EACH slice, with fresh PQ-8 first and REVIEW/QA/prep/release at the end of EACH actual release. Re-estimate each 1–3h task against then-current code; split high-risk or oversized parser/broker/restore work further. Slice D may need an API/extension part and workflow part if measured effort exceeds the target. No safety gate is amortized away by this split. No later unpublished version is assigned here: Lane A's authorized PLAN activation updates release map, inventory, prerequisite IDs and all later unpublished PLAN versions consistently after checking published versions. No feature is discarded.

## Current implementation audit (source inspection only)

| Area | Reusable evidence | Missing work preserved in draft |
|---|---|---|
| Project protection/save | src/main/projects.ts readProject/writeProtectedProject/sealPlainRollingBackups; projectFile.ts sealProject/openEnvelope/rewrapEnvelope; existing projectFile/backup tests listed | Named versions UI/history triggers, full dependency collection, portable manifest and safe import/restore; encrypted project JSON alone is not encrypted media portability |
| Relink | src/main/scan.ts relink matches chosen folder by name+size, then unique name; RelinkDialog previews matches; library/service.ts relinkAssets; documents model relinkByHash | Duration/hash ambiguity resolution and project-wide one-step confirmed relink. Current scan uses exact[0] for equal-size candidates: new search must retain ambiguity rather than silently select |
| Usage | src/shared/mediaOrder.ts buildUsage builds arrangement scenes/panels/last-end; test/mediaOrder.test.ts | Whole-project traversal across studios, missing/unused/bytes report, project-only undoable cleanup and sensitive CSV |
| Music/documents | shared/music/model.ts media references and shared/documents/model.ts links/hash relink | Reuse reference model, never duplicate or mutate opaque content; full cross-studio dependencies still require fixture proof |
| Release checks | package.json already exposes docs:map, docs:map:check, audit:release, bench:budgets, health:check | The audit did not find a journeys script in package.json; activation must confirm/add the existing journey runner command before promising the gate |
| Evidence | docs/journeys/J1-musician.md, J4-filmmaker.md; real-world/README.md says missing results are unknown | No complete archive journey or real-world score inferred; refresh actual evidence at activation |

Inventory rows mark most remaining features planned. File-name/symbol search is not proof that an entire capability is absent. PM-audit must refresh all 18 rows at activation, especially when earlier releases have added SW-3, preset registry, job persistence, operation capabilities or host isolation. Existing tests were inspected/listed, not run in this planning-only task.

## Acceptance coverage: all 18 feature IDs

| ID | Draft task IDs | Acceptance preserved |
|---|---|---|
| P1 | PM-snapshot-core, PM-snapshot-ui | Named/automatic versions, export/big-operation triggers, encrypted previews, copy/confirmed replace, retention; full original embedded verbatim |
| P2 | PM-relink-search, PM-relink-apply | Name/size/duration/hash confidence, user-chosen scope, confirmed batch one undo, original verbatim |
| P3 | PM-usage | Per-item usage scenes/panels/times, missing/unused/size, project-only cleanup, sensitive CSV; original verbatim |
| P4 | PM-collect-graph, PM-collect-write | Estimate, used-media copy/folder/zip, trim/handles, relink copies, protected archive/refusal, original verbatim |
| NF-12 | PM-collect-graph through PM-package-restore | Media/audio/fonts where allowed/LUTs/plugin list/presets/documents, used portions/proxies, missing report, fresh profile/machine restore |
| PM-PKG | PM-package-write, PM-package-restore | Encrypted portable import/export, no other-profile data/plaintext keys, no sync claim |
| NF-10 | PM-review-render, PM-review-comments | Watermark/optional burned-in timecode, local page/package, SRT/CSV/EDL/pasted feedback, open/resolved markers, exact frames/no server |
| PW-6 | PM-review-approval, PM-review-envelope, PM-review-mode | Video/image/audio drawings, frame accuracy, stages, version diffs, key/password encrypted expiry, free review-only mode, import markers |
| DO-2 | PM-script-breakdown | Characters/locations/props/wardrobe/scenes, rules-first, optional consented AI refine, original/source metadata retained |
| SF-27 | PM-shot-list | Documents shot lists/call sheets, arriving clip links and coverage |
| PW-10 | PM-rights-model, PM-rights-preflight | SW-3 reuse, music/stock territory-media-term, encrypted releases, AI provenance/attribution, expiry reminders, export warn/block |
| CX-6 | PM-settings-bundle | Single settings/shortcuts/presets/brand-kit/layout file, protected encryption, conflict preview |
| SF-14 | PM-template-packs | Titles/effects/mixer/vocal/brand-kit/project templates, signed manifest/licences, no executable code |
| CX-7 | PM-calendar | Project/date/task-linked calendar, scheduled publishing/streams reuse and explicit authorization |
| NF-11 | PM-api-stability through PM-extension-adversarial | JS/TS operation API, restricted panels/effects, signed locked manifests, capability prompts, no Node/full fs, protected/Private policy, crash isolation/malicious tests |
| PW-5 | PM-workflow-schema, PM-workflow-runner, PM-workflow-builder | Visual/reusable/shareable recipes, approvals/previews/logs, job queue, failed-step resume, same AI/extension operations |
| SF-25 | PM-ofx-design, PM-ofx-scan, PM-ofx-render | Out-of-process OFX scan/quarantine/crash isolation, API/plugin licences, RH-2, state/colour/parity/fallback |
| SF-31 | PM-cloud-backup, PM-cloud-restore | Off-by-default user folder/provider, on-PC encryption/keys stay PC, explicit consent/no Mirage server, actual restore |

source-acceptance.txt preserves 30 full named PLAN/addendum/decision/architecture sources. Applicable source lines are binding, not optional summaries. The four originals are also byte-for-byte included in their feature task; old references are retained as history and routed to current release prep. Original full npm test TWICE stays required for P1–P4, even though ordinary tasks run full suite once before final commit. snapshot-core/search/dependency subtasks do not replace the original feature's acceptance. scoped-inventory.csv preserves exact current inventory rows.

## Prerequisites and readiness

External prerequisites must be mapped to actual completed task IDs by PM-audit: shared operation/capability registry and AI quick actions; versioned project/atomic backup/downgrade contracts; shared asset graph/recipes; Documents core and approved G-DOCS/TextSpec where needed; SW-3 rights tracker; SW-1 versions and existing mix/image snapshot contracts; CX-4 preset browser/SF-8 brand kit/SF-7 shortcuts; persisted job queue/activity centre; CX-2 publishing and SF-28 scheduled streams; DAW-E1 host/scanner/RH-2 containment; current shared colour pipeline. Missing earlier layers block only dependent work, never justify a second implementation.

I04 is integration reuse for review rendering, annotations, templates and OFX; E03/E06 and applicable renderer gates must actually be satisfied before replacing any transform. This milestone does not add a new colour engine. T03 has explicit 564041 integration plus QA: cross-studio journeys, update/format rollback and realistic soak/restore/kill drills. Data format extensions remain within existing policy, no inferred G-DATA/G-MIGRATE/G-MEDIA/G-GPU approval. PL-1/2/3: same pure operation core and documented portable format; capabilities/headless checks; lazy scan/service/AI/Live loading; bounded jobs, CPU/fallback/low-end budgets, no startup cost when unused. High-resolution assets streamed/budgeted rather than whole-frame assumptions; this release adds no 32K renderer.

RH-1 QA includes rolling AND pre-migration restore, all used workspaces, hashes; fixed seed crash/power-loss write-boundary drills; retain >=30-day encrypted migration copies and previous app rollback. DR includes databases/Libraries/media/plugin state/portable packages, not just backup creation. RH-2 real OS containment, hostile plugins/extensions and crash/resource/handle/network tests; RH-3 backup is E2E storage only. No server processing or hosted review planned. Review-package expiry is limited by offline clock and recipient copies; do not promise revocation of decrypted media.

QA additionally enforces vulnerability/advisory checks, full suites/native/build/artifact smoke per OS, budgets, health ratchet, newly possible journeys, previous-stage regression protection, real-world benchmark regression only (gaps vs reference tracked, not invented blockers), help coverage/current shots, UX consistency, DPI/workArea/taskbar and accessible keyboard/screen-reader evidence. No safety test quarantine. Record flaky failures then passes. Hardware checks use hw.ps1 and isolated TEMP data. macOS unsigned/beta/update limits and Linux secure-keyring requirements stay truthful; missing hardware is untested, shared critical/high blocks release.

## Manager decisions / Codex decisions

- Draft only; Lane B branch remains lane-b. Stale moved-to-develop footer does not override current Lane B instruction. No tracked files, live queue, release map or runner changed; no commit of ignored planning files.
- Six slices proposed; actual versions/ranges/duplicated cross-cutting gates reconciled only at activation. Retain every criterion even if a slice is deferred.
- Default haiku for routine UI/pure planning/logic; sonnet for encryption/protected access, migration, plugins/extensions, release/security/recovery work. Design review is senior-engineer only for substantial architecture/security design; qa-engineer only stage-end. Never both on the same step or infer either approval.
- Extend existing crypto/host/operations. New process/policy gates in extension/OFX design are explicit and stop dependent implementation only; no blanket owner question for ordinary roadmap work.
- Licence-sensitive: OFX SDK and each third-party plugin; pack fonts/effects/presets/assets; archive fonts/plugin state redistribution; review watermarks/fonts/codecs; optional AI refine weights/providers; cloud provider terms. No licence determination/purchase made here. At implementation use official source evidence, record notices, and defer incompatible items in DEFERRED-FEATURES with retained interface. Existing FFmpeg policy/defaults unchanged. No actual licence-blocked component selected in this planning session, so no new global deferral row is claimed.
- MT-1: current debt register primarily targets earlier releases; D-005 is relevant to every changed protected path and integrated in each feature. PM-maintenance refreshes real touched-module debt, selecting bounded cleanup roughly per 5–7 features where evidence exists; no speculative refactor quota. MT-3 flags require owner/purpose/retirement and cannot strand saved data. MT-6 support check in first task; actual major upgrade only if then-current official evidence warrants it.
