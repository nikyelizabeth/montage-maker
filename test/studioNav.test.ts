import { test } from 'node:test'
import assert from 'node:assert/strict'
import { navFor, parsePinned, NAV_DESTS } from '../src/shared/navModel'
import { commandForKey, scopeActive, shortcutTable } from '../src/shared/shortcuts'
import { COMMANDS, commandById, commandState, validateCommands, type CommandContext, type CommandDef } from '../src/shared/commands'
import { headerLayout, HEADER_WIDTHS } from '../src/shared/headerLayout'
import { switchStudioLayouts } from '../src/shared/workspaceMode'
import { DEFAULT_UI, DEFAULT_MODE_LAYOUT, type UiPrefs } from '../src/shared/types'
import { normalizeStudios } from '../src/shared/layoutPrefs'
import { MENU_MODEL, menuCommandIds } from '../src/shared/menuModel'

const off = { musicStudio: false }
const on = { musicStudio: true }

test('video-only: every current tab is still there, in today\'s order, and no DAW destination is drawn', () => {
  const n = navFor({ studio: 'video', flags: off })
  assert.deepEqual(n.tabs, ['montage', 'library', 'convert', 'split', 'jobs', 'documents', 'browser'])
  assert.deepEqual(n.overflow, [])
  // preservation: each of them still has its workspace command
  for (const id of n.tabs) assert.ok(commandById(`workspace.${id}`), id)
})

test('universal places are in every studio; context destinations follow the studio', () => {
  for (const studio of ['video', 'music', 'combined'] as const) {
    for (const flags of [off, on]) {
      const t = navFor({ studio, flags }).tabs
      for (const u of ['library', 'convert', 'jobs', 'browser']) assert.ok(t.includes(u), `${studio}/${u}`)
    }
  }
  const m = navFor({ studio: 'music', flags: on })
  assert.deepEqual(m.tabs.filter((x) => ['arrange', 'pianoRoll', 'musicMixer'].includes(x)), ['arrange', 'pianoRoll', 'musicMixer'])
  assert.ok(!m.tabs.includes('montage') && m.overflow.includes('montage'), 'video destinations stay reachable from Music through the menu')
  const c = navFor({ studio: 'combined', flags: on })
  assert.ok(c.tabs.includes('montage') && c.tabs.includes('pianoRoll'))
})

test('flag off: music destinations are never drawn nor offered, whatever the studio', () => {
  for (const studio of ['video', 'music', 'combined'] as const) {
    const n = navFor({ studio, flags: off, pinned: ['pianoRoll'] })
    const all = [...n.tabs, ...n.overflow]
    for (const d of NAV_DESTS.filter((x) => x.flag)) assert.ok(!all.includes(d.id), `${studio}/${d.id}`)
  }
})

test('pinned destinations join the bar; stored pins are validated', () => {
  assert.ok(navFor({ studio: 'music', flags: on, pinned: ['split'] }).tabs.includes('split'))
  assert.deepEqual(parsePinned(['split', 'split', 'nope', 3, 'jobs']), ['split', 'jobs'])
  assert.deepEqual(parsePinned('x'), [])
})

// ---- shortcut scopes ----------------------------------------------------------------------------------------------------

const ev = (key: string, m: { ctrl?: boolean } = {}) => ({ key, ctrlKey: !!m.ctrl, shiftKey: false, altKey: false, metaKey: false })
const def = (id: string, shortcut: string, scope?: CommandDef['scope']): CommandDef => ({ id, label: id, category: 'Timeline', handler: 'test', description: id, shortcut, ...(scope ? { scope } : {}) })
const table = shortcutTable([
  def('edit.undo', 'Mod+Z'),
  def('timeline.trim', 'T', 'video'),
  def('pianoRoll.tool', 'T', 'music'),
  def('pianoRoll.quantize', 'Q', 'music')
])
const ok = { typing: false, unlocked: true }

test('scopeActive: global everywhere; a scope in its own studio; in Combined the focused side', () => {
  assert.ok(scopeActive('global', 'music'))
  assert.ok(scopeActive('video', 'video') && !scopeActive('video', 'music'))
  assert.ok(scopeActive('music', 'music') && !scopeActive('music', 'video'))
  assert.ok(scopeActive('video', 'combined', 'video') && !scopeActive('music', 'combined', 'video'))
  assert.ok(scopeActive('music', 'combined', 'music') && !scopeActive('video', 'combined', 'music'))
})

