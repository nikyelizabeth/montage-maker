# Core editing model (1.6.18 part 1)

Status: **design** (CE-audit-design). No code in this task. Builders implement only after this design is reviewed.

Related: `planning/replan/proposed-tasks/1.6.23/COMMON.md`, `planning/legal/PATENT-CHECKLIST.md` (magnetic = ripple + sync lock + link groups only; no trackless spine / anchor lanes / hover skimming / audition stacks), `docs/spec/2026-11-02-operation-layer-design.md`, `docs/spec/2026-11-04-timing-model.md`, R13 additive schema rules.

## 1. Baseline model (reuse, never replace)

The timeline is the montage model:

`Arrangement` → `Scene[]` → `ScenePanel[]` (lanes) → `ClipInstance[]`

plus `arrangement.music?: MusicClip[]`, `layers`, `texts`, `markers`.

| NLE word (UI) | Persisted / code entity | Notes |
|---|---|---|
| Program timeline | `Arrangement` | One per project today |
| Track / lane | `ScenePanel` | Panel index = lane; mirrors keep `mirrorOf` |
| Music track | `arrangement.music` | Treated as lane id `music` for lock/sync |
| Clip | `ClipInstance` | Source via `sourceId` → `MediaItem` |
| Source monitor marks | `MediaItem.marks` (new, optional) | Session + save |
| Subclip | `MediaItem.subclips[]` (new) | Non-destructive range of a library item |
| Linked panels | existing `ScenePanel.link` | Keep; not replaced by sync lock |

Patent-safe magnetic behaviour = existing **ripple** + new **sync lock** + existing **link groups**. No second timeline model.

## 2. What "track" means for lock / sync-lock

**Decision:** a lockable **lane** is either:

1. a `ScenePanel` addressed by `{ sceneId, panelId }`, or  
2. the music lane addressed by `{ lane: 'music' }`.

- **Lane lock** (`locked?: boolean` on `ScenePanel`; music: `arrangement.musicLocked?: boolean`): refuses inserts, trims, moves, deletes, 3/4-point landing, slip/slide/roll that would mutate that lane. Message names the lane (`panelLabel` / "Music").
- **Sync lock** (`syncLock?: boolean` on `ScenePanel`; music: `arrangement.musicSyncLock?: boolean`): default **off** for old projects. When ON, ops that **move later clip starts** (insert, ripple delete, ripple trim) shift **every sync-locked peer** by the same Δ on the float fps grid (`Math.round(t * fps) / fps`). Peer set for a scene = that scene’s source panels (`mirrorOf === null`) with `syncLock`, plus the music lane when `musicSyncLock` (music shift applies only over that scene’s montage interval). Mirrors are not separate peers — headers edit the source lane. Overwrite, replace, roll, slide, and slip stay **local** (no cross-lane sync shift).
- **Gap fillers (required for sync lock):** do **not** use `fillPanel` (it only appends a library item) or abutting `MusicClip` pieces.
  - Video: insert a `ClipInstance` with `sourceId: null` (black) at the edit, then move later clips with `settleEdits`.
  - Music: an additive **silence spacer** that `musicTimeline` can place without changing a real piece’s `in`/`duration` (implementing task adds the spacer carrier; must not invent magnetic anchors/stems).
- One scene-duration change (`rippleRemove` / `stretchScene`) moves later scenes, texts, and overlays **once** (existing settle path).
- Panel `link` groups remain: linked panels share looks (effects/opacity); sync lock is **time shift** across lanes. `link` does **not** move the other panel’s clips. Both may apply; lock refuses first.

UI: lock + sync icons on lane headers in `TimelineView` (implementation: CE-sync-lock).

Every arrangement mutation that changes content goes through `settleEdits` (sets `edited`) so a later recipe change cannot regenerate the timeline. Preserve `locked` / `syncLock` and the music lock flags across regeneration the same way `link` and `markers` are kept (`generate.ts` panel whitelist).

