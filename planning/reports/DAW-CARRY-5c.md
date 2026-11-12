# DAW-CARRY-5c — video pop-out allowlist, pop-out meters, invoke exception docs

Agent: claude-opus
Result: done

Commits: 9c8cdce8 (CP1-2), c11ec169 (CP3-4), CP5-6 in the final commit (docs, ratchet, report, queue file, STATE, log).

## Journey status
- Musician, multi-window: the Music mixer pop-out's strip and Master meters now move while the project plays (harness carry5c-popout-meters 9/9: pop-out strip peak -2.5 dBFS = fixture, master 0.75; ≤ 30 Hz; no input level; closing stops the relay).
- Video editor, multi-window (D3 pop-outs: Timeline, Properties and its sections, Library, Mixer, Jobs): **works**, now with a per-panel allowlist (harness carry5c-video-allowlist 14/14: each pop-out's in-scope edit still reaches the editor, a real Notes edit typed in the Properties › Notes pop-out lands and the Timeline pop-out's Undo takes it back; out-of-scope patches refused unrun).

## CP5 Docs
- docs/SECURITY.md: new section "Pop-out windows: what each may change and call" — main tags intents with `panelOfSender`; the per-panel allowlist (roots per panel, never `version/seed/requires/writerVersion/kinds`, ops only from Timeline); invokes `audio:transport` only plus the single `VIEW_PANEL_INVOKE['audio:playback:peaks'] = ['arrangement']` exception (fails closed, decoy-refused, encrypted protected peaks); the Music mixer meter relay (no input level, targeted, ≤ 30 Hz, stops on close/hide/lock/project change).
- docs/PHASE-D-INTEGRATION.md "Help, setup, windows": the same as an integration note, incl. "a component that writes a new top-level key must add it to `VIDEO_PANEL_ROOTS`".
- `npm run docs:map` regenerated; `npm run docs:map:check` → "docs/MAP.md is current."

## CP6 Full checks
- Full suite (`node --import ./test/ts-hooks.mjs --test … test/*.test.ts test/*.test.tsx test/ui/*.test.ts`, JUnit counted): **3057 tests, 3055 pass, 1 skipped (clipEmbed tokenizer, needs MM_CLIP_DIR), 1 fail** = pre-existing `test/ui/qaUi.test.ts` "controls: the scan counts raw controls outside ui/ … RenderMixDialog.tsx: 6 raw controls, allowed 4" (same failure as in DAW-CARRY-5b; RenderMixDialog not touched here).
- First full run also failed `architectureScaffolding` "repository UI layer allowlist is current": Mixer.tsx went from 2 to 1 direct `window.api` calls (the master meter now uses `onAudioMeters`) → ratchet shrink in `scripts/ui-layers-allowlist.json` (2 → 1); re-run 6/6 pass.
- `npm run typecheck` clean; `npm run build` OK.

## Follow-ups
- planning/queue/3454c1-UIREVIEW-DAW-CARRY-5c.md — independent UI review of the Music mixer pop-out with moving meters (visual change).

## Deviations (outside Owns)
- src/preload/index.ts: `ui.onIntent` callback type gains `panel` (type only; required by review blocker 1).
- src/renderer/src/store/trackMeters.ts: one-line meter source switch (`onAudioMeters`), editor path unchanged.
- scripts/ui-layers-allowlist.json: ratchet shrink (Mixer.tsx 2 → 1), required by the architecture test.
- docs/MAP.md: regenerated (CP5 acceptance).
- Not done / out of scope: the Transport pop-out's own meter strip (TransportBar `onMeters`) is not relayed — only the Music mixer asks (recorded as a manager decision in 3454c1).

## CP3 Pop-out meters: relay design
Today `audio:meters` (main/audioIpc.ts, ~10 Hz from the audio service: `outputPeak`, `inputPeak`, `tracks[]` sanitized by `shared/trackMeters.sanitizeTrackMeters`) is delivered to the editor only (pinned in windows.test). The Music mixer pop-out's strips and master meter subscribe to `window.api.audio.onMeters`, which never fires in a view, so they stay flat (InfoTip + help say so).

