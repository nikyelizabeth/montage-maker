# AUDIT: Video, Music and Music Video studio infrastructure (roadmap step A4)

Task: ARCH-AUDIT-studio-infrastructure (1.6.9, lane A). Agent: claude-opus. Date: 2026-11-09. Base commit: e82e56af.
Read-only: no source, baseline, native or project-format change. Inputs: `planning/roadmap/ADDENDUM-PLATFORM-ARCHITECTURE-2026-11-08.md`, `docs/ARCHITECTURE-UI.md`, `docs/design-system/PATTERNS.md`, Grep plus bounded reads of the files named below. Contracts: `planning/adr/ADR-001-studio-framework-contracts.md` (PROPOSED). Gate decision file: `planning/MANAGER-DECISIONS/G1-studio-framework.md`.

Paths are relative to `src/` unless they start with `planning/`, `docs/` or `test/`. Line counts are file lengths at e82e56af. "R" means `src/renderer/src/`.

## 0. Summary (read this first)
1. **Three studios share less than they appear to.**
   - Video and Music Video use the same shell: `AdvancedView`, settings-backed `ModeLayout`, pop-out windows and `InspectorShell`.
   - **Music uses a separate layout system.** `MusicWorkspace` has its own splits, keeps them in `localStorage` with no version, has no docking regions and no pop-outs except Transport.
   - Music Video is not a studio component. It is `AdvancedView` with `combined` set, stacking the Video `TimelineView` and the Music `Arrangement`, linked by `store/combinedAxis.ts`.
2. **Some registries exist on paper only.** `shared/panelRegistry.ts` (78 lines) is imported by no runtime code, only by `test/panelRegistry.test.ts`. The commands registry (`shared/commands.ts`, 188 commands) and the inspector registry (`shared/inspector.ts`) are real and used. A registry that nothing reads is the main thing the framework contracts must avoid repeating.
3. **Most of the real duplication is in timelines.**
   - The same job is implemented two to four times: transport (2 components), ruler (3), playhead wrapper (2 + `ui/Playhead`), snapping (2 algorithms), zoom/scroll state (3 stores), estimate chip (3 wrappers), context menu (2 components) and persisted view state (settings vs ~25 `localStorage` keys).
   - About half of it is legitimate studio semantics (time units: seconds vs samples vs ticks; edit models). The other half is accidental (rulers, zoom/scroll persistence, transport chrome, estimate wrappers).
4. **Engine/UI coupling sits in the Music views.** `components/music` has 67 direct `window.api.audio` calls in 17 files. The device-open sequence, graph sync, record sequence and MIDI polling live in components (`MusicWorkspace`, `TransportBar`, `LowerPanel`). The shared/engine side is clean: `src/shared/music/*` (54 files) is pure, and there are no React imports in main, shared or preload.
5. **Perf baseline (this machine, measured today):**
   - Studio switch p50: Video 88 ms, Music 40 ms, Music Video 112 ms.
   - Timeline scroll on the heavy project: Video **26 fps** (75 of 79 frames over 20 ms), Music 240 fps, Music Video 27 fps.
   - JS heap: 24–36 MB used.
   - Renderer FCP 548 ms; process start to window ready 1392 ms.
   - The Video timeline scroll is the only number far below target. It is a TimelineView canvas redraw cost, not a framework issue, but the slice must not make it worse.
6. **Recommendation:** approve G1 with the minimal contract set in the ADR: `WorkspaceRegion`/`LayoutTemplate`, `StudioDescriptor`, `PanelRegistration` (made live), `StudioBarSlot`, `TransportSurface`, `TimeAxis`. Run the B2 vertical slice on **Music Video studio bar + panel docking** through adapters. Fold the Music Studio layout into the regions contract only at B3, behind a versioned layout migration (G4).

## 1. Inventory per studio

