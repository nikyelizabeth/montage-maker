import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Keyring } from '../src/main/keyring'
import { isProtectedEnvelope, openEnvelope, sealProject } from '../src/main/projectFile'
import { buildInstrumentScore } from '../src/shared/music/instrumentScore'
import { readMusic, type MusicSection } from '../src/shared/music/model'
import { starterMusicSection } from '../src/shared/music/starter'

const SR = 48000
const FAST = { N: 1024, r: 8, p: 1 }

function section(): MusicSection {
  const start = starterMusicSection({})
  return {
    ...start,
    tracks: [...start.tracks, { id: 'zinst1', type: 'instrument', name: 'Zebra Lead 7731', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: {
      formatVersion: 1,
      clips: [
        {
          id: 'zclip1', trackId: 'zinst1', startTick: 0, lengthTicks: 1920,
          events: [{ id: 'zev1', tick: 0, channel: 0, type: 'program', value: 5 }],
          notes: [
            { id: 'zn1', tick: 0, duration: 480, channel: 0, pitch: 61, velocity: 100 },
            { id: 'zn2', tick: 480, duration: 480, channel: 0, pitch: 63, velocity: 90 }
          ]
        }
      ]
    }
  } as unknown as MusicSection
}

test('protected project: instrument tracks and MIDI clips reopen to the identical score, no readable text in the file', async () => {
  const k = new Keyring()
  k.setKdf(FAST)
  const { record } = await k.create('project', 'project pass 01')
  const key = k.keyFor(record.id)!
  const original = section()
  const project = { version: 4, media: [], music: JSON.parse(JSON.stringify(original)) }

  const env = sealProject(key, record, project)
  const text = JSON.stringify(env)
  assert.ok(isProtectedEnvelope(JSON.parse(text)))
  for (const secret of ['Zebra Lead 7731', 'zinst1', 'zclip1', 'zn1', 'noteOn', 'instrument']) assert.ok(!text.includes(secret), secret)

  // Close (lock), reopen (unlock), open the envelope.
  k.lock([record.id])
  assert.equal(k.keyFor(record.id) ?? null, null, 'locked: no key')
  assert.equal(await k.unlock(record, 'project pass 01'), true)
  const reopened = openEnvelope(k.keyFor(record.id)!, JSON.parse(text)) as { music: unknown }
  const read = readMusic(reopened.music)
  assert.equal(read.status, 'ok', read.status === 'ok' ? '' : JSON.stringify(read))
  if (read.status !== 'ok') return

  const before = buildInstrumentScore(original, 0, SR * 4)
  const after = buildInstrumentScore(read.section, 0, SR * 4)
  assert.ok(before.ok && after.ok)
  assert.deepEqual(after, before)
  // Re-sealing the reopened project gives a project that still opens to the same score.
  const again = openEnvelope(k.keyFor(record.id)!, sealProject(k.keyFor(record.id)!, record, { ...project, music: JSON.parse(JSON.stringify(read.section)) })) as { music: unknown }
  const read2 = readMusic(again.music)
  assert.ok(read2.status === 'ok')
  if (read2.status === 'ok') assert.deepEqual(buildInstrumentScore(read2.section, 0, SR * 4), before)
})
