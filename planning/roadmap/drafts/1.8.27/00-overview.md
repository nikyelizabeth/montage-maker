# Lighting Studio 1.8.27 - draft only

Agent: codex
Status: draft; no activation or product implementation

## Scope and acceptance
Complete LT-2 coverage in 23 tasks (589901-589923), numbered checkpoints with concrete done-when tests, dependency graph, PQ-8/PQ-3/PQ-4 and REVIEW/QA/prep/runner release. Touched area: planning/roadmap/drafts/1.8.27 plus required ignored report/task-state/log bookkeeping. No existing tracked files or queues changed.

Authority: planning/queue/5899-PLAN-1.8.27.md; ADDENDUM-LIGHTING-2026-11-07.txt; RELEASE-MAP.md; DECISION-2026-11-06-licensing-split.md; ARCHITECTURE-READINESS.md; ADDENDUM-PRO-WORKFLOW-2026-11-06.txt PW-8; ADDENDUM-STAGE-STUDIO-2026-11-07.txt ST-3; DIRECTIVE-2026-11-07-ui-ux-excellence.md; docs/MAP.md. Format follows drafts/1.6.12. Numeric draft naming follows current Lane B task; activation maps to 5899a..5899t and zw/zx/zy/zz after resolving slices. Do not promote drafts here.

## Proposed split
There are 17 dependency/audit/core tasks before PQ-3/PQ-4, exceeding the draft ~15 threshold and activation ~8-feature guidance. Propose three user-visible slices:
A: safe fixture library/patch/output (PQ8, AUDIT, SAFE, FIX, PATCH, NET, USB, RDM).
B: programmer/effects/cue playback (PROG, PAL, FX, CUE, PLAY).
C: synchronization/offline visualization/control (SYNC, PLOT, VIZ, CTRL).
Each activated slice must include its own PQ-3/PQ-4, review, full QA, prep and automatic release gates; feature docs ship in each slice. Final integration QA covers the entire journey. Nominal headers retain 1.8.27 solely for traceability. Activation planner assigns actual versions/ranges and updates RELEASE-MAP, keeping DJ and 1.9.0 after Lighting; no renumbering or queue edits authorized in this draft.

## Readiness and reuse
PW-8 and ST-3 are roadmap prerequisites, not asserted implemented. AUDIT verifies their delivered APIs/tests, common timing, output arbiter, controller maps, shared colour, operation/undo and project persistence before work depends on them. docs/MAP identifies shared/main/renderer/audio contracts; implementation must read the applicable module README. This session inspected planning/contracts only and claims no runtime audit, platform support or hardware timing measurements.

Design fits existing architecture: stable fixture/cue/event IDs on common rational clock, versioned capability-aware adapter/fixture models, bounded evaluation and preview resource tiers. No new clock, console engine process, project-store migration, independent colour engine or real-time 32K renderer. 3D is bounded preview with 2D fallback, not an optical certification. Larger rendering/engine needs require their separate owner gate.

## Coverage and dependency order
- 589901 `dependency-refresh`: PQ8; depends none.
- 589902 `reuse-contracts`: AUDIT; depends PQ8.
- 589903 `output-safety`: SAFE; depends AUDIT.
- 589904 `fixture-library`: FIX; depends AUDIT.
- 589905 `patch-universes`: PATCH; depends FIX, SAFE.
- 589906 `network-output`: NET; depends PATCH.
- 589907 `usb-dmx`: USB; depends NET.
- 589908 `rdm-discovery`: RDM; depends USB.
- 589909 `programmer`: PROG; depends PATCH.
- 589910 `groups-palettes`: PAL; depends PROG.
- 589911 `effects`: FX; depends PAL, NET.
- 589912 `cue-tracking`: CUE; depends FX.
- 589913 `playbacks-submasters`: PLAY; depends CUE.
- 589914 `transport-sync`: SYNC; depends PLAY.
- 589915 `plot-offline`: PLOT; depends PAL.
- 589916 `stage-3d-mvr`: VIZ; depends PLOT, SYNC.
- 589917 `external-control`: CTRL; depends PLAY, SYNC.
- 589918 `internationalization-ux`: PQ3; depends VIZ, CTRL, RDM.
- 589919 `help-tutorials`: PQ4; depends PQ3.
- 589920 `REVIEW-1.8.27`: REVIEW-1.8.27; depends PQ4.
- 589921 `QA-1.8.27`: QA-1.8.27; depends REVIEW-1.8.27.
- 589922 `prep-1.8.27`: prep-1.8.27; depends QA-1.8.27.
- 589923 `R-release-1.8.27`: R-release-1.8.27; depends prep-1.8.27.

LT-2 fixture library GDTF/OFL: FIX; patch/multiple universes: PATCH; Art-Net/sACN: NET; USB: USB; RDM: RDM.
Programmer intensity/RGB/CMY/wheels/mixing/pan/tilt/gobo/beam/zoom/focus: PROG; groups/colour-position-beam palettes/highlight/locate: PAL.
Effects chases/colour fades/circle-wave-ramp/fan-offset/tempo: FX.
Tracking/per-attribute timing: CUE; multiple playback/faders/submasters and ST-3 integration: PLAY.
DAW beat/tempo/song sections, MTC/LTC, video timecode and Live scenes: SYNC.
2D/offline programming: PLOT; 3D/MVR: VIZ. MIDI/OSC mapping and external consoles: CTRL.
All-item explicit per-interface enable, blackout/panic, move-in-black/dimmer limits, rehearsal off and configurable crash hold/fade: SAFE plus all downstream fixtures and final QA.
PQ-8: dependency refresh; PQ-3: internationalization/UX; PQ-4: help/tutorials. LT-1 smart creator lights belongs to prior release, not silently reimplemented here.

## Licence-sensitive items
GDTF schemas/parsers, OFL fixture data, MVR archives/meshes, Art-Net/sACN/RDM implementations, USB protocol libraries/drivers and controller SDKs each need official-source code AND data/redistribution verification. Open protocol names imply no licence conclusion. Prefer existing approved adapters or own protocol implementation with permitted specifications; no vendor SDK/fixture corpus assumed redistributable. No library selected, purchase, legal conclusion or actual new deferral in this planning session. If blocked at implementation: retain interface, write DEFERRED-FEATURES row with feature/reason/unblock/owner decision and report it. Never drop USB/RDM/3D merely because approval or hardware is absent.

## Manager decisions
Lane B drafts only; all implementation Lane A. Rehearsal/offline default, explicit per-interface arming, restart-disarmed and one shared safety arbiter. Receiver-dependent crash behavior must be capability-tested and documented; no impossible host-crash guarantee. Loopback/sniffer/serial fixtures mandatory; real hardware never driven without explicit enable. Planned test paths are acceptance artifacts, not existing passes. Refresh exact ownership, test commands and dependencies at activation. No owner approval inferred for architecture or licensing.
