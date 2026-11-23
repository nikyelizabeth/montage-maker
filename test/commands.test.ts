import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { COMMANDS, commandById, commandState, isCommandId, shortcutGroups, validateCommands, type CommandContext } from '../src/shared/commands'
import { allToolIds } from '../src/shared/toolbarModel'
import { MENU_MODEL, menuCommandIds, unresolvedMenuIds } from '../src/shared/menuModel'
import { registerCommand, runCommand, clearCommands, hasBinding, unboundCommandWhy } from '../src/renderer/src/store/commands'

const base: CommandContext = {
  locked: false,
  projectLocked: false,
  projectProtected: false,
  projectEncrypted: false,
  windowsOpen: false,
  workspace: 'montage',
  capabilities: { assistant: true, aiModels: true }
}
const state = (id: string, over: Partial<CommandContext> = {}) => commandState(commandById(id)!, { ...base, ...over })

test('command table is sound: unique ids, parsable accelerators, no global collisions', () => {
  assert.deepEqual(validateCommands(), [])
})

test('POLISH-plugins-dialog: Plugins… sits under Tools (same group as its menu), not View', () => {
  const c = commandById('music.pluginBrowser')
  assert.ok(c)
  assert.equal(c!.category, 'Tools')
  assert.equal(c!.label, 'Plugins…')
  // Ctrl K shows label + category as "Plugins… Tools" (CommandSearch small category).
  assert.equal(`${c!.label} ${c!.category}`, 'Plugins… Tools')
})

test('REACH-15: Audio device setup… is under View (Music / Music Video)', () => {
  const c = commandById('music.deviceSetup')
  assert.ok(c)
  assert.equal(c!.category, 'View')
  assert.equal(c!.label, 'Audio device setup…')
  const view = menuCommandIds(MENU_MODEL.filter((m) => m.id === 'view'))
  assert.ok(view.includes('music.deviceSetup'))
})

test('REACH-16: Play / stop music and Record MIDI are under Edit › Playback (Music / Music Video)', () => {
  const play = commandById('music.playStop')
  const rec = commandById('music.record')
  assert.ok(play)
  assert.ok(rec)
  assert.equal(play!.category, 'Playback')
  assert.equal(rec!.category, 'Playback')
  assert.equal(play!.label, 'Play / stop music')
  assert.equal(rec!.label, 'Record MIDI on the selected track')
  const edit = menuCommandIds(MENU_MODEL.filter((m) => m.id === 'edit'))
  assert.ok(edit.includes('music.playStop'))
  assert.ok(edit.includes('music.record'))
})

test('validateCommands catches duplicates and collisions', () => {
  const a = { ...COMMANDS[0] }
  const b = { ...COMMANDS[1], id: 'file.other', shortcut: a.shortcut ?? 'Mod+N' }
  const problems = validateCommands([a, a, b])
  assert.ok(problems.some((p) => p.startsWith('duplicate id')))
  assert.ok(problems.some((p) => p.includes('share')))
})

test('every menu entry resolves to a registered command; unresolved ids are reported', () => {
  const known = new Set(COMMANDS.map((c) => c.id))
  assert.deepEqual(unresolvedMenuIds(known), [])
  assert.deepEqual(unresolvedMenuIds(known, [{ id: 'x', label: 'X', items: [{ command: 'nope.nothing' }] }]), ['nope.nothing'])
})

test('a command appears at most once within one menu', () => {
  for (const m of MENU_MODEL) {
    const ids = menuCommandIds([m])
    assert.equal(new Set(ids).size, ids.length, m.id)
  }
})

test('local commands in menus only apply in the Montage workspace', () => {
  for (const id of menuCommandIds()) {
    const d = commandById(id)
    // player.* keys are bound only while the media player is open (the menu omits rows without a binding), in any workspace.
    // music.* locals (Edit › Music clip) are scoped by studio:music+combined / scope music, not workspace:montage.
    if (d?.local && !id.startsWith('player.') && d.scope !== 'music') assert.ok(d.needs?.includes('workspace:montage'), id)
  }
})

