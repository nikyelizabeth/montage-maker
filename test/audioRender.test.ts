import assert from 'node:assert/strict'
import test from 'node:test'
import { arrangementEnd, outputFileProblem, renderSpan, validateRenderRequest, wavHeader, wavSizeProblem } from '../src/shared/audioRender'
import { sectionToGraph } from '../src/shared/audioPlayback'
import { emptyMusicSection, type MusicSection } from '../src/shared/music/model'

const section = (): MusicSection => {
  const s = emptyMusicSection(48000)
  s.tracks = [
    { id: 'a', type: 'audio', name: 'A', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'c1', media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 1000, start: 500, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] },
    { id: 'b', type: 'audio', name: 'B', gainDb: 0, pan: 0, mute: false, solo: false, clips: [{ id: 'c2', media: { kind: 'music', id: 'm' }, sourceStart: 0, length: 300, start: 4000, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }] }
  ]
  return s
}

test('render span: whole arrangement end + tail, loop range, time selection; nothing to render says so', () => {
  const s = section()
  assert.equal(arrangementEnd(s), 4300)
  assert.deepEqual(renderSpan(s, { kind: 'all', tailSeconds: 0 }), { ok: true, value: { startSample: 0, lengthSamples: 4300 } })
  assert.deepEqual(renderSpan(s, { kind: 'all', tailSeconds: 2 }), { ok: true, value: { startSample: 0, lengthSamples: 4300 + 96000 } })
  assert.equal(renderSpan(s, { kind: 'loop' }).ok, false)
  s.loop = { start: 1000, end: 3000, enabled: false }
  assert.deepEqual(renderSpan(s, { kind: 'loop' }), { ok: true, value: { startSample: 1000, lengthSamples: 2000 } })
  assert.deepEqual(renderSpan(s, { kind: 'selection', start: 10, end: 50 }), { ok: true, value: { startSample: 10, lengthSamples: 40 } })
  assert.equal(renderSpan(emptyMusicSection(), { kind: 'all', tailSeconds: 0 }).ok, false)
})

test('render span: a project with only MIDI clips has an end (instrument export)', () => {
  const s = emptyMusicSection(48000)
  s.tracks = [{ id: 'i', type: 'instrument', name: 'I', gainDb: 0, pan: 0, mute: false, solo: false }]
  s.midi = { formatVersion: 1, clips: [{ id: 'c', trackId: 'i', startTick: 0, lengthTicks: 1920, events: [], notes: [{ id: 'n', tick: 1800, duration: 480, channel: 0, pitch: 60, velocity: 100 }] }] }
  const end = arrangementEnd(s)
  assert.ok(end > 0)
  assert.ok(end >= 48000 * 2 * 0.95, `a 4-beat clip plus a late note at 120 bpm is about 2.4 s, got ${end}`)
  assert.equal(renderSpan(s, { kind: 'all', tailSeconds: 0 }).ok, true)
})

test('render span: MIDI with an unusable tempo map reports the tempo, not "no audio"', () => {
  const s = emptyMusicSection(48000)
  s.tracks = [{ id: 'i', type: 'instrument', name: 'I', gainDb: 0, pan: 0, mute: false, solo: false }]
  s.midi = { formatVersion: 1, clips: [{ id: 'c', trackId: 'i', startTick: 0, lengthTicks: 1920, events: [], notes: [] }] }
  s.tempoMap = [{ tick: 0, bpm: -5 }] as never
  const r = renderSpan(s, { kind: 'all', tailSeconds: 0 })
  assert.equal(r.ok, false)
  if (!r.ok) assert.match(r.error, /tempo/i)
})

test('graph track cap counts instrument tracks (64 audio + 1 instrument is refused with a message)', () => {
  const s = emptyMusicSection(48000)
  const mk = (id: string, type: 'audio' | 'instrument') => ({ id, type, name: id, gainDb: 0, pan: 0, mute: false, solo: false, clips: [] as never[] })
  s.tracks = [...Array.from({ length: 64 }, (_, i) => mk(`a${i}`, 'audio')), mk('i', 'instrument')]
  const g = sectionToGraph(s, () => undefined)
  assert.equal(g.ok, false)
  s.tracks = s.tracks.slice(1)
  assert.equal(sectionToGraph(s, () => undefined).ok, true)
})

