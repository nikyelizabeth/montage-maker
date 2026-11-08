# 1.8.23 Image live links and photo to motion - DRAFT

Agent: codex. Planning only; no activation, implementation, release approval or newly passing journey.
Journey status: unchanged/unverified. Targets J1 artwork -> music-video/promo, J2 thumbnail/graphics -> Video/Live, J5 layered design -> motion. Existing stages must not regress.

## Authority, numbering and proposed split
24 task drafts: 20 implementation/support plus REVIEW/QA/prep/runner release. Draft numbers 572001..572024 follow the explicit Lane B instruction. Activation must remap into current PLAN override range 5722..5750 and gates 5753/5755/5756/5757, using its approved split suffix range 5757za..zz if necessary; never insert these six-digit draft numbers into the live queue blindly.
The current authoritative milestone is 1.8.23, not historical source 1.8.3. Licensing-split future shifts are reconciled by milestone at activation, preserving published versions.
20 implementation/support tasks exceed the approximate 15-task threshold: propose two user-visible slices, not an enacted map change:
- A: live graphics across Image/Video/Live/Combined: PQ8, AUDIT, FORMAT, RESOLVE, MODES, VIDEO, LIVE, EDIT, PAINT, PACKAGE.
- B: photo to motion: DEPTH, KENBURNS, PARALLAX, SEND, COLOUR.
DEBT/HELP/I18N/DEMO/T03 are applied to each slice, with scope-specific cloned task IDs and independent PQ8/REVIEW/QA/prep/runner gates for B. I04 colour/resource validation from COLOUR also applies to A before its QA. No slice may ship without those safety/help gates. Existing declarations can support a compatible implementation; no new engine/task programme/release is approved here.
At activation refine every task/checkpoint to exact current symbols and 1-3h evidence-backed work; shared scope estimates are not licence to hide large implementation in one checkpoint. Both slices preserve every source criterion. Queue/maps remain untouched by this Lane B draft.

## Audit and readiness check
Baseline branch lane-b, HEAD ee3af62 at initial read; package.json version 1.6.7. Existing src/shared/documents/model.ts explicitly states types/validators only, no app wiring or on-disk/render changes. It already provides LinkMode, dependencyEdges, wouldCreateCycle/findCycles, linkStatus, cacheKey, undoOwner, staleDependants, extractStandalone, packageManifest and relinkByHash. test/documentLinks.test.ts and test/vor.test.ts exist; neither was run nor treated as app delivery evidence.
Important audit concerns: loader currently reconstructs formatVersion 1 rather than proving unknown/newer preservation; shared preset status allowance is not authorization for cross-profile live editing; pinned cache identity must resolve immutable retained revision content. FORMAT/RESOLVE require safe boundary tests before any integration. No security change implemented in Lane B.
Reuse current VOR types/registry/plan, document-link spec, derived-assets retention contract, resource tiers, crop editor, motion/keyframe implementation, jobs, Library and existing project/security/media-access. AI foundation, Image core/design, Live integration, shared colour/effects/compositing and tracking are prerequisites to verify, not presumed finished from future roadmap entries. Implementation starts only after required published Live stages and actual finished foundation reports; drafting now is explicitly authorized.
I04 depends E03/E06 and uses finished shared transforms, not a second colour stack. T03 explicitly covers multi-workspace journeys, update/format rollback and soaks. G-DATA/G-MIGRATE/G-MEDIA/G-GPU remain scoped owner adoption decisions; G-TEXT/G-DOCS/G-CAPTURE apply if their boundaries are changed. No new store/engine/process or automatic gate approval.
Extension points for Lane A to record in ARCHITECTURE-READINESS (outside current Owns): profile-scoped immutable revision resolver; generation-checked result publication; VOR 2.5D parameters with CPU/offline executor; depth model manifest/replaceable adapter; ROI/halo and stage-specific memory/texture/encoder limits; retained actual outputs plus recipes. 32K stays an offline capability claim only after separate measured gate, never implicit here.

