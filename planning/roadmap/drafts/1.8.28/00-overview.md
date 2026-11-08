# DJ Studio 1.8.28 ? draft only

Agent: codex
Status: draft; no activation or product implementation

## Scope and acceptance
26 task drafts (5899zzz01?5899zzz26), full headers, numbered done-when checkpoints, acyclic dependencies and DJ-1..DJ-19 coverage, PQ-8/PQ-3/PQ-4 plus REVIEW/QA/prep/runner release. Touched area: this draft directory and required ignored task/report/log bookkeeping. No existing tracked file, source, queue or release map changed. No product checks required by this planning task.

Read: queue/5899zzz-PLAN-1.8.28.md, RELEASE-MAP.md, ADDENDUM-DJ-STUDIO-2026-11-07.txt, DECISION-2026-11-06-licensing-split.md, ARCHITECTURE-READINESS.md, DIRECTIVE-2026-11-07-ui-ux-excellence.md, docs/MAP.md and reference drafts/1.6.12. Numeric draft naming follows current task rather than activation letter range. Stale moved-to-develop note is superseded by current Lane B instruction: commit lane-b only.

## Proposed split
20 implementation/audit/dependency tasks exceed both ~15 draft and ~8 feature activation guidance. Propose four complete creator slices, preserving all scope:
A: local decks/mixing/performance/library (01?08; 7 feature/audit tasks).
B: prepared and safe unattended sets (09?12 plus 19; phrase analysis, safety, automix, stems, tracklists).
C: controller performance (13?17; MIDI/HID, vinyl, own/open DVS, loop capture, sync).
D: broadcast/visual/lyrics integration (18,20; revalidate tracklist exports after broadcast integration).
Move core timestamped history/export before broadcast with local-only acceptance in B; add stream-description acceptance in D. At activation, split that draft accordingly. Each slice must carry its own dependency refresh, PQ-3/PQ-4, review, full QA, prep and automatic release tasks, with feature docs delivered at feature checkpoints. Final integration QA covers all slices. Versions remain nominal 1.8.28 for traceability; activation planner assigns approved versions/ranges and updates RELEASE-MAP, keeping 1.9.0 after all DJ slices. No queue promotion/renumbering authorized here.

## Readiness and reuse
Reuse existing common clock, tempo detection/stretch/key lock, cue routing/two devices, clip launcher, AI separation, Live record/stream, controller maps, Lighting beat sync and sync adapters. These are roadmap prerequisites, not claimed delivered: task 02 audits current symbols/tests and resolves actual upstream IDs at activation. docs/MAP identifies core/services/bridge/ui/audio/tools/test module contracts; implementation reads them before edits. This planning session claims no runtime audit, hardware support, stem quality, timing measurement or licence approval.

Design fits current architecture: sample/rational clock with stable cue/grid/event IDs, bounded resident preload with capacity checks, optional capability adapters and background inference feeding bounded handoff; no renderer dependency for ongoing service audio. No extra engine/process, security policy, migration, independent clock or colour/text system. DVS is a bounded decoder inside existing audio architecture; any discovered need for a new architecture goes through its gate. Service crash cannot promise uninterrupted audio: recovery and renderer-crash continuity have distinct acceptance. No assumption of real-time inference on every machine or real-time 32K VJ rendering; capability tiers and proxy preview remain explicit. Larger needs stay extension points, not authorized migration.

