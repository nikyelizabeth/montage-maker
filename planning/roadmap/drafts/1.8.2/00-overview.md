# 1.8.2 Pro ingest, interchange and conforming - DRAFT
Agent: Codex
Status: draft; not queued; no implementation or adoption approval
Numbering: 488001-488028 per Lane B instruction. Activation must translate to current PLAN range 4882-4910 + 4913/4915/4916/4917 gates, or approved split ranges. Do not enqueue these six-digit draft prefixes blindly.

## Decisions and activation
Codex decision: obey Lane B and branch lane-b. The copied "Moved from lane B ... commit on develop" footer conflicts with explicit current Lane B instruction and CURRENT-RULES; no branch switch. No existing develop..lane-b commits or 1.8.2 draft existed at entry.
Planning output is ignored, not committed (PLAN says planning files are not committed; task forbids any tracked edits). Report/log/task STATE are explicitly requested administrative exceptions to Owns. Existing dirty planning/app/checks/lib/fresh.mjs is unrelated and untouched.
Current task's requested 1.8.2 milestone is retained. Owner licensing-split decision schedules a later +2 version shift at PLAN-1.6.12 activation; refresh authoritative map then, never renumber here.

## Proposed split, not enacted
There are 24 pre-gate tasks, including 18 feature/model/integration slices, plus four gates. Recommend three user-visible releases: A interchange (exchange-model through roundtrip-fixtures), B verified ingest (offload-manifest through ingest-proxies), C conform (conform-match/apply plus media-readiness). All remain under this draft until Lane A activation; RELEASE-MAP/queue are outside Owns.
Each activated slice needs its own first PQ8 refresh, relevant help/demo/i18n/journey/debt work, independent sonnet review, QA/prep/runner release gates. Interchange depends on completed advanced timeline/multicam and SP-1; B uses completed metadata/asset graph; C requires A+B. Keep complete source acceptance and never ship partial controls.
Use current PLAN first range and its 4917za..4917zz continuation convention only after version/range reconciliation; three-part extension needs explicit consistent map/range assignment at activation. Do not create unsanctioned releases automatically. Default single-release fallback preserves all 28 tasks and complete gates if split is not adopted.
AAF adapter can require separate import/export bounded tasks after licence selection; I03 estimates 15-25 tasks and is NOT silently compressed into media-readiness. If G-MEDIA approved, schedule scope-specific approved slices with full evidence before claiming adoption; absent approval leaves current engine functional. E02 missing experiments remain prior programme work, not a new engine programme here.

## Audit evidence and status
Repository search for OpenTimelineIO/FCPXML/CMX3600/AAF/conforming/iXML/BWF/offload found only App.tsx offLoad callback false positive, no implementation evidence. CHECKLIST search for PW-1/PW-4/PF2-3/SP-1/interchange/offload/conform had no matches. This means not found in searched paths, not proof that future predecessor releases are done.
Existing reusable anchors: src/shared/music/timebase.ts framesToTimecode/timecodeToFrames (rational/drop-frame); src/shared/library.ts prepPlan proxy step, sha256/hashSource/version and duplicate grouping; src/main/library/prepare.ts prepareProxy/waveform; src/main/proxies.ts requestProxies/prepareProxy/profile cache and cancellation. Existing test/timebase.test.ts, library.test.ts, library-prep.test.ts, library-protect.test.ts and projectFile.test.ts are regression candidates. Protected proxies require path-specific D-005 audit; lexical cache support is no proof of no-plaintext compliance.
No product tests/harness were run for planning. No external round trip, dependency support status or licence clearance is claimed; execute fresh official-source checks in their tasks.

