# 1.6.17 Capture engine core — DRAFT

Agent: codex
Status: draft; not queued, not implementation evidence, not adoption approval
Source: planning/queue/4100-PLAN-1.6.17.md and its current core-only override
Baseline: lane-b at 0adc307; tracked working tree clean on entry

Journey status first: this planning task ran no creator journeys. J2/J3/J7 recording stages are planned, not newly passing. Camera+screen composition, annotations, captions and streaming must never be claimed available from this draft unless separately implemented and verified.

## Activation and acceptance

40 task files: 36 bounded implementation/support tasks (4105–4140), independent review 4145, QA 4147, prep 4148, runner release 4149. The PLAN override's names/range win over its historical 3910–3999 and platform addendum's generic ...80 numbering. Every task has full headers, numbered checkpoints, concrete done-when evidence, model routing, commit rule and cross-cutting acceptance. task-index.json provides machine-readable routing. Lane A must refresh exact ownership, existing test commands, current dependency reports and current code at activation. Draft Lane A ownership does not grant Lane B authority to edit product code.

Bounded acceptance for PLAN-draft-1.6.17: preserve all current core criteria in executable draft tasks and source snapshots, explicitly route deferred criteria, record baseline audit and unreleased/gated dependencies, validate structure, and leave tracked files/live queues unchanged. Touched area is only this draft directory, plus the explicitly requested task STATE/status/report/log bookkeeping. No source/module contract changes, so no map regeneration is necessary.

## Existing implementation audit (read-only)

| Evidence | Reuse / missing slice |
|---|---|
| src/shared/thumbCrop.ts: CropChoice, cropRect, ASPECTS, outputSize | Pure thumbnail crop, 16:9/4:3/1:1/9:16 present; not a shared source-pixel crop editor; add 21:9/custom/editor operations without replacing thumbnail behavior. |
| src/shared/montage/panelCrop.ts: panelCrop | Composition-to-canvas clamping/math; retain existing test/panelCrop.test.ts. |
| src/renderer/src/preview/capture.ts: captureCanvas, sourceProtected, forgetCapture | Composition PNG thumbnail capture and lock cleanup; not decoder-accurate source frame or desktop screenshot export. |
| src/main/frameStrip.ts: frameStrip/makeProtected | Background thumbnail decoding/scheduling, not source-resolution frame extraction. Protected staging path requires D-005 audit before reuse; existence is not proof it meets current no-plaintext rule. |
| src/main/index/clipImage.ts: preprocessImage | CLIP image tensor preprocessing, not frame decoding. Do not mistake its name for frame extraction. |
| src/main/browser.ts:302 | setDisplayMediaRequestHandler returns empty grant. Preserve arbitrary-page denial; explicit brokered capture is a separate authorized route. |
| src/main/hardware.ts, scheduler.ts; docs/MAP.md | Existing capability/scheduler/module boundaries, not a tested capture backend. |
| Search for desktopCapturer/MediaRecorder/WebCodecs/ScreenCaptureKit/PipeWire in product sources | No product capture backend identified by this search; vendor JUCE camera references are not Mirage capture implementation evidence. |
| docs/CHECKLIST.md:31–34 | Audio recording/recovery partly verified in prior music work; not proof of screen/video capture. Historical release list at line 216 is stale; use RELEASE-MAP. |
| docs/benchmarks/capture-decision.md | Missing at baseline: Get-Content reported ItemNotFoundException. Earlier queued prototype/gate must produce evidence before any I06 adoption. |
| docs/DEBT.md D-005; docs/FLAGS.md | Path-specific protected-media staging conflict; integrate refusal/leak evidence, preserve recovery fallbacks. Unrelated cycle debts do not justify capture refactoring. |

This is a targeted planning audit, not an exhaustive runtime/security validation. No implementation or tests were changed. No original queue-hold feature file is selected by this core-only scope; LC/CC/CP are new inventory requirements, not rewritten old K/E/A tasks.

## Coverage and execution order

| Requirement | Draft task numbers |
|---|---|
| PQ-8 / MT-6 dependency/support audit first | 4105 |
| CC-1 architecture/source model, Live reuse, E05/I06 gate | 4106–4107 |
| F06 compute admission/priority/lifecycle | 4108 |
| UX-6/7 suite navigation and Quick/Standard/Pro | 4109 |
| CC-2 shared crop/editor/Video operation reuse | 4110–4111 |
| CC-3 exact frame/VFR/range/sequence/shared colour I04 | 4112–4113 |
| CC-4 display/window/region screenshots/grants/clipboard | 4114–4116 |
| LC-1..6 + CC-5/6 crash-safe writer, separate audio, encrypted destinations, recovery, controller, Browser/chat | 4117–4121, 4124, 4131, 4133 |
| CP-2 separate synchronized audio tracks + MP-4 unified Player/Video/Music | 4122–4124 |
| CP-3 named/coloured markers and encrypted save-last buffer | 4125–4126 |
| CP-9 capture profiles | 4127 |
| G9-CAP-1 quick trim | 4128 |
| G9-CAP-3 ScreenCaptureKit/PipeWire parity, truthful labels | 4129–4130 |
| SW-7 hardware dashboard/support export | 4132 |
| T03/RH-1/EG-1 torture/restore/rollback | 4133, 4147 |
| G9-CAP-4 4K60, QB OBS benchmark, PQ-9/UX-9 budget | 4134 |
| MT debt/flags/flakes | 4135, 4147 |
| PQ-4/HD-1/3/4 onboarding/help | 4136 plus each visible feature |
| PQ-3/UX-10 extraction, pseudo-locale/accessibility | 4137 |
| PQ-7 demo | 4138 |
| HD-2/WJ J2/J3/J7 tutorials/journeys | 4139 |
| Complete source-line traceability/integration | 4140 |
| Independent Sonnet review, QA, prep, automatic runner release | 4145, 4147–4149 |

