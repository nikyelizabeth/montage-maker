# Capture depth 1.8.17 - DRAFT
Agent: codex
Status: draft complete; not an activated queue or implementation approval.

Journey status first: no journey/app checks were run by this planning task. J2 recording/editing and J7 capture/annotation/lesson stages are intended beneficiaries; J3 cleanup, J4 frame delivery and J5 design/batch workflows also benefit. Current availability must be proven at activation; future work is not reported shipped.

## Bounded acceptance and ownership
Only planning/roadmap/drafts/1.8.17 plus expressly requested Lane B task STATE/status, report and log were written. No product source, tests, tracked files, live queue or release map changed. Acceptance: all 13 explicit depth feature IDs mapped (CP-4/5/6/8/10/11/13, ST-9/10, CC-7/8/9, G9-CAP-2 = 13 IDs; CP-10 includes delay/interval/time-lapse), full source snapshot preserved, numbered concrete checkpoints/full headers/dependencies/model routing and review/QA/prep/runner release gates.

## Audit evidence and activation boundary
Local snapshot on lane-b: docs/CHECKLIST.md:233 lists future capture work as planned, not started; rows CP/ST/CC in feature-inventory remain planned with historical assignments. src/renderer/src/preview/capture.ts has protected-aware composition PNG holding/forgetCapture, not proof of a desktop recorder; src/shared/thumbCrop.ts and montage/panelCrop.ts are reusable crop helpers; src/main/frameStrip.ts and index/clipImage.ts existing decoder helpers; src/main/hdr.ts and HDR tests are not evidence of HDR desktop capture. src/main/browser.ts:302 refuses page display-media requests. MIDI capture files concern music input and do not prove screen recording. No Capture-core completion claim is made. Existing relevant tests discovered: thumbCrop, panelCrop, sceneCapture, hdr/hdrOut/hdrKeep/hdrExport/hdrEncode/hdrBuild, extractLeaks and extract tests. They were not run in this planning-only task.
No prior develop..lane-b commits were returned. Initial tracked dirty paths planning/CODEX-LOG.md and planning/CODEX-TASK.md were left untouched.

At activation, 548002 must inspect actual completed Capture core and G-CAPTURE approval before dependent mutations. Reuse core CP-2 separate tracks, CP-3 encrypted replay/markers, CP-9 profiles, LC-1..6, CC-1..6, quick trim, OS parity and 4K60 budgets. CP-11 already belongs to core: residual only or evidence-only no-op, never rebuild. Prior advanced timeline/Export/Connect tasks may also deliver CC-7/8/9; verify each and implement missing parts only.

## Proposed split (not applied)
19 implementation/planning/support tasks precede four gates; even excluding PQ onboarding/i18n/demo this is a large/high-risk capture release. Recommend three user-visible slices:
A Capture reuse: scroll, annotation, OCR, history, designer tools (548003/5/6/7/11), plus audit and relevant cleanup.
B Capture recording depth: quick clips, delayed/interval/time-lapse, mic cleanup, residual gameplay (548004/8/9/10).
C Capture fidelity/integration: browser capture, timeline frames, extended formats, HDR (548012..15).
Each slice needs its own FIRST dependency refresh, help/i18n/demo and independent review/full QA/prep/release gates; no weakened gate to ship sooner. Allocation of actual next versions, PLAN ranges and map/inventory shifts belongs to Lane A activation, not this draft. Later source shift-by-two decision is pending PLAN-1.6.12 activation; use milestone names and re-resolve numbers rather than assuming 1.8.17 remains free. Draft six-digit filenames start 548001 per assigned task; activation maps to live 5482-5510 and 5513/5515/5516/5517, or split suffix ranges prescribed by PLAN, without overwriting queues. Do not enact speculative renumbering here.

