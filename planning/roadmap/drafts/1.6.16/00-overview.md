# 1.6.16 Shared layers, masks and compositing (DRAFT)

Agent: codex
Status: draft; not queued, not implementation authorization
Base: lane-b at 3c1b15b; source audit 2026-11-06

## Journey status first
This is a planning deliverable: no product journey, benchmark, test or platform pass is claimed. J1 synchronized camera/video edits, J2/J7 edit substeps, J3 video podcast layout and J4 colour/titles/delivery benefit from these operations. None completes the still-missing capture, captions, multicam, delivery or publishing stages. J5 layered design remains unavailable until Image core/design. Future studio extension fixtures are contracts, never substituted for real integrations.

## Activation and release routing
The active Lane B task authorizes only this draft directory plus its explicit report/task-status/log bookkeeping. Nothing was promoted into planning/queue; tracked files and the release map remain unchanged. Lane A must refresh this draft against then-current code, actual release/ADR/QA evidence, exact ownership and tests before activation. No source-code changes are performed here. The 4000 PLAN's breadth-first override wins over its historical 1.6.19/4210..4299 text. Use 4005..4040 feature prefixes and 4045/4047/4048/4049 gates as specified; 4001 audit and 4041..4044 support/health slots satisfy active 4001..4099 scope without collisions or putting help after release.

4001 is a docs-only audit. 4005 PQ-8 is the FIRST implementation task. Every implementation depends on completed audit and dependency refresh. Each numbered checkpoint is at most 1-3h; if audit predicts more, split into bounded files before review/QA, preserving every original line and dependency. These are estimates, not evidence of completion.

## Scope and preservation ledger
| Requirement | Draft owner | Existing evidence / missing behavior |
|---|---|---|
| X1 chroma key | 4010 | No general key model/registry op found in targeted model/VOR/preview/export audit; add picker/tolerance/softness/spill/shrink for panel/clip/overlay. |
| X2 masks/K1 animation | 4015 | layers.ts has panel exclusion OverlayMask rectangles; engine.ts applies those; txgraph/transitiongl have transition masks. These do not establish feathered editable clip/panel rectangle/ellipse/freehand polygon/Bezier masks. Extend current systems, retain distinction. |
| X3 + ST-1 PiP/split screen | 4020 | layers.ts placement helpers already include corner presets (br watermark at line425); G2/G3 panel edges and tests exist. Add only missing four corners/SML/margin, selected/add behavior, split templates and shared browser integration. |
| X4 overlays/watermark | 4025 | CHECKLIST A4/F5, layers/overlay/background preview/export/blend systems and animatedWebp exist. General image/logo Library/SVG + persistent export watermark policy require audit/completion; preserve alpha/timing and old projects, no blanket new default on old files. |
| X5 stabilisation | 4030 | No vidstab implementation found in targeted paths; actual filter support is unknown until runtime probe. Use existing cancellable job/proxy/private cache paths, blocked options if missing; no new FFmpeg build implied. |
| SF-3 adjustment layers | 4035 | Existing background stack and registered blends are not below-stack range/mask adjustments; add registered operation using current effects/colour. |
| SW-10 shared markers | 4040 | montage/markers.ts has stable ids/name/colour/range/seconds and chapter export; music/model.ts MusicMarker is sample-based with memory kind. Lossless adapters/shared list/search missing. Preserve both readers, no destructive migration. |
| ARCH-7 | all visual tasks + QA | VOR registry is descriptive Stage A; current WebGL/Canvas and FFmpeg remain. Each visual operation gets golden/ROI parity and explicit capability/fallback. |
| ENG-P/E04/I05 | 4001 + gates | docs/benchmarks/compositor-decision.md absent (Test-Path False); no matching completed report found in planning/reports audit. 3699y0 is still a PLAN/prototype with G-GPU approval requirement. Do not call this a no-go approval: default to existing engine. |
| I04 | all visual tasks | Depends on earlier E03 OCIO/ICC/HDR + E06 text evaluation and completed shared-colour/effect contracts, not reimplemented here. |
| T03 | 4044, 4047 | Real cross-studio journeys, crash/restore/format/update rollback and soaks at QA; fixed seeds each release, longer randomized runs remain stabilization scope. |
| PQ-8 / MT-6 | 4005 | Current-major refresh first; dated support audit and separately bounded major upgrade plan if near EOL; no internet status assertion made by this draft. |
| PQ-4 / HD-1..4 | feature tasks +4041 | Each feature owns current help, coverage and real screenshots; onboarding/tutorial audit supplements it. |
| PQ-3 | feature tasks +4042 | Existing i18n only; pseudo-locale/logical CSS and new-string checks. |
| PQ-7 | 4043 | Small generated/licence-clean demo opened as copy via What's new. |
| MT-1/3/7/8, HI, DR |4044| D-005 path-specific protected-derived audit; flag lifecycle; health trends, whole-suite benchmark summary and clean human build/recovery exercise. |
| PQ-5/8/9, RH-1, WJ, QB, UX, HD |4047| Three-platform artifact gates, advisories/budgets/health/journeys as blockers, restores/kill drills, benchmark ratchet and help/UX consistency. |