Design (no change to the `audio:meters` delivery, no new IPC channel, no new process):
1. **Ask ("wants" handshake, same as the video meters).** A view that shows music meters sends `uiCmd('musicMeters', { on: true })` while a meter is mounted, renewed at most once a second; it lapses `WANT_MS` (3 s) after the last ask, and `{ on: false }` is sent on unmount. `shared/uiSync` validates the args (boolean only). Main tags each `ui:intent` with `panelOfSender(e.sender.id)` (its own registry, as for `replica:intent`); the editor records the want **only if that panel is `musicMixer`** (the only panel with music meters), else ignores it.
2. **Source.** The editor subscribes to its own `window.api.audio.onMeters` only while at least one want is live, and unsubscribes when the last lapses. Subscribing to an event never starts the audio service (video-only projects get no report, nothing is sent).
3. **Frame.** `{ kind: 'musicMeters', outputPeak: number, tracks: TrackMeter[] }` — **no `inputPeak`** (the input/microphone level stays editor-only). Built with `sanitizeTrackMeters` and capped: ≤ 256 tracks (its own cap) and only the ids of tracks in the current `Project.music` section; levels clamped as today. Pure builder + validator in `shared/uiSync.ts` (`musicMeterFrame`, `parseMusicMeterFrame`), unit-tested.
4. **Rate.** At most one frame per 33 ms per view (≤ 30 Hz; the source is ~10 Hz so in practice 10 Hz); frames between are dropped, not queued.
5. **Delivery only to a view that asked.** Sent with the existing targeted `ui:snapshotTo` (main: editor sender only, target must be a live `workspace` window; never `ui:publish`, which reaches every pop-out incl. the Browser). The view validates the frame again (`parseMusicMeterFrame`) before use.
6. **Stops.** On the want lapsing (window closed: no renewals → ≤ 3 s), on `setViews(0)` (all pop-outs gone: wants cleared), on lock / project change (document boundary: wants cleared; the lock already closes pop-outs). A closed window's id fails main's `roleOf(to) === 'workspace'` check, so nothing is delivered after close.
7. **Protected / decoy.** Frames carry only per-track levels (numbers, track ids already in the replicated project) — no audio, no media names/paths; never written to disk or the shared cache; pop-outs exist only in the unlocked profile session (decoy sessions have their own editor and windows). Same exposure as the editor's own meters and the video `levels`/`channels` the clock already carries.
8. **View side.** `store/viewUi.ts` exposes `onMusicMeters(cb)`; the music meter components (Mixer master meter, `store/trackMeters` strip levels) use `window.api.audio.onMeters` in the editor and `onMusicMeters` in a view (one-line source switch in trackMeters.ts — outside Owns, recorded as deviation). Help "The mixer in its own window": remove "The level meters move only in the main window"; the InfoTip goes.

Tests planned: uiSync unit test (frame builder drops `inputPeak`, caps tracks / unknown ids / garbage, parse rejects malformed; want bookkeeping refuses non-musicMixer panels, lapses, rate ≤ 30 Hz); windows.test pin stays (`audio:meters` never reaches views); harness: playing a clip moves the pop-out meter, closing the pop-out stops the relay.

### Senior-engineer review (sonnet, one review) — **approve-with-changes**
Blockers: (1) `ui:intent` carried no panel yet → main must add `panel: panelOfSender(e.sender.id)`, preload type + editor `handle()` take it, null = refused, source pin; (2) `ui:snapshotTo` has no main-side throttle → keep the editor limiter per target view, drop not queue, test two views don't share timing. Answers: reuse `ui:snapshotTo` (a new channel adds surface for no gain; comment it); `musicMeters` must be in the `UiMessage` union and never merged into state or sent via the full-state snapshot; authorization sufficient once tagged; levels relay has no new concern, dropping `inputPeak` needed and enough, view re-caps at 256 tracks / 128-char ids. Stops to add: uiSync teardown, explicit clear on lock (not only lapse), per-store (not module-global) wants for decoy, view stops asking on `visibilitychange` hidden. Recs: test a Browser/non-mixer ask is refused and a non-asker gets no frame; cap the wants table; keep the editor's `window.api.audio.onMeters` path identical; record the Owns deviation.