## Acceptance routing and preservation
| Requirement | Draft tasks | Concrete acceptance |
|---|---|---|
| IS-4 linked documents update everywhere | FORMAT/RESOLVE/VIDEO/LIVE | Source edit reaches all live consumers; independent workspaces preserve content/state |
| freeze/pin/local override | MODES/PACKAGE | Retained version/result and editable state; no replacement after failed job; correct undo owner |
| dependency cycles and cache invalidation | RESOLVE/T03 | Self/transitive/imported/pinned cycles rejected; live dependencies stale transitively |
| editable graphics in Video/Live/music-video scenes | VIDEO/LIVE/EDIT | Existing executor integration, safe frame swap, actual preview/export, no audio lifecycle regression |
| Edit Visual and presets | EDIT | Shared commands/components/operations/presets; target versus consumer ownership visible |
| paint-on-frames hold/range | PAINT | Explicit timestamps/range/hold, offline cached RGBA, same preview/export; tracking not implied |
| IG-9 Ken Burns | KENBURNS/SEND | Editable pan/zoom crop/keyframes, no mandatory depth model or GPU |
| IG-9 2.5D local depth | DEPTH/PARALLAX/SEND | Verified local model terms/hash, editable depth/motion, retained actual results, Video live link |
| relink/package/privacy | RESOLVE/PACKAGE/T03 | Hash-verified sources and durable outputs, encrypted per-profile packages/backups; no foreign live links |
| shared colour/render/resource policy | COLOUR plus each slice QA | I04 alpha/colour/precision parity, CPU/offline tiers, low-memory/device loss and live-safe restrictions |
| PQ-1/2/3/4/5/7/8/9 | FORMAT/DEPTH/HELP/I18N/DEMO/PQ8/QA | Existing diagnostics no secret logs; atomic versioning/recovery, help/tutorial, three platforms, demo, dependency/advisory and measured budget blockers |
| MT/HD/UX/WJ/QB/RH/SP and hardware/workspaces | Binding section every task; DEBT/HELP/T03/REVIEW/QA | Complete source line preservation, all possible journeys, actual output hashes, real screenshots, UI consistency, restore/crash, benchmark regression ratchet |

source-acceptance.txt preserves all 27 original full roadmap sources, with byte-exact snapshots and SHA256 manifest. Relevant source lines are binding beyond the condensed routing above. Original source ranges and explicit future/deferred features are historical/future, not newly activated here: generative fill, PSD/PSB fidelity, advanced temporal AI/tracking, new formats, cloud/browser/plugin functionality and other studios remain with their mapped releases. Current hold/range paint does not claim optical-flow tracking. Existing cross-cutting player/privacy/workspace rules apply at touched integrations; unrelated historical feature lists are retained but not duplicated into this release.
The PLAN itself and repository contract evidence are also copied under evidence/ for activation; no external content is represented as retrieved.

## Licensing and uncertainty
Local depth code, weights, inference runtime, output-use and redistribution terms require separate dated official-source checks at execution. No current licence/support claim or selected model is fabricated. No GPU ownership implies model/runtime rights; no GPL/AGPL product dependency without reviewed owner agreement, LGPL only dynamically linked/user-replaceable with obligations, licence-clean demo/fonts/presets. No purchase/account/installation or legal conclusion.
If no policy-compatible depth model ships, DEPTH preserves adapter interface and adds the required DEFERRED-FEATURES row (feature/reason/unblock/owner), while Ken Burns/live-link work proceeds independently. Full IG-9 cannot be called complete when depth remains unavailable. No new actual licence deferral is asserted by this source-only draft.
The external assessment https://claude.ai/artifact/CXRjkRRU8v85PXSsQSuvQB could not be opened by web tooling (not accessible); use the approved local architecture summary without inventing its contents, and retry or obtain an authorized local copy at activation.

## Maintenance, validation and execution
PQ8 is first; it checks dated official support/advisories for Electron/Node/JUCE/FFmpeg/libvips/inference, refreshes within majors and proposes bounded major-upgrade prerequisite if near end of support. No speculative current support conclusion. DEBT audits actual relevant register entries, spreads seam cleanup over FORMAT/RESOLVE/PACKAGE and DEBT (~one per 5-7 feature tasks as justified), preserves recovery fallbacks and records flags with retirement criteria.
Targeted tests/typecheck per implementation checkpoint; full tests/build before last commit; docs:map regenerate/check after source/contract changes. QA blockers: audit:release, bench:budgets, health:check, qa:ui, journeys; absent future scripts require prerequisite implementation, never a skipped gate. RH-1 fixed-seed restore/crash and T03 protected/hidden/decoy realistic fixtures mandatory. Hardware/native/app uses planning/hw.ps1 and isolated TEMP profiles.
Windows fully gated; macOS/Linux CI tests/build/native/launch evidence for artifacts; Linux insecure keyring backend fails closed. Platform gaps and reference apps unavailable are untested/partial, not passes. No software installs/accounts/purchases; benchmarks internal, same fixture/settings/PC/versions with measured before/after and prior Image/Video regression gates. No critical/high safety/rendering/security issue may ship.

