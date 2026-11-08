# 1.8.22 Live Studio integration - DRAFT

Agent: codex. Planning only, not activation, delivery evidence or approval.
Journey status: unchanged/unverified. Target J2 stream -> post-stream highlights -> vertical clips, J1 music/video performance/live-to-edit and J7 recorded live class. No newly passing stage claimed.

## Scope and activation
35 tasks: 31 implementation/support, sonnet REVIEW/QA/prep and runner release. Explicit draft numbering 568001..568035 follows Lane B task; activation remaps to PLAN override implementation range 5682..5710 and gates 5713/5715/5716/5717, with approved split suffixes if needed. Never promote the draft verbatim into conflicting queue slots. Historical source numbers do not win. Licensing-split decision may shift later unpublished numbers; manager reconciles by milestone, never published versions. Lane B cannot edit RELEASE-MAP/queues or tracked files.

31 implementation/support tasks exceed ~15; propose three user-visible slices before activation: A music/live-to-edit + transport outputs (ROUTE through NDI plus COLOUR), B Production timeline + safe show control/performance (CUES through KIOSK), C post-stream review and moderated platform interaction (PACKAGE through POLLS). Every activated slice gets its own PQ-8, applicable debt/flags/T03/help/i18n/demo and independent REVIEW/QA/prep/runner gates. No new releases or numbering changes created here. Re-estimate each missing checkpoint to 1-3h against finished predecessor code; do not hide oversized work inside generic implementation checkpoints. Detailed source criteria survive split.

## Audit and readiness check
Baseline lane-b cd6c1ef, package version 1.6.7. Inventory LS-1/2/3/4 and ARCH-3 says planned; no implementation evidence for LS-4. Targeted src/test search for liveStudio, obs-websocket, multistream, Art-Net and sACN found no matches. Existing sceneCapture, preview/capture, music analysis/timebase and MIDI capture are reusable pieces, not proof of a Live engine or crash-safe video recorder. Prior Live core/broadcast/pro draft reports describe planned work, not completion. Activation must read actual finished predecessor reports/ADRs/contracts, not assume their future completion. Full tests/hardware not run for this planning task.
Reuse existing dedicated Live renderer/process, capture source/guard/writer, shader/layout maths, shared colour/VOR/live-safe operations, common clock/nonblocking mixer tap, credential broker/redaction, encrypted Library/jobs and all save/recovery contracts. I04 uses E03/E06; T03 cross-studio journeys/rollback/soaks explicit. I06 requires E05/G-CAPTURE evidence; new process/engine or production migration/adoption requires scoped owner decision. G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-DOCS stay intact, no self-approval. Existing implementation stays active absent approval; independent compatible work continues.
Extension points/constraints for Lane A incorporation into ARCHITECTURE-READINESS (outside this task Owns): bounded independent output sinks; stable-id cue/event adapters on one clock; explicit hardware-enable/rehearsal/panic priority; capability-budgeted dual aspect/NDI/SRT; actual protected review outputs plus recipes. No shared cross-profile cache or full-frame 32K assumption; CPU/offline fallback and measured tiers. S1 keyed profile separation, S2 actual nondeterministic outputs, S3 realistic kill/restore/rollback retained.

## Acceptance routing
LS-4 -> ROUTE, REACT, EDIT, SYNC, OBS, SRT, MULTI, DUAL, NDI, COLOUR.
ARCH-3 -> REACT, CUES (time-indexed analysis/MIDI/shared automation).
PW-8 -> CUES, OSC, MIDI, TRIGGERS, LIGHT, KIOSK (all targets, follow/auto-continue, panic/rehearsal and explicit hardware enable).
PF2-9 -> PLAY, DISPLAY, FAILOVER, KIOSK (playlist, seamless transitions, cues, displays, backup, Music sync, kiosk).
LV-5 -> PACKAGE, HIGHLIGHTS, SHORTS (trimmed VOD, chapters, marker/scene/audio/chat candidates, Auto Montage/smart reframe, Video preview, explicit publishing confirmation).
LV-15 -> CHAT, POLLS (off-default, official own-account APIs, allowlist/moderation/rate limit).
PQ/MT/HD/UX/WJ/QB/RH/SP/hardware/workspace requirements -> binding section of every task plus dedicated support and QA. Full original source texts and original inventory rows retained in ledgers. Non-current/future source features remain future; their inclusion in archive does not authorize implementation. Earlier Live stages are prerequisites, not duplicated tasks.

