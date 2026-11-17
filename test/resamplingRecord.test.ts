import assert from 'node:assert/strict'
import test from 'node:test'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { recordingCommands, type RecordedFile } from '../src/shared/music/recordedTakes'
import { checkRecordSource, convertSamples, placementAtProjectRate, recordSourceOptions, startForEngine } from '../src/shared/music/recordRouting'

let n = 0
const id = (): string => `id${++n}`
const file = (over: Partial<RecordedFile> = {}): RecordedFile => ({ file: 'C:\\rec\\a.wav', timelinePos: 44100, frames: 88200, channels: 2, sampleRate: 44100, cycle: 0, ...over })

function section(): MusicSection {
  let s = emptyMusicSection()
  const add = (cmd: Parameters<typeof applyMusicCommand>[1]): void => { const r = applyMusicCommand(s, cmd); assert.ok(r.ok, r.ok ? '' : r.reason); s = r.section }
  add({ op: 'addTrack', id: 'vox', name: 'Vox' })
  add({ op: 'addTrack', id: 'gtr', name: 'Guitar' })
  add({ op: 'addTrack', id: 'print', name: 'Print' })
  add({ op: 'addTrack', id: 'busA', name: 'Bus A', type: 'bus' })
  return { ...s, tracks: s.tracks.map((t) => t.id === 'vox' ? { ...t, output: { to: 'busA' } } : t) } as MusicSection
}

test('convertSamples is exact rational rounding at any length and survives a round trip within one sample', () => {
  assert.equal(convertSamples(44100, 44100, 48000), 48000)
  assert.equal(convertSamples(1, 48000, 44100), 1) // 0.91875 -> 1
  assert.equal(convertSamples(-44100, 44100, 96000), -96000)
  const big = 2 ** 50 + 12345
  assert.equal(convertSamples(big, 48000, 48000), big)
  for (const p of [0, 1, 7, 1234567, 2 ** 40 + 3]) {
    for (const [a, b] of [[48000, 44100], [44100, 96000], [192000, 44100]] as const) {
      assert.ok(Math.abs(convertSamples(convertSamples(p, a, b), b, a) - p) <= Math.ceil(a / b), `${p} ${a}->${b}`)
    }
  }
  assert.throws(() => convertSamples(1.5, 48000, 44100))
  assert.throws(() => convertSamples(1, 0, 44100))
})

test('record start goes to the engine in device samples only when the rates differ', () => {
  const s = { window: { punchIn: 48000, punchOut: 96000, loopStart: 0, loopEnd: 192000 }, playFrom: 24000 }
  assert.equal(startForEngine(s, 48000, 48000), s)
  assert.equal(startForEngine(s, 48000, null), s)
  assert.deepEqual(startForEngine(s, 48000, 44100), { window: { punchIn: 44100, punchOut: 88200, loopStart: 0, loopEnd: 176400 }, playFrom: 22050 })
  assert.deepEqual(startForEngine({ window: {}, playFrom: 0 }, 48000, 96000).window, {})
})

test('a take recorded at 44.1 kHz in a 48 kHz project is added at project positions; the source keeps 44.1 kHz', () => {
  const plan = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file()] }], id)
  assert.equal(plan.clips, 1)
  assert.match(plan.problems[0]!, /44100 Hz.*48000 Hz/)
  const r = applyMusicCommand(emptyMusicSection(), { op: 'batch', label: 'Record', commands: plan.commands })
  assert.ok(r.ok)
  const c = r.section.tracks[0]!.clips![0]!
  assert.equal(c.start, 48000)
  assert.equal(c.length, 96000)
  assert.equal(r.section.sources![0]!.sampleRate, 44100)
  assert.equal(r.section.sources![0]!.duration, 2)
})

test('compensation is applied in device samples before conversion; loop passes stay seamless after conversion', () => {
  const comp = recordingCommands(emptyMusicSection(), 48000, [{ track: 0, takes: [file({ timelinePos: 441 })] }], id, 882)
  const r = applyMusicCommand(emptyMusicSection(), { op: 'batch', label: 'Record', commands: comp.commands })
  assert.ok(r.ok)
  const c = r.section.tracks[0]!.clips![0]!
  assert.deepEqual([c.start, c.sourceStart, c.length], [0, 480, 96000 - 480])
  // three passes of 1001 device frames each, back to back: converted ends meet the next start exactly
  const parts = [0, 1001, 2002].map((s) => placementAtProjectRate({ start: s, sourceStart: 0, length: 1001 }, 44100, 48000))
  for (let i = 0; i + 1 < parts.length; i++) assert.equal(parts[i]!.start + parts[i]!.length, parts[i + 1]!.start)
})

test('record sources: inputs, tracks, buses and master with the feedback rule', () => {
  const s = section()
  assert.deepEqual(checkRecordSource(s, 'print', { kind: 'input', channels: [0, 1] }, 2), { ok: true, silenceTarget: false })
  assert.equal(checkRecordSource(s, 'print', { kind: 'input', channels: [2] }, 2).ok, false)
  assert.equal(checkRecordSource(s, 'print', { kind: 'input', channels: [0, 0] }, 2).ok, false)
  assert.deepEqual(checkRecordSource(s, 'print', { kind: 'track', id: 'vox' }, 0), { ok: true, silenceTarget: false })
  assert.deepEqual(checkRecordSource(s, 'print', { kind: 'bus', id: 'busA' }, 0), { ok: true, silenceTarget: false })
  assert.deepEqual(checkRecordSource(s, 'print', { kind: 'master' }, 0), { ok: true, silenceTarget: true })
  const self = checkRecordSource(s, 'vox', { kind: 'track', id: 'vox' }, 0)
  assert.ok(!self.ok && /own output/.test(self.reason))
  const loop = checkRecordSource(s, 'vox', { kind: 'bus', id: 'busA' }, 0)
  assert.ok(!loop.ok && /feed back/.test(loop.reason))
  assert.equal(checkRecordSource(s, 'busA', { kind: 'master' }, 0).ok, false, 'only audio tracks record')
  assert.equal(checkRecordSource(s, 'print', { kind: 'bus', id: 'vox' }, 0).ok, false, 'a track is not a bus')
  const rows = recordSourceOptions(s, 'vox', 2)
  assert.deepEqual(rows.map((r) => r.label), ['Input 1', 'Input 2', 'Inputs 1+2', 'Vox', 'Guitar', 'Print', 'Bus A', 'Master'])
  assert.deepEqual(rows.filter((r) => r.disabledReason).map((r) => r.label), ['Vox', 'Bus A'])
})
