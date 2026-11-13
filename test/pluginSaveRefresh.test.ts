// DAW-E4a2 cp1: the save refresh. Before a project is written, the running plugins' current settings replace their saved
// blobs (one undo-free setPluginSlots per changed chain); a slot main could not read (failed, version-differs, restore
// refused: absent or ok:false in the reply) keeps its old blob byte for byte; unchanged bytes send no command.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { decodeBase64, encodeBase64, makeBlob, newSlot, saveRefreshCommands, withState, type PluginSlot } from '../src/shared/plugins/pluginState'
import type { PluginDescription } from '../src/shared/plugins/scan'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

;(globalThis as unknown as { window: unknown }).window = { api: { ops: {}, library: { op: async () => ({}) } } }
const store = await import('../src/renderer/src/store/project')
const { refreshPluginStatesForSave } = await import('../src/renderer/src/store/plugins')
const { musicCommand } = await import('../src/renderer/src/store/musicEdits')

const STUB: PluginDescription = { uid: 'ABCDEF0123456789ABCDEF0123456789', name: 'Mirage Stub Gain', vendor: 'Montage Mirage Test', version: '1.0.0', format: 'VST3', category: 'effect', layouts: [] }
const OLD = new TextEncoder().encode('gain=0.50')
const NEW = new TextEncoder().encode('gain=0.25')

function section(): MusicSection {
  let s = emptyMusicSection()
  for (const id of ['t1', 't2']) {
    const r = applyMusicCommand(s, { op: 'addTrack', id, name: id })
    assert.ok(r.ok)
    if (r.ok) s = r.section
  }
  const slot = (id: string): PluginSlot => withState(newSlot(id, STUB), makeBlob(OLD, '1.0.0'))
  for (const [target, slots] of [['t1', [slot('a'), slot('b')]], ['t2', [slot('c')]], ['@master', [slot('m')]]] as const) {
    const r = applyMusicCommand(s, { op: 'setPluginSlots', target, slots: [...slots] })
    assert.ok(r.ok, r.ok ? '' : r.reason)
    if (r.ok) s = r.section
  }
  return s
}

function fresh(): void {
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  store.load({ ...p, music: section() } as never, 'C:/p.montage.json')
  store.markSaved('C:/p.montage.json')
}
const music = (): MusicSection => (store.getState().project as unknown as { music: MusicSection }).music
const chainOf = (s: MusicSection, chain: string): PluginSlot[] =>
  (chain === '@master' ? s.master.pluginSlots : s.tracks.find((t) => t.id === chain)!.pluginSlots) as PluginSlot[]
const item = (chain: string, slotId: string, bytes: Uint8Array) => ({ chain, slotId, ok: true, data: encodeBase64(bytes), pluginVersion: '1.0.0' })

test('a save writes the fresh blob; failed / not-read slots keep theirs byte for byte; no undo step, history kept', async () => {
  fresh()
  musicCommand({ op: 'setPluginSlots', target: 't2', slots: chainOf(music(), 't2').map((x) => ({ ...x, mix: 0.5 })), label: 'Change plugin dry/wet' })
  const undoBefore = store.getHistory().undo.map((s) => s.label)
  const before = JSON.parse(JSON.stringify(music())) as MusicSection
  const reply = { ok: true, items: [
    item('t1', 'a', NEW),
    { chain: 't1', slotId: 'b', ok: false, message: 'Mirage Stub Gain: its current settings could not be read, so the settings saved before are kept.' },
    // 'c' (t2) absent: version-differs / restore refused slots are never read by main
    item('@master', 'm', NEW),
  ] }
  const n = await refreshPluginStatesForSave({ capture: async () => reply })
  assert.equal(n, 2)
  const after = music()
  assert.deepEqual(decodeBase64(chainOf(after, 't1')[0]!.state!.data), NEW)
  assert.deepEqual(decodeBase64(chainOf(after, '@master')[0]!.state!.data), NEW)
  assert.equal(JSON.stringify(chainOf(after, 't1')[1]), JSON.stringify(chainOf(before, 't1')[1]))
  assert.equal(JSON.stringify(chainOf(after, 't2')), JSON.stringify(chainOf(before, 't2')))
  assert.deepEqual(store.getHistory().undo.map((s) => s.label), undoBefore, 'no "Save plugin settings" step, earlier steps kept')
  // undo of the earlier step still works (its whole-section replace restores the pre-step section)
  store.undo()
  assert.equal(chainOf(music(), 't2')[0]!.mix, 1)
})

test('unchanged state sends no command; a project without plugin slots never asks main', async () => {
  fresh()
  let runs = 0
  const n = await refreshPluginStatesForSave({ capture: async () => ({ ok: true, items: [item('t1', 'a', OLD), item('t2', 'c', OLD)] }), run: () => { runs++; return null } })
  assert.equal(n, 0)
  assert.equal(runs, 0)
  let asked = 0
  const p = store.emptyProject({ ...DEFAULT_RENDER_SETTINGS, layout: 1 })
  store.load({ ...p, music: emptyMusicSection() } as never, null)
  assert.equal(await refreshPluginStatesForSave({ capture: async () => { asked++; return { ok: true, items: [] } } }), 0)
  assert.equal(asked, 0)
})

test('a malformed or refused reply changes nothing; bad items are skipped', async () => {
  fresh()
  const s = music()
  assert.deepEqual(saveRefreshCommands(s, { ok: false, error: 'Montage Maker is locked.' }), [])
  assert.deepEqual(saveRefreshCommands(s, null), [])
  assert.deepEqual(saveRefreshCommands(s, { ok: true, items: [{ chain: 't1', slotId: 'a', ok: true, data: '%%%', pluginVersion: '1.0.0' }, { chain: 'nope', slotId: 'a', ok: true, data: encodeBase64(NEW), pluginVersion: '1.0.0' }] }), [])
  const before = JSON.stringify(music())
  assert.equal(await refreshPluginStatesForSave({ capture: async () => { throw new Error('gone') } }), 0)
  assert.equal(JSON.stringify(music()), before)
})