## Manager decisions
Codex decision: complete only this ignored planning task, no force-add/commit of planning or tracked-file edits. Report/task STATE/status/log are expressly required bookkeeping exceptions to draft-only Owns. Leave pre-existing dirty planning/CODEX-LOG.md and planning/CODEX-TASK.md untouched.
Codex decision: propose split, preserve all criteria, leave queue/RELEASE-MAP untouched for authorized activation. The stale moved-from-lane note saying commit on develop is superseded by current explicit Lane B instructions; no branch switch/merge.
No follow-up queue file is required: draft scope is complete, no remaining task work, and queue editing is explicitly prohibited. This proposal includes future activation work, not a partial implementation handoff.

## Task index
- [572001 IMAGE23-PQ8: Dependency and support refresh](572001-IMAGE23-PQ8.md)
- [572002 IMAGE23-AUDIT: IS-4 / IG-9 acceptance and readiness audit](572002-IMAGE23-AUDIT.md)
- [572003 IMAGE23-FORMAT: Compatible link persistence and undo](572003-IMAGE23-FORMAT.md)
- [572004 IMAGE23-RESOLVE: Profile-scoped resolution and invalidation](572004-IMAGE23-RESOLVE.md)
- [572005 IMAGE23-MODES: Freeze, pin and local override actions](572005-IMAGE23-MODES.md)
- [572006 IMAGE23-VIDEO: Linked graphics in Video and music-video scenes](572006-IMAGE23-VIDEO.md)
- [572007 IMAGE23-LIVE: Budgeted linked graphics in Live](572007-IMAGE23-LIVE.md)
- [572008 IMAGE23-EDIT: Contextual Edit Visual tools and shared presets](572008-IMAGE23-EDIT.md)
- [572009 IMAGE23-PAINT: Paint on frames with explicit hold and range](572009-IMAGE23-PAINT.md)
- [572010 IMAGE23-PACKAGE: Relink, package and retain linked results](572010-IMAGE23-PACKAGE.md)
- [572011 IMAGE23-DEPTH: Local depth model licence and execution adapter](572011-IMAGE23-DEPTH.md)
- [572012 IMAGE23-KENBURNS: Editable photo pan and zoom](572012-IMAGE23-KENBURNS.md)
- [572013 IMAGE23-PARALLAX: 2.5D photo motion from local depth](572013-IMAGE23-PARALLAX.md)
- [572014 IMAGE23-SEND: Send photo motion to Video as a live editable clip](572014-IMAGE23-SEND.md)
- [572015 IMAGE23-COLOUR: I04 colour, alpha and resource integration](572015-IMAGE23-COLOUR.md)
- [572016 IMAGE23-DEBT: Bounded seam debt and flag lifecycle](572016-IMAGE23-DEBT.md)
- [572017 IMAGE23-HELP: PQ-4 onboarding, help and truthful tutorials](572017-IMAGE23-HELP.md)
- [572018 IMAGE23-I18N: PQ-3 strings and accessible responsive UI](572018-IMAGE23-I18N.md)
- [572019 IMAGE23-DEMO: PQ-7 licence-clean image-motion demo](572019-IMAGE23-DEMO.md)
- [572020 IMAGE23-T03: Cross-studio recovery, journeys and benchmark evidence](572020-IMAGE23-T03.md)
- [572021 IMAGE23-REVIEW: Independent whole-release review](572021-IMAGE23-REVIEW.md)
- [572022 IMAGE23-QA: Release QA and platform artifact gate](572022-IMAGE23-QA.md)
- [572023 IMAGE23-PREP: Release preparation](572023-IMAGE23-PREP.md)
- [572024 IMAGE23-RELEASE: Runner-only release](572024-IMAGE23-RELEASE.md)