### 1.1 Shared shell (all studios)
| Area | Files (lines) | Notes |
|---|---|---|
| Editor composition root | R`App.tsx` (2551) | Studio = `shownStudio(nav.state, parseWorkspaceMode(settings.ui.workspaceMode))` :1590. Commands bound with `registerCommands` :1745-1760 (`studio.video/music/combined` → `switchStudio` :1593-1606). Mounts `Header` :1925, `AdvancedView`/`QuickView` :2069-2125, `MusicWorkspace` :2056, `CommandSearch` :2390, `PlayerDock` :2391, `ContextMenu` :2409, `StatusStrip` :2541 |
| Other shells | R`ViewApp.tsx` (121), `PlayerApp.tsx` (72), `MonitorApp.tsx` (200), `main.tsx` (routing by `?view=` :9-24) | Pop-out panel, detached player and panel monitor windows |
| Navigation | R`navigation/navState.ts` (96), `useNavigation.ts` (41); `shared/navModel.ts` (70), `shared/pageDestinations.ts` | One reducer for page/studio (A2) |
| Studio mode | `shared/workspaceMode.ts` (148) | `WorkspaceMode = 'video'|'music'|'combined'`, `MODE_LABEL`, `availableModes` (musicStudio flag), `switchStudioLayouts` :46, `studioWindowPlan` :58, `workspaceView` :98 (empty states), `switchEffects` :144 |
| Menu row | `shared/menuModel.ts` (214), R`store/menuItems.ts` (139), R`components/MenuBar.tsx` (209); native `shared/nativeMenu.ts` (97), `main/appMenu.ts` | File Edit View Media AI Tools Window Help, all items are command ids. Studio-specific items are hidden through `needs: 'workspace:montage'` / `'music-studio'`, not separate menus |
| Studio / page bar | R`components/Header.tsx` (729) | One `Header` with four bar variants: Video Advanced `studioBar` :449-515, Music `musicBar` :521-561, page bars :570, Quick/other :646-724. Shared pieces: `pagePill` :326, `studioTabs` :349, `aiButton` :431, `barMore` :422. Combined only: `studio-transport-slot` :458, "Export video" :476 |
| Responsive bar maths | `shared/headerLayout.ts` (224) | `HEADER_WIDTHS` :18, `RIGHT_HIDE_ORDER` :44, `ESTIMATE_MIN_WIDTH=1024` :46, `headerLayout()` :111; ResizeObserver in Header :207-215; ad-hoc thresholds also in Header (700 tabs, 900 name, 1100 wide, 1440 tabs/short estimate) |
| Commands / shortcuts | `shared/commands.ts` (415, 188 commands, 90 with shortcut, scopes global/video/music/piano), `shared/shortcuts.ts` (65), R`useShortcuts.ts` (35), R`store/commands.ts` (49) | One window keydown → `commandForKey` → `runCommand`. `local: true` keys are handled inside components (TimelineView `editKey` :3492, PreviewPlayer :261, Arrangement :375, PianoRoll :113) |
| Command search | R`components/CommandSearch.tsx` (119), `shared/commandSearch.ts` (124) | **Discrepancy:** the UI advertises Ctrl K (Header :555/:626, HomeTopBar :65, `aria-keyshortcuts="Control+K"`), but the registry binds `search.open` to Mod+Shift+P (`commands.ts:172`) and Mod+K to `timeline.bladeSelected` (local, :198). No other Ctrl+K handler exists in R. Follow-up needed; it is a shortcut change, so G4 applies |
| Toolbar registry | `shared/toolbarModel.ts` (105) | `ToolDef`, `registerToolbar(workspace, tools)`, user prefs (`parseToolbarPrefs`) used by Header and Preferences |
| Inspector registry | `shared/inspector.ts` (260), `shared/music/inspectorKinds.ts`; R`InspectorShell.tsx` (325), `InspectorGroup.tsx` (61) | `registerKind`/`registerSection`, prefs in settings |
| Panel registry | `shared/panelRegistry.ts` (78) | **Not used at runtime** (only `test/panelRegistry.test.ts`). Data derived from `shared/workspace.ts` (259: `PANELS`, `VIEW_READY`, `PANEL_SECTIONS`) and `shared/advancedLayout.ts` (155) |
| Status | R`components/StatusStrip.tsx` (65), `shared/statusStrip.ts` (56) | Shared, `studioLine` passed in. Music adds its own `.music-status` row (MusicWorkspace :270-277) |
| Context menus | R`components/ContextMenu.tsx` (99, `MenuItem[]`) and `ui/Controls.tsx:356` `ContextMenu` (`MenuEntry[]`) | Two implementations. 11 `.tsx` files use `onContextMenu`; none in `components/music` |
| Toasts / tips / dialogs | `ui/Popup.tsx` (96: `ToastStack`, `Tooltip`), ad-hoc `div.toast` in App :2181/:2199, `help/tooltips`, R`InfoTip.tsx` (103), `ui/Dialog.tsx` (111) | Mostly unified. The two ad-hoc toasts are leftovers |

### 1.2 Video studio (`'video'`, page `montage`)
| Area | Files (lines) | Notes |
|---|---|---|
| Layout | R`components/AdvancedView.tsx` (306), `QuickView.tsx` (284), `Splitter.tsx` (67), `DetachedRail.tsx` (37); `shared/advancedLayout.ts` (155) | Grid with left = Library, center = Preview, right = Properties, bottom = Timeline + MixerDrawer. `LIMITS` :79. Fold rails and split presets (`shared/splitPresets.ts`). Center edit toolbar `EDIT_TOOLS` :41 |
| Sections | R`components/montageSections.tsx` (293) | `SECTION_IDS` :75, `montageSections()` :96; pop-out per section through `PANEL_SECTIONS` |
| Timeline | R`components/TimelineView.tsx` (4352) | One canvas plus DOM overlays. Ruler drawn on the canvas :1083-1104 (`shared/timelineVisuals.ts`, 136). Playhead is `ui/Playhead` :4035 + `usePlayheadScrub` :2046. Lanes via hit tests `rowAt` :680, `inBg` :759, `inMusic` :709, `ovRowAt` :754, `textRowAt` :770. Snapping `snapTime` :2057 (`SNAP_PX=8`). Zoom `setZoom` :372, `zoomTo` :1940, Ctrl+wheel :1948. Scroll native, `onScrolled` :627 (250 ms debounce). Pointer handlers :2727-3240. Context menus `bgMenu` :2615, `textMenu` :2219 and others, rendered :4092 |
| Timeline view state | R`store/timelineView.ts` (108), R`store/selection.ts` (97) | `mm.timelineView.<project>` LRU of 200, no version |
| Preview | R`components/PreviewPlayer.tsx` (566), `preview/engine.ts` (1416), `preview/compositor.ts` (470), `PreviewPanels.tsx` (880), `LayerHandles.tsx` (662) | Parity-tested. Not touched by the framework |
| Transport | R`components/TransportBar.tsx` (105) | `NARROW_PX=560`. In Music Video it is portalled into the bar's `studio-transport-slot` (PreviewPlayer :277-283) |
| Media browser | R`components/MediaLibrary.tsx` (908) | Drop zone :399-411 |
| Inspector | `InspectorShell`, R`ClipInspector.tsx` (563), `EffectsPanel.tsx` (386), `LayersPanel.tsx` (741), `TextPanel.tsx` (809), `MarkersPanel.tsx` (124) | |
| Mixer | R`components/MixerDrawer.tsx` (136), `MixerPanel`, R`store/mixer.ts` | Video soundtrack mix, separate from the Music mixer |
| Estimate | R`components/ToolbarEstimate.tsx` (130); Split page `SplitToolbarEstimate.tsx` | |
| Media accepted | `shared/types.ts:880-883`; classification `main/scan.ts:33-40`, `shared/filter.ts:42` | Images (11 exts), GIF, video (12 exts), audio (8 exts, added to the music). Extension only, no MIME check |