LC coverage preserves all D3 details: Browser-integrated Record and Jobs while editing; direct stream vs tab vs display distinction; explicit audio combinations; start/stop/pause where supported; timer/quality/resolution/fps/encoder/format/cursor/disk-bandwidth estimates/drops/levels; CPU/hardware fallback; video/chat/manual crop/optional authorized separate chat; segmenting/partial repair/low disk/retry/recovery; ordinary/Library/nested-encrypted/project destinations without surprise Timeline insertion; no DRM or plaintext intermediate. Writer/separate audio/recovery ship irrespective of winning backend, but production adoption still needs the scoped gate.

## Explicit unreleased dependencies and gates

- QA-1.6.16 and shared foundations must actually finish before release work. This checkout's historical music work does not establish those future passes.
- 1.6.7 PQ-1 diagnostics, PQ-2 versioning/backups, keyring safeguards; 1.6.9 i18n/platform CI; 1.6.12 UX2/3, shared help, combined timing, Send-to; 1.6.13 D04/D05/F03/F06, command search; 1.6.14 E03/E06/I04 colour; 1.6.15 CX4 presets; 1.6.16 SA1/SA4 shared links/operations and SW10 markers. Refresh actual completion reports, symbols and prerequisite task IDs at activation, never invent them.
- PLAN-capture-prototype (4099y0) is queued; its writer/recovery outputs, A/B/C evidence and 4099yz-GATE-CAPTURE owner record are not present evidence. E05 remains EXPERIMENT. I06 is PRODUCTION MIGRATION, not approved by target architecture approval.
- If no native go/no-go, retain current systems and the PLAN's path B plus Chromium fallback direction. A compatible B preparation is allowed; absent approval never authorizes an I06 engine switch. Complete independent crop/help/contracts work rather than repeating an owner request with no new evidence.
- G-DATA, G-MIGRATE, G-MEDIA and G-GPU remain separate if those engines/data are replaced; no SQLCipher/WebGPU/libav migration is necessary just to ship compatible capture. S1/S2/S3 remain mandatory.
- G9 native platform integration needs approval scoped to that adapter and real platform evidence. An unsigned beta download is not proof of actual ScreenCaptureKit or portal behavior.

## Deferred scope and version reconciliation

The 4100 core-only override supersedes the appended reconciliation list when they conflict. Preserve, do not execute here: ST-9 screenshot annotation; ST-10 local OCR; CP-4/5/6/8/10/11/13; CP-1 auto-zoom; CP-7 auto-redact; CP-12 chapters; HDR/G9-CAP-2. The override calls their destination “Capture depth (1.8.11)”, but current RELEASE-MAP identifies Capture depth as **1.8.17** and 1.8.11 as Localization. Use milestone name/current map, record the stale numeric conflict; no roadmap files edited. CP-7 also has a specific Motion tracking/redaction assignment at 1.8.18, CP-12 Export 1.8.13, CP-1 effects in older notes: Lane A must preserve those finer assignments when reconciling deferred scope, rather than schedule them twice or silently move them. CC-7 Browser screenshot workflows remain Browser/Connect 1.8.20; CC-8 timeline workflow remains 1.8.0; CC-9 export formats 1.8.13; final full CC-10 audit remains 1.9.0. Applicable capture safety cases are tested now, not postponed until CC-10.

SW-7 remains in core because its explicit current milestone is 1.6.17 and the core-only exclusion list does not defer it. New core features do not imply Live scenes, streaming or a new live compositor.

## Size and proposed split (not applied)

36 feature/support tasks plus gates exceeds the ~6–8 feature target even after merging LC/CC duplicates. Do not activate this whole envelope as one routine release. Proposed user-visible slices: (1) exact frames/shared crop/screenshots, (2) crash-safe basic recording + privacy + playback + separate audio, (3) markers/save-last/profiles/quick trim, (4) parity/hardware/performance closure. Each publishable slice needs its own first PQ8 refresh, current help/demo/tutorial, review/QA/prep/release and applicable adoption gate; recording safety/platform artifact gates are never postponed to make a slice pass. Dependencies must be re-ordered accordingly (independent screenshot tasks need not wait on recorder adoption).

Lane A planner refreshes draft, records exact split/version choices in the authoritative maps/inventory and shifts only unpublished milestones if it adopts a split. This draft does not create versions or edit maps: Lane B Owns forbids it. These are subdivision recommendations, not permission to weaken 1.6.17 acceptance. If kept as one release, all 40 tasks and full acceptance remain mandatory. Additional tasks use the reserved 4149za... split convention with 4149zw/zx/zy/zz gates as the PLAN directs, only after authorized activation.

## Readiness check

Fits existing architecture by using typed pure source contracts/platform adapters, stable asset ids plus retained output/recipes, common clock, current encrypted stores and shared operation/colour interfaces. Separate continuously finalized audio and bounded segments improve recovery without committing to a new backend. Compute admission protects low-end/RT behavior; 4K60 is measured per hardware, never universal. No 16K/32K real-time or zero-copy claims. Extension points: source identity/watchdog state, versioned writer manifest, platform capability matrix and measured budgets. No new architecture constraints were established by runtime measurement, so no external readiness document edit is needed or permitted here.

source-acceptance.txt retains 30 full named source files with hashes. Applicable lines remain binding; future/deferred features remain deferred and historical numbers resolve by current milestone. This is preservation material, not proof all source features ship here. QA and closeout must produce a line-to-evidence ledger against these snapshots after the code exists.
