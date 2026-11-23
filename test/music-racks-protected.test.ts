// MX-racksd cp4 proof: a rack is project data like any other track field. In a protected project it is sealed with the rest (no readable
// text in the file) and reopens to the identical rack and the identical compiled snapshot; a save made before racks existed (no
// `rack`) reopens and re-saves byte-identically, and removing a rack that was never there changes nothing.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Keyring } from '../src/main/keyring'
import { isProtectedEnvelope, openEnvelope, sealProject } from '../src/main/projectFile'
import { applyMusicCommand, readMusic, type MusicSection } from '../src/shared/music/model'
import { compileRackSnapshot, readRack, type Rack } from '../src/shared/music/rack'
import { starterMusicSection } from '../src/shared/music/starter'

const FAST = { N: 1024, r: 8, p: 1 }
const slot = (id: string, name: string) => ({ v: 1, id, plugin: { name }, bypass: false, mix: 1 })

function withoutRack(): MusicSection {
  const start = starterMusicSection({})
  return {
    ...start,
    tracks: [...start.tracks, {
      id: 'zinst1', type: 'instrument', name: 'Zebra Lead 7731', gainDb: 0, pan: 0, mute: false, solo: false,
      pluginSlots: [slot('zslot1', 'Zebra Piano 9911'), slot('zslot2', 'Zebra Strings 9912')]
    }]
  } as unknown as MusicSection
}
const RACK = {
  layers: [
    { id: 'zlayer77', deviceRef: 'zslot1', keyRange: [0, 59], keyFade: 4 },
    { id: 'zlayer78', deviceRef: 'zslot2', keyRange: [60, 127], velocityRange: [20, 127], gainDb: -6 }
  ],
  macros: [{ id: 'zmacro1', name: 'Zebra Macro 4455', value: 0.5, targets: [{ prop: 'layerGainDb', layer: 'zlayer78', from: -12, to: 0 }] }],
  voiceCap: 12,
  voicePolicy: 'dropNewest'
}

test('protected project: a rack is sealed with the project (no readable text) and reopens to the identical rack and snapshot', async () => {
  const set = applyMusicCommand(withoutRack(), { op: 'setRack', id: 'zinst1', rack: RACK })
  assert.ok(set.ok, set.ok ? '' : set.reason)
  if (!set.ok) return
  const original = set.section
  const k = new Keyring()
  k.setKdf(FAST)
  const { record } = await k.create('project', 'project pass 01')
  const key = k.keyFor(record.id)!
  const project = { version: 4, media: [], music: JSON.parse(JSON.stringify(original)) }

  const env = sealProject(key, record, project)
  const text = JSON.stringify(env)
  assert.ok(isProtectedEnvelope(JSON.parse(text)))
  for (const canary of ['zlayer77', 'zlayer78', 'zmacro1', 'Zebra Macro 4455', 'zslot1', 'Zebra Piano 9911', 'layerGainDb', 'dropNewest', 'voiceCap']) assert.ok(!text.includes(canary), `no plaintext "${canary}" in the protected file`)

  k.lock([record.id])
  assert.equal(await k.unlock(record, 'project pass 01'), true)
  const reopened = openEnvelope(k.keyFor(record.id)!, JSON.parse(text)) as { music: unknown }
  const read = readMusic(reopened.music)
  assert.equal(read.status, 'ok', read.status === 'ok' ? '' : JSON.stringify(read))
  if (read.status !== 'ok') return
  const track = read.section.tracks.find((t) => t.id === 'zinst1') as unknown as { rack?: unknown; pluginSlots: { id: string }[] }
  assert.deepEqual(track.rack, RACK, 'the rack reopens unchanged')
  const ids = track.pluginSlots.map((s) => s.id)
  const rack = readRack(track.rack, ids)
  assert.ok(rack, 'the reopened rack is readable against its own plugin slots')
  assert.deepEqual(compileRackSnapshot(rack!, ids), compileRackSnapshot(RACK as unknown as Rack, ids), 'same compiled snapshot after reopen')
})

test('a save made before racks existed has no rack key and reopens and re-saves byte-identically; removing an absent rack changes nothing', async () => {
  const old = withoutRack()
  const text = JSON.stringify(old)
  assert.ok(!text.includes('"rack"'))
  const read = readMusic(JSON.parse(text))
  assert.equal(read.status, 'ok', read.status === 'ok' ? '' : JSON.stringify(read))
  if (read.status !== 'ok') return
  assert.equal(JSON.stringify(read.section), text, 'reading and writing an older section is byte-identical')
  const cleared = applyMusicCommand(read.section, { op: 'setRack', id: 'zinst1', rack: null })
  assert.ok(cleared.ok)
  if (cleared.ok) assert.equal(JSON.stringify(cleared.section), text, 'setRack null on a track without a rack changes nothing')

  const k = new Keyring()
  k.setKdf(FAST)
  const { record } = await k.create('project', 'project pass 01')
  const key = k.keyFor(record.id)!
  const env = sealProject(key, record, { version: 4, media: [], music: JSON.parse(text) })
  const back = openEnvelope(key, JSON.parse(JSON.stringify(env))) as { music: unknown }
  assert.equal(JSON.stringify(back.music), text, 'protected round trip of an older section is byte-identical')
})
