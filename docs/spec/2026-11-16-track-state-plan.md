# Track state operation model (TL-track-state / E4)

Status: **bounded patch plan** (lane B, 2026-11-16). Implements the operation layer for per panel row and music row: lock, mute, solo, hide, named colour. UI chrome beyond existing chips stays with `TL-track-ui` (Owns: renderer). This file records the audit and the exact patch plan; do not redo verified CE-sync-lock work.

Related: `docs/roadmap/TL-TRACEABILITY-1.8.1.md` (E4), `docs/spec/2026-11-14-timeline-sequence-contract.md` §1 (stale on lock — CE-sync-lock landed after that audit), original E4 text in `planning/CODEX-TASK-B.md`.

## 1. Audit — symbols that already exist (reuse; do not duplicate)

| Concern | Symbol / file | Status |
|---|---|---|
| Panel + music lane lock / sync lock | `src/shared/montage/laneLock.ts` (`setLaneLocked`, `lockRefusalForPanel`, `lockRefusalForMusic`, `lockRefusalForRefs`, `LANE_LOCK_FEATURE`); `ScenePanel.locked` / `syncLock`; `Arrangement.musicLocked` / `musicSyncLock` | **found** (CE-sync-lock + FIX-CE-sync-lock-review UI) |
| Lock ops (undo) | `lane.lock`, `lane.syncLock` in `src/shared/oplayer/defs.ts` | **found** |
| Clip edit lock refuse | `clipsCheck` → `lockRefusalForRefs`; `clip.add` / point-edit / trim / ripple | **found** for source refs |
| Panel mute / solo (audio) | `PanelConfig.mute` / `solo` in `src/shared/types.ts`; `montage/audio.ts` skips muted / non-solo when any solo | **partial** — audio only; mute does **not** hide picture |
| Music mute / solo | `AudioMix.musicMute` / `musicSolo`; same audio path | **found** (silence); no picture |
| Clip disable (picture+sound) | `ClipInstance.disabled`, `clip.disable` op, `clipShowsPicture` / `clipAudible` | **found** (per-clip, not per-row) |
| Scene panel opacity hide | `ScenePanel.opacity`, `panelOpacity.ts` (`isHidden`, `shownLanes`) — Preview + export | **found** (per-scene opacity, not row hide flag) |
| View-only row hide | `timelineView.hiddenRows` (`src/shared/timelineView.ts`) | **found** — prefs only; must stay distinct from persisted output hide |
| Panel display name | `PanelConfig.name`, `panel.rename` op, `panelName.ts` | **found** |
| Named row colour | — | **not found** on panel/music row |
| Persisted row hide (output) | — | **not found** (only opacity-0 and view `hiddenRows`) |
| Picture solo (only soloed panels drawn) | — | **not found** (audio solo only) |
| Destination lock on `clip.move` | move check uses `clipsCheck` on **sources** only | **gap** |
| Panel look ops on locked lane | `panel.setEdges` / `setBackground` / `copy*` / `restack` — no `lockRefusalForPanel` | **gap** |
| Music clip edits when `musicLocked` | `renderer/store/music.ts` → `montage/audio.ts` helpers; no lock gate | **gap** (UI outside Owns; harden pure helpers + document UI follow-up) |
| Music DAW track mute/solo | `music.muteTrack` / `music.soloTrack` | **out of scope** (Music Studio tracks; keep as-is per TL-TRACEABILITY) |

### Tests already covering lock (regression)

- `test/laneLock.test.ts` — lock refuse, sync peers, requires stamp, old fixture normalize
- `test/pointEdit.test.ts`, `test/trim.test.ts` — locked lane refuse
- `test/timelineViewPointerDownHelpers.test.ts` — mute/solo/lock button patches
- `test/mix.test.ts` — musicMute silence

### Owns for this task (narrowed)

| Path | Role |
|---|---|
| `src/shared/montage/model.ts` | Additive `hidden?` / `color?` on `ScenePanel`; `musicHidden?` / `musicColor?` on `Arrangement` |
| `src/shared/montage/laneLock.ts` (extend) or new `trackState.ts` | Hide/colour setters, output visibility helpers, music-edit refusal |
| `src/shared/montage/panelOpacity.ts` / `generate.ts` / `audio.ts` | Mute+hide+picture-solo → same Preview/export lane visibility |
| `src/shared/montage/migrate.ts` | `requires` stamp when hide/colour used |
| `src/shared/oplayer/defs.ts` | Ops `lane.hide`, `lane.color`; lock checks on panel look + move dest; music helpers if exposed |
| `src/main/graphs.ts` | Honour lane opacity/hide already via `shownLanes` (no second path); only touch if stack helpers need mute/solo flags |
| `src/main/mixGraph.ts` | No change expected (master EQ/gains only) unless mute path needs a shared helper |
| `test/trackState.test.ts` (+ extend `laneLock.test.ts`) | Fixture assertions below |
| `docs/` | This plan, TL-TRACEABILITY E4 row, help when user-visible ops land |