test('H6 menus: selection-dependent rows are disabled without a selection; other workspaces hide the timeline menus', () => {
  const dup = commandById('timeline.duplicate')!
  assert.deepEqual(commandState(dup, base), { visible: true, enabled: false, why: 'Select an item on the timeline first' })
  assert.equal(commandState(dup, { ...base, clipSelected: true }).enabled, true)
  assert.equal(commandState(dup, { ...base, workspace: 'library', clipSelected: true }).visible, false)
  assert.equal(commandState(commandById('timeline.split')!, base).enabled, true)
  for (const id of ['playback.stop', 'timeline.zoomIn', 'preview.playPause']) assert.equal(commandState(commandById(id)!, { ...base, workspace: 'jobs' }).visible, false, id)
})

test('menu row: Player, Browser and Security are not top-level menus; their items sit in Media, Tools and Edit', () => {
  const menu = (id: string) => menuCommandIds(MENU_MODEL.filter((m) => m.id === id))
  const top = MENU_MODEL.map((m) => m.id)
  for (const gone of ['player', 'browser', 'security']) assert.ok(!top.includes(gone), gone)
  // Player: every player.* row is in Media (the former Player menu is its last group).
  const players = menuCommandIds().filter((id) => id.startsWith('player.'))
  assert.ok(players.length >= 40)
  for (const id of players) assert.ok(menu('media').includes(id), id)
  // Browser: nothing left in File; all of them under Tools (Browser submenu).
  for (const id of ['file.newBrowserWindow', 'browser.newPrivateWindow', 'browser.privateToggle', 'browser.history', 'workspace.browser']) {
    assert.ok(!menu('file').includes(id), id)
    assert.ok(menu('tools').includes(id), id)
  }
  // Security: under Edit next to Preferences.
  for (const id of ['security.lockNow', 'security.open', 'profile.open', 'security.signOut', 'project.unlock', 'project.lock', 'project.protect', 'project.changePassword', 'project.recovery', 'project.removePassword', 'project.collect', 'prefs.open']) {
    assert.ok(menu('edit').includes(id), id)
  }
})

test('menu row: top level is File Edit View Media AI Tools Window Help; Trim, Timeline, Clip, Playback are Edit submenus and keep every command', () => {
  assert.deepEqual(MENU_MODEL.map((m) => m.label), ['File', 'Edit', 'View', 'Media', 'AI', 'Tools', 'Window', 'Help'])
  const edit = menuCommandIds(MENU_MODEL.filter((m) => m.id === 'edit'))
  const view = menuCommandIds(MENU_MODEL.filter((m) => m.id === 'view'))
  const old = ['timeline.split', 'timeline.bladeSelected', 'timeline.bladeAll', 'timeline.bladeTool', 'timeline.selectRight', 'timeline.selectLeft', 'timeline.selectRightRow', 'timeline.selectLeftRow',
    'timeline.zoomIn', 'timeline.zoomOut', 'timeline.zoomFit', 'timeline.addMarker', 'timeline.prevMarker', 'timeline.nextMarker', 'timeline.markers', 'timeline.duplicate', 'timeline.delete',
    'clip.addTransition', 'text.addTitle', 'render.fitToMusic', 'timeline.addKeyframe', 'preview.playPause', 'playback.stop', 'playback.reverse', 'preview.stepBack', 'preview.stepForward',
    'playback.slower', 'playback.faster', 'playback.normal']
  for (const id of old) assert.ok(edit.includes(id), id)
  for (const id of ['view.expandSections', 'view.collapseSections']) assert.ok(view.includes(id), id)
  const subs = (MENU_MODEL.find((m) => m.id === 'edit')!.items).flatMap((n) => ('submenu' in n ? [n.submenu] : []))
  for (const s of ['Trim', 'Timeline', 'Clip', 'Playback', 'Music clip', 'Arrangement']) assert.ok(subs.includes(s), s)
})