X1-X5 task files each contain the ENTIRE corresponding queue-hold source verbatim, including original tests (full npm test twice), screenshot/real pixel difference, old fixture and all common rules. Only explicit routing clarifications precede those copies. No acceptance line is summarized away. source-acceptance.txt contains all 21 PLAN-mandated source documents plus architecture/readiness/programme, connected-suite/demo addenda and the PLAN itself. source-manifest.json records raw-byte SHA256 values. Every applicable line is binding; this ledger selects the current milestone, not all historical features mentioned in the archive.

## Source routing (applies to every generated task)
- ARCH/ENGINE/HARDWARE: current specialized engines, shared registry/plan/timebase, offline/cached RGBA fallback for expensive paint/retouch if later needed, CPU/integrated/no-GPU, lazy resource priorities and strict RT isolation. No painting/retouch expansion or new GPU executor here.
- SUITE-FEATURES: SF-3; CONNECTED-SUITE: ST-1; SUITE-WIDE: SW-10. Other rows retain their current RELEASE-MAP milestones. Local-first, encrypted profile indexes/presets/histories/caches, keyring-only credentials, no silent upload, licence/provenance tracking.
- SUITE-PRINCIPLES/WORKSPACES/UX: one family for layers/masks/blends/markers/effects/history, existing commands and nondestructive workspace switching, Quick/Standard/Pro content preservation, accessible shared controls/tokens/shortcuts. Studio-specific variance requires written reason and runtime consistency checks.
- PLATFORM-QUALITY: PQ-1 safe diagnostics/new-process registration if needed (none planned), PQ-2 durable versioned atomic backup/refusal, PQ-3 strings, PQ-4 offline onboarding/help, PQ-5 all target platforms with honest beta/signing/keyring limitations.
- RELEASE-HYGIENE/MAINTAINABILITY: dependency pins/advisories/support status, budget ratchet, debt/flags/flaky tracking, five indicators/trends, no safety-test quarantine, independent risk review, human independence, disaster recovery and incident/downgrade policy.
- REVIEW-HARDENING/TARGET/PROGRAMME: RH-1 restores/random fixed-seed crash boundaries, S1 key-domain isolation/no equality oracle, S2 retain actual nondeterministic output, S3 realistic protected/hidden/decoy/large/incomplete-recording rollback fixtures; RH-2 only if untrusted code integration (none added); RH-3 no cloud work added. G-DATA/G-MIGRATE/G-MEDIA/G-GPU remain separate owner gates, not implicit architectural approval.
- CREATOR-JOURNEYS/QUALITY-BENCHMARKS: journey status first, real save-close-reopen hashes, no passing-stage regression, new possible stages pass with tutorials; fixed fixtures/reference versions/metrics, internal-only comparisons, no invented scores/accounts/installs. No recorded real-world results beyond README found, so evidence gaps stay unknown.
- HELP-AND-CODECS: truthful current pages/COVERAGE/screenshots/tutorials, offline F1/search; codec/build changes update licensing/notices, no legal conclusions or defaults/build changes for licensing without owner decision.
- DECISIONS/DIRECTIVE/OWNER files: preserve every original nuance, functions, security and workflow; current breadth-first milestone wins historical versions; no new feature implementation from this planning task; release runner only. Reversed OWNER-RELEASE-CADENCE 3-6-task advice is historical; current PLAN still prefers bounded <=8 feature tasks.

## Dependencies and honest later integrations
Earlier work is unreleased at audit (map says only through1.6.6 published). Activation requires QA-1.6.15 done, 1.6.12 Combined/timing/onboarding/UX, 1.6.13 search/flags/format framework, 1.6.14 colour E03/I04 and 1.6.15 effects/graph/presets/brand kit E06 actual evidence. Missing mandatory interfaces produce a named waiting line, never a duplicate. Existing K1 interpolation, G2/G3 borders/shadows and AF alpha proxy are reuse prerequisites, not assumed fresh work.