test('the same bare key runs the command of the active workspace only', () => {
  assert.equal(commandForKey(ev('t'), 'win32', { ...ok, studio: 'video' }, undefined, table), 'timeline.trim')
  assert.equal(commandForKey(ev('t'), 'win32', { ...ok, studio: 'music' }, undefined, table), 'pianoRoll.tool')
  assert.equal(commandForKey(ev('t'), 'win32', { ...ok }, undefined, table), 'timeline.trim', 'no studio given means video')
  assert.equal(commandForKey(ev('t'), 'win32', { ...ok, studio: 'combined', focus: 'music' }, undefined, table), 'pianoRoll.tool')
  assert.equal(commandForKey(ev('t'), 'win32', { ...ok, studio: 'combined', focus: 'video' }, undefined, table), 'timeline.trim')
  // a key of the other workspace does nothing
  assert.equal(commandForKey(ev('q'), 'win32', { ...ok, studio: 'video' }, undefined, table), null)
  assert.equal(commandForKey(ev('q'), 'win32', { ...ok, studio: 'music' }, undefined, table), 'pianoRoll.quantize')
})

test('typing in a text field blocks workspace keys but not global ones; a locked app dispatches nothing', () => {
  assert.equal(commandForKey(ev('t'), 'win32', { typing: true, unlocked: true, studio: 'video' }, undefined, table), null)
  assert.equal(commandForKey(ev('z', { ctrl: true }), 'win32', { typing: true, unlocked: true, studio: 'music' }, undefined, table), null, 'edit keys stay with the field')
  assert.equal(commandForKey(ev('t'), 'win32', { typing: false, unlocked: false, studio: 'video' }, undefined, table), null)
})

test('collision rules: the same key may repeat across workspaces, never with a global key or inside one scope', () => {
  assert.deepEqual(validateCommands([def('a.one', 'T', 'video'), def('b.two', 'T', 'music')]), [])
  assert.equal(validateCommands([def('a.one', 'T', 'video'), def('b.two', 'T')]).length, 1)
  assert.equal(validateCommands([def('a.one', 'T'), def('b.two', 'T', 'music')]).length, 1)
  assert.equal(validateCommands([def('a.one', 'T', 'music'), def('b.two', 'T', 'music')]).length, 1)
  assert.deepEqual(validateCommands(), [], 'the real registry is sound')
})

test('studio commands: registered, global keys (so they work in any workspace), unlocked only', () => {
  for (const m of ['video', 'music', 'combined']) {
    const c = commandById(`studio.${m}`)!
    assert.ok(c.shortcut && !c.local && !c.scope, m)
    const base: CommandContext = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'jobs', musicStudio: true, capabilities: { assistant: true, aiModels: true } }
    assert.equal(commandState(c, base).visible, true, 'also with no montage open')
    assert.equal(commandState(c, { ...base, locked: true }).visible, false)
    // flag off (QA-1.6.2): no menu row, palette entry or key for Music / Combined; Video stays
    assert.equal(commandState(c, { ...base, musicStudio: false }).visible, m === 'video', m)
    assert.equal(commandState(c, { ...base, musicStudio: undefined }).visible, m === 'video', m)
  }
  assert.ok(menuCommandIds(MENU_MODEL).includes('studio.music'))
  assert.equal(commandForKey({ key: '2', ctrlKey: true, altKey: true, shiftKey: false, metaKey: false }, 'win32', { ...ok, studio: 'music' }), 'studio.music')
})

