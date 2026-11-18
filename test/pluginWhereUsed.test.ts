import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { pluginWhereUsed, whereUsedSummary } from '../src/shared/music/pluginWhereUsed'
import { emptyMusicSection } from '../src/shared/music/model'

const slot = (id: string, uid: string, name: string) => ({
  v: 1, id, bypass: false, mix: 1,
  plugin: { format: 'VST3' as const, uid, name, vendor: 'Mirage', version: '1', category: 'effect' as const }
})

describe('pluginWhereUsed', () => {
  it('lists matching slots in the current project only', () => {
    const s = emptyMusicSection()
    const section = {
      ...s,
      tracks: [
        { id: 'a', name: 'Drum bus', type: 'group' as const, gainDb: 0, pan: 0, mute: false, solo: false, pluginSlots: [slot('s1', 'uid-tape', 'Vintage Tape')] },
        { id: 'b', name: 'Vox bus', type: 'group' as const, gainDb: 0, pan: 0, mute: false, solo: false, pluginSlots: [slot('s2', 'uid-tape', 'Vintage Tape'), slot('s3', 'uid-eq', 'Mirage EQ')] }
      ],
      master: { ...s.master, pluginSlots: [slot('sm', 'uid-tape', 'Vintage Tape')] }
    }
    const sites = pluginWhereUsed(section, { uid: 'uid-tape' })
    assert.equal(sites.length, 3)
    assert.equal(whereUsedSummary(sites), 'Drum bus · Vox bus · Master')
    assert.equal(pluginWhereUsed(section, { uid: 'uid-missing' }).length, 0)
    assert.equal(whereUsedSummary([]), 'Not used in this project')
  })
})