test('H7 menus: Media, Preferences sign-out and Help shortcuts resolve; import follows the project lock; AI follows the capability', () => {
  const menu = (id: string) => menuCommandIds(MENU_MODEL.filter((m) => m.id === id))
  assert.deepEqual(menu('media').slice(0, 11), [
    'media.importFiles',
    'media.importFolder',
    'media.fromLibrary',
    'media.insertColourBars',
    'media.insertSolidMatte',
    'media.insertGradientMatte',
    'media.insertCountdown',
    'media.insertCredits',
    'media.addThreeDModel',
    'music.addAudio',
    'music.importMidi'
  ])
  assert.ok(menu('edit').includes('security.signOut'))
  assert.ok(menu('help').includes('help.shortcuts'))
  assert.equal(state('media.importFiles', { projectLocked: true }).enabled, false)
  assert.equal(state('media.importFiles', { workspace: 'library' }).enabled, true)
  assert.equal(state('security.signOut', { locked: true }).visible, false)
  assert.equal(state('ai.openAssistant', { capabilities: { assistant: false, aiModels: false } }).visible, false)
})

test('UX-music-add-audio-visible (F6/F7): Media has Add audio; Edit has Music clip + Arrangement music commands', () => {
  const menu = (id: string) => menuCommandIds(MENU_MODEL.filter((m) => m.id === id))
  assert.ok(menu('media').includes('music.addAudio'))
  for (const id of ['music.splitClip', 'music.deleteClips', 'music.duplicateClip', 'music.clipGain', 'music.clipFades', 'music.clipEnvelopeClear']) {
    assert.ok(menu('edit').includes(id), id)
  }
  assert.ok(menu('edit').includes('music.panLaw'))
})

test('FIX-UX-music-commands-studio-scope-review: Media has Import MIDI after Add audio (also in File › Import); hidden in Video, shown in Music and Music Video', () => {
  const media = menuCommandIds(MENU_MODEL.filter((m) => m.id === 'media'))
  assert.equal(media.indexOf('music.importMidi'), media.indexOf('music.addAudio') + 1)
  assert.ok(menuCommandIds(MENU_MODEL.filter((m) => m.id === 'file')).includes('music.importMidi'))
  for (const id of ['music.importMidi', 'music.addAudio']) {
    assert.equal(state(id, { musicStudio: true, studio: 'video' }).visible, false, `${id} hidden in Video`)
    assert.equal(state(id, { musicStudio: true, studio: 'music' }).visible, true, `${id} shown in Music`)
    assert.equal(state(id, { musicStudio: true, studio: 'combined' }).visible, true, `${id} shown in Music Video`)
  }
})

test('Edit > Mixer holds the effect commands; hidden in Video, shown in Music and Music Video', () => {
  const ids = ['music.editEffects', 'music.fxOpenEditor', 'music.fxBypass', 'music.fxSavePreset', 'music.fxCompareAB']
  const edit = MENU_MODEL.find((m) => m.id === 'edit')!
  const mixer = edit.items.find((n) => 'submenu' in n && n.submenu === 'Mixer')
  assert.ok(mixer && 'items' in mixer)
  assert.deepEqual(menuCommandIds([{ ...edit, items: mixer.items }]), ids)
  for (const id of ids) {
    assert.equal(state(id, { musicStudio: true, studio: 'video' }).visible, false, `${id} hidden in Video`)
    assert.equal(state(id, { musicStudio: true, studio: 'music' }).visible, true, `${id} shown in Music`)
    assert.equal(state(id, { musicStudio: true, studio: 'combined' }).visible, true, `${id} shown in Music Video`)
  }
})

test('shortcut list is generated from the registry, formatted per platform, with no duplicates', () => {
  const win = shortcutGroups('win32')
  const rows = win.flatMap((g) => g.rows)
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
  assert.deepEqual(rows.find((r) => r.id === 'edit.redo')?.keys, ['Ctrl+Y', 'Ctrl+Shift+Z'])
  assert.ok(rows.some((r) => r.id === 'help.tutorial' && r.keys[0] === 'F1'))
  assert.ok(!rows.some((r) => r.id === 'file.cover'))
  const mac = shortcutGroups('darwin').flatMap((g) => g.rows)
  assert.notDeepEqual(mac.find((r) => r.id === 'file.save')?.keys, rows.find((r) => r.id === 'file.save')?.keys)
})