test('video commands are hidden in Music Studio and offered in Video and Combined', () => {
  const c = commandById('view.focusPreview')!
  const base: CommandContext = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'montage', capabilities: { assistant: true, aiModels: true } }
  assert.equal(commandState(c, base).visible, true, 'unset studio is video')
  assert.equal(commandState(c, { ...base, studio: 'video' }).visible, true)
  assert.equal(commandState(c, { ...base, studio: 'combined' }).visible, true)
  assert.equal(commandState(c, { ...base, studio: 'music' }).visible, false)
  // The scope-music keys of DAW-B9d (all bound while the Music workspace is mounted).
  const MUSIC_KEYS = ['music.playStop', 'music.loopToggle', 'music.locateBack', 'music.locateForward', 'music.deleteClips', 'music.metronomeToggle', 'music.tunerToggle']
  // UX-registry-music-transport / track-actions (F15): transport + track commands, no default keys.
  const MUSIC_TRANSPORT_TRACK = ['music.toStart', 'music.record', 'music.recoverMidi', 'music.loopIn', 'music.loopOut', 'music.muteTrack', 'music.soloTrack', 'music.armTrack', 'music.addGroupTrack', 'music.addReturnTrack',
    // DAW-E3a2: hosted effect inserts work (service slots + strip dialog).
    'music.insertPlugin',
    // MX-5c: the strip's effects dialog (built-in inserts + sends) works; chips, send bars and Ctrl K open it.
    'music.editEffects',
    // R12b-master-ui: Mastering panel (chain / gain / reference A/B match) under Mixer › Tools.
    'music.masteringPanel', 'music.editMasterEffects', 'music.masteringReferenceAB', 'music.masteringLoudnessMatch',
    // AU-mix-tools: Mix assistant (suggested levels / masking cuts, one undo step) under Mixer › Tools.
    'music.mixAssistant',
    // R12b meters: Meter options (Mixer › Tools › Meters) and the master loudness + scopes analysis switch both work.
    'music.meterOptions', 'music.masteringScopes',
    // UI-builtin-fx-editors: the effect editor commands act on the open (else first) built-in effect.
    'music.fxOpenEditor', 'music.fxBypass', 'music.fxSavePreset', 'music.fxCompareAB',
    // convolution reverb user IR: Import impulse response… reaches the reverb's IR panel (import + refusals work).
    'music.fxImportIr',
    // Acoustic Space Designer: Measure a room… opens the wizard in the reverb's IR panel (level check, sweep, result, save).
    'music.measureRoom',
    // DAW-E4a2: plugin slot settings (save refresh, relink, presets, apply/discard) work in the Plugins dialog.
    'music.pluginRelink', 'music.pluginSavePreset', 'music.pluginLoadPreset', 'music.pluginApplySaved', 'music.pluginDiscardOld',
    // DAW-E5a: plugin editor windows (show / dock / close) work through the host.
    'music.pluginEditorShow', 'music.pluginEditorDock', 'music.pluginEditorClose',
    // DAW-E7d: per-strip automation mode (mixer strip + track header buttons, recording works).
    'music.automationMode',
    // PARITY-DAW-mix-pro: memory locations panel + add-at-playhead.
    'music.memoryLocations', 'music.addMemoryLocation',
    // FIX-DAW-E8b: Controller mapping dialog (DAW-E8b learn/unbind works; the Mixer registers it).
    'music.controllerMapping',
    // FIX-R12b-input-presets-review: Band setup (Labs labs.inputPresets; RecordInputs binds it while an input is open).
    'music.bandSetup',
    // MX-2i cp3b: monitoring (speakers dim/mono/mute, talkback) works through the Monitoring panel and main's monitor control.
    'music.monitorDim', 'music.monitorMono', 'music.monitorMute', 'music.talkback',
    // MX2j: solo mode (in place / AFL / PFL) drives the live graph and the engine solo taps.
    'music.soloMode',
    // PARITY-DAW-track-punch: New track + punch marks (Transport / empty arrangement).
    'music.addAudioTrack', 'music.addInstrumentTrack', 'music.removeTrack', 'music.punchIn', 'music.punchOut', 'music.punchToggle',
    // PARITY-DAW-edit-mix: named views + Ctrl+= Editor ↔ Mix toggle.
    'music.viewArrange', 'music.viewMix', 'music.viewEdit', 'music.toggleEditMix',
    // PARITY-DAW-edit-modes: Grid / Slip / Shuffle / Spot + Spot dialog.
    'music.editModeGrid', 'music.editModeSlip', 'music.editModeShuffle', 'music.editModeSpot', 'music.spotClip',
    // R12b-G4: VCA groups (no summing, folded into members for playback and export) and mixer macros; the Mixer registers both.
    'music.addVca', 'music.addMacro',
    // MIX-v3-names-fader-trim: reset selected faders / invert polarity of selected strips (setTrack fields that already work; Mixer registers both).
    'music.mixerResetFaders', 'music.mixerInvertPolarity',
    // MIX-v3-sections-eq-gate: expand / collapse strip sections (view pref) and EQ bypass of the selected strips (setInserts; Mixer registers all three).
    'music.mixerExpandSections', 'music.mixerCollapseSections', 'music.mixerEqBypass',
    // MIX-v3-pin-search-nav: find channel (focus the search), channel list toggle, pin selected strips (view state; Mixer registers all three).
    'music.mixerFindChannel', 'music.mixerChannelNav', 'music.mixerPinSelected',
    // MIX-v3-monitor-cues: speakers A/B on the Mix page monitoring bar (existing monitor section in main; MonitorBar registers it).
    'music.monitorSpeakers',
    // MIX-v3-snapshots: save mix snapshot / recall next mix snapshot (existing mixerSnapshot commands; SnapshotPills registers both).
    'music.mixSnapshotSave', 'music.mixSnapshotNext',
    // MIX-v3-workspaces: console workspaces (layout only; mixerConsole.tsx registers them on the Mix page).
    'music.consoleMixing', 'music.consoleRecording', 'music.consoleMastering', 'music.consoleLive', 'music.consoleVocal',
    // MIX-v3-customize-clipboard: Customize panel + strip settings clipboard (mixerCustomize.tsx registers them on the Mix page).
    'music.mixerCustomize', 'music.mixerCopySettings', 'music.mixerPasteSettings', 'music.mixerPasteSpecial',
    // MIX-v3-suite-gaps: reset every strip's clip indicator + peak hold (view only; mixerCustomize.tsx registers it with More ▾).
    'music.mixerResetClips',
    // MIX-v3-sends-inserts: move the effect being edited earlier / later (InsertStrip.tsx registers them with the strips).
    'music.fxMoveEarlier', 'music.fxMoveLater',
    // MIX-v3-meters-loudness: clear the drawn master loudness history (view only; mixerViews.tsx registers it with the loudness card).
    'music.loudnessHistoryClear',
    // MIX-v3-routing-dock: routing overview + clear bus highlight (view only; mixerRouting.tsx registers both in the Tools dock).
    'music.routingOverview', 'music.routingHighlightClear',
    // MIX-v3-folders-groups: folder from selection / ungroup / groups overview (mixerFolders.tsx; the Mixer registers them).
    'music.mixerFolderFromSelection', 'music.mixerUngroupFolder', 'music.mixerGroupOverview',
    // MIX-v3-stereo-focus: fullscreen mixer (view only; mixerStereoFocus.tsx registers it on the Mix page).
    'music.mixerFullscreen',
    // MIX-v3-ref-sidechain: reference comparison (Mastering console card) + sidechain key (Inspector track section).
    'music.mixerReferenceCompare', 'music.mixerSidechain',
    // R12b-snapshots: mix A/B (the Mixer registers it).
    'music.mixAb',
    // R12b-EP2: Modulation dialog (modulators folded into automation lanes for playback and export); the Mixer registers it.
    'music.modulation',
    // R14-modulation-video-b: Modulate picture (Labs; preview/export parity tested in modulationVideoParity.test).
    'music.modulatePicture',
    // R12b-burn-audio-cd: Audio CD dialog (image writer + verifier work; the IMAPI2 burn is tested against a real result image).
    'music.audioCd',
    // R14-exchange-ui: Save / Open exchange package (main IPC + store import tested in exchangeIpc/exchangeImport.test).
    'music.exchangeSave', 'music.exchangeOpen',
    // R12b-resampling-b: record source picker (track / bus / master taps work end to end; RecordInputs registers it).
    'music.recordSource',
    // R12b-retrospective-midi-record-b: Capture MIDI (main host + transport button, harness r12b-retro-midi.mjs).
    'music.captureMidi',
    // R12b-low-latency-record-mode-b: low-latency recording toggle (engine + main wiring done; RecordInputs registers it).
    'music.lowLatencyRecord']
  // DAW-CARRY-3b1: clip edits (Arrangement keys split/duplicate; Command Search entries that run the edit or focus its Inspector field).
  const CLIP_EDITS = ['music.splitClip', 'music.duplicateClip', 'music.clipSlip', 'music.clipAnchor', 'music.clipGain', 'music.clipFades', 'music.clipStretch', 'music.transpose', 'music.clipTune', 'music.clipOfflineAdd', 'music.clipOfflineApply', 'music.clipEnvelopeClear', 'music.panLaw', 'music.showKeyboard', 'music.toggleComputerKeys',
    // FIX-UX-DAW-D16b-review: Freeze / Bounce (DAW-D9) and Cancel real-time bounce (DAW-D16b), all working features.
    'music.freezeTrack', 'music.bounceTrack', 'music.cancelBounce',
    // R14-fit-to-length-ui: Fit to length dialog (planner, apply and preview tested in fitToLength*.test).
    'music.fitToLength',
    // AU-quantize: Audio quantize dialog (pure planner + apply tested in audioQuantize.test).
    'music.audioQuantize']
  // Only DAW commands that work are registered: device setup (DAW-B6), Add audio (DAW-B7d3d) and Mix as WAV (DAW-B8); any other must not exist yet.
  assert.ok(COMMANDS.every((x) => !/^(music|daw|pianoRoll)\./.test(x.id) || x.id === 'music.deviceSetup' || x.id === 'music.pluginBrowser' || x.id === 'music.loopBrowser' || x.id === 'music.adrCues' || x.id === 'music.sfxSpotting' || x.id === 'music.dialogueConform' || x.id === 'music.spectralRepair' || x.id === 'music.postCueSheet' || x.id === 'music.performance' || x.id === 'music.addAudio' || x.id === 'music.exportWav' || x.id === 'music.importMidi' || x.id === 'music.exportMidi' || MUSIC_KEYS.includes(x.id) || MUSIC_TRANSPORT_TRACK.includes(x.id) || CLIP_EDITS.includes(x.id)), 'no DAW command is registered before it works')
})