## Coverage and dependency order
- 5899zzz01-dependency-refresh.md: PQ-8.
- 5899zzz02-reuse-contracts.md: AUDIT.
- 5899zzz03-decks-grids.md: DJ-1.
- 5899zzz04-mixer-routing.md: DJ-2 DJ-15.
- 5899zzz05-performance-controls.md: DJ-3.
- 5899zzz06-waveforms.md: DJ-8.
- 5899zzz07-library-preparation.md: DJ-5 DJ-16.
- 5899zzz08-library-interchange.md: DJ-5.
- 5899zzz09-phrase-analysis.md: DJ-9.
- 5899zzz10-set-safety.md: DJ-14.
- 5899zzz11-automix.md: DJ-10.
- 5899zzz12-realtime-stems.md: DJ-4.
- 5899zzz13-midi-hid-controllers.md: DJ-6.
- 5899zzz14-vinyl-controls.md: DJ-12.
- 5899zzz15-dvs-decoder.md: DJ-13.
- 5899zzz16-loop-recorder.md: DJ-11.
- 5899zzz17-sync-adapters.md: DJ-18.
- 5899zzz18-record-stream-vj.md: DJ-7.
- 5899zzz19-tracklist-export.md: DJ-17.
- 5899zzz20-karaoke-lyrics.md: DJ-19.
- 5899zzz21-internationalization-ux.md: PQ-3.
- 5899zzz22-help-tutorials.md: PQ-4.
- 5899zzz23-REVIEW-1.8.28.md: REVIEW-1.8.28.
- 5899zzz24-QA-1.8.28.md: QA-1.8.28.
- 5899zzz25-prep-1.8.28.md: prep-1.8.28.
- 5899zzz26-R-release-1.8.28.md: R-release-1.8.28.

DJ-1 decks/grids/sync/pitch/key lock/slip/quantize: 03; DJ-2 crossfader/EQ/filter/gain/headphones/master/booth: 04; DJ-3 cues/loops/rolls/beat jump/sampler/synced FX: 05; DJ-4 four stems/capability: 12; DJ-5 crates/playlists/smart crates/prep/Camelot/history: 07, interchange: 08; DJ-6 MIDI/presets/HID: 13; DJ-7 audio and AV mix recording/stream/VJ/beat lighting: 18. DJ-8 waveforms/markers: 06; DJ-9 phrase analysis/automatic editable cues/hints: 09; DJ-10 automix/ordering/skip/hold: 11; DJ-11 loop recording/overdub: 16; DJ-12 spinback/brake/scratch/fader start: 14; DJ-13 own/open DVS relative/absolute/needle drop: 15; DJ-14 RAM preload/emergency backup/UI-crash continuity/recovery: 10; DJ-15 external mixer/multichannel: 04; DJ-16 duplicates/relink/tags/loudness: 07; DJ-17 descriptions/cue sheets/timestamped history: 19; DJ-18 Link/MIDI clock: 17; DJ-19 second-screen Documents/embedded lyrics/open karaoke: 20. PQ-8: 01; PQ-3: 21; PQ-4: 22; final gates: 23?26.

## Licence-sensitive and deferred capabilities
Streaming services (Beatport/SoundCloud/TIDAL etc.) remain DEFERRED pending business agreements/owner decision; local user-owned files only. Club-player USB export remains DEFERRED: Rekordbox device format proprietary; Engine DJ evaluated only if open/licensable. No implementation or agreement is asserted.

Link GPL integration is excluded from proprietary shipped builds without reviewed owner agreement; retain shared adapter behind off-by-default build option or defer. Own/open DVS only; proprietary Serato/Traktor signals require permission. Serato import only where documented/permitted; track database parsing must not be confused with DVS licensing. HID protocols/presets/SDKs per model, karaoke parsers/content, AI model code AND weights, stretch backend and every library/format need official-source licensing and notices checks at implementation. No new dependency selected, external licence research, purchase, legal conclusion or newly discovered deferral this session. Implementation writes/updates DEFERRED-FEATURES with feature/reason/unblock/owner decision and keeps interface whenever blocked; no silent loss.

## Manager decisions
Safest in-scope option: local-only library, reuse current service and writer, measured capability labels/fallback, versioned non-destructive cue/analysis data. Candidate Owns paths must narrow to exact symbols at activation; no broad refactor authorization. Planning-only tests are structural validation, not native/audio claims. No independent review gate triggered by drafting existing-roadmap tasks; risky implementation and stage QA carry review gates in each task. No follow-up queue file needed: entire draft scope completed, split recommendation belongs to activation planner, and Lane B is forbidden from modifying queues.