test('render request validation: untrusted input', () => {
  const good = { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }
  assert.equal(validateRenderRequest(good).ok, true)
  assert.equal(validateRenderRequest({ range: { kind: 'loop' }, bitDepth: 16, dither: 'tpdf' }).ok, true)
  assert.equal(validateRenderRequest({ range: { kind: 'selection', start: 0, end: 10 }, bitDepth: 32 }).ok, true)
  for (const bad of [
    null, [], { ...good, extra: 1 }, { ...good, bitDepth: 20 }, { ...good, bitDepth: 32, dither: 'tpdf' }, { ...good, dither: 'noise' },
    { ...good, range: { kind: 'all', tailSeconds: -1 } }, { ...good, range: { kind: 'all', tailSeconds: 1e9 } }, { ...good, range: { kind: 'all', tailSeconds: NaN } },
    { ...good, range: { kind: 'selection', start: 5, end: 5 } }, { ...good, range: { kind: 'selection', start: 0.5, end: 9 } }, { ...good, range: { kind: 'loop', start: 1 } },
    { ...good, range: { kind: 'sideways' } }, { ...good, range: 'all' }, { ...good, path: 'C:/x.wav' }
  ]) assert.equal(validateRenderRequest(bad).ok, false, JSON.stringify(bad))
})

test('WAV header: PCM and float, the channel count comes from the caller, no metadata chunks', () => {
  const h16 = wavHeader(2, 44100, 16, 1000)
  const dv = new DataView(h16.buffer)
  assert.equal(h16.length, 44)
  assert.equal(String.fromCharCode(...h16.subarray(0, 4)), 'RIFF')
  assert.equal(dv.getUint32(4, true), 36 + 4000)
  assert.equal(dv.getUint16(20, true), 1)
  assert.equal(dv.getUint16(22, true), 2)
  assert.equal(dv.getUint32(24, true), 44100)
  assert.equal(dv.getUint32(28, true), 44100 * 4)
  assert.equal(dv.getUint16(32, true), 4)
  assert.equal(dv.getUint32(40, true), 4000)
  const six = wavHeader(6, 48000, 24, 10)
  assert.equal(new DataView(six.buffer).getUint16(22, true), 6)
  assert.equal(new DataView(six.buffer).getUint32(40, true), 10 * 6 * 3)
  const f = wavHeader(2, 96000, 32, 500)
  const fv = new DataView(f.buffer)
  assert.equal(fv.getUint16(20, true), 3)
  assert.equal(String.fromCharCode(...f.subarray(38, 42)), 'fact')
  assert.equal(fv.getUint32(46, true), 500)
  assert.equal(String.fromCharCode(...f.subarray(50, 54)), 'data')
  assert.equal(fv.getUint32(54, true), 500 * 8)
  assert.equal(f.length, 58)
  for (const h of [h16, six, f]) assert.equal(Buffer.from(h).includes(Buffer.from('LIST')), false)
})

test('WAV size limit and output file check', () => {
  assert.equal(wavSizeProblem(48000 * 60, 2, 24), null)
  assert.match(String(wavSizeProblem(2 ** 31, 2, 32)), /4 GB/)
  assert.equal(outputFileProblem('C:\\Users\\me\\Music\\Mix.wav'), null)
  assert.equal(outputFileProblem('\\\\server\\share\\Mix.WAV'), null)
  for (const bad of ['', 'Mix.wav', 'C:\\a\\..\\b\\Mix.wav', 'C:\\a\\Mix.mp3', '\\\\?\\C:\\a\\Mix.wav', '\\\\.\\pipe\\x.wav', 'C:\\a\\.wav', 'C:\\a\\Mi\u0000x.wav', 'C:\\a\\M?x.wav', 'C:\\a\\Mix .wav', 12, null, 'C:\\' + 'x'.repeat(300) + '.wav'])
    assert.notEqual(outputFileProblem(bad), null, String(bad))
})