## 3. New optional persisted fields

All additive. Absent = legacy behaviour. Unknown fields preserved on save. Stamp `requires` feature ids when used (see §7).

### 3.1 `ClipInstance`

| Field | Type | Meaning | Default |
|---|---|---|---|
| `disabled?` | `boolean` | Clip stays on timeline (duration kept, no ripple) but is **not** shown, **not** heard, **not** exported | absent/false |
| `jIn?` | `number` (seconds ≥ 0) | J-cut audio lead (timeline seconds) | absent/0 |
| `lOut?` | `number` (seconds ≥ 0) | L-cut audio trail (timeline seconds) | absent/0 |

**`disabled`:** keep `sourceId`; copy through `clipExtras` onto `timeline.Clip`. Picture = existing null-item black composite; audio = `!clipAudible`. Disabled clips stay in `laneJoins` so transition overlap matches preview and export.

**`jIn` / `lOut` (one shared formula for preview `audioEvents` and export):** both fields are **timeline seconds** on the same float fps grid as `edit.ts` (`Math.round(t * fps) / fps`). Timeline audio window = `[start - jIn, start + duration + lOut]`. Source `in` for audio moves by `jIn * speed` (and trailing by `lOut * speed`), clamped to source handles — matching existing `inPoint + offset * rate` in `audio.ts`. Picture `start`/`duration` stay put. On `reverse`, `freeze`, or `muteAudio`, store `jIn`/`lOut` but **ignore them for sound** (those modes are already silent / non-pitched). Overlapping lane audio **sums**; do not drop the extension via the shared-file `subtract` path. J/L audio may overlap a disabled neighbour’s window — mix is a sum, not a cut. Linked A/V stays one clip; this release does not add unlink. `fpsRational` remains the music clock until the timing-model migration; snap new edits on the live float `fps` grid.

### 3.2 `MediaItem` (library / project media)

| Field | Type | Meaning |
|---|---|---|
| `marks?` | `{ in?: number; out?: number }` | Source monitor In/Out in **source seconds**; clamped to `[0, naturalDuration]`; stills ignore or treat as full frame |
| `subclips?` | `Subclip[]` | Named non-destructive ranges |

```ts
interface Subclip {
  id: string
  name: string
  in: number   // source seconds
  out: number  // source seconds, > in
}
```

Subclips reference the same file/asset; protected media stays inside the encrypted project (no plaintext sidecar).

### 3.3 `ScenePanel` / music lane

| Field | Carrier | Meaning |
|---|---|---|
| `locked?` | `ScenePanel` | Lane lock |
| `syncLock?` | `ScenePanel` | Sync lock |
| `musicLocked?` | `Arrangement` | Music lane lock |
| `musicSyncLock?` | `Arrangement` | Music lane sync lock |

## 4. Operations (name, payload, undo)

Every mutation is one oplayer op = **one undo step**. Names are stable for Ctrl K / automation.

### 4.1 Source marks & monitors (CE-monitors)

| Op | Payload | Undo |
|---|---|---|
| `source.marks.set` | `{ mediaId, in?: number\|null, out?: number\|null }` | previous marks |
| `source.marks.clear` | `{ mediaId }` | previous marks |

UI state (which monitor has focus) is **not** an op. Program monitor reuses `PreviewPlayer`; Source monitor is a new panel that plays a library item with its own transport (no second decode engine — reuse preview path).

### 4.2 Three / four-point edits (CE-3pt-core)

Inference: any three of {source in, source out, timeline in, timeline out}; four-point uses all four.