## Coverage and dependency map
| Source item | Draft task | Acceptance focus |
|---|---|---|
| PQ-8 / MT-6 | 548001 | first dependency/support/advisory/licence refresh |
| core audit, LC/CC/CP prerequisites | 548002 | evidence, missing-only, exact ownership/test selection |
| CP-4 | 548003 | automatic and manual scroll/stitch, seams/limits |
| CP-5 | 548004 | bounded GIF/WebP/MP4 and clipboard/Library |
| ST-9 | 548005 | arrows/boxes/text/blur/step numbers, undo/recipes |
| ST-10 | 548006 | local screenshot/frame OCR, model and protected text |
| CP-6 | 548007 | searchable metadata/OCR/markers, recrop/export/Send-to/retention |
| CP-10 | 548008 | delay, intervals and time-lapse |
| CP-8 | 548009 | MX-6 cleanup, optional synchronized dry track |
| CP-11 | 548010 | core residual/no-op evidence; OS APIs, no injection |
| CP-13 | 548011 | hex/RGB/HSL, palettes/brand kit, ruler |
| CC-7 | 548012 | viewport/selection/full-page/element, zoom/DPI/private |
| CC-8 | 548013 | accurate playhead/crop/thumbnail/bins, VFR |
| CC-9 | 548014 | extended formats/depth, batch/presets/regions/letterbox |
| G9-CAP-2 / I04 | 548015 | HDR metadata, measured colour, SDR fallback |
| MT-1/3/4, D-005 | 548016 | evidence-scoped cleanup/flags/flakes; no blanket refactor |
| PQ-4 / HD-1..4 / WJ | 548017 | onboarding/help/coverage/tutorial integration |
| PQ-3 | 548018 | catalogue/pseudo-locale/logical CSS |
| PQ-7 | 548019 | licence-clean demo as copy |
| independent review | 548020 | all release commits, actual review findings |
| RH/CC-10/T03/QB/PQ/UX | 548021 | full safety/recovery/platform/journey/benchmark gate |
| prep / runner release | 548022..23 | latest QA prerequisite, no hand publishing |

All feature tasks depend on audit/first refresh. History additionally depends OCR but must degrade safely when OCR unavailable; extended formats depends timeline extraction. Help integrates all feature tasks; demo and i18n depend help. Review depends demo+i18n+cleanup and thus all features; QA->prep->runner is serial.

## Source acceptance routing
source-acceptance.txt preserves full named PLAN/addenda/readiness/programme/licensing/map sources plus exact relevant CSV rows with hashes of roadmap sources. This is acceptance preservation, not proof that source features are implemented. Audit maps applicable lines to symbols/fixtures before code.
- Capture/Capture-plus/Connected-suite -> feature table; CC-6 applies all features; CC-10 ten-case suite -> QA.
- Creator journeys/help/platform/UX/workspaces/suite principles -> every task shared rules, help/i18n/demo and QA; no content loss on workspace switch, no destructive sources, actual derived outputs plus recipe.
- Hardware/readiness/programme -> resource/CPU/fallback rules; I04 integration in HDR with E03/E06 prerequisites, T03 all QA/update/rollback/soaks. No I06 replacement automatically approved here.
- Release hygiene/maintainability/review hardening -> first refresh, bounded cleanup, independent review, audit/budgets/health/journeys/full suites, successful restore/crash drills. One cleanup per 5-7 features targeted via up to three evidence-selected cleanup checkpoints; no speculative cleanup if register lacks relevant remaining debt.
- Directives/decisions/order/cadence -> preserve all acceptance; current milestone wins stale assignments. Cadence document is explicitly reversed, not an active 3-6 task rule. Pending licensing split renumber deferred to activation.
- Live prerequisites -> reuse source/writer/indicator/guard, not a new Live engine/scenes/streaming.
- CP-1 auto-zoom remains Shared effects, CP-7 auto-redaction remains Motion tracking/privacy, CP-12 auto-chapters remains Export; other unrelated source features stay assigned to their milestones, not silently dropped or newly scheduled here.

## Licensing and readiness
Licence-sensitive: OCR runtime AND model weights; HDR/capture SDKs; TIFF/AVIF/HEIC/PNG depth encoders; GIF/WebP/MP4/FFmpeg paths; any new native dependency. No library selected/purchased, no external current licence/support claim asserted. Execution checks official evidence. No libobs/GPL/AGPL product inclusion without owner-approved licence agreement. LGPL only dynamic/replaceable with obligations met. A blocked feature retains adapter/interface and gets an explicit DEFERRED-FEATURES entry + report (reason, unblock, owner decision). No new deferral asserted on speculation, no licensing-driven export default switch.
Readiness: compatible thin integration over existing adopted capture/colour/jobs/security services; theoretical 32K or HDR capability is not tested capture support. Bound pixel arithmetic, memory/disk/encoder sessions; use physical coordinates and colour metadata. Long stitched images need limits/streamed/tiled processing where already supported, otherwise explicit refusal. New engine/store/GPU/security policy needs appropriate decision brief/gate; independent compatible work continues. Extension points captured here because live readiness document is outside ownership.

## Planner verification
Planning only; no application test/build/hardware/screenshots required or claimed. Structural validator checks headers/checkpoints, acyclic local dependencies, 13 explicit feature IDs, numbering and source hash snapshot. See report for actual output. No source/contracts changed, so codebase map regeneration is unnecessary. All generated files are ignored planning artifacts; no force-add/commit of planning output.
