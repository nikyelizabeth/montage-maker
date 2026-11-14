# Timeline sequence contract (1.8.1, TL-MT)

Status: **proposed contract** (task 4843, activated from draft 484002). No code is implemented by this document. It fixes the rules that the 1.8.1 implementation tasks (4844 frame model, 4845 frame consumers, 4847 sequence tabs, 4851 E2 residual, 4852 E4 rows, 4853 E6/E7 residual) must follow. Where a rule is a design choice rather than an owner decision it is marked **Decision (proposed)**; the manager or owner can change it before the dependent task starts.

Related: `docs/spec/2026-11-04-timing-model.md` (time authority), `docs/spec/concept-model.md` (project model), `docs/spec/2026-11-04-workspace-lifecycle.md`, `docs/spec/2026-11-02-timeline-storyboard-media-profiles-requirements.md`, `docs/spec/2026-11-03-ui-command-map.md`, traceability `docs/roadmap/TL-TRACEABILITY-1.8.1.md`.

## 1. Baseline (audit of 1.8.0 code, 2026-11-14)

What exists and is reused (do not duplicate):

| Concern | Existing symbol / file | Note |
|---|---|---|
| Montage timeline model | `src/shared/timeline.ts` (`Clip`, `Lane`, `Timeline`, `buildTimeline`) | One timeline per project. Clip times are float seconds; no sequence id. |
| Scene cards | `src/shared/montage/scenes.ts` (`insertScene`, `duplicateScene`, `moveScene`, `setScenePanels`) | Flat list of scenes. Not nesting. |
| Scene graph (render) | `src/main/sceneGraph.ts` (`sceneGraph`, `sceneGraphRaw`) | Render-time FFmpeg graph per scene. |
| Scene capture | `src/shared/sceneCapture.ts` (`sceneMidTime`, `sceneCaptureKey`, `sceneCaptureProtected`) | Storyboard scene thumbnails. Not timeline playhead extraction (CC-8). |
| Time authority | `src/shared/music/timebase.ts` (`TempoMap`, `Fps`, `samplesToFrames`, `framesToSamples`, `framesToTimecode`, `SyncModel`, `validateSync`, `musicSampleToVideoFrame`, `videoFrameToMusicSample`, `captureAnchor`, `resolveAnchorToSample`, `relocateAnchorAfter*`) | ARCH-1 exists. Anchors and sync model exist. Video timeline clip times do not yet use it. |
| Timeline view state | `src/shared/timelineView.ts` (`TimelineViewState`, `parseTimelineView`) | Row/label state, not sequences. |
| Undo | `src/shared/history.ts` (`HistorySnapshot`, `HistoryLocation`) and `src/renderer/src/store/historyPanel.ts` | E7 history panel exists. |
| Command registry | `src/shared/commands.ts` (`def(...)`) | Music track mute/solo exist as `music.muteTrack` / `music.soloTrack`. Video lanes have no lock/mute/hide. |
| Shortcuts | `src/shared/keymap.ts`, `src/renderer/src/store/keymap.ts`, `ShortcutsDialog.tsx` | Keymap exists. Preset import/export not found by symbol search. |
| Frame capture (player) | `player.captureFrame` in `commands.ts` | Player only. No timeline playhead extraction or crop. |

Not found in 1.8.0 code (verified by symbol and file search, not by running the app): sequence / timeline ids, nested or compound clips, video lane lock/mute/solo/hide, J/L (split-edit) cut model, timeline playhead frame extraction and crop (CC-8), integer-frame clip times on the video timeline.

## 2. Entities and stable ids