### 1.3 Music studio (`'music'`, behind `musicStudio`)
| Area | Files (lines) | Notes |
|---|---|---|
| Layout root | R`components/music/MusicWorkspace.tsx` (280) | Its own split layout: TransportBar :164, arrangement :170, horizontal split :176, LowerPanel :207, docked mixer split :209-243, full mixer :244, status :270-277. **Does not use AdvancedView, ModeLayout or panelRegistry** |
| Pages | R`components/music/musicViewMode.ts` (50) | `'arrange'|'mix'|'edit'`; `panelsFor` :11 decides visibility; tabs from `Header.MUSIC_PAGES` :190 |
| Arrangement | R`components/music/Arrangement.tsx` (748), `ArrangementLanes.tsx` (305); `shared/music/arrangementView.ts` (134) | Own DOM ruler (`rulerMarks` :228, bars/seconds), own `Playhead` wrapper :66 over `ui` `PlayheadMark`/`usePlayheadScrub`, `LoopRange` :558, virtualised lanes (`visibleRange`), snapping `snap()` :181 over `shared/music/snap.ts` (58; samples/grid), Ctrl+wheel zoom `zoomAround` :205, `clampPps` 2-2000. Scroller `.arr-scroll` (`data-testid="music-lanes"`) :590 |
| Piano roll / drums | R`PianoRoll.tsx` (201), `DrumEditor.tsx` (185); `shared/music/pianoRoll.ts` (57) | Third time axis (ticks per px), own ruler `.piano-ruler` :169, no playhead line (unconfirmed) |
| Lower dock | R`LowerPanel.tsx` (171), `shared/music/lowerPanel.ts` (26) | Tabs piano/drums/keys/clip. The keyboard pop-up is an in-page draggable dialog with S/M/L sizes, not a window |
| Transport | R`components/music/TransportBar.tsx` (297), R`store/musicTransport.ts` (65) | Second transport: record, meter, ruler/scrub; record sequence in the component :113-125 |
| Mixer | R`components/music/Mixer.tsx` (724), `Strip.tsx` (256); `shared/music/mixer.ts` (85), `shared/mixerFeel.ts` | `Mixer` :561 (`docked`); in-memory view state `store/mixerView.ts` |
| Inspector | R`MusicInspector.tsx` (219), kinds from `shared/music/inspectorKinds.ts` | Uses the shared inspector registry |
| Browser | R`SampleBrowser.tsx` (218) | Only inside `SamplerEditor`; Music has no browser dock |
| Pop-outs | `shared/workspace.ts:7,13` | `arrangement` and `musicMixer` are registered panels but not `VIEW_READY`: `popOut` refuses them (`main/workspaceWindows.ts:204,209`), `ViewApp.tsx:70` renders null. Only `transport` pops out |
| Shortcuts | `commands.ts:112-133` (music scope, 9 piano-scope entries), R`store/musicShortcuts.ts` (53) | Many keys handled per component (Arrangement :375-401, PianoRoll :113-142, LowerPanel Alt+L :30, OnScreenKeyboard :168, Mixer/Strip) |
| Context menus | none | |
| Persisted state | `localStorage` keys `mm.music.viewMode`, `mm.music.arrangementHeight`, `mm.music.mixerDockWidth`, `mm.lowerPanel.<path>`, `mm.trackHeights.<path>`, `mm.timelineOverview`; `sessionStorage` `mm.music.hiddenNotices` | No version field. Zoom/scroll/snap and mixer view are in memory only (lost on restart) |
| Media accepted | `shared/types.ts:883` audio; `main/audioPlaybackIpc.ts:54,69` (audio + video exts, audio taken from video); MIDI `main/midiFileIo.ts:12` (`mid`,`midi`); sampler patches json/sfz (`main/index.ts:1634`) | Export WAV only. No plugin formats |
| Engine coupling | 67 `window.api.audio` calls in 17 files (`AudioDeviceSetup` 17, `RecordInputs` 10, `TransportBar` 8); custom DOM events `mm-recording-state`, `mm-toggle-keyboard-popup`, `mm-tuner-toggle` | See §4.3 |