| Op | Payload | Behaviour |
|---|---|---|
| `edit.insert` | `{ sceneId, panelId, at, mediaId, srcIn, srcOut }` | Ripple later clips on that lane (+ sync-locked lanes) |
| `edit.overwrite` | same | Overwrite existing; no ripple of later material beyond overwritten span |
| `edit.replace` | `{ clipRef, mediaId, srcIn, srcOut }` | Keep timeline duration and `speed`; if marked source span length (after speed) does not match the clip, **refuse** with a reason. Retiming is only `edit.fitToFill`. |
| `edit.fitToFill` | `{ sceneId, panelId, timelineIn, timelineOut, mediaId, srcIn, srcOut }` | Retime via `setClipSpeed` / `speed.ts`; refuse outside 0.25..4 with a clear message |

Honour lane lock + sync lock. Frame-exact at rational fps.

### 4.3 Lane lock / sync lock (CE-sync-lock)

| Op | Payload |
|---|---|
| `lane.lock` | `{ sceneId, panelId } \| { lane: 'music' }, locked: boolean` |
| `lane.syncLock` | same shape, `syncLock: boolean` |

### 4.4 Trim modes (CE-trim-core)

| Op | Payload | Notes |
|---|---|---|
| `trim.ripple` | `{ clipRef, edge: 'start'\|'end', deltaFrames }` | Moves later clips |
| `trim.roll` | `{ leftRef, rightRef, deltaFrames }` | Moves shared edit; total duration unchanged |
| `trim.slide` | `{ clipRef, deltaFrames }` | Moves clip in time; neighbours absorb |
| (slip) | reuse `clip` path / `slipClip` | Already exists |

Return applied Δ + limiting reason (handles, lock, scene edge). Esc restores gesture snapshot (UI).

### 4.5 Match frame (CE-match-frame)

Pure helpers (not necessarily ops): `sourceTimeAtProgram(clip, t)` / `programTimesForSource(mediaId, srcT)`. Commands `edit.matchFrame` / `edit.reverseMatchFrame` move UI selection + playheads; if they only change view, no undo; if they set marks, use `source.marks.set`.

### 4.6 Subclips (CE-subclips-ranges)

| Op | Payload |
|---|---|
| `subclip.create` | `{ mediaId, name, in, out }` |
| `subclip.rename` | `{ mediaId, id, name }` |
| `subclip.remove` | `{ mediaId, id }` |

Dragging a subclip to the timeline creates a `ClipInstance` with `in`/`duration` from the subclip (existing insert path).

Range markers: build from program I/O via existing `marker.add` with `end`. YouTube chapter text export is a pure formatter beside `chapterMetadata`.

### 4.7 J/L split edits (CE-jl-cuts)

| Op | Payload |
|---|---|
| `jl.set` | `{ clipRef, jIn?: number, lOut?: number }` |
| `jl.clear` | `{ clipRef }` |

### 4.8 Disable clip (CE-disable-clip)

| Op | Payload |
|---|---|
| `clip.disable` | `{ refs: ClipRef[], disabled: boolean }` |

Shortcut V (implementation task). Visual: dimmed + hatched (not colour alone).

### 4.9 Edit index (CE-edit-index)

Read-only derived list from `Arrangement` (no new persisted index). Panel + CSV export via shared markers CSV style. Selection sync commands may be view-only.

## 5. Preview and export treatment

| Feature | Preview | Export | Parity rule |
|---|---|---|---|
| `disabled` | Black via null-item path; `!clipAudible`; still in `laneJoins` | Same projection | Frame/sample compare fixture |
| `jIn` / `lOut` | Shared timeline-window formula (§3.1) in `audioEvents` | Same formula in export mix | Null/compare audio (+ picture unchanged) |
| Subclip / marks | Only affect what is edited in; no extra render path | N/A until placed as clips | Clip `in`/`duration` already shared |
| Lane lock / sync | N/A (edit-time) | N/A | — |
| Trim / 3–4 point | Arrangement change | Same arrangement snapshot | Existing preview/export agreement |
| Edit index | View only | CSV optional | — |

Video-only projects still never start the audio service. Protected media: marks/subclips/disabled/jl metadata stay inside the encrypted project; source-monitor decode stays on the sealed preview path (no new `stagingTemp` in strict mode).