test('UI-2: menus, toolbar, Command Search and hotkeys run the same commands (walk COMMANDS)', () => {
  const ids = new Set(COMMANDS.map((c) => c.id))
  // every surface only names registered commands
  for (const id of menuCommandIds()) assert.ok(ids.has(id), `menu: ${id}`)
  for (const id of allToolIds()) assert.ok(ids.has(id), `toolbar: ${id}`)
  // every surface dispatches through the one runCommand(id) entry; none has its own handler table
  for (const f of ['Header.tsx', 'CommandSearch.tsx', '../useShortcuts.ts', 'MenuBar.tsx']) {
    const src = readSource(new URL('../src/renderer/src/components/' + f, import.meta.url))
    if (f === 'MenuBar.tsx') assert.ok(!/addEventListener\('keydown'[^]*COMMANDS/.test(src), f)
    else assert.ok(src.includes('runCommand'), f)
  }
  // a command with a shortcut is reachable by menu or toolbar or search (search lists every visible command)
  const search = readSource(new URL('../src/renderer/src/components/CommandSearch.tsx', import.meta.url))
  assert.ok(search.includes('COMMANDS') || search.includes('searchCommands') || search.includes('commandSearch'))
  // Header never draws a third row any more (header <= 56 px)
  const hdr = readSource(new URL('../src/renderer/src/components/Header.tsx', import.meta.url))
  assert.ok(!hdr.includes('header-row3'))
})

test('the command map document lists every command id', () => {
  const doc = readSource(new URL('../docs/spec/2026-11-03-ui-command-map.md', import.meta.url))
  for (const c of COMMANDS) assert.ok(doc.includes('`' + c.id + '`'), `${c.id} missing from the command map`)
})

test('descriptors name no project or path text', () => {
  for (const c of COMMANDS) assert.ok(!/\\|\.(mmproj|mp4|mov)\b/i.test(c.label + c.description), c.id)
})

test('locked app hides every command that needs unlocked', () => {
  for (const c of COMMANDS.filter((x) => x.needs?.includes('unlocked'))) assert.equal(commandState(c, { ...base, locked: true }).visible, false, c.id)
})

test('project lock state: writable items disabled, password items switch', () => {
  assert.equal(state('file.save').enabled, true)
  const locked = state('file.save', { projectLocked: true })
  assert.equal(locked.enabled, false)
  assert.equal(locked.why, 'The project is locked')
  assert.equal(state('project.unlock').visible, false)
  assert.equal(state('project.unlock', { projectLocked: true }).visible, true)
  assert.equal(state('project.protect').visible, true)
  assert.equal(state('project.protect', { projectProtected: true }).visible, false)
  assert.equal(state('project.lock').visible, false)
  assert.equal(state('project.lock', { projectProtected: true }).visible, true)
  assert.equal(state('project.lock', { projectProtected: true, projectLocked: true }).visible, false)
  assert.equal(state('file.saveUnencrypted').visible, false)
  assert.equal(state('file.saveUnencrypted', { projectEncrypted: true }).visible, true)
})

test('capability and workspace conditions', () => {
  assert.equal(state('ai.openAssistant').visible, true)
  assert.equal(state('ai.openAssistant', { capabilities: { assistant: false, aiModels: false } }).visible, false)
  assert.equal(state('view.focusPreview', { workspace: 'library' }).visible, false)
  assert.equal(state('window.dockAll').enabled, false)
  assert.equal(state('window.dockAll', { windowsOpen: true }).enabled, true)
})

test('checked comes from the supplied context only', () => {
  assert.equal(state('view.mixer').checked, undefined)
  assert.equal(state('view.mixer', { checked: { 'view.mixer': true } }).checked, true)
})

test('isCommandId is a closed list', () => {
  assert.equal(isCommandId('file.save'), true)
  assert.equal(isCommandId('file.nope'), false)
  assert.equal(isCommandId(42), false)
})

test('store: unknown ids are refused, last registration wins, unregister only removes its own', async () => {
  clearCommands()
  assert.throws(() => registerCommand('nope.nothing', { run: () => {} }))
  const calls: string[] = []
  const off1 = registerCommand('file.save', { run: () => void calls.push('a') })
  const off2 = registerCommand('file.save', { run: () => void calls.push('b') })
  assert.equal(await runCommand('file.save'), true)
  off1()
  assert.equal(hasBinding('file.save'), true)
  off2()
  assert.equal(hasBinding('file.save'), false)
  assert.equal(await runCommand('file.save'), false)
  assert.deepEqual(calls, ['b'])
  void MENU_MODEL
})

test('E8b R1: unbound Controller mapping is unavailable with Open the Mixer first', () => {
  clearCommands()
  assert.equal(hasBinding('music.controllerMapping'), false)
  assert.equal(unboundCommandWhy('music.controllerMapping'), 'Open the Mixer first')
  assert.equal(unboundCommandWhy('file.save'), 'Not available right now')
})

test('R12b M4: Band setup is in the registry, hidden while Labs input presets is off, shown (and bound only with an open input) when on', () => {
  const c = commandById('music.bandSetup')
  assert.ok(c, 'music.bandSetup is registered')
  const ctx = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'montage', studio: 'music' as const, musicStudio: true, capabilities: { assistant: false, aiModels: false } }
  assert.equal(commandState(c!, ctx).visible, false, 'Labs off: hidden')
  assert.equal(commandState(c!, { ...ctx, inputPresets: false }).visible, false)
  assert.equal(commandState(c!, { ...ctx, inputPresets: true }).visible, true)
  assert.equal(commandState(c!, { ...ctx, inputPresets: true, studio: 'video' }).visible, false, 'not in the Video studio')
  assert.equal(commandState(c!, { ...ctx, inputPresets: true, projectLocked: true }).enabled, false)
  clearCommands()
  assert.equal(hasBinding('music.bandSetup'), false)
  assert.equal(unboundCommandWhy('music.bandSetup'), 'Open an audio input and the Mixer first')
})