**Not in Owns (follow-up `TL-track-ui` / 4812):** `TimelineView.tsx` colour picker / hide chip wiring; `store/music.ts` calling music-lock refusal; `types.ts` PanelConfig (mute/solo/name already there — do not move).

## 2. Semantics (acceptance)

1. **Lock** — locked panel or music lane refuses every content edit path that mutates its clips/look through the op layer (including assistant / multi-select refs). Unlock is allowed. Sync lock unchanged.
2. **Mute** — content kept; **silent** in Preview and export; for video panels also **not drawn** (same as opacity 0 / left out of `shownLanes`). Music mute stays silence-only.
3. **Solo** — audio: existing any-solo rule. Picture: when any panel has `solo`, only soloed panels are drawn in Preview/export (mirrors audio). Music solo unchanged.
4. **Hide** — persisted output flag (`ScenePanel.hidden` / `Arrangement.musicHidden`): panel picture omitted from Preview/export like mute-hide; music hide = treated as muted for export/preview audio (content kept). Distinct from `timelineView.hiddenRows` (view prefs; never affects export).
5. **Named colour** — `ScenePanel.color` / `Arrangement.musicColor` as `#rrggbb` (omit when unset). Display name remains `PanelConfig.name`. Colour is display metadata for the row; does not change pixels of the picture. Survives regenerate like lock flags.

Defaults: absent = unlocked / unmuted / unsoloed / shown / no colour. Old projects open unchanged. Stamp `requires: track-state` when hide or colour is present (lock keeps `core-edit-lane-lock`).

## 3. Bounded implementation steps (CP2)

1. Add model fields + `TRACK_STATE_FEATURE` + migrate/generate preservation (mirror lock preservation in `generate.ts`).
2. `trackState.ts` (or laneLock extensions): `setLaneHidden`, `setLaneColor`, `panelPictureShown(panel, cfg, anyPictureSolo)`, `musicEditRefusal`.
3. Wire picture visibility into lane build (`generate.ts` / `laneOpacity`) so mute OR hidden OR (anySolo && !solo) ⇒ effective opacity 0 for composition; audio path already skips mute/non-solo.
4. oplayer: `lane.hide`, `lane.color`; extend `clip.move` dest lock; panel look ops + keyframe targets on locked panels; refuse music clip mutations when helpers are called with locked arrangement (export a single check used by future UI).
5. Tests in §4 green; typecheck; docs help stub if ops are user-reachable via existing commands; map regen if inventory changes.

## 4. Fixture assertions (CP2 must make these pass)

File: `test/trackState.test.ts` (plus existing laneLock cases).

| # | Assertion |
|---|---|
| A1 | Old fixture without hide/colour/lock normalizes with those fields absent; deriveRequires has no `track-state` |
| A2 | `setLaneHidden` / `setLaneColor` omit defaults; deriveRequires includes `track-state` when set |
| A3 | Locked panel: `clip.add`, `clip.move` (source **and** destination), `clip.set`, `panel.setEdges`, `panel.setBackground` refuse with lane name |
| A4 | `musicLocked`: `musicEditRefusal` non-null; unlocked → null |
| A5 | Panel `mute: true`: audio planner skips panel; lane effective hidden for picture (`isHidden` / shownLanes) |
| A6 | One panel `solo: true`: other panels silent **and** not in shown lanes; soloed panel remains |
| A7 | `ScenePanel.hidden: true` omits picture; `timelineView.hiddenRows` alone does **not** change shownLanes |
| A8 | Save/reopen round-trip keeps hide + colour; unlock/unmute restores picture+sound |

## 5. Deferred / out of Owns

- Renderer chips for hide/colour and music-store lock gate → `queue/4812-TL-track-ui.md` (Depends: TL-track-state).
- Music Studio DAW track mute/solo — already shipped; not video row state.
- Replacing `PanelConfig.mute` with a ScenePanel field — rejected (would break Mixer parity); mute stays on PanelConfig, hide/colour on arrangement lane fields.
