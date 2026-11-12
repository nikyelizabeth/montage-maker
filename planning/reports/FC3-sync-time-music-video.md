# FC3-sync-time-music-video

Agent: Cursor  
Result: done  
Release: 1.6.10 (Foundations Stage 1)  
Lane: A

## Journey status
Unchanged for export mix: Music Video song-in-export / beat-synced cuts remain **waiting on 3500c** (`MV-song-mix-export-and-beat-synced-cuts`). Time/anchor contracts for beat-anchored video are now in place for that task to consume.

## Summary
Wired TIME-ANCHORING rules onto existing `timebase.ts` (no time-system rewrite): four kinds (beat/frame/sample/absolute), property tests, contract guard, persisted video clip anchors, tempo moves beat-only, cross-studio immer atomic undo. Export A/V ≤ 1 frame deferred to **3500c** (explicit Depends).

## Commits
- `4306234f` 1.6.10 FC3: time-anchoring contracts for Music Video sync (Cursor)

## Checkpoints

### 1. Conversion matrix
Authoritative matrix in `docs/spec/TIME-ANCHORING.md` §3 and below. Cites `src/shared/music/timebase.ts`, montage seconds (`ClipInstance.start`), `combinedAxis` (UI-only, not persisted).

| From → to | Function | ε |
|---|---|---|
| ticks ↔ samples | `TempoMap.ticksToSamples` / `samplesToTicks` | step 0; ramp ≤1 sample |
| samples ↔ frames | `samplesToFrames` / `framesToSamples` | frame identity 0 |
| seconds ↔ samples | `secondsToSamples` | ≤ 0.5/sr s |
| music ↔ video | `musicSampleToVideoFrame` / `videoFrameToMusicSample` | SyncModel offset |
| anchor → sample/s | `resolveAnchorToSample` / `resolveAnchorToSeconds` | per kind |

### 2. Property tests + contract guard
```
✔ property: beat/frame/sample/absolute capture → resolve round-trips within ε
✔ property: ramp tempo samples↔ticks within sampleRamp ε; step within sampleStep
✔ no new time-conversion helpers outside src/shared/music/timebase.ts
```
Full targeted suite: **34/34 pass** (`timebase*.test.ts`, `fc3CrossStudioUndo`, anchoring, contract guard) then **10/10** including `combinedPlayheadLink.test.ts`. `npm run typecheck` exit 0.

Removed duplicate `secondsToSamples` from `combinedPlayheadLink.ts` (now uses timebase).

### 3. Beat-anchored video persistence + tempo
`ClipInstance.timeAnchor` + `anchorTick`/`anchorFrame`/`anchorSample`; default absolute when absent. Unit test: beat start moves on 120→90 bpm; absolute/frame/sample unchanged. Renderer helpers: `src/renderer/src/store/videoAnchors.ts`.

### 4. Cross-studio undo
`test/fc3CrossStudioUndo.test.ts`: one `store.edit` changes tempo + beat video; single undo restores both. PASS.

### 5. Export coordination
**Waiting:** `planning/queue/3500c-MV-song-mix-export-and-beat-synced-cuts.md` (Depends: 3500b FC3). No export mix wiring in this task (Must-not-touch mix engine; complements M1/3500c).

## Codex decisions
- Kept music `AnchorMode` (`musical`|`absolute`); mapped to beat/absolute via `anchorModeToKind`. Frame/sample are video-item kinds only.
- Default video anchor absolute (legacy); beat opt-in via `setVideoClipAnchor`.
- CP5 marked waiting on 3500c rather than partial — task text allows named Depends.

## Dirty entry tree
Entry `git status` was dirty (planning shots, queue deletes, unrelated reports). Those paths were **not** committed.

## Touched modules
`src/shared/music/timebase.ts`, `src/shared/music/videoAnchors.ts`, `src/shared/montage/model.ts`, `src/renderer/src/store/videoAnchors.ts`, `src/renderer/src/store/combinedPlayheadLink.ts`, `docs/spec/TIME-ANCHORING.md`, `docs/MAP.md`, tests listed above.
