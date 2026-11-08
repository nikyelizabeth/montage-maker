# 1.8.0 Advanced timeline part 1 - DRAFT

Agent: codex
Result: done (planning only; no implementation or gate approval)

Journey status: no app journey was executed or advanced by this planning task. Draft targets J1 music-video editing, J2 highlights, J3 video podcast, J4 timeline editing and J7 lesson editing; previously passing stages remain release blockers.

## Scope, version conflicts and proposed split
Use the PLAN override milestone, not stale 1.6.17/1.6.21 or Image 1.8.0 numbers. The licensing decision later shifts releases after 1.6.12 by two; refresh authoritative RELEASE-MAP and activation PLAN before allocating final versions. This lane may not renumber anything. Draft filenames start 480001 per Lane B task; activation maps bounded files into PLAN range 4802-4830, then 4833/4835/4836/4837 gates or approved split suffixes. Do not copy six-digit draft prefixes blindly into queues.

27 pre-review tasks (including hygiene/help/i18n/demo/integration) exceed the requested ~15 implementation-task threshold and the PLAN preference of 6-8 feature tasks. PROPOSE split into user-visible slices: A precise editing (PQ8 through TL-track-ui); B shortcut/history (TL-keymap-core through TL-history); C retiming/capture workflows (TL-retime-map through TL-CC8). Each activated slice needs its own refreshed PQ8, debt where relevant, onboarding/help/i18n/demo/T03, review/QA/prep/runner release gates. These are a proposal, not new releases or authorization; activation planner allocates versions/ranges and shifts unpublished maps consistently, published versions unchanged. Remaining tasks are retained below without dropped acceptance.

## Preservation and routing ledger
- E1 full source quoted verbatim in TL-roll/TL-slip-slide; essential ripple already has code and must be verified rather than rebuilt. Tool modes/snapping/two-up/scene-panel/one-undo preserved.
- E2 full source in TL-jl-model/TL-jl-ui, independent Alt-drag audio edges plus export mix.
- E4 full source in TL-track-state/TL-track-ui, augmented hide/names/colours. D7 blade-across-tracks, select-right, linked selection, markers and snapping explicitly included.
- E6 full source in keymap tasks; SF-7 adds Final Cut and Ableton-style original mappings, every command/conflicts/import/export; untrusted files covered.
- E7 full source in TL-history, protected lock/decoy/session boundary explicit.
- E5 inventory still says 1.8.0 but PLAN explicitly excludes compounds. Preserve full source below and route ALL criteria to Advanced timeline part 2 with TL-MT and multicam audio/timecode sync/no fixed angle count. Do not schedule it in this release or declare it implemented.
- ARCH-1 three frame adoption slices cover boundary maths, format compatibility and real preview/export timing. Applicable production migration gates still required, not automatically approved by an old addendum.
- SF-1 four slices cover mapping/UI/frame blending+optical flow/audio pitch preservation or mute/export parity; future AI interpolation adapter is not implementation approval.
- ST-3 existing freeze/reverse reused, boomerang added with recipe/source retention. CC-8 shared CC2/3 services serve playhead extraction/crop/thumb/bin workflows with CC6 protection.
- I04 reuse established colour contracts only after E03/E06; T03 explicit integration/recovery task. No data/media/GPU engine adoption.
- PQ3/PQ4/PQ7/PQ8/PQ9, MT debt/flags/support, UX9 2000 clips, UX10 keyboard/list/screen readers, HD1/2 and RH1 included. All other future addendum features stay at their named milestones.

## Audit evidence (source presence, not proof of passing behavior)
Search found src/shared/montage/edit.ts splitClip/freezeFrameAt/setClipSpeed, ripple.ts rippleRemove/nudgeEdge, speed.ts source-time mapping and reverse memory limit; model.ts optional speed/reverse/freeze/muteAudio; oplayer/defs.ts already registers clip edits. store/scenes.ts supports scene rolling; this is not full clip roll/slip/slide. commands.ts, shortcuts.ts and tests commands/shortcuts/commandSearch already exist; CHECKLIST H2/H9 records static registry/search. store/project.ts owns bounded session undo, store/ops.ts atomic op batches. preview/capture.ts already provides protected-aware composition captures; CC3 decoder extraction must be verified at activation. timelineView.hiddenRows is a view preference, not output mute. No source search alone proves missing behavior or passing tests; activation audit closes that gap.