// ---- header: the switcher costs no room it does not have ---------------------------------------------------------------

test('header: the switcher is on row 1 at 1280 and 1920, becomes one dropdown when row 1 is too tight, never a third row', () => {
  const inp = { workspace: 'montage' as const, mode: 'advanced' as const, menus: 11, dev: true, assistant: true, nameWidth: 120, reserveRight: 140, tools: [], studioSwitch: true }
  const wide = headerLayout({ ...inp, width: 1920 })
  assert.equal(wide.studio, 'full')
  assert.equal(wide.rows, 2)
  // 1280: the switcher shrinks to one dropdown so the full menu bar and the project name stay (they were there before it)
  const mid = headerLayout({ ...inp, width: 1280 })
  assert.deepEqual([mid.studio, mid.menu, mid.showName, mid.rows], ['menu', 'full', true, 2])
  // the real bar has 13 menus: the menu bar still outranks the switcher's width (the name gives way, as it always did first)
  const real = headerLayout({ ...inp, menus: 13, width: 1280 })
  assert.deepEqual([real.studio, real.menu, real.showName], ['menu', 'full', false])
  // fewer menus (e.g. outside the montage): the segmented control fits at 1280
  assert.equal(headerLayout({ ...inp, menus: 7, width: 1280 }).studio, 'full')
  const tight = headerLayout({ ...inp, width: 760 })
  assert.ok(tight.studio === 'menu' || tight.studio === 'full')
  assert.equal(headerLayout({ ...inp, width: 300 }).studio, 'menu')
  assert.equal(headerLayout({ ...inp, studioSwitch: false, width: 1280 }).studio, 'none')
  assert.ok(HEADER_WIDTHS.studio.menu < HEADER_WIDTHS.studio.full)
})