test('music transport needs: engine and record target disable with a reason; unknown counts as met', () => {
  const on = { musicStudio: true, studio: 'music' as const }
  assert.equal(state('music.toStart', { ...on, audioEngineReady: false }).enabled, false)
  assert.equal(state('music.toStart', { ...on, audioEngineReady: false }).why, 'The audio engine is not ready')
  assert.equal(state('music.loopIn', { ...on, audioEngineReady: true }).enabled, true)
  assert.equal(state('music.record', { ...on, audioEngineReady: true, musicRecordable: false }).why, 'Select one MIDI or instrument track to record')
  assert.equal(state('music.record', { ...on, audioEngineReady: true, musicRecordable: true }).enabled, true)
  assert.equal(state('music.loopOut', on).enabled, true)
  assert.equal(state('music.record', on).enabled, true)
})

test('music.recoverMidi is findable in Music Studio (Ctrl K / Media) and hidden elsewhere', () => {
  const c = COMMANDS.find((x) => x.id === 'music.recoverMidi')
  assert.ok(c, 'music.recoverMidi is registered')
  assert.equal(c!.category, 'Media')
  assert.equal(c!.label, 'Recover MIDI takes…')
  const on = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'montage' as const, studio: 'music' as const, musicStudio: true, capabilities: { assistant: false, aiModels: false } }
  assert.equal(commandState(c!, on).visible, true)
  assert.equal(commandState(c!, on).enabled, true)
  assert.equal(commandState(c!, { ...on, studio: 'video' }).visible, false)
  assert.equal(commandState(c!, { ...on, musicStudio: false }).visible, false)
})
