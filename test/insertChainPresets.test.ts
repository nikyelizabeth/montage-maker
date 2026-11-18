import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  addInsertChainPreset, applyInsertChainCommand, captureInsertChain, chainChipLabels,
  emptyInsertChainStore, parseInsertChainStore, removeInsertChainPreset
} from '../src/shared/music/insertChainPresets'
import { emptyMusicSection } from '../src/shared/music/model'

function sectionWithInserts() {
  const s = emptyMusicSection()
  return {
    ...s,
    tracks: [{
      id: 't1', name: 'Vox', type: 'audio' as const, gainDb: 0, pan: 0, mute: false, solo: false,
      inserts: [
        { id: 'i1', type: 'deEsser' as const, bypass: false, mix: 1, params: [6000, -30, 6, 60, 0, 0] },
        { id: 'i2', type: 'compressor' as const, bypass: false, mix: 1, params: [-18, 3, 10, 100, 4, 2] }
      ]
    }]
  }
}

describe('insertChainPresets', () => {
  it('captures, saves, applies and removes a chain', () => {
    const section = sectionWithInserts()
    const cap = captureInsertChain(section, 't1', { id: 'p1', name: 'Vocal chain', savedAt: '2026-11-17T00:00:00.000Z' })
    assert.equal(cap.ok, true)
    if (!cap.ok) return
    assert.deepEqual(chainChipLabels(cap.preset.inserts), ['De-ess', 'Comp'])
    let store = emptyInsertChainStore()
    const add = addInsertChainPreset(store, cap.preset)
    assert.equal(add.ok, true)
    if (!add.ok) return
    store = add.store
    assert.equal(parseInsertChainStore(store)?.presets.length, 1)
    const clash = addInsertChainPreset(store, { ...cap.preset, id: 'p2' })
    assert.equal(clash.ok, false)
    if (clash.ok) return
    assert.equal(clash.exists, true)
    const cmd = applyInsertChainCommand(section, cap.preset, 't1')
    assert.equal(cmd.ok, true)
    if (!cmd.ok) return
    assert.equal(cmd.command.op, 'setInserts')
    const del = removeInsertChainPreset(store, 'p1')
    assert.equal(del.ok, true)
    if (!del.ok) return
    assert.equal(del.store.presets.length, 0)
  })

  it('refuses empty chains and folders', () => {
    const s = emptyMusicSection()
    const empty = captureInsertChain(s, 'missing', { id: 'p1', name: 'X', savedAt: '2026-11-17T00:00:00.000Z' })
    assert.equal(empty.ok, false)
    const folder = {
      ...s,
      tracks: [{ id: 'f1', name: 'Folder', type: 'folder' as const, gainDb: 0, pan: 0, mute: false, solo: false }]
    }
    const bad = captureInsertChain(folder, 'f1', { id: 'p1', name: 'X', savedAt: '2026-11-17T00:00:00.000Z' })
    assert.equal(bad.ok, false)
  })
})