SW-10 cannot be runtime-complete across unavailable studios in1.6.16. 4040 ships current Video/Music adapters and explicit extension contract/fixtures. Acceptance retained for activation in 1.6.17 CP-3 capture markers/save-last, 1.6.18 script/timecode linking and1.7.0/1.7.1 live markers: same stable marker id/name/colour/range appears in edit/song/linked script; shared list/search; real production-clock conversion and save/restore. Lane A must add this exact residual to those task files at promotion (Lane B may not edit them). Full SW-10 remains partial until those real journeys pass. Likewise shared layer/mask/blend adapters for Live1.7.0 and Image1.7.2/1.7.3 reuse these contracts; no fake studio screen or second renderer is planned now.

GPU E04 experiment (D04/D05/E03 prerequisites) stays in3699y prototype; obtain its measured report on integrated/no-GPU and available vendors. Absent or undecided G-GPU is not a blocker for drafting/current-path feature work. I05 production migration is excluded until an explicit owner record identifies gate/scope/evidence. A future owner-approved I05 slice needs its own bounded task, fallback/rollback and tests; this draft does not auto-schedule it. No G-DATA/G-MIGRATE/G-MEDIA switch is necessary for compatible current-format adapters.

## Readiness check and split recommendation
Fits existing architecture: versioned registry operations/recipes with explicit time/coordinate/colour/alpha, RoI/halo/cost and per-profile cache ownership; proxy preview and offline FFmpeg remain. No new constraint measurement, engine, process, cache architecture or 32K promise. Extension points: mask coverage and adjustment ordering, stable subject/timebase marker adapters and deferred studio registrations.

Seven feature tasks (X1-X5, SF-3, SW-10), plus dependency hygiene/audit/support/health and four gates. Security-sensitive SVG/protected jobs/marker persistence make this a risky upper bound; recommend Lane A split at promotion if source refresh shows >1-3h feature slices or outstanding gates. Proposed useful slices: key+vector-mask+adjustment; PiP/logo/stabilisation+marker adapters. Preserve all acceptance and repeat release gates/demo/help in each slice. Do NOT change release map/versions or create another release in Lane B; current target architecture instructions require that broader scheduling decision at authorized promotion. No feature is dropped to fit a size limit.

## Verification limits
Draft structure, numbering/dependencies, exact original-text preservation and source checksums can be checked here; no product tests required (active Tests: none, planning only). No source/contract change, so MAP regeneration is not necessary. Future task Tests are requirements, not commands run by this planner. Draft may be completed while product/architecture work remains pending.

## Draft task index
- [4005-CP-PQ8-refresh.md](4005-CP-PQ8-refresh.md) - CP-PQ8-refresh
- [4001-CP-contract-audit.md](4001-CP-contract-audit.md) - CP-contract-audit
- [4010-CP-X1-chroma-key.md](4010-CP-X1-chroma-key.md) - CP-X1-chroma-key
- [4015-CP-X2-masks.md](4015-CP-X2-masks.md) - CP-X2-masks
- [4020-CP-X3-ST1-templates.md](4020-CP-X3-ST1-templates.md) - CP-X3-ST1-templates
- [4025-CP-X4-overlays-watermark.md](4025-CP-X4-overlays-watermark.md) - CP-X4-overlays-watermark
- [4030-CP-X5-stabilisation.md](4030-CP-X5-stabilisation.md) - CP-X5-stabilisation
- [4035-CP-SF3-adjustment-layers.md](4035-CP-SF3-adjustment-layers.md) - CP-SF3-adjustment-layers
- [4040-CP-SW10-markers.md](4040-CP-SW10-markers.md) - CP-SW10-markers
- [4041-CP-PQ4-help-onboarding.md](4041-CP-PQ4-help-onboarding.md) - CP-PQ4-help-onboarding
- [4042-CP-PQ3-i18n.md](4042-CP-PQ3-i18n.md) - CP-PQ3-i18n
- [4043-CP-PQ7-demo.md](4043-CP-PQ7-demo.md) - CP-PQ7-demo
- [4044-CP-health-review.md](4044-CP-health-review.md) - CP-health-review
- [4045-REVIEW-1.6.16.md](4045-REVIEW-1.6.16.md) - REVIEW-1.6.16
- [4047-QA-1.6.16.md](4047-QA-1.6.16.md) - QA-1.6.16
- [4048-prep-1.6.16.md](4048-prep-1.6.16.md) - prep-1.6.16
- [4049-R-release-1.6.16.md](4049-R-release-1.6.16.md) - R-release-1.6.16