### 1.4 Music Video studio (`'combined'`)
| Area | Files (lines) | Notes |
|---|---|---|
| Layout | `AdvancedView` with `combined` (App :2081-2125) | No Quick variant: Quick mode shows `QuickView` (Video) |
| Timeline | `div.combined-timeline` (App :2109-2120) | Video `TimelineView` with `linkAxis` (no own ruler, :484-486; publishes zoom :559-560) stacked over R`components/music/CombinedMusicLanes.tsx` (32) → `Arrangement` (portals its ruler into `combined-ruler-slot` :582 and Height/Zoom into `combined-bar-slot` :472) |
| Shared axis / playhead | R`store/combinedAxis.ts` (34: pps, zoom, scrollX), R`store/combinedPlayheadLink.ts` (74: seconds↔samples), R`components/CombinedPlayhead.tsx` (41), `shared/timelineView.ts:12-24` | This is a working **ad-hoc `TimeAxis`**: the clearest evidence of what the shared primitive should be |
| Clock | `shared/music/transportAuthority.ts` | Audio service is the master clock when a device works, preview clock otherwise |
| Bar / transport | Header :456-476; PreviewPlayer portal :277-283 | Video `TransportBar` in the bar slot; "Export video" primary |
| Inspector / mixer | R`CombinedInspectorCard.tsx` (57) as `InspectorShell` head; `MixerDrawer` `combined` flag :46-99 | |
| Panels | `panelRegistry` says music panels are `['music','combined']` and the rest `['video','combined']` | Paper only (§0.2) |
| Built-in preset | `shared/workspacePreset.ts:138` `builtin-combined-production` | |
| Media accepted | Same commands as the two studios (`media.importFiles/Folder`, `music.addAudio`, `music.addMidi`, `workspaceMode.ts:83-91`) | Drag-and-drop differences unconfirmed |

### 1.5 Windows, monitors, persisted workspace
| Item | Where | Format / version |
|---|---|---|
| Window roles | `main/windows.ts:10` `editor|workspace|monitor|player|worker`; factory `createAppWindow` `main/ipcGuard.ts:59` | Every app window goes through the guard (splash and picker are raw by design) |
| Editor | `main/index.ts:727-740`; `shared/windowState.ts` (171) `startupPlan` | `window-state.json` `{version: 1}` + custom presets (`wspresets` app JSON) |
| Panel/section pop-outs | `main/workspaceWindows.ts` (612): `popOut` :204, `dock` :554, `dockAll` :574, `arrangeWindows` :169; IPC `workspace:*` (preload :581-597) | `windows.json` `{version:1, windows:[{panel,section,bounds,maximized,displayId}]}` (`shared/workspace.ts:168-173`) |
| Detached player | `main/playerWindow.ts` (467) `openPlayerWindow` :133; IPC `player:*` | `player-window.json` |
| Panel monitors (max 8) | `main/monitorWindows.ts` (118) `openMonitor` :45; IPC `monitor:*` | persistence unconfirmed |
| Browser windows | `main/workspaceWindows.ts:290`; Private Browsing partition `main/browser.ts:200` | |
| Multi-monitor | `screen` display-added/removed/metrics-changed → `reclamp` only in `workspaceWindows.ts:101-103`; workArea placement in player/monitor/workspace windows; `shared/windowPlacement.ts` (217), `shared/playerBounds.ts` (93) | Player and monitor windows are clamped when opened but not re-fitted on display change (verify in B2 tests) |
| Settings UI prefs | `main/settings.ts` (201) `normalizeUi` :50; `UiPrefs` `shared/types.ts:487` with `quick/advanced: ModeLayout` :466 and `studios: Partial<Record<WorkspaceMode, StudioLayout>>` :478/:528; `shared/layoutPrefs.ts:22` `normalizeStudios` | **No schema version**; fixed field by field on load. Encrypted for protected profiles |
| Workspace presets | `shared/workspacePreset.ts` (314) | `WorkspacePreset {id,name,mode,layout,windows,assistant?,mixer?,studio?,requires?}`; no version on the preset list |
| Renderer localStorage | ~25 keys, two styles (`mm.` and `mm-`), several per project path | No versions; not profile-scoped except `mm.homeLayout.<profile>` and `mm.hubFavourites.<profile>` |
| Project | `shared/types.ts:658` version 4; `shared/montage/migrate.ts` `normalizeProject` :130; music section `MUSIC_VERSION=1` (`shared/music/model.ts:31`) | Out of scope for the framework (G4 if ever touched) |

## 2. Duplication map
"Legit" means the difference is studio semantics and should stay specialised. "Accidental" means it should converge on a shared primitive.

