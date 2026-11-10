import test from 'node:test'
import assert from 'node:assert/strict'
import { COMMANDS, validateCommands } from '../src/shared/commands'
import { keymapHydrationPlan, parseKeymapState } from '../src/shared/keymap'
import {
  KEYMAP_PRESETS,
  applyOverlay,
  cleanOverlay,
  exportKeymap,
  findConflicts,
  importKeymap,
  setBinding,
  stateFromPreset
} from '../src/renderer/src/store/keymap'

test('built-in presets: every overlay id exists and applies without conflicts', () => {
  for (const p of KEYMAP_PRESETS) {
    const list = applyOverlay(COMMANDS, p.overlay)
    const conflicts = findConflicts(list)
    assert.equal(conflicts.length, 0, `${p.id}: ${JSON.stringify(conflicts)}`)
    for (const id of Object.keys(p.overlay)) assert.ok(COMMANDS.some((c) => c.id === id), `${p.id} unknown ${id}`)
  }
})

test('default Mirage map still passes validateCommands', () => {
  assert.deepEqual(validateCommands(applyOverlay(COMMANDS, stateFromPreset('default').overlay)), [])
})

test('color-timeline remaps blade tool to B and keeps no conflicts', () => {
  const list = applyOverlay(COMMANDS, stateFromPreset('color-timeline').overlay)
  const blade = list.find((c) => c.id === 'timeline.bladeTool')
  assert.equal(blade?.shortcut, 'B')
  assert.equal(findConflicts(list).length, 0)
})

test('findConflicts reports a shared global accelerator', () => {
  const bad = applyOverlay(COMMANDS, {
    'file.save': { shortcut: 'Mod+O' }
  })
  const conflicts = findConflicts(bad)
  assert.ok(conflicts.some((c) => c.commandIds.includes('file.save') && c.commandIds.includes('file.open')))
})

test('export / import round-trip', () => {
  const state = stateFromPreset('pro-audio')
  const text = exportKeymap(state)
  const res = importKeymap(text)
  assert.equal(res.ok, true)
  if (!res.ok) return
  assert.equal(res.state.activePresetId, 'pro-audio')
  assert.equal(res.state.overlay['music.metronomeToggle']?.shortcut, 'Mod+M')
})

test('import refuses a map with conflicts', () => {
  const text = exportKeymap({
    version: 1,
    activePresetId: 'custom',
    overlay: { 'file.save': { shortcut: 'Mod+O' } }
  })
  const res = importKeymap(text)
  assert.equal(res.ok, false)
  if (res.ok) return
  assert.match(res.error, /conflict/i)
})

test('import refuses garbage', () => {
  assert.equal(importKeymap('not-json').ok, false)
  assert.equal(importKeymap('{"version":99}').ok, false)
})

test('cleanOverlay drops unknown ids and bad accelerators', () => {
  const cleaned = cleanOverlay({
    'file.save': { shortcut: 'Mod+S' },
    'no.such': { shortcut: 'Mod+X' },
    'file.open': { shortcut: 'NotAKey' }
  })
  assert.deepEqual(Object.keys(cleaned).sort(), ['file.save'])
})

test('setBinding marks custom when leaving a preset', () => {
  const base = stateFromPreset('default')
  const next = setBinding(base, 'file.save', { shortcut: 'Mod+Alt+S' })
  assert.equal(next.activePresetId, 'custom')
  assert.equal(next.overlay['file.save']?.shortcut, 'Mod+Alt+S')
  const back = setBinding(next, 'file.save', null)
  assert.equal(back.activePresetId, 'default')
})

test('preset names are neutral (no trademarked product names)', () => {
  for (const p of KEYMAP_PRESETS) {
    assert.equal(/premiere|resolve|pro\s*tools|logic|ableton|final\s*cut/i.test(p.name), false, p.name)
  }
})

test('parseKeymapState refuses corrupt / wrong-version maps', () => {
  assert.equal(parseKeymapState(null), null)
  assert.equal(parseKeymapState('x'), null)
  assert.equal(parseKeymapState({ version: 99, activePresetId: 'default', overlay: {} }), null)
  assert.equal(parseKeymapState([{ version: 1 }]), null)
  // Bad overlay shape is cleaned to empty, not a hard refuse (version still valid).
  const cleaned = parseKeymapState({ version: 1, overlay: [] })
  assert.ok(cleaned)
  assert.deepEqual(cleaned?.overlay, {})
  const ok = parseKeymapState({
    version: 1,
    activePresetId: 'pro-audio',
    overlay: { 'music.metronomeToggle': { shortcut: 'Mod+M' }, 'no.such': { shortcut: 'X' } }
  })
  assert.ok(ok)
  assert.equal(ok?.activePresetId, 'pro-audio')
  assert.deepEqual(Object.keys(ok!.overlay), ['music.metronomeToggle'])
})

test('keymapHydrationPlan: decoy never migrates localStorage (no leak)', () => {
  const local = JSON.stringify({
    version: 1,
    activePresetId: 'pro-audio',
    overlay: { 'music.metronomeToggle': { shortcut: 'Mod+M' } }
  })
  const plan = keymapHydrationPlan({ decoy: true, settingsKeymap: undefined, localText: local })
  assert.equal(plan.state.activePresetId, 'default')
  assert.equal(Object.keys(plan.state.overlay).length, 0)
  assert.equal(plan.migrateAndPersist, false)
  assert.equal(plan.clearLocalOnly, false)
})

test('keymapHydrationPlan: migrates localStorage once when settings lack a map', () => {
  const local = JSON.stringify({
    version: 1,
    activePresetId: 'color-timeline',
    overlay: { 'timeline.bladeTool': { shortcut: 'B' } }
  })
  const plan = keymapHydrationPlan({ decoy: false, settingsKeymap: undefined, localText: local })
  assert.equal(plan.state.activePresetId, 'color-timeline')
  assert.equal(plan.migrateAndPersist, true)
  assert.equal(plan.clearLocalOnly, true)
})

test('keymapHydrationPlan: settings win; stale localStorage only cleared', () => {
  const settings = {
    version: 1 as const,
    activePresetId: 'session-loop',
    overlay: { 'music.loopToggle': { shortcut: 'L' } }
  }
  const plan = keymapHydrationPlan({
    decoy: false,
    settingsKeymap: settings,
    localText: JSON.stringify({ version: 1, activePresetId: 'pro-audio', overlay: {} })
  })
  assert.equal(plan.state.activePresetId, 'session-loop')
  assert.equal(plan.migrateAndPersist, false)
  assert.equal(plan.clearLocalOnly, true)
})

test('normalizeUi keeps a valid keymap and drops a corrupt one', async () => {
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = await import('node:path')
  process.env.MM_STUB_USERDATA = mkdtempSync(path.join(tmpdir(), 'mm-keymap-norm-'))
  const { normalizeUi } = await import('../src/main/settings')
  const kept = normalizeUi({
    keymap: { version: 1, activePresetId: 'pro-audio', overlay: { 'music.metronomeToggle': { shortcut: 'Mod+M' } } }
  })
  assert.equal(kept.keymap?.activePresetId, 'pro-audio')
  const refused = normalizeUi({ keymap: { version: 9, activePresetId: 'x', overlay: {} } as never })
  assert.equal(refused.keymap, undefined)
})