**Decision: approved — implemented in CP4 with every blocker and stop condition** (lock is covered by the document boundary + `setViews(0)` when the lock closes the pop-outs, plus teardown; audio-service restarts need nothing extra: the editor's subscription is to the `audio:meters` event, which resumes with the service, and it is dropped as soon as no view asks).

## CP4 Meters in the Music mixer pop-out
- `src/shared/uiSync.ts`: `MusicMeterFrame`, `UiMessage` union gains `{ kind: 'musicMeters', frame }` (`applyUi` ignores it), `musicMeterFrame(raw, trackIds)` (drops `inputPeak`, `sanitizeTrackMeters` caps 256 tracks / 128-char ids, clamps output peak, keeps only the section's track ids), `parseMusicMeterMessage`, `MusicMeterWants` (per-instance table: only `musicMixer`, ≤ 16 views, 3 s lapse, per-view 33 ms limiter that drops), command `musicMeters` (`{ on: boolean }`).
- `src/main/replicaRelay.ts`: `ui:intent` is tagged with `panelOfSender(e.sender.id)`; comment on `ui:snapshotTo` carrying targeted frames. `src/preload/index.ts`: `ui.onIntent` type gains `panel` (type only).
- `src/renderer/src/store/uiSync.ts` (editor): accepts the ask only with main's `panel === 'musicMixer'`; subscribes to its own `window.api.audio.onMeters` only while an ask is live; sends each due view a frame with `api.snapshotTo(v, { kind: 'musicMeters', frame })`; clears on lapse, `setViews(0)`, document boundary (new/closed project, lock) and teardown. Read-only in-app hook `window.__mmMusicMeters` (asking / relaying / sent), same pattern as `__mmSel`.
- `src/renderer/src/store/viewUi.ts` (view): handles `musicMeters` messages (re-validated, never merged into state); `onMusicMeters` asks, renews every second while visible, withdraws on hidden and on the last unsubscribe; `onAudioMeters` = editor's `window.api.audio.onMeters` or, in a view, `onMusicMeters`. `components/music/Mixer.tsx` master meter and `store/trackMeters.ts` strips use `onAudioMeters`.
- Help: docs/help/music/view-modes.md "The mixer in its own window": the "meters move only in the main window" line is replaced by what the meters do and that the input level is never sent; image `docs/help/music/images/mixer-own-window.png` replaced with the real playing shot.

Tests:
```
node --import ./test/ts-hooks.mjs --test test/uiSync.test.ts test/windows.test.ts test/viewIntentPolicy.test.ts test/intents.test.ts test/detachedParity.test.ts
ℹ tests 39
ℹ pass 39
ℹ fail 0
```
New: "the music meter frame drops the input level, keeps only known tracks, caps and clamps", "only a musicMixer window may ask; asks lapse; each view is rate limited on its own (≤ 30 Hz)", "wiring: main tags ui:intent with its own panel; frames go only to the asker; audio:meters stays editor-only". windows.test pin "transport and engine state reach the editor and views, never … rec/meters" unchanged and passing. `npm run typecheck` clean, `npm run build` OK.

Harness `planning/hw.ps1 check planning/app/checks/carry5c-popout-meters.mjs` — **9/9 passed**:
```
PASS editor: no relay before any pop-out asks {"asking":0,"relaying":false,"sent":0}
PASS Music mixer pop-out opened
PASS editor: the mixer pop-out asked and the editor listens to its own meters {"asking":1,"relaying":true,"sent":26}
PASS pop-out strip meter is flat before playing {"strip":true,"peakL":"-Infinity","flat":true}
PASS playing moves the pop-out strip meter (peak near the fixture, -2.5 dBFS) {"peak":-2.5}
PASS playing moves the pop-out master meter {"master":0.75}
PASS pop-out receives frames at ≤ 30 Hz, never an input level, only the section's tracks {"n":18,"input":false,"maxTracks":4,"nTracks":4}
PASS a Timeline pop-out gets no music meter frames even if it asks {"tlFr":{"n":0,...},"h2":{"asking":1,...}}
PASS closing the mixer pop-out stops the relay (no asker, not listening, no more frames) {"h3":{"asking":0,"relaying":false,"sent":132},"h4":{"asking":0,"relaying":false,"sent":132}}
```
Earlier runs (check-script fixes only, no product change): 0/1 (old `music-add-audio` button gone → now Command Search "Add audio" as carry5-arrangement-popout), 8/9 (the check expected ≤ 1 track per frame; the new project has 4 audio tracks, all in the section — correct), 8/9 (-Infinity dB serialises to null over DevTools; flatness now decided in the page). Shots: planning/app/shots/carry5c-mixer-popout-meters-playing.png, carry5c-editor-after-popout-closed.png.

## CP1 Video pop-out patch inventory
How pop-outs edit: every panel calls the store's `edit()` (directly or through `store/*` helpers); in a view window `store/project.ts` routes it to `viewReplica.queueEdit` → `ViewClient.edit` → immer patches → `replica:intent`. Editor-only `applyProjectOps` helpers switch to plain `store.edit` in a view (`isViewWindow()`), so they also arrive as patches. **No renderer code sends `ops` intents from a view** (`ViewClient.ops` is used only by test/oplayerStore). `settle()`/`settlePicks()` run in the editor. Edits with `record:false` are dropped in a view.

Top-level `Project` roots written (path[0] of the patches):

| Panel | Roots | Where (examples) |
|---|---|---|
| timeline (`TimelineView editable`) | arrangement, media, audio, render, panels, layerMedia | clipEdits, scenes, texts, music (`arrangement.music`), `regenerate` (no reseed); clipEdits/titles/panelAdd/panelStructure (media); titles.renameTracks (audio); mixer.editMix, backgrounds, bgLayerEdit, panelStructure (render); mixer.editPanelSound, panelName, panelEdits, panelStructure, renderEdits.editPanel (panels); bgLayerEdit, backgrounds, layers, panelEdits (layerMedia) |
| properties (`montageSections`) | arrangement, media, audio, render, panels, layerMedia, **fonts**, **notes** | renderEdits.editRender/editPanel, EffectsPanel, LayersPanel, ClipInspector, keyframeEdits, scenes, texts, MediaItemFields, SoundAndTransitions; `texts.importFonts` (fonts, TextPanel); NotesPanel → notesEdits (notes) |
| library (`MediaLibrary`, `AudioPanel`) | media, audio, arrangement | renderEdits.editMedia/editAudio, titles; `mergeDuplicatesNow` (mediaMerge) rewrites clip `sourceId`s in arrangement |
| mixer (`MixerPanel windowed`) | render, panels, audio, arrangement | mixer.editMix (`render.audioMix`), editPanelSound, editTrack, editLayerSound (`arrangement.layers`), clipEdits.applyToRefs |
| jobs (`JobsPanel`) | none | every action is a `uiCmd` |
| preview | none (not view-ready) | — |

Never written from any video pop-out: `version`, `seed` (reroll is `uiCmd('reroll')`; only the editor's `regenerate(…, true)`), `requires` (save time), `writerVersion`, `kinds`, top-level `music` (only `musicEdits`, Music Studio panels).

## CP2 Per-panel allowlist
- `src/shared/viewIntentPolicy.ts`: `VIDEO_PANEL_ROOTS` (table above) and `VIDEO_PANEL_OPS = ['timeline']`. A video panel's edit is refused unless every patch's `path[0]` is in its roots; Undo/Redo allowed for the four editing panels; Jobs / Preview refused for everything (edit, undo, ops). Music panel and Browser/unknown rules unchanged.
- **Codex decision (op batches):** the inventory shows no pop-out sends `ops`, but the Timeline `ops` path is a tested D3 contract (test/oplayerStore "an ops intent from a view runs as source view", re-planned by the editor's op layer). Safest without breaking it: keep `ops` for Timeline only, refuse for every other panel.
- Tests: `test/viewIntentPolicy.test.ts` new cases for every root × panel (allowed/refused), mixed intents refused, ops only from Timeline, Jobs/Preview refuse undo; source pins that the rare-root writers (notes, fonts, layerMedia) exist and `ViewPanels` never imports `musicEdits`. `test/intents.test.ts`: the "failing patch" case now uses an allowed root (`arrangement.nope…`, still `failed`); an unknown root and a Jobs edit are `invalid`.

```
node --import ./test/ts-hooks.mjs --test test/viewIntentPolicy.test.ts test/intents.test.ts
ℹ tests 11
ℹ pass 11
ℹ fail 0
```
(Earlier run including test/oplayerStore.test.ts and test/detachedParity.test.ts: those passed; the only failure was the intents.test case fixed above.)
`npm run typecheck`: clean. `npm run build`: OK.

Harness `planning/hw.ps1 check planning/app/checks/carry5c-video-allowlist.mjs`: **14/14 passed** (timeline render patch accepted, seed/notes refused; Properties › Notes real typing reaches the editor, seed/music refused; Timeline pop-out Undo reverts the notes edit; library audio accepted / render refused; mixer render accepted / notes refused; jobs render + Undo refused; no pop-out left open). First run 13/14: the timeline render check read the session after a fixed 800 ms while the intent had answered `ok:true`; the check now polls (no product change). Shot: planning/app/shots/carry5c-properties-notes-popout.png.