| Job | Implementations | How they differ | Legit vs accidental |
|---|---|---|---|
| Time axis (px↔time, zoom, scroll) | Video `TimelineView` (`pps`/`fitPps`/`maxPps` :553, seconds); Music `arrangementView.ts` (`sampleToPx`, `zoomAround`, `clampPps`; samples); piano roll (ticks per px); combined `store/combinedAxis.ts` | Units differ (s / samples / ticks). The zoom/scroll maths and persistence are the same job | **Units legit; axis maths and state accidental.** `combinedAxis` already proves one axis can drive two editors |
| Ruler | Canvas ticks in TimelineView :1083 (`timelineVisuals.ts`); DOM `rulerMarks` in Arrangement :228; `.piano-ruler` in PianoRoll; music TransportBar ruler :278 | Labels differ (timecode vs bars/beats). Tick spacing and label thinning are the same job | Label formatter legit; tick generation and layout accidental |
| Playhead | `ui/Playhead` + `usePlayheadScrub` (shared); Arrangement local `Playhead` wrapper :66; `CombinedPlayhead.tsx` | The wrappers adapt units | Mostly shared already; the wrappers are fine adapters |
| Snapping | `snapTime` in TimelineView :2057 (pixel radius over edges/markers) and `ui/timelineLogic.ts:6`; `shared/music/snap.ts` (grid in samples) | Video snaps to targets, Music to a musical grid | **Both legit** as strategies. Share only the "snap candidates + radius" interface |
| Selection | R`store/selection.ts` (video) vs R`store/musicSelection.ts` (22) + `selectClip` in `arrangementView.ts` | Different item kinds | Legit per studio; a shared marquee/modifier helper is optional (low value) |
| Transport | R`components/TransportBar.tsx` (105) vs R`components/music/TransportBar.tsx` (297) | Music adds record, meter, ruler scrub; clocks differ (preview vs audio service, arbitrated by `transportAuthority.ts`) | Chrome (buttons, time display, narrow mode) accidental; record/metering legit Music features |
| Timeline component | `TimelineView` (4352) vs `Arrangement` (748) | Canvas vs DOM. Scenes/panels/layers vs tracks/clips/automation | **Legit.** No universal timeline (owner directive). Share axis, ruler, playhead, scroll/zoom input only |
| Layout / docking | `AdvancedView` + `ModeLayout` in settings (Video, Music Video) vs `MusicWorkspace` splits in localStorage (Music) | Music has no regions, no pop-outs, no presets | **Accidental.** The biggest structural duplicate |
| Persisted view state | settings `UiPrefs` vs ~25 localStorage keys (Music and the Video timeline) | No version, mixed naming, partly per project path, not profile-scoped | Accidental |
| Mixer | Video `MixerDrawer`/`MixerPanel` (soundtrack: panels/music/master) vs Music `Mixer` (724, tracks/sends/groups) | Different models | Legit; share `Fader`/meters only (already in `ui/Controls`) |
| Media browser | `MediaLibrary` (908, Video/Music Video left dock) vs `SampleBrowser` (218, inside Sampler only) | Different queries and audition | Legit for now; asset-browser primitives are B4 (G3) |
| Inspector | `InspectorShell` (Video, Music Video) vs `MusicInspector` (uses the same registry) | Different shells over one registry | Shell duplication accidental (Music could render through `InspectorShell`); bodies legit |
| Preview surface | `PreviewPlayer` + `preview/engine.ts`; `MonitorApp` + `monitorPainter.ts` | Monitor is a lightweight painter | Legit; parity-tested; out of framework scope |
| Estimate chip | `ToolbarEstimate` (130), `MusicToolbarEstimate`, `SplitToolbarEstimate` | Different inputs (project / music / split job) | Wrapper chrome accidental (PATTERNS gap 3); estimate sources legit |
| Context menu | R`components/ContextMenu.tsx` vs `ui/Controls.tsx:356` | Two item types (`MenuItem` vs `MenuEntry`) | Accidental (PATTERNS gap 7) |
| Status row | `StatusStrip` vs Music `.music-status` | Music shows engine/bpm/kHz | Data legit; second row accidental (should be the `studioLine` slot) |
| Studio bar | One `Header` with four bar variants and `if combined` / `if music` branches (:449-724) | Slots differ per studio | Partly accidental: the per-studio branches are what PATTERNS §3 forbids ("no `if (studio === ...)` forks") |

## 3. Shared primitives vs studio-specific behaviour
Shared primitives (framework, `ui/` or `src/shared`). Each one is small, composable and has no studio conditionals. Full TS signatures are in the ADR §3. Summary:

| Primitive | Contract (short) | Stays studio-specific |
|---|---|---|
| `TimeAxis` | `{ unit: 'seconds'|'samples'|'ticks'; toPx(t); fromPx(px); pps; scrollX; zoomAround(anchorPx, factor); fit(duration, widthPx) }` + `createAxisStore()` (generalises `combinedAxis.ts`) + `linkAxes(a, b, convert)` | What a unit means, tempo map conversion (Music) |
| `RulerModel` | `rulerTicks(axis, widthPx, format: TickFormatter): Tick[]`; renderers: canvas (Video) and DOM (Music) | Formatters: timecode, bars/beats, ticks |
| `Playhead` | existing `ui/Playhead` + `usePlayheadScrub` | Seek target (preview engine vs audio transport) |
| `SnapProvider` | `{ candidates(range): number[]; radiusPx }` + `snapTo(t, providers, axis)` | Edge/marker candidates (Video), musical grid (Music) |
| `TimelineViewport` | `{ axis, scrollY, rowHeight(id), visibleRange(): [t0, t1] }` + persistence key | Lanes and their editing gestures |
| `TransportSurface` | `{ state: TransportState; commands: TransportCommandIds; extras?: SlotContent }`, one `TransportBar` chrome | Record, metering, count-in (Music extras) |
| `StudioBar` | slots `left` (page pill, fixed) / `identity` / `centre` (pages/tabs) / `status` (estimate) / `actions` / `overflow` (by `RIGHT_HIDE_ORDER`) | Slot contents per studio |
| `WorkspaceRegions` | regions `left|right|bottom|center|lower` with sizes, hidden flags, open sections; one persistence (settings, versioned) | Which panels go where (layout template per studio) |
| `EstimateChip` | `{ source: EstimateSource; verb; short; onOpen }` | Estimate sources |
| `ContextMenu` | `ui/Controls` `ContextMenu` only | Entries (commands) |

Not candidates (keep specialised): the `TimelineView` canvas renderer and its edit model, `Arrangement` clip/automation editing, piano roll and drum editors, both mixers' models, preview engine/compositor, the audio service protocol.

## 4. Registries proposal
Each registration carries the same envelope (ADR §4): `id`, `version`, `availability` (flags, studios, needs), `permission` (e.g. `unlocked`, `protected-media`, `network`), `compatibility` (min project version, required media kinds), `lifecycle` (`activate`/`deactivate`, disposed on studio switch or lock), and `validate()` run when it registers (and in a unit test listing all of them). Registries live in `src/shared` (pure data + validation). React bindings live in the model layer. Engines never import a registry's UI part.

| Registry | Exists today | Proposal |
|---|---|---|
| Studio capabilities (`StudioDescriptor`) | Scattered across `workspaceMode.ts`, `navModel.ts`, `panelRegistry.ts`, `Header` branches | One descriptor per studio: id, label, accent, flag, layout template, bar slots, accepted media kinds, default panels, transport kind, empty-state actions |
| Media types | Extension arrays in `shared/types.ts:880-883`, classification in `main/scan.ts` and `shared/filter.ts` | `MediaTypeRegistration { kind, extensions, mimeHints?, importer, previewer, studios }`. Main keeps the classification, so the renderer cannot widen what main accepts |
| Previews | Implicit (preview engine, hover, thumbnails, audition) | `PreviewRegistration { kind, surface: 'thumb'|'hover'|'audition'|'monitor', create(): PreviewHandle }`. Protected-media rule as a mandatory field (`protectedSafe: boolean`; false ⇒ not offered for protected items) |
| Commands | **Real**: `shared/commands.ts` (188), `store/commands.ts` | Keep. Add `studios?` alongside `scope`/`needs`, and a test that every id shown in a bar, menu or slot is registered (partly done by `menuCommandIds`) |
| Inspector sections | **Real**: `shared/inspector.ts` | Keep. Make `MusicInspector` render through `InspectorShell` (B3) |
| Panels | **Paper**: `shared/panelRegistry.ts` | Make it live: `AdvancedView`, `ViewApp` and `popOut` read it. Add `render: 'view-ready' | 'docked-only'` instead of the separate `VIEW_READY` list. Music panels register too |
| Importers | `main/index.ts` dialogs + `media:pickFiles`, `music:midi:import`, `audio:playback:import` | `ImporterRegistration { id, kinds, dialogFilters, mainHandler }`. The main-process handler stays behind `ipcGuard`; the registry only describes it |
| Exporters | Export dialog (video), `music.exportWav`, split jobs | `ExporterRegistration { id, studio, output kinds, estimateSource, jobKind }`. It drives the `EstimateChip` |
| Plugin points | None (no VST/CLAP; licensing rules apply) | **Do not define now** (no speculative abstraction). Reserve the envelope's `permission` and `lifecycle` fields so a later plugin host can use them |

Accepted media today:

| Studio | Accepts |
|---|---|
| Video | images, GIF, video; audio goes to the soundtrack |
| Music | audio; video files for their audio; MIDI; sampler json/sfz |
| Music Video | union of both through the same commands |

### 4.3 Engine/UI independence: what to cut
- **Clean already:**
  - No React or renderer imports in `src/main`, `src/shared` or `src/preload`.
  - `src/shared/music/*` is pure.
  - The preview engine imports React hooks in `preview/active.ts:1` and `preview/sceneShots.ts:1`. That is allowed today, but it is a headless blocker. Move those hooks into model wrappers.
- **To cut (B3, Music):**

| Move | From | To | How |
|---|---|---|---|
| Device setup/open sequence | `MusicWorkspace.useEngineStatus` :27-53 | model `store/audioEngine.ts` | |
| Graph sync | :143-156 | model `store/audioEngine.ts` | debounced sync |
| Record sequence | `TransportBar.record` :113-125 | model `store/musicRecord.ts` | |
| MIDI input polling | `LowerPanel` :63-75 | model hook | |
| Meter subscriptions | components | one model subscription | shared by the components |
| Custom DOM events | `mm-*` | typed model events | |