## Source acceptance coverage
Full verbatim planning sources are preserved in source-acceptance.txt, with source filename boundaries; all applicable lines bind tasks. Current milestone overrides historical numbering; unrelated features (PW-2/3/5..10, PF2-1/2/4..9) remain at assigned future milestones, with applicable shared architecture/metadata constraints retained.
- PW-1: exchange-model, OTIO-import/export, FCPXML-import/export, EDL-adapter and conditional AAF-licence-adapter preserve import/export requirements. exchange-UI reports every attempt; roundtrip-fixtures covers Premiere/Resolve cuts, transitions, speed, multicam, markers, levels and basic effects with explicit unsupported-item reports.
- PW-4: offload-manifest/copy/eject-report cover xxHash/MD5/SHA, dual verified destinations, safe eject and ingest report; metadata-organise covers date/camera/scene organization, camera/lens/timecode/reel/scene/take and SP-1 EXIF/XMP/IPTC/BWF/iXML retention; timecode-sync and waveform-recorder-sync cover both sync methods and external recorder matching; ingest-proxies covers automatic proxies.
- PF2-3: conform-match/apply preserve timecode/reel/name/hash matching, rates/TC/speed/effects/colour/editorial decisions, mismatch reports and format integration. Extreme-resolution-compatible descriptors remain; extreme-resolution rendering stays behind its later scheduled go/no-go, never real-time 32K.
- E02/I03 owner gate evidence and I04 reuse: contract-audit/media-readiness; T03: journey-benchmarks/QA and all changed-path regression checks. No adoption gate inferred.
- PQ8/MT6 official support/security/major-upgrade planning: PQ8-refresh. MT1/3 D-002/D-005 cleanup and flags: contract-audit/offload-manifest/debt-flags. Security-sensitive tasks use sonnet; remaining straightforward export/docs/benchmark tasks use haiku unless execution audit exposes significant security risk.
- PQ3/4/7, HD1/2/3/4, UX/SP2 and J4 ingest/sync/conform plus affected J1/J3: feature-local help, help-demo-i18n/journey-benchmarks/QA. Hardware scheduling and CPU fallback: offload-copy/waveform-recorder-sync/ingest-proxies/media-readiness/QA.
- RH1/DR/downgrade/crash/restore, PQ5 three-platform artifact gates, QB/WJ/PQ9 regression, MT2/4 health/flaky: journey-benchmarks/QA. RH2 applies only if approved plugin/extension boundaries are touched (none proposed); RH3 protected per-profile/no-cloud/no-automatic-upload constraints bind every task.
- Licensing/consent/originals/privacy: every task's shared acceptance, AAF-licence-adapter and PQ8-refresh. Conditional DEFERRED-FEATURES edits happen at implementation, not outside this draft's ownership. Codec defaults preserved; any changed codec requires CL5 same-task notices.
- One project/multiple workspaces/no loss, IDs+resolvers, pure shared logic/platform interfaces, stable common-clock events, projection/stereo/spatial metadata and safe opaque fields remain through exchange-model/metadata-organise/conform. No collaboration/cloud/subject/live engine work introduced.
## Readiness check
Fits existing clock/asset/jobs/proxy/colour systems. Maintain safe-range integer/rational timing, source IDs + resolvers, immutable metadata and proxy-original recipe links so larger images/resolution do not require model replacement. Stage 2 import vs stage 4 proxy preview vs stage 7 delivery limits remain distinct. Record constraints and extension points in this overview because ARCHITECTURE-READINESS.md is outside Lane B Owns; Lane A copies verified new findings there at activation. No new measured limit found; no speculative engine migration.
Dependency/support/licence research is deliberately an execution checkpoint, not an unsupported current-version claim.

## Files
| Draft file | Coverage | Model |
|---|---|---|
| 488001-PQ8-refresh.md | PQ-8/MT-6 | sonnet |
| 488002-contract-audit.md | PW-1/PW-4/PF2-3; E02/I03/I04 | sonnet |
| 488003-exchange-model.md | PW-1 | sonnet |
| 488004-OTIO-import.md | PW-1 | sonnet |
| 488005-OTIO-export.md | PW-1 | haiku |
| 488006-FCPXML-import.md | PW-1 | sonnet |
| 488007-FCPXML-export.md | PW-1 | haiku |
| 488008-EDL-adapter.md | PW-1 | sonnet |
| 488009-AAF-licence-adapter.md | PW-1; licensing | sonnet |
| 488010-exchange-UI.md | PW-1; J4 edit/deliver/archive | sonnet |
| 488011-roundtrip-fixtures.md | PW-1 | haiku |
| 488012-offload-manifest.md | PW-4 | sonnet |
| 488013-offload-copy.md | PW-4 | sonnet |
| 488014-offload-eject-report.md | PW-4; J4 ingest | sonnet |
| 488015-metadata-organise.md | PW-4/SP-1 | sonnet |
| 488016-timecode-sync.md | PW-4; J4 dual-system sync; J1 camera sync | haiku |
| 488017-waveform-recorder-sync.md | PW-4; J4 dual-system sync; J3 video podcast | sonnet |
| 488018-ingest-proxies.md | PW-4/SP-1/SP-3 | sonnet |
| 488019-conform-match.md | PF2-3 | sonnet |
| 488020-conform-apply.md | PF2-3; J4 finish/deliver | sonnet |
| 488021-media-readiness.md | E02/I03/I04/T03 | sonnet |
| 488022-debt-flags.md | MT-1/MT-3; D-005 | sonnet |
| 488023-help-demo-i18n.md | PQ-3/PQ-4/PQ-7/HD-1/HD-2 | haiku |
| 488024-journey-benchmarks.md | T03/WJ/QB/PQ-9 | haiku |
| 488025-REVIEW-1.8.2.md | Review gate | sonnet |
| 488026-QA-1.8.2.md | QA gate; T03/RH-1 | sonnet |
| 488027-prep-1.8.2.md | Release preparation | sonnet |
| 488028-R-release-1.8.2.md | Runner release | sonnet |