## Readiness and licensing
Integer rational frame/sample conversions and durable recipes avoid a later rewrite. Keep proxy preview independent of project/source/output dimensions and use scheduler budgets; no 32K realtime claim. Existing engine and authoritative project models stay in service until specific owner gates pass. Protected render/staging D-005 requires path-specific evidence, not a blanket exception. Optical-flow dependencies/models, time-stretch backend, preset maps, demo assets and any FFmpeg codec changes are licence-sensitive. No new licence deferral is asserted without implementation evidence: activation records blocked feature/interface/unblock/owner decision in DEFERRED-FEATURES. No purchase, bundle of GPL/AGPL, or new legal conclusion.

## Evidence and validation
Planning only, Tests: none. No npm tests/build/app checks executed or claimed. Source acceptance snapshot preserves the named PLAN/addenda requirements in full; every generated task incorporates applicable lines plus explicit milestone routing. Product code, queues, release maps and tracked files unchanged. Unrelated entry dirty path: planning/app/checks/lib/fresh.mjs; left untouched. All outputs are ignored planning artifacts, so no commit is appropriate under explicit draft-task prohibition.

## Draft task index
- 480001-PQ8-refresh.md: PQ8-refresh
- 480002-TL-audit.md: TL-audit
- 480003-TL-frame-boundaries.md: TL-frame-boundaries
- 480004-TL-frame-persistence.md: TL-frame-persistence
- 480005-TL-frame-render.md: TL-frame-render
- 480006-TL-roll.md: TL-roll
- 480007-TL-slip-slide.md: TL-slip-slide
- 480008-TL-jl-model.md: TL-jl-model
- 480009-TL-jl-ui.md: TL-jl-ui
- 480010-TL-track-state.md: TL-track-state
- 480011-TL-track-ui.md: TL-track-ui
- 480012-TL-keymap-core.md: TL-keymap-core
- 480013-TL-keymap-files.md: TL-keymap-files
- 480014-TL-keymap-ui.md: TL-keymap-ui
- 480015-TL-history.md: TL-history
- 480016-TL-retime-map.md: TL-retime-map
- 480017-TL-retime-ui.md: TL-retime-ui
- 480018-TL-retime-render.md: TL-retime-render
- 480019-TL-retime-audio.md: TL-retime-audio
- 480020-TL-freeze-reverse.md: TL-freeze-reverse
- 480021-TL-CC8.md: TL-CC8
- 480022-TL-scale.md: TL-scale
- 480023-TL-debt.md: TL-debt
- 480024-TL-onboarding.md: TL-onboarding
- 480025-TL-i18n.md: TL-i18n
- 480026-TL-demo.md: TL-demo
- 480027-TL-T03.md: TL-T03
- 480028-REVIEW-1.8.0.md: REVIEW-1.8.0
- 480029-QA-1.8.0.md: QA-1.8.0
- 480030-prep-1.8.0.md: prep-1.8.0
- 480031-R-release-1.8.0.md: R-release-1.8.0

## E5 original (verbatim, preserved for part 2)
```text
# Task

Status: queued
Model: sonnet
Id: E5-nested-scenes

## Goal: Nested scenes / compound clips (owner request 2026-11-03 16:17, for 1.6.32)
Group selected clips (or a range of scenes) into a compound block that behaves as one item on the timeline (move, trim, effects on the whole), open to edit inside (breadcrumb), ungroup; renders through the same pipeline (pre-render to a cached segment when needed).

- Commit: `Timeline: compound clips`.
- Release note goes into planning/queue/0790-9dy-prep-1.6.32.md.

Common rules (planner): inspect the existing code first (model, op layer src/shared/oplayer, Preview engine src/renderer/src/preview, export src/main/render.ts and FFmpeg graph helpers, project serialization/migration) and extend it; no Preview-only effects. Every new property goes through the op layer (undo/redo, assistant can use it), is saved/loaded with safe defaults (old projects open and render unchanged; add a test with an old fixture), and is drawn the same in Preview and export. Controls in Quick/Advanced as fits, the inspector/Properties and the relevant right-click menus. Protected-media rules apply to any new media. Focused tests; in-app checks with screenshots planning/app/shots/<id>-*.png looked at by eye (start.ps1 -Fresh, media from planning/spikes/tm); for anything visual compare a Preview frame with the same frame of a real export and report the pixel difference. Typecheck, full npm test twice (report flaky), npm run build. One commit per task (message given). HANDOFF, CHECKLIST. Add a one-line release note to the prep task of this release in planning/queue (file named in the task). Large downloads (models) run as in-app jobs with pinned digests and bounded retries, never at app start, and only when the user turns the feature on.

```
