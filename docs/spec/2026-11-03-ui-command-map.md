# UI command map (H2a)

Menu item -> registry id (`src/shared/commands.ts`) -> existing handler. Produced by H2a from `App.tsx` (`projectItems`, `settingsItems`, `viewItems`, TopBar props) and the shortcut inventory in `2026-11-03-ui-plan-build-notes.md`. `test/commands.test.ts` checks that every id in `COMMANDS` appears in the tables below (as `` `id` ``) and that every menu entry resolves. Handlers are not bound yet: H2b moves the closures into `registerCommands` calls.

## Registered ids (menu or local key)

DAW-D4 piano-focus local handlers: `piano.addNote` (Insert), `piano.deleteNotes` (Delete), `piano.moveLeft` / `piano.moveRight` (Left/Right), `piano.pitchUp` / `piano.pitchDown` (Up/Down), `piano.shorten` / `piano.lengthen` (Shift Left/Right), `piano.selectAll` (Mod+A). The focused PianoRoll consumes these before Music transport/global listeners. Text inputs retain editing/navigation keys; global Undo/Redo remains shared. The `piano` scope is component-local only and never globally active; collisions within that scope and all global collisions remain checked.

| Menu | Item | Id | Existing handler |
|---|---|---|---|
| File | New project | `file.new` | `App.newProject` (Ctrl+N) |
| File | Open… | `file.open` | `App.openProject` (Ctrl+O) |
| File | Home | `file.home` | `App.setHub(true)` (SH-1: the Home / Project Hub; no project is closed) |
| File | Open recent | dynamic `recent` | `App.recentItems` / `openRecent` (profile-owned list, menu only) |
| File | New Browser window | `file.newBrowserWindow` | `window.api.browser.do('newWindow')` |
| File | New Music Project (DAW-B6; File > New submenu, Home tile; hidden while the `musicStudio` flag is off) | `file.newMusic` | `App.newMusicProject`: first-run sheet, then the empty project plus `starterMusicSection`, opened in Music Studio |
| View | Audio device setup (DAW-B6; hidden while the flag is off; opened from the Music Studio status line) | `music.deviceSetup` | `App.setShowAudioSetup`: `AudioDeviceSetup` in a dialog |
| Tools | Plugins… (DAW-E2; Music / Music Video only, hidden while the flag is off) | `music.pluginBrowser` | `App.setShowPlugins`: `PluginBrowser` in a dialog (list, search, scan, quarantine, folders) |
| Tools | Controller mapping… (FIX-DAW-E8b; Music / Music Video only, Command Search; the Mixer > Tools button is a second access point) | `music.controllerMapping` | `Mixer` registers it (editor window): opens `MidiLearnDialog` (profile-level MIDI controller bindings) |
| Tools | Performance… (DAW-E6c; Music / Music Video only, hidden while the flag is off) | `music.performance` | `App.setShowPerformance`: `PerformancePanel` in a dialog (CPU per track/bus/master/plugin, cores, buffer, dropout log) |
| Edit | Add audio… (DAW-B7d3d; Music Studio; file dialog, referenced not copied, into `music.sources`) | `music.addAudio` | `App.addMusicAudio`: `pickAndImportAudio` (store/musicImport.ts) |
| Playback | Music keys (DAW-B9d; scope `music`, live only in Music Studio and never while typing): Space play/stop, L loop on/off, Left/Right one beat, C metronome on/off, Ctrl+Alt+U tuner on/off | `music.playStop`, `music.loopToggle`, `music.locateBack`, `music.locateForward`, `music.metronomeToggle`, `music.tunerToggle` | `store/musicShortcuts.ts`, bound while `MusicWorkspace` is mounted; Undo/Redo stay the global `edit.undo`/`edit.redo` |
| Playback | Monitoring (MX-2i; scope `music`, Ctrl K only, no default keys): speakers dim, mono check, mute speakers, talkback; solo mode cycle In place / AFL / PFL (MX2j) | `music.monitorDim`, `music.monitorMono`, `music.monitorMute`, `music.talkback`, `music.soloMode` | `store/musicShortcuts.ts` -> `store/musicMonitor.ts` -> main `audio:monitor:*` (monitoring only, never the track graph; solo mode re-syncs the live playback graph + engine solo taps, exports stay in place) |
| Playback | Timecode sync (ST6c; global, Ctrl K only, no default keys): open Settings > Audio & MIDI > Timecode sync; toggle the LTC leader | `timecodeSync.openSettings`, `timecodeSync.toggleLeader` | `App.tsx` `openPrefsAt('audio-midi', timecode-sync)`; `store/timecodeSync.ts` -> main `timecodeSync:set` (per-profile settings; the pump in `main/timecodeSyncIpc.ts` applies them) |
| Edit | Music track actions (UX-registry-music-track-actions, no default keys): mute, solo, record-arm the selected track; Add group, Add return | `music.muteTrack`, `music.soloTrack`, `music.armTrack`, `music.addGroupTrack`, `music.addReturnTrack` | `store/musicTrackCommands.ts`, re-exported by `music/useTrackCommands.ts` (Music workspace and the mixer pop-out); strip Mute/Solo/Arm buttons act on their own track directly, Add group/return buttons call `runCommand` |
| Edit | New track + punch (PARITY-DAW-track-punch; no default keys): Add audio track, Add instrument track, Delete track; Set punch-in / punch-out at playhead; Punch on/off | `music.addAudioTrack`, `music.addInstrumentTrack`, `music.removeTrack`, `music.punchIn`, `music.punchOut`, `music.punchToggle` | `store/musicTrackCommands.ts` / `TransportBar` / empty arrangement Add track buttons; punch marks feed the recording window |
| View | Music view modes (PARITY-DAW-edit-mix; Arrange / Mix / Editor tabs stay the click path; Ctrl+= toggles Editor ↔ Mix like Pro Tools): Arrange view, Mix view, Editor view, Toggle Editor and Mix views | `music.viewArrange`, `music.viewMix`, `music.viewEdit`, `music.toggleEditMix` | `MusicWorkspace` registers them → `musicViewMode.setMusicViewMode` / `toggleEditMix` (view state only; same tracks) |
| Edit | Automation mode (DAW-E7d, no default key): cycles the selected track's automation mode read -> touch -> latch -> write -> trim -> off (view state per project, not music data) | `music.automationMode` | `store/musicTrackCommands.ts` calls `store/automationControl.ts` `cycleAutomationMode`; the mixer strip and arrangement header "A" buttons set the same state through a menu |
| Tools | Band setup… (R12b, Labs `labs.inputPresets`; hidden while Labs is off, bound only while an input is open) | `music.bandSetup` | `RecordInputs.tsx` registers it and opens `MultiInputSetup.tsx` (same dialog as the Mixer › Tools button) |
| View / Edit | Memory locations (PARITY-DAW-mix-pro): open the Memory locations panel (Ctrl+Shift+M); add a memory location at the playhead (Ctrl+Enter) | `music.memoryLocations`, `music.addMemoryLocation` | `Mixer.tsx` opens `MemoryLocationsPanel`; `store/musicTrackCommands.ts` adds via `memoryLocations.ts` + `addMarker` (`kind: 'memory'`) |
| Edit | Insert plugin... (DAW-E3a2, no default key): opens the selected track's Plugins dialog (insert a scanned effect, bypass, dry/wet, Re-enable after a crash, remove) | `music.insertPlugin` | `store/musicTrackCommands.ts` sets `store/plugins.ts` `setPluginsDialog`; the mixer strip's plugin chips show the plugin's own editor (DAW-E5 broker) and fall back to this dialog when it cannot run; the effects dialog's Plugins… button opens it too (editor window only) |
| Edit | Effects and sends… (MX-5, no default key): opens the selected track's effects dialog (built-in inserts: add, bypass, reorder, remove, editor; sends: level, pre/post, add, remove; one undo step per edit) | `music.editEffects` | `components/music/Mixer.tsx` registers it and calls `InsertStrip.tsx` `openStripSlots`; a strip's built-in chip, send bar, "Sends" caption and ⋯ › Sends… open the same dialog |
| View / Edit / Playback | Mastering panel (R12b-master-ui): show Mixer › Tools › Mastering; Effects on Master; Mix/Reference compare; loudness match (monitoring only) | `music.masteringPanel`, `music.editMasterEffects`, `music.masteringReferenceAB`, `music.masteringLoudnessMatch` | `MasteringPanel.tsx` registers handlers; chain edits reuse `InsertStrip` / `setInserts` on `@master`; match gain is session-only |
| Edit | Open effect editor / Bypass effect / Save effect preset… / Compare A/B (no default keys): act on the built-in effect whose editor is open, else the first editable built-in effect of the selected (else first sounding) track; Bypass is one undo step; Save and A/B open that editor first when it is not on screen | `music.fxOpenEditor`, `music.fxBypass`, `music.fxSavePreset`, `music.fxCompareAB`, `music.fxImportIr` (Import impulse response…: the open or first convolution reverb of that track; its IR panel starts the picker, opening the editor first when needed) | `components/music/InsertStrip.tsx` binds them while a mixer strip is on screen (`fx/fxFocus.ts` tracks the open editor and hands Save / A-B to it); the effect row's name and ● button, the editor's Presets › Save as preset… and A/B button are the same actions |
| Edit | Relink plugin... / Save plugin preset... / Load plugin preset... / Apply saved plugin settings / Discard old plugin settings (DAW-E4a2, no default keys; the slot row buttons and slot menu say "Apply saved settings" / "Discard old settings" next to the plugin name, UIREVIEW-DAW-E4a L3): act on the plugin slot last used in a Plugins dialog, else the first slot of the selected track that offers the action | `music.pluginRelink`, `music.pluginSavePreset`, `music.pluginLoadPreset`, `music.pluginApplySaved`, `music.pluginDiscardOld` | `store/musicTrackCommands.ts` -> `store/plugins.ts` `requestSlotAction` (opens the chain's Plugins dialog, which runs `shared/plugins/slotActions.ts`); the same entries are on each slot's "⋯" menu, its right-click menu and the slot notices' buttons |
| View | Show plugin editor / Dock plugin editor / Close plugin editor (DAW-E5a, no default keys; the plugin's own window, owned by the plugin host): Show acts on the slot last used in a Plugins dialog, else the first docked editor; Dock / Close on that slot's open editor, else the last one | `music.pluginEditorShow`, `music.pluginEditorDock`, `music.pluginEditorClose` | `store/plugins.ts` `usePluginEditorCommands` (bound by `MusicWorkspace`) -> `plugin:editor:open|park|close` (main `pluginEditors.ts`); the slot row's Editor button and "⋯" / right-click menu, and the music dock's "Plugin editors" list (Show / Dock / Close) |
| Playback | Music transport buttons (UX-registry-music-transport, no default keys): back to the start, record MIDI, loop in, loop out | `music.toStart`, `music.record`, `music.loopIn`, `music.loopOut` | `music/TransportBar.tsx` binds them while mounted; its buttons call `runCommand` and take enabled state and reason from `commandState` (needs `audio-engine`, `music-record-target`; context from `store/commandContext.ts`, mirrored from App.tsx, minimal in the pop-out; an unset engine fact counts as met) |
| Edit | Delete selected clips (DAW-B9d; scope `music`, local key of the arrangement) | `music.deleteClips` | `Arrangement.onKeyDown(Delete)`, one `removeClip` op per clip |
| Edit | Split clip at playhead (DAW-CARRY-3b1; scope `music`, local key S of the arrangement, one selected audio clip, playhead strictly inside it) | `music.splitClip` | `Arrangement.onKeyDown(S)` and Command Search: `runClipEdit('split')` (store/musicEdits.ts), one `splitClip` op |
| Edit | Duplicate clip (DAW-CARRY-3b1; scope `music`, local key Mod+D of the arrangement, one selected audio clip) | `music.duplicateClip` | `Arrangement.onKeyDown(Mod+D)` and Command Search: `runClipEdit('duplicate')`, one `duplicateClip` op |
| View | Show keyboard (Command Search only; opens the Keyboard tab of the Music bottom editor) | `music.showKeyboard` | `LowerPanel.openKeysTab` |
| View | Toggle computer keys (Command Search only; plays the on-screen keyboard from the computer keys) | `music.toggleComputerKeys` | `OnScreenKeyboard.toggleComputerKeys` |
| Edit | Freeze track (piano roll › More button + Command Search; enabled while an unfrozen instrument track is open there) | `music.freezeTrack` | `InstrumentFreeze.run(freeze)` |
| Edit | Bounce to audio (piano roll › More button + Command Search; same availability) | `music.bounceTrack` | `InstrumentFreeze.run(bounce)` |
| Edit | Cancel real-time bounce (Cancel button while recording + Command Search; enabled only while a real-time bounce runs) | `music.cancelBounce` | `instrumentBounce.cancelInstrumentBounce` |
| Edit | Pan law… (MX-4b; Command Search only, focuses the Pan law choice on the Mixer master strip; the choice runs `setPanLaw`) | `music.panLaw` | `Mixer.focusPanLaw(mixer-pan-law)` |
| Edit | Arrangement edit modes (PARITY-DAW-edit-modes; Grid / Slip / Shuffle / Spot; toolbar radiogroup + session prefs): Edit mode Grid / Slip / Shuffle / Spot, Spot clip… | `music.editModeGrid`, `music.editModeSlip`, `music.editModeShuffle`, `music.editModeSpot`, `music.spotClip` | `Arrangement` registers → `setEditMode` / Spot dialog (`planSpotMove`) |
| Edit | Clip source offset… / Clip gain… / Clip fades… (DAW-CARRY-3b1; Command Search only, they need a value: they focus the Clip field in the Inspector and run nothing) | `music.clipSlip`, `music.clipGain`, `music.clipFades` | `MusicInspector.focusClipField(insp-clip-…)` |
| Edit › Music clip | Stretch and pitch… (DAW-E9b; Edit › Music clip and Command Search; focuses the Stretch field of the selected audio clip, opening the Stretch & pitch group; values, warp markers and Apply stretch are in the Inspector) | `music.clipStretch` | `MusicInspector.focusClipStretch(insp-clip-stretch-ratio)` |
| Edit › Music clip | Pitch correction… (FIX-DAW-E10-review; Edit › Music clip and Command Search; focuses the Scale choice of the selected audio clip, opening the Pitch correction group; Apply pitch correction is in the Inspector) | `music.clipTune` | `MusicInspector.focusClipTune(insp-clip-tune-scale)` |
| Edit | Remove clip gain envelope (MX-3b; runs on the selected audio clip, Undo restores the points) | `music.clipEnvelopeClear` | `musicEdits.runClipEdit(clearEnvelope)` |
| Edit | Strip silence… (Labs `labs.stripSilence`, default off; Command Search + Arrangement clip menu; peaks/RMS split as one undo) | `labs.stripSilence` | `Arrangement.openStripSilence` |
| Edit | Crossfade… (Labs `labs.crossfadeEditor`, default off; Command Search + Arrangement clip menu for two selected abutting/overlapping audio clips; equal gain/power as one undo) | `labs.crossfadeEditor` | `Arrangement.openCrossfadeEditor` |
| File | Export > Mix as audio file… (DAW-B8; hidden while the `musicStudio` flag is off) | `music.exportWav` | `App.setShowRenderMix`: `RenderMixDialog` (components/music), then `audio:render:start` queues a render job (main asks for the file) |
| File | Import > Import MIDI… (DAW-D15b; hidden while the `musicStudio` flag is off) | `music.importMidi` | `App.importMidiFile`: `store/midiFiles.importMidiFile` (`music:midi:import`, main shows the dialog), one undo step "Import MIDI", warnings in `MidiFileDialog` |
| File | Import > Import tracks… (Labs `labs.trackTransfer`, default off; File → Import + Ctrl K; Arrangement binds) | `labs.trackTransfer` | `Arrangement.openTrackImport`: `music:track:readSource` → TrackImportDialog → `music:track:copyMedia` then one undo batch "Import tracks" |
| File | Export > Export MIDI… (DAW-D15b; hidden while the `musicStudio` flag is off; refused for protected projects) | `music.exportMidi` | `App.exportMidiFile`: `store/midiFiles.exportMidiFile` (`music:midi:export`, main shows the dialog) |
| File | Export > Export tracks… (Labs `labs.trackTransfer`, default off; File → Export + Ctrl K; selected tracks) | `labs.trackTransferExport` | `Arrangement.exportSelectedTracks`: `music:track:exportPackage` writes `.mmtracks.json` + media folder (ciphertext byte copy) |
| File | New private window | `browser.newPrivateWindow` | `window.api.browser.do('newPrivateWindow')` |
| Tools | Private Browsing | `browser.privateToggle` | `window.api.browser.do('togglePrivate')` |
| Tools | Browser history | `browser.history` | `setView('browser')` + `requestBrowserPanel('history')` |
| Tools | Browser bookmarks | `browser.bookmarks` | `setView('browser')` + `requestBrowserPanel('bookmarks')` |
| Tools | Browser settings | `browser.settings` | `setView('browser')` + `requestBrowserPanel('settings')` |
| Tools | Show bookmarks bar (Ctrl+Shift+B) | `browser.bookmarksBar` | `browser.do('prefs', { showBar: !showBar })` |
| Tools | Media on this page | `browser.media` | `setView('browser')` + `requestBrowserPanel('media')` |
| Edit | Library selection actions (no default keys; registered only while the Library page, not a picker, is mounted) | `library.addToProject`, `library.favorite` | `registerCommands` in `LibraryView.tsx`; act on the current selection, same calls as the action bar buttons |
| Tools | Browser Back / Forward / Reload / New tab (UX-registry-music-track-actions-b, no default keys; Ctrl K only, toolbar buttons keep direct handlers) | `browser.back`, `browser.forward`, `browser.reload`, `browser.newTab` | `browserTabAction` in App.tsx: `setView('browser')` + `browser.do(action, { id: active })`; New tab = `browser.do('open')` |
| Tools | Browser home page | `browser.home` | `setView('browser')` + `browser.do('home', { id: active })` (a new tab when none is open) |
| Tools | Lock Browser | `browser.lock` | `browser.do('lock')` |
| File | Save / Save as… | `file.save`, `file.saveAs` | `App.saveProject('save' \| 'saveAs')` (Ctrl+S, Ctrl+Shift+S) |
| File | Rename… | `file.rename` | `setRenameAsk` (F2) |
| File | Project cover… | `file.cover` | `openThumbnailDialog({ target: project })` |
| File | Version history… | `file.versionHistory` | `SnapshotsDialog` (named versions + automatic history; restore replaces the file after a before-restore snapshot) |
| File | Restore from backup… | `file.restoreBackup` | `RestoreBackupDialog` (lists rolling backups, restores as a new copy) |
| File | Save unencrypted copy… | `file.saveUnencrypted` | `saveProject('plain')`, only when encrypted or protected |
| File | Export… | `file.export` | `setRendering({ details: false })` (TopBar `onExport`) |
| File | Export > Timeline for other editors… (OTIO / FCP 7 XML / EDL; refused for protected projects and while encryption is on) | `file.exportTimeline` | `App.exportTimelineFile`: `store/timelineInterchange.exportTimelineFile` (`interchange:export`, main shows the dialog; `src/main/interchange/`) |
| File | Export > Send timeline to… (DaVinci Resolve / Premiere Pro when installed; refused for protected projects) | `file.sendTimeline` | `App.setSendTimeline` → `SendTimelineDialog` (`interchange:apps`) → `store/timelineInterchange.sendTimelineTo` (`interchange:send`: save, start the editor, show the file) |
| File / Account menu | Save and exit | `account.saveAndExit` | `App.guard('before exiting', window.close)` — dirty-project prompt first; on save failure stays open |
| Edit | Undo / Redo | `edit.undo`, `edit.redo` | `store.undo` / `store.redo` (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z) |
| Edit | Undo history… (E7; opens the History panel; Edit also has Undo ▸ / Redo ▸ dynamic lists of the last ~15 named steps) | `edit.history` | `setHistoryOpen(true)`; jump via `store.jumpTo` / `jumpHistory` |
| Edit / Ctrl K | Match frame (F) / Reverse match frame (Shift+R) (CE-match-frame; view-only, no undo) | `edit.matchFrame`, `edit.reverseMatchFrame` | `store/matchFrameApply`: open source monitor at the source frame under the playhead; reverse seeks the next timeline use of the source frame (wraps). Focus mode moved to Shift+F so F can be Match frame. |
| Edit | Preferences…, Maintenance centre… | `prefs.open`, `prefs.maintenance` | `setShowPrefs`, `openPrefsAt(maintenance)` |
| View | Video / Music / Combined Studio (SH-2, Ctrl+Alt+1/2/3; also the header switcher) | `studio.video`, `studio.music`, `studio.combined` | `App.switchStudio`: a view change plus the per-studio saved layout; Music/Combined show the "arrives in 1.6.5" notice while the `musicStudio` flag is off |
| Edit / View | Combined lifecycle (R13-combined-actions, DAW 0B; Ctrl K + Edit › Music Video; Music Studio flag on): Add video to this music project; Create synchronized music video; Attach or create Music Studio session; Use this song in Montage; Open associated music arrangement | `combined.addVideo`, `combined.createSynced`, `combined.attachMusic`, `combined.useSongInMontage`, `combined.openMusicArrangement` | Pure transforms in `shared/commandsCombinedActions.ts`; App mounts `registerCombinedActions` (one undo step per mutation; open arrangement → Music Arrange) |
| Edit | Send-to (R13-send-to, CX-5 / SU-4; Ctrl K; live vs copy badge): Send song to Video (live/copy); Send clip audio to Music (live/copy); Send image to Live / Send script to teleprompter (refuse until those studios ship) | `sendTo.songToVideoLive`, `sendTo.songToVideoCopy`, `sendTo.clipAudioToMusicLive`, `sendTo.clipAudioToMusicCopy`, `sendTo.imageToLive`, `sendTo.scriptToTeleprompter` | Pure transforms in `shared/sendTo.ts`; renderer `store/sendToRegister` / `sendToApply` (one undo step per mutation). Document-set path uses SA4 `addLink`. App host wiring may follow if not yet mounted |
| View | Montage / Library | `workspace.montage`, `workspace.library` | `setView` |
| View | Focus mode | `view.focusMode` | `App.toggleFocusMode` (key Shift+F in the video scope; hides left/right/bottom regions and the mixer, second press restores the saved layout; SE-7; F is Match frame) |
| View | Focus preview | `view.focusPreview` | `setFocusPreview` (label becomes "Leave focus"; checked from state in H2b) |
| View | Fullscreen (F11) | `view.fullscreen` | `window.api.window.toggleFullscreen` (main: `window:fullscreen`, editor window only); the header's "Exit fullscreen" button runs the same |
| View | Mixer | `view.mixer` | TopBar `onMixer`: `setMixerOpen` or `workspace.popOut('mixer')` |
| Toolbar (H8) | Text, Effects | `section.text`, `section.effects` | opens that Properties section (`setModeLayout({ sections })`, both modes); toolbar only, no menu row |
| View | Montage Properties / Selection Properties (Ctrl+1 / Ctrl+2; local to the Properties panel, scope `video`) | `properties.modeMontage`, `properties.modeSelection` | `InspectorShell.onPanelKey(Mod+1|Mod+2)`: show whole-video vs selected-clip properties |
| Clip (UX-video-efficiency-reduce) | Add title (Ctrl+Alt+T), Add transition to selected clips (Ctrl+Alt+R), Fit video to music (Ctrl+Alt+M, Clip menu) | `text.addTitle`, `clip.addTransition`, `render.fitToMusic` | `store/texts.addTitle`; `clipEdits.addTransitionToSelection` (own 0.5 s dissolve, same as the Transition card's Override); Clip menu, Command Search and the keys, one key instead of opening a tab and a group |
| Command Search (ED-NOTES) | Project notes | `section.notes` | opens the Notes section of Properties (planning text saved with the project); Command Search only, no menu row |
| View | Expand / Collapse all sections | `view.expandSections`, `view.collapseSections` | `setAllSections` |
| View | Restore workspace | `view.restoreWorkspace` | `setUi(... DEFAULT_MODE_LAYOUT)` |
| AI | Assistant | `ai.openAssistant` | `setShowAssistant`; only with the `assistant` capability |
| Tools | Convert, Split/Trim, Browser, Background jobs | `workspace.convert`, `workspace.split`, `workspace.browser`, `workspace.jobs` | `setView` |
| Tools | Performance…, Storage and cache… | `perf.open`, `storage.open` | `setShowPerf`, `setShowStorage` |
| (Command Search) | Pin tools to Home… | `home.pinTools` | `openPage('home')`, then focus the first tool star; the star calls the one `toggleHubToolPin` store function |
| Security | Lock now | `security.lockNow` | `lockNow` (Ctrl+L) |
| Security | Security…, Profile… | `security.open`, `profile.open` | `setShowSecurity`, `setShowProfile` |
| Security | Project password items | `project.unlock`, `project.lock`, `project.protect`, `project.changePassword`, `project.recovery`, `project.removePassword`, `project.collect` | the `projectItems` closures (`setUnlockAsk`, `lockProject`, `setProjectDialog(...)`); the same state conditions as today |
| Media | Import files…, Import folder… | `media.importFiles`, `media.importFolder` | `App.importPaths(pickFiles / pickFolder)`, the same call as MediaLibrary's Add buttons (adds to this project's media) |
| Media menu card menu, Command Search | Open in source monitor | `media.openSourceMonitor` | `App.openSourceMonitor(selection)`: shows the first selected Library item in the source monitor (also Alt+double-click on a card) |
| (empty states, Command Search) | Add from Library… | `media.fromLibrary` | `App.setPicker(media)`, the same picker as MediaLibrary's From Library… button; offered by the empty Timeline (UI-10) |
| Media | Open Library | `workspace.library` | `setView` (also under View) |
| Security | Sign out… | `security.signOut` | `guard('to sign out', setShowSignOut)`, the same path as the Profile dialog's button; main re-checks |
| Help | Command Search… | `search.open` | `CommandSearch` palette (Ctrl/Cmd+Shift+P), static registry only; excluded from its own results |
| Help | Keyboard shortcuts | `help.shortcuts` | `ShortcutsDialog`, a read-only list from `shortcutGroups` (static registry only) |
| Window | Dock all windows | `window.dockAll` | `workspace.dockAll`; disabled when no pop-out or monitor is open |
| Window | Monitor windows at once, Remember pop-outs | `window.monitorsAtOnce`, `window.rememberPopouts` | `setUi` (moved from View) |
| Window | Arrange detached windows | `window.arrange` | `workspace.arrange` |
| Window | Music mixer in its own window | `window.popOutMusicMixer` | `workspace.popOut('musicMixer')`; Music Studio only (DAW-CARRY-5); edits are intents limited to `Project.music` |
| Window | Piano roll in its own window | `window.popOutPianoRoll` | `workspace.popOut('pianoRoll')`; Music Studio only (DAW-CARRY-5); note edits are intents limited to `Project.music`, refused when stale |
| Window | Arrangement in its own window | `window.popOutArrangement` | `workspace.popOut('arrangement')`; Music Studio only (DAW-CARRY-5b); clip edits are intents limited to `Project.music`, refused when stale; waveforms via the arrangement-only peaks invoke; no record arm or file drops there |
| Window | Output picture… | `output.pictureOpen` | Full-screen picture output on a chosen display; Music / Music Video; audio-master clock |
| Window | Stop picture output | `output.pictureStop` | Close the picture output window |
| Window | Calibrate picture output | `output.pictureCalibrate` | Flash + beep one second ahead for display latency measurement |
| Window | Reset detached window positions | `window.resetPositions` | `workspace.resetPositions` |
| Window | Reset workspace | `window.reset` | `workspace.reset` |
| Window | Save workspace layout… | `window.savePreset` | `App.setPresetDialog(save)` |
| Window | Manage presets… | `window.managePresets` | `App.setPresetDialog(manage)` |
| Window | Restore default workspace | `window.restoreDefault` | `App.applyPreset(builtin-editing)+workspace.reset` |
| Help | Notifications | `notifications.open` | `toggleNotifications` (top-bar bell; UQ-8 notification centre) |
| Help | Tutorial | `help.tutorial` | `setShowTutorial` (F1) |
| Help | What's new… | `help.whatsNew` | `setShowWhatsNew` (opens the release's features and the demo project copy) |
| Help | Setup… | `help.setup` | `setShowSetup` |
| Help | Replay intro | `help.replayIntro` | `setShowIntro` |
| Help | Check for updates / About and updates… | `help.checkUpdates`, `help.about` | `updates.check` + `setShowUpdates`; `setShowUpdates` |
| Help | Report a problem… | `help.reportProblem` | `setShowReportProblem` (review-then-save local diagnostics zip; nothing uploaded) |
| Help | Send feedback… (Ctrl+Alt+F) | `help.sendFeedback` | `setShowSendFeedback` (PQ-6: note + workspace + optional screenshot tick, reviewed then saved as a local zip; nothing uploaded) |

Local keys (`local: true`: the component keeps the key binding, no global shortcut). Since H6 the component also registers the handler while it is mounted, so the menu row exists only while that panel is on screen: `preview.playPause`, `preview.stepBack`, `preview.stepForward`, `playback.stop`, `playback.reverse`, `playback.slower`, `playback.faster`, `playback.normal` (PreviewPlayer, the same engine calls as `TransportBar`), `timeline.split`, `timeline.bladeSelected` (Ctrl+K), `timeline.bladeAll` (Ctrl+Shift+K: every clip under the playhead, one undo step), `timeline.bladeTool` (C: click a clip to split it), `timeline.altNext` (Alt+]), `timeline.altPrev` (Alt+[), `timeline.musicAltNext` / `timeline.musicAltPrev` (stacked takes on the selected music piece; Alt+] / Alt+[ route there when no clip is selected) and `timeline.altPickFinal` (clip alternates, UX-clip-alternates: cycle the stacked shots/takes of the selected clips, even during playback; pick-final keeps the shown one; each one undo step), `timeline.handoffSend`, `timeline.handoffUse`, `timeline.handoffRevert`, `timeline.handoffUnlink` (soundtrack-piece context menu: Music Studio hand-off, UX-cross-app-handoff), `timeline.selectRight`, `timeline.selectLeft`, `timeline.selectRightRow`, `timeline.selectLeftRow` (select from the playhead, all panels or the selected clip's panel), `timeline.delete`, `timeline.rippleDelete`, `timeline.laneLock`, `timeline.laneSyncLock` (CE-sync-lock: lock/unlock or sync-lock the lane of the selected clip, or the music lane when a music piece is selected; L/Y header buttons when the label column is wide enough), `timeline.duplicate`, `timeline.disableClip` (V: disable/re-enable selected clips; stay on the timeline dimmed+hatched, not shown/heard/exported; CE-disable-clip), `timeline.insert` (`,`), `timeline.overwrite` (`.`), `timeline.replace` (F11), `timeline.fitToFill` (Shift+F11), `timeline.markProgramIn` (I on timeline), `timeline.markProgramOut` (O on timeline), `timeline.clearProgramMarks` (CE-3pt-ui: three/four-point edits from the source monitor; one undo step each; Esc cancels the ghost), `timeline.selectAll` (TimelineView `editKey`, the same function the keys use; no-op when the timeline is not editable), `timeline.copyAttributes` (Ctrl+Alt+C) and `timeline.pasteAttributes` (Ctrl+Alt+V; Paste Attributes, ED-PA: copy the selected clip, then choose attributes for the selected clips; one op `attributes.paste`, one undo step), `timeline.zoomIn`, `timeline.zoomOut`, `timeline.zoomFit` (TimelineView), `timeline.toggleGroups` (Ctrl K only, no menu row: fold or unfold every Video/Audio/Overlays/Titles/Backgrounds group; view state only, same as Alt+click on a group header), `timeline.addKeyframe` (K, TimelineView: a keyframe at the playhead for the last edited property of the selected clip or music), `timeline.addMarker` (M), `timeline.nextMarker` (Alt+Shift+Right), `timeline.prevMarker` (Alt+Shift+Left; plain Alt+Arrow still moves the selected scene), `timeline.markers` (TimelineView: project timeline markers, K10; the list panel opens from the menu), `properties.modeMontage` (Ctrl+1), `properties.modeSelection` (Ctrl+2; InspectorShell Properties mode: Montage vs Selection).

Trim mode (CE-trim-ui, local, additive; handler `useTrimModeKeys` in `TrimMode.tsx`, state in `store/trimMode.ts`): `trimMode.toggle` (Shift+T), the tools `trimMode.ripple` (B), `trimMode.roll` (N), `trimMode.slip` (Y), `trimMode.slide` (U), `trimMode.side` (Tab: outgoing/incoming edge of a ripple), `trimMode.stepBack` / `trimMode.stepForward` (`,` `.` one frame), `trimMode.stepBackTen` / `trimMode.stepForwardTen` (Shift+`,` / Shift+`.` ten frames) and dynamic `trimMode.runBack` (J), `trimMode.runStop` (K), `trimMode.runForward` (L). While trim mode is on it takes those keys in the capture phase (so `,` `.` `K` `L` do not step, insert or add keyframes); Esc takes an open gesture back, then leaves the mode. One key press or one J/L…K run is one undo step; the operations are `trim.ripple|roll|slip|slide` (CE-trim-core).

J/L cuts (CE-jl-cuts, local, additive; handlers registered by `useTrimModeKeys`, logic in `store/jlCuts.ts`, model in `shared/montage/jl.ts`): `jl.toggleJ` (Shift+J: the selected clip's sound starts 1 s before its picture; again removes it), `jl.toggleL` (Shift+L: the sound plays on 1 s after the picture; again removes it) and `jl.clear` (Ctrl K / Edit > Trim: line the sound up again). Exact values are in the Inspector group "Sound offset (J/L cut)". Operations `jl.set` and `jl.clear`; one batch is one undo step. Preview and export read the same `audioEvents`, so they mix the same.

H6 menus: Edit = Undo/Redo (labels from `undoLabel`/`redoLabel`), Duplicate, Remove from timeline, Select all, Preferences…; Trim = Split at playhead; Timeline = zoom in/out/fit, Expand/Collapse all sections; Clip = Split, Duplicate, Remove from timeline (Duplicate/Remove disabled until an item is selected); View adds Quick/Advanced (`view.modeQuick`, `view.modeAdvanced`, radio, `setUi` mode) and a checked Mixer; Playback = Play/pause, Stop, Play backwards, frame steps, Slower/Faster/Normal speed. Menus with no applicable row (outside Montage) are left out of the bar.

## Omitted for now (no menu entry, no dead row)

| Plan item (section 4) | Reason | Arrives |
|---|---|---|
| Trim: trim start/end to playhead, In/Out, ripple | No such handler exists (trims are drags in `trimDrag`; no In/Out marks in the editor) | not planned |
| Timeline: add scene, add panel, snapping, rows, groups, navigation, dock timeline | Add scene needs a scene index (`addSceneNextTo`), panel add is a dialog, snapping/rows are popover-local; not lifted | later |
| Clip: Clip properties, Replace media, Duration, Speed, Transitions, Effects, Audio | They open Properties sections / drop-replace flows with no App-level handler | later |
| Playback: Loop, Preview quality | No loop in the engine; scale is a PreviewPlayer-local select | not planned |
| View: Fullscreen checked | The fullscreen flag is held by `Header` (`window:state`), not App | later |
| Media menu: search, sort, group, duplicates, relink, collections, info, analysis | Handlers inside `MediaLibrary` / `RelinkDialog` (need selected ids or panel-local state); H7 added only Import files/folder and Open Library | not planned |
| AI menu: New chat, Chats, Smart Search, Model Manager, Local AI, Online assistant, privacy, AI jobs | Opened from inside `AssistantPanel`; no App-level handler (H7 keeps Assistant only) | not planned |
| Edit: Select matching | No such handler | not planned |
| Edit: Cut / Copy / Paste | No clip clipboard exists (confirmed in the inventory) | not planned |
| File: Import files / folder, Project properties, Close project | Import lives in `MediaLibrary`; no "no project" state in `doc` | H7 / omitted |
| File: Exit | Windows/Linux: window close; macOS app menu (H4b) | H4b |
| View: Show/Hide regions, Storyboard, Workspace presets, Toolbar… | Regions toggles, presets and the toolbar do not exist yet | W3 / H8 |
| Window: Arrange, Reset positions, presets, Startup/Detached preferences, Bring to front, Close pop-outs | Placement and presets are stage W | W2 / W3 |
| Security: Manage profiles, Authentication, Privacy, Activity log, Advanced | Open from inside `ProfileDialog` / `SecurityDialog`; no App-level handler per item (Sign out added in H7) | not planned |
| Tools: Batch processing, Extract from Browser | Section-local to Properties / Browser | not planned |
| Help: Getting started, Feature guide, Documentation, Troubleshooting, Report a problem | No page or destination exists | not planned |
| AI Enhance, AI Upscaling, Cloud providers | Not built | not planned |

## Media player (MP-1, 1.6.2)

The source-media player (`MediaPlayer.tsx`, docked or detached) plays originals and never touches the montage Preview. `player.openFile` is global (Media menu, Command Search); the other keys are component-local and live only while the player is open, registered by the player.

| Command ids | Handler |
| --- | --- |
| `player.openFile` | `App.openPlayerFile` (pick a file, open the player; no project needed) |
| `player.open` | `App.openMediaPlayer` (Home tile / Command Search: the player's start panel with Open file(s), Open from Library and session-only recents; no project needed) |
| `player.playPause`, `player.stop`, `player.next`, `player.previous`, `player.seekBack`, `player.seekForward`, `player.stepBack`, `player.stepForward` | `MediaPlayer.actions.*` |
| `player.slower`, `player.faster`, `player.mute`, `player.volumeUp`, `player.volumeDown`, `player.loop`, `player.abRepeat`, `player.clearMarks`, `player.repeatAll`, `player.shuffle`, `player.queue`, `player.audioTrack`, `player.subtitles`, `player.normalize`, `player.compare`, `player.compareLayout`, `player.compareAudio` | `MediaPlayer.actions.*` |
| `player.fullscreen`, `player.fit`, `player.zoomIn`, `player.zoomOut`, `player.info`, `player.detach`, `player.close` | `MediaPlayer.actions.*` |

### Player editing actions (MP-2, 1.6.2)

The player edits nothing itself. Each action below is a request to the editor window (`store/playerActions.ts`; from the detached window over `player:act`, validated by `shared/playerActions.ts`), which runs it through the app's existing operations: one undo step each, the original file never changed. `markIn`/`markOut` only set the range shown in the player (not saved anywhere).

| Command ids | Runs |
| --- | --- |
| `player.markIn`, `player.markOut`, `player.properties` | player-local (range marks; file facts panel) |
| `player.addToProject` | Library item → `App.addAssets`; other file → the scan/import handler (`importPaths`), "Add files" |
| `player.assignToPanel` | media-scope chooser (clip / scene / whole panel) → `applyDropScope` on the selected timeline clip's panel |
| `player.openInSplit` | `openSplitFile` + the marked range as an extract (Split / Trim workspace) |
| `player.sendRange` | `sendRangeToTimeline` → `addTrimmedClip` (video/pictures; `insertClips` with `in`) or `addMusicRange` (sound): the marked range as one clip, one undo step |
| `player.captureFrame` | `holdCapture` (the held frame the Library thumbnail dialog offers) |
| `player.setThumbnail` | `window.api.setThumbnail` for a Library item |
| `player.addToLibrary` | `window.api.library.import` (linked) |
| `player.showInLibrary`, `player.showInProjectMedia` | switch workspace + `store/revealRequest.ts` |