## Licensing, maintenance and evidence
NDI SDK redistribution/attribution/trademark/Android exclusion, optional OBS control, SRT/FFmpeg codec paths, OSC/Art-Net/sACN libraries, platform API terms, AI model weights and demo assets require recorded proprietary-safe licence provenance. No libobs, unapproved GPL/AGPL, bundled licence assumption, purchase, install/account creation or legal conclusion. Blocked item preserves adapter interface and gets DEFERRED-FEATURES feature/reason/unblock/owner row at activation; no actual new licence deferral determined by this source-only plan. No network lookup needed because no current vendor term/support claim is made; dated official-source checks assigned to execution.
PQ-8 first audits support/advisories and refreshes within majors, separate major task if near EOL. D-001..007 mostly target earlier foundations: no invented broad refactor. Local seam debt audits across feature work plus dedicated DEBT task implement flexible 15-20% effort; skip with evidence when none relevant. D-005 protected-path gate applies throughout. FLAGS records owner/purpose/retirement and preserves recovery fallbacks.
Automated tests/fixtures/local ingestion and crash/restore are distinct from physical cameras/cards/mic/DPI/NDI/DMX/provider endpoints checklist. Unrun hardware/platform remains untested. QA includes audit:release, bench:budgets, health:check, qa:ui, journeys, full tests/build/native and fixed-seed RH-1 restore/crash; new missing future scripts are fixed before gate, never bypassed. Real help/harness screenshots mandatory for changed UI; no screenshot or app pass claimed here.

## Manager decisions for activation
Preserve all source acceptance; use existing architecture; optional adapters off until functional/approved/licensed; no automatic hardware/network/publishing. Propose split only, leave maps/queues unchanged. Task-required report/STATE/status/log are bookkeeping exceptions to draft-only Owns; tracked files prohibited. No commit/force-add of ignored planning artifacts. No follow-up queue creation needed because draft task completes; queue ownership remains forbidden.

## Task index
- [568001 LIVE22-PQ8](568001-LIVE22-PQ8.md)
- [568002 LIVE22-AUDIT](568002-LIVE22-AUDIT.md)
- [568003 LIVE22-ROUTE](568003-LIVE22-ROUTE.md)
- [568004 LIVE22-REACT](568004-LIVE22-REACT.md)
- [568005 LIVE22-EDIT](568005-LIVE22-EDIT.md)
- [568006 LIVE22-SYNC](568006-LIVE22-SYNC.md)
- [568007 LIVE22-OBS](568007-LIVE22-OBS.md)
- [568008 LIVE22-SRT](568008-LIVE22-SRT.md)
- [568009 LIVE22-MULTI](568009-LIVE22-MULTI.md)
- [568010 LIVE22-DUAL](568010-LIVE22-DUAL.md)
- [568011 LIVE22-NDI](568011-LIVE22-NDI.md)
- [568012 LIVE22-CUES](568012-LIVE22-CUES.md)
- [568013 LIVE22-OSC](568013-LIVE22-OSC.md)
- [568014 LIVE22-MIDI](568014-LIVE22-MIDI.md)
- [568015 LIVE22-TRIGGERS](568015-LIVE22-TRIGGERS.md)
- [568016 LIVE22-LIGHT](568016-LIVE22-LIGHT.md)
- [568017 LIVE22-PLAY](568017-LIVE22-PLAY.md)
- [568018 LIVE22-DISPLAY](568018-LIVE22-DISPLAY.md)
- [568019 LIVE22-FAILOVER](568019-LIVE22-FAILOVER.md)
- [568020 LIVE22-KIOSK](568020-LIVE22-KIOSK.md)
- [568021 LIVE22-PACKAGE](568021-LIVE22-PACKAGE.md)
- [568022 LIVE22-HIGHLIGHTS](568022-LIVE22-HIGHLIGHTS.md)
- [568023 LIVE22-SHORTS](568023-LIVE22-SHORTS.md)
- [568024 LIVE22-CHAT](568024-LIVE22-CHAT.md)
- [568025 LIVE22-POLLS](568025-LIVE22-POLLS.md)
- [568026 LIVE22-COLOUR](568026-LIVE22-COLOUR.md)
- [568027 LIVE22-DEBT](568027-LIVE22-DEBT.md)
- [568028 LIVE22-T03](568028-LIVE22-T03.md)
- [568029 LIVE22-HELP](568029-LIVE22-HELP.md)
- [568030 LIVE22-I18N](568030-LIVE22-I18N.md)
- [568031 LIVE22-DEMO](568031-LIVE22-DEMO.md)
- [568032 REVIEW-1.8.22](568032-REVIEW-1.8.22.md)
- [568033 QA-1.8.22](568033-QA-1.8.22.md)
- [568034 prep-1.8.22](568034-prep-1.8.22.md)
- [568035 R-release-1.8.22](568035-R-release-1.8.22.md)