## 6. Migration / backup

- **Additive only** (R13): old projects open unchanged; fields absent.
- `normalizeProject` keeps unknown keys; drops only malformed new fields with safe defaults.
- **Omit defaults on save** (`disabled` only when `true`; `jIn`/`lOut` only when `> 0`; lock flags only when `true`; empty `marks`/`subclips` omitted) so a golden project with none of these stays byte-stable.
- Stamp `requires` only for **effective** use (add ids to `KNOWN_FEATURES` in implementing tasks):
  - `core-edit-disable` when any clip has `disabled === true`
  - `core-edit-jl` when any clip has `jIn > 0` or `lOut > 0`
  - `core-edit-source-marks` when any `MediaItem` has a marks endpoint set
  - `core-edit-subclips` when any `MediaItem.subclips?.length > 0`
  - `core-edit-lane-lock` when any panel `locked`/`syncLock` or `musicLocked`/`musicSyncLock` is `true`
- `deriveRequires` must scan the **main arrangement**, every `sequences[].arrangement` (when sequences exist), and **`media`** (marks/subclips live on `MediaItem`, not only arrangement). Absent/default must not stamp.
- Older builds that do not list those features open **read-only for overwrite** (existing `requires` behaviour) so they cannot save over and strip fields.
- Pre-migration encrypted backup ≥ 30 days before any **converting** migration (none required for additive fields; only if a later task rewrites stored shape). Atomic write / verify / swap unchanged.
- Test: golden v-current project without new fields round-trips byte-stable on normalize+save until a new field is set.
- `pasteAttributes` / alternates: new fields stay on the active clip and are **not** copied until a dedicated task says so. Subclip `in`/`out` clamp on relink; dangling ranges refuse the drop.

## 7. Feature → acceptance tests (builders)

| Task id | Acceptance tests (minimum) |
|---|---|
| CE-monitors | `test/sourceMarks.test.ts`: set/clear/clamp marks; old project open; harness: dual monitor focus + JKL ownership |
| CE-3pt-core | `test/pointEdit.test.ts`: insert/overwrite/replace/fitToFill; undo; linked panels; sync lock; refuse speed out of range |
| CE-3pt-ui | harness + help; commands registered |
| CE-sync-lock | `test/laneLock.test.ts`: lock refusal; sync ripple with/without; music lane; undo; old open |
| CE-trim-core | `test/trim.test.ts`: ripple/roll/slide/slip; handles; scene edge; lock/sync; one undo |
| CE-trim-ui | harness trim modes + themes |
| CE-match-frame | `test/matchFrame.test.ts`: speed 0.25/4, reverse, freeze, hold; multi-use; none |
| CE-subclips-ranges | `test/subclip.test.ts` + markers; save/reopen; missing/relink/protected; YouTube chapter text rules |
| CE-jl-cuts | `test/jl.test.ts`; preview vs export audio compare |
| CE-disable-clip | `test/disableClip.test.ts`; preview vs export frame compare (filler) |
| CE-edit-index | `test/editIndex.test.ts`; ≤2 000 clips within UX-9 budget (quote timing); a11y list nav |

## 8. Out of scope for 1.6.18 part 1 (audited only)

Burn-in (timeline), generators (bars/slate), credits tool, waveform vertical zoom, per-lane meters, high-fps conform, clip normalize/gate — see report audit table; schedule in later part / 1.6.19+ proposed tasks. Reuse picture-output burn-in and text `scroll: 'up'` where relevant later.

## 9. UI / familiarity (non-patent)

Source + Program monitors, I/O, 3/4-point, JKL, ripple/roll/slip/slide, match frame, disable, edit index: match leading NLE **conventions** with Mirage styling. No third-party product names in UI/help. Hover skimming remains forbidden (`hoverScrub` click-drag only).