- **Ratchet:** the existing `lint:boundaries` ratchet (`scripts/ui-layers-allowlist.json`: 416 view→IPC hits in 82 files) counts these moves down.
- **Model→view imports (3), runtime one first:**
  - `navigation/navState.ts:21` (type)
  - `store/menuItems.ts:7` (type)
  - `store/playerActions.ts:9` imports `refreshThumb` from `components/Thumb`, a runtime import. This one comes first.

## 5. Compatibility risks and adapters
| Area | Risk | Adapter |
|---|---|---|
| Projects | Low: the framework does not touch the project format | None needed. Any change ⇒ G4 |
| Saved layouts (settings `UiPrefs.quick/advanced/studios`) | Medium: regions contract renames fields | `layoutAdapter.fromLegacy(ui): WorkspaceLayoutV1` read-only at load; write the legacy shape back until G4 approves a versioned format (first versioned field: `ui.layoutVersion`). Old-file tests from today's settings fixtures |
| Music localStorage layout (`mm.music.*`, `mm.lowerPanel.*`, `mm.trackHeights.*`) | Medium–high: moving into settings changes where it lives and makes it profile-scoped (better for privacy, but a migration) | B3 only, behind G4: one-shot import from localStorage into the versioned layout, keep the keys read-only for one release, test with seeded keys |
| Workspace presets (`wspresets`, `window-state.json` v1, `windows.json` v1) | Medium: presets store `layout` and `windows` by `WindowKey` | Keep `WindowKey` strings stable (`panel[:section]`). New panels get new keys; never rename. Preset parser ignores unknown keys (it already filters with `openableKeys`) |
| Shortcuts | Medium: moving local keys into the registry can change precedence (`local`, scopes, focused side in Music Video) | Freeze a shortcut snapshot test (all 188 commands × scope → key) before B2. Any diff ⇒ G4. The Ctrl K vs Mod+Shift+P discrepancy gets fixed under its own G4 decision, not in the slice |
| UI state (timeline view LRU, collapsed scenes, inspector groups) | Low–medium | Leave the keys as they are in B2. List them in a key catalogue so B3 can migrate them in one place |
| Detached windows | Medium: pop-out panels render via `ViewApp` `?view=` and `VIEW_READY`; making `panelRegistry` live must not change what can pop out | Parity test: same `popOut()` result per panel id before and after (`test/detachedParity.test.ts` + `codex-music-visibility.mjs` check expectations: arrangement/musicMixer false, transport true) |
| Multi-monitor | Medium: player/monitor windows not re-fitted on display change | Out of slice scope. Record as a taskbar-safe follow-up. Slice tests use `workspaceWindows` reclamp only |
| Rendering / preview–export parity | Low (framework does not touch `preview/`) | Parity tests stay mandatory, untouched |
| Performance | Medium: extra context providers and slot portals can re-render the bar or timeline on every playhead tick | Slots get stable element identity; `TimeAxis` store uses `useSyncExternalStore` selectors (as `combinedAxis` does). Perf gate in §6 |
| Protected profiles / decoy | High if wrong: layouts must never be read or written in a decoy session (`mayRestore`/`mayWrite`, `shared/workspace.ts:212-215`) | Every new persistence path goes through `mayWrite`. Test for decoy and locked sessions |

## 6. Proposed vertical slice (B2): Music Video studio bar + panel docking
**Scope (bounded):**
- Music Video only. The `StudioBar` slot contract renders the combined bar. The `WorkspaceRegions` contract plus a live `panelRegistry` drive `AdvancedView` when `combined`.
- `TimeAxis` wraps `combinedAxis.ts` as an adapter with the same store and no behaviour change.
- Video and Music keep their current code paths.
- No layout format change: the adapter writes today's `UiPrefs` shape.

**Acceptance tests:**
1. **Visual:**
   - `npm run qa:ui` pr matrix: 0 new diffs on every Music Video row, and every other row unchanged against the same-build A/B (`planning/app/checks/qaui-ab.mjs`).
   - Theme × scale × size as in the matrix.
2. **Interaction (harness + unit):**
   - Page pill, studio tabs, transport slot, Export, estimate, AI and More overflow at 1024/1366/1440/1920.
   - Dock, undock and fold of left/right/bottom regions. Splitter keyboard.
   - Pop-out and dock of every Music Video panel/section. Same `popOut()` results as today.
   - Workspace preset `builtin-combined-production` apply/save/restore.
   - Switch Video → Music Video → Music → Video keeps each studio's layout (`switchStudioLayouts`).
   - Decoy/locked session writes nothing.
   - Shortcut snapshot unchanged.
3. **Compatibility:**
   - Load settings fixtures from 1.6.6/1.6.7/1.6.8 shapes. Layout identical after load-save.
   - `windows.json` / `window-state.json` v1 unchanged.
4. **Perf:** re-run `planning/app/checks/arch-audit-perf-baseline.mjs` on the same machine. The slice must stay within:
   - studio switch p50 ≤ baseline +10%;
   - scroll fps ≥ baseline −5% (Video/Music Video);
   - heap ≤ baseline +10%;
   - FCP ≤ baseline +10%.

