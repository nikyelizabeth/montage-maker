# DAW-CARRY-5c — video pop-out allowlist, pop-out meters, invoke exception docs

Agent: claude-opus
Result: in progress

## Journey status
- Video editor, multi-window (D3 pop-outs: Timeline, Properties and its sections, Library, Mixer, Jobs): **works**, now with a per-panel allowlist (harness carry5c-video-allowlist 14/14: each pop-out's in-scope edit still reaches the editor, a real Notes edit typed in the Properties › Notes pop-out lands and the Timeline pop-out's Undo takes it back; out-of-scope patches refused unrun).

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