- **Project** holds an ordered list `sequences: Sequence[]` (new field, see §9 for format rules).
- **Sequence**: `{ id, kind: 'video' | 'music' | 'combined', name, fps (rational Fps from timebase), sampleRate, tempoMap ref, scenes, lanes/tracks, anchors }`. `kind` `combined` is the Music Video studio's sequence (internal id "combined", owner decision 2026-11-08).
- **Stable id**: an opaque random id generated once at creation (same scheme as `newCardId` in `montage/scenes.ts`). Never derived from index, name, position or time. It survives rename, reorder, save/load, copy/paste and duplicate (duplicate gets a new id; references inside the copy are re-pointed to the new ids).
- Ids of scenes, lanes and clips are also stable and are the only way references (nesting, anchors, automation, undo entries) point at content. Index-based references are not allowed in new code.
- **Decision (proposed)**: a project with no `sequences` field is read as one implicit sequence (`kind` from the project's current studio, id `seq-main`). It is written back with an explicit `sequences` list only when the user creates a second sequence. This keeps existing files byte-stable until the user opts in (see §9).

## 3. Active and export sequence

- **Active sequence**: the sequence shown in the timeline tab bar and driven by the transport. Switching the active sequence is a view change: it is not an undo step, it does not change content, and it keeps the playhead time (mapped through anchors, §7).
- **Export sequence**: an explicit pointer `exportSequenceId` in the project. Default = the first sequence. Export and render always read exactly one explicit sequence; they never read "whatever is active". The export dialog shows the sequence name it will render.
- **Preview/export parity**: preview of the export sequence and the export output must come from the same sequence snapshot (same parity rule as today's preview–export pipeline).
- Switching the active sequence never interrupts recording and never disrupts an export that is already running (the export keeps its snapshot).

## 4. Scene and panel coexistence

- Scenes (montage cards) and panels stay the existing model. A scene belongs to exactly one sequence. A panel belongs to a scene and inherits the sequence.
- Creating, switching, duplicating or removing a sequence never drops, renames or reorders scenes, panels, tracks, MIDI, plugins, automation, effects or settings of any other sequence. Removing a sequence is a destructive action: it asks for confirmation, is undoable as one operation, and is blocked if another sequence references it (§5).
- The Inspector, command registry and shared components stay the same; sequence tabs are one new shared control, not a per-studio widget.

## 5. Acyclic nesting (compound clips)

- A video clip may reference a sequence: `Clip.ref = { sequenceId, in, out }` with `in`/`out` in the referenced sequence's frames. A nested clip never embeds a copy of the sequence; it always points to the live sequence.
- The reference graph (sequence → sequence) must be a directed acyclic graph. Inserting, moving or retyping a reference runs a reachability check; a self-reference or any cycle is rejected with an honest message and the edit does not happen.
- **Decision (proposed)**: maximum nesting depth 8. Deeper references are rejected at insert time.
- A missing or unreadable referenced sequence (for example after an import) is shown as an offline clip with its id; it is never silently dropped, and rendering fails closed with a message naming the sequence.
- A nested sequence keeps its own fps and sample rate. The parent converts times through the frame model (§6), never by float multiplication of seconds.

## 6. Timing boundaries

- All video-timeline times on the new path are integer frames at the sequence's rational fps (`Fps` in `timebase.ts`); the seconds fields on `Clip` are derived for display only.
- Music times are samples at the sequence sample rate, with beats/ticks through `TempoMap`.
- Conversions between sequences use only the exact helpers (`framesToSamples`, `samplesToFrames`, `framesToSeconds`, `secondsToFrames`). Rounding happens once at a documented boundary (the `frameSpanSamples` rule), never accumulated per clip.
- Nested time mapping: parent frame → child frame = `in + (parentFrame - clipStart) * speed`, where `speed` is a rational. Speed/reverse/freeze rules stay in `montage/speed.ts`.
- Anchoring (musical vs absolute) from `TimeAnchorValue` is preserved through save, playback, undo and export. A clip anchored musically moves with tempo changes via `relocateAnchorAfterTempoChange`.

## 7. Independent video and music timelines, synchronized transport

- A video sequence and a music sequence have independent lengths, lanes, tracks and edit operations.
- They share **one transport** (one playhead, one authority). The master clock is the audio sample position (timing model: audio is master, renderers never provide clocks for audio).
- The mapping between a video sequence and a music sequence is the existing `SyncModel` (`validateSync`, `musicSampleToVideoFrame`, `videoFrameToMusicSample`). Changing the active sequence re-derives the playhead through this mapping; it does not reset to zero.
- Video-only projects never start the audio service (existing rule). Opening a video sequence alone does not start audio.
- The real-time audio thread never waits on project transactions, the timeline model, IPC or disk. Transport reads are lock-free snapshots.

## 8. Operations, undo and cross-sequence edits

- Every sequence mutation goes through the existing operation/undo layer. A new sequence operation kind is added there; no second undo stack.
- An edit that touches two sequences (for example inserting a nested clip and updating its source) is one atomic transaction: both change or neither.
- Undo/redo names come from the command registry (for example "Insert sequence clip"). Command names and shortcuts are shared across studios.

## 9. Persistence, migration and protection

- The `sequences` list and `exportSequenceId` extend the existing PQ-2 versioned format only. Old files load unchanged; unknown fields are retained on save; a newer-format file is refused or opened read-only with an explanation.
- A pre-migration encrypted backup is kept at least 30 days before any change to stored project data. Writes are atomic (write, verify, swap); restore creates a copy and never overwrites the only copy.
- **Gate:** any conversion of existing stored projects (writing the explicit `sequences` list into old files) needs a recorded G-DATA and G-MIGRATE approval. Without it the implicit-sequence rule in §2 is the only behaviour, and existing stores are not converted. Approval is not inferred.
- Protected projects: sequence names, ids, nested references and cached frames live inside the encrypted project. Protected derived frames (CC-8 extraction) follow the protected-media rules: no plaintext on disk, no shared cache.
- Locked, hidden and decoy profiles: their sequences are invisible in every list, count, recent item, tooltip and detached window (owner rule 2026-11-10: hidden profiles are never shown anywhere).

## 10. Acceptance tests (to be written by the implementing tasks)

Each row needs at least one test file and one in-app check where the UI changes. Existing anchors listed in `docs/roadmap/TL-TRACEABILITY-1.8.1.md`.

1. Stable ids: create / rename / reorder / save / reload keeps ids; duplicate gets new ids; no index-based references (static test on new code paths).
2. Old file unchanged: a v-current project without `sequences` loads as one implicit sequence and saves byte-identical until a second sequence is created.
3. Unknown fields retained; newer format refused or read-only.
4. Active switch keeps content and playhead (mapped); no undo entry; export snapshot unaffected.
5. Export sequence explicit; preview and export read the same snapshot (parity test).
6. Acyclic: self-reference, two-step cycle and depth 9 rejected; valid DAG accepted.
7. Offline reference: missing sequence shows offline clip and render fails closed with the sequence named.
8. Exact time: nested frame mapping round-trips at 23.976, 29.97 drop-frame and 25 fps with no drift over 10 000 frames.
9. Independent lengths; one transport; music ↔ video mapping via `SyncModel`.
10. Cross-sequence edit is atomic (one undo restores both).
11. Protected/hidden/decoy: no sequence name or id visible or written to plaintext; late jobs do not show.
12. Video-only project never starts the audio service (existing guard test stays green).

## 11. Out of scope for 1.8.1 (not authorized here)

- A second engine, a second store or a second undo stack.
- Converting existing project files without G-DATA/G-MIGRATE approval.
- Multiple synced media-source angles beyond the fixed multicam slice in TL-MT; no fixed angle count and no real-time 32K promise.
- Any cloud or network service.