**Baseline measured today:**
- Machine: i9-10900K, 20 threads, 32 GB. Window 1440×900. Built app `out/` at e82e56af.
- Project: `lib/heavy.mjs` (100 scenes × 12 panels) plus the default 4-track song.
- Raw data: `planning/app/shots/arch-perf-baseline.json`.

| Metric | Video | Music | Music Video |
|---|---|---|---|
| Studio switch, pill click → bar shows studio + 2 frames, p50 / max (n=5) | 88.4 / 90.0 ms | 39.8 / 74.2 ms | 111.5 / 124.5 ms |
| Timeline scroll (40 px per frame for 3 s, zoomed in): fps / frames > 20 ms / p95 gap | 26.0 / 75 of 79 / 44.7 ms | 240.1 / 0 of 721 / 5.5 ms | 27.3 / 78 of 82 / 43.0 ms |
| JS heap used / total, DOM nodes (after entering the studio) | 24.4 / 55.6 MB, 3134 | 36.1 / 56.3 MB, 881 | 27.3 / 69.3 MB, 2018 |
| JS heap after 5 switch cycles | 27.8 / 72.1 MB, 3134 nodes (Video) | | |
| Renderer start-up (navigation timing) | DOMContentLoaded 190.8 ms, load 193.8 ms, FCP 548 ms | | |
| Process start → window ready (`npm run bench:coldstart`, warm cache) | 1392 ms (the committed reference file says 923 ms on 2026-11-07; single runs vary, so use 5 runs for the gate) | | |

**Notes on the baseline:**
- The Music 240 fps reflects a high-refresh display and a light lane DOM.
- The Video/Music Video ~26 fps comes from the TimelineView canvas redraw on a 100-scene project at high zoom. It is a pre-existing TimelineView cost and a B4 candidate (virtualised draw), not something the slice should fix.
- The first measurement attempt in this session failed in setup (Music studio persisted across the harness restart) and was fixed in the check. Only the run above is used.

## 7. Sequenced plan, estimates and gates
Agent time, from today's velocity. Realistic ranges include review and harness time.

| Step | Release | What | Estimate | Gate |
|---|---|---|---|---|
| A4 | 1.6.9 | This audit + ADR (PROPOSED) + G1 decision file | done | — |
| **G1** | after A4 | Manager approves the contract set (ADR §3–§5) or narrows it | manager | **G1** |
| B0 | 1.6.9/1.6.10 | Small safety prerequisites, no behaviour change: shortcut snapshot test; settings-shape fixtures (1.6.6–1.6.8); key catalogue of localStorage keys; fix the runtime model→view import (`playerActions`→`Thumb`) | 2–3 h | none |
| B1 | 1.6.10 | Contracts as types in `src/shared` (`studioFramework/`): `StudioDescriptor`, `WorkspaceRegions`, `StudioBarSlots`, `TimeAxis`, registration envelope + validation; make `panelRegistry` read by `AdvancedView`/`ViewApp`/`popOut` (parity); gallery entries; perf check from this audit wired as a package script | 6–8 h | — |
| B2 | 1.6.10 | Vertical slice: Music Video bar + docking through adapters (§6) | 8–12 h | — |
| **G2** | after B2 | Manager reviews parity + perf results | manager | **G2** |
| B3a | 1.6.10–1.6.11 | Video on `StudioBar`/regions (adapter, same settings shape) | 1 day | per-studio parity |
| B3b | 1.6.11 | Music onto regions: `MusicWorkspace` splits → regions, Music engine calls → model (`store/audioEngine.ts`, `musicRecord.ts`), `MusicInspector` via `InspectorShell`, one `TransportSurface` | 1.5–2 days | **G4** (localStorage → versioned settings layout) |
| B3c | 1.6.11 | `EstimateChip`, single `ContextMenu`, `StatusStrip` studioLine for Music, stylesheet split | 0.5–1 day | none (parity) |
| B4 | 1.6.11+ | Timeline primitives one at a time: `TimeAxis` (generalise `combinedAxis`) → `RulerModel` → `SnapProvider` → viewport/scroll persistence; each studio switches separately; then asset-browser primitives | 2–4 days, staged | **G3** before each studio switches |
| G4 | any | Any project format, saved layout format or shortcut change (incl. the Ctrl K fix) | manager | **G4**: versioned migration + automatic backup + old-file tests |

Active Music Studio feature work (3452b onward) is not blocked. Until B3b, new Music UI follows `docs/ARCHITECTURE-UI.md` (engine calls in `store/`, not in components) so B3b gets smaller, not larger.

## 8. Open items and unconfirmed points
- Ctrl K vs Mod+Shift+P for Command Search: the UI and the registry disagree. This needs its own fix task (G4, shortcut change). It is not part of this audit.
- Player/monitor windows are not re-fitted on `display-metrics-changed` (only workspace pop-outs are). Verify, then follow up under the taskbar-safe rule.
- Not checked: whether Music Video drag-and-drop differs from Video, monitor-window persistence, and whether the piano roll draws a playhead.
- `panelRegistry` minSize for `center` uses `BOTTOM_MIN` as height (`panelRegistry.ts:41`). This is harmless today because nothing reads it. Correct it when it goes live (B1).