// ---- per-workspace layout ----------------------------------------------------------------------------------------------

const ui = (over: Partial<UiPrefs> = {}): UiPrefs => ({ ...DEFAULT_UI, ...over })

test('layouts: leaving a studio saves its layout, entering one restores its own; a new studio keeps the current one', () => {
  const wide = { ...DEFAULT_MODE_LAYOUT, left: 700 }
  const a = ui({ mode: 'advanced', advanced: wide })
  const toMusic = switchStudioLayouts(a, 'video', 'music')
  assert.equal(toMusic.workspaceMode, 'music')
  assert.deepEqual(toMusic.advanced, wide, 'never visited: layout unchanged')
  assert.deepEqual(toMusic.studios?.video?.advanced, wide)
  // change music's layout, go back to video, then to music again
  const edited = { ...toMusic, mode: 'quick' as const, quick: { ...DEFAULT_MODE_LAYOUT, bottom: 300 } }
  const toVideo = switchStudioLayouts(edited, 'music', 'video')
  assert.equal(toVideo.mode, 'advanced')
  assert.deepEqual(toVideo.advanced, wide, 'video restored exactly')
  const again = switchStudioLayouts(toVideo, 'video', 'music')
  assert.equal(again.mode, 'quick')
  assert.equal(again.quick.bottom, 300)
  // a switch to the same studio is a no-op
  assert.equal(switchStudioLayouts(toVideo, 'video', 'video').advanced, toVideo.advanced)
})

test('layouts persist per profile through settings normalisation, and junk is dropped', () => {
  const saved = switchStudioLayouts(ui({ mode: 'advanced', advanced: { ...DEFAULT_MODE_LAYOUT, left: 600 } }), 'video', 'music')
  const back = normalizeStudios(JSON.parse(JSON.stringify(saved.studios)))
  assert.equal(back?.video?.advanced.left, 600)
  assert.equal(normalizeStudios(undefined), undefined)
  assert.equal(normalizeStudios('x' as never), undefined)
  const junk = normalizeStudios({ video: { mode: 'x', quick: 5, advanced: { left: 99999 } }, bogus: {} } as never)
  assert.equal(junk?.video?.mode, 'quick')
  assert.ok((junk?.video?.advanced.left ?? 0) <= 2000)
  assert.ok(!('bogus' in (junk ?? {})))
})
