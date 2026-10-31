import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cleanSplitSettings,
  clipAss,
  DEFAULT_SPLIT,
  defaultKeep,
  droppedStreams,
  effectiveMethod,
  estimateSplit,
  isTextSubtitle,
  keptStreams,
  movedPieces,
  parseTime,
  pieceSuffix,
  requestedPieces,
  snapToKeyframes,
  snapToPackets,
  splitWork,
  streamProblem,
  textSubtitleEncoder,
  type SplitSettings,
  type SplitSource
} from '../src/shared/split'

const VIDEO: SplitSource = {
  path: 'C:/media/clip.mp4',
  size: 31_000_000,
  mtimeMs: 1,
  format: 'mov,mp4,m4a,3gp,3g2,mj2',
  duration: 31,
  fps: 30,
  vfr: false,
  frames: 930,
  start: 0,
  bitrate: 8_000_000,
  streams: [
    { index: 0, type: 'video', codec: 'h264', width: 1920, height: 1080, pixFmt: 'yuv420p', bitrate: 7_800_000 },
    { index: 1, type: 'audio', codec: 'aac', channels: 2, sampleRate: 48000, bitrate: 192_000, language: 'eng' },
    { index: 2, type: 'audio', codec: 'aac', channels: 2, sampleRate: 48000, bitrate: 128_000, language: 'fra' },
    { index: 3, type: 'subtitle', codec: 'mov_text', language: 'eng' },
    { index: 4, type: 'data', codec: 'none' }
  ]
}

const SOUND: SplitSource = {
  path: 'C:/media/song.wav',
  size: 10_584_044,
  mtimeMs: 1,
  format: 'wav',
  duration: 60,
  fps: null,
  vfr: false,
  frames: null,
  start: 0,
  bitrate: 1_411_200,
  streams: [{ index: 0, type: 'audio', codec: 'pcm_s16le', channels: 2, sampleRate: 44100, bits: 16 }]
}

const settings = (src: SplitSource, patch: Partial<SplitSettings> = {}): SplitSettings => ({ ...DEFAULT_SPLIT, keep: defaultKeep(src, patch.output ?? 'same'), ...patch })

test('times parse as h:mm:ss.fff, m:ss and plain seconds; nonsense is refused', () => {
  assert.equal(parseTime('1:02:03.5'), 3723.5)
  assert.equal(parseTime('2:03.25'), 123.25)
  assert.equal(parseTime('75'), 75)
  assert.equal(parseTime(' 0.040 '), 0.04)
  for (const bad of ['', 'abc', '1:60', '-3', '1::2', '1.2.3']) assert.equal(parseTime(bad), null, bad)
})

test('equal parts land on frames, cover the file once and refuse impossible counts', () => {
  const r = requestedPieces(VIDEO, settings(VIDEO, { count: 4 }))
  assert.equal(r.problem, null)
  assert.equal(r.pieces.length, 4)
  assert.equal(r.pieces[0].start, 0)
  assert.equal(r.pieces[3].end, 31)
  const frames = r.pieces.map((p) => Math.round((p.end - p.start) * 30))
  assert.deepEqual(frames, [233, 233, 232, 232])
  for (const p of r.pieces) assert.ok(Math.abs(p.start * 30 - Math.round(p.start * 30)) < 1e-9)
  for (const count of [0, 2.5, NaN, 931]) assert.ok(requestedPieces(VIDEO, settings(VIDEO, { count })).problem, String(count))
  assert.equal(requestedPieces(VIDEO, settings(VIDEO, { count: 930 })).pieces.length, 930)
  assert.ok(requestedPieces(VIDEO, settings(VIDEO, { count: 2001 })).problem)
})

test('equal parts of a range stay inside it; empty and out-of-bounds ranges are refused', () => {
  const r = requestedPieces(VIDEO, settings(VIDEO, { count: 3, within: { start: 10, end: 16 } }))
  assert.deepEqual(r.pieces.map((p) => [p.start, p.end]), [[10, 12], [12, 14], [14, 16]])
  assert.match(requestedPieces(VIDEO, settings(VIDEO, { within: { start: 16, end: 10 } })).problem!, /empty/)
  assert.match(requestedPieces(VIDEO, settings(VIDEO, { within: { start: 0, end: 40 } })).problem!, /inside/)
})

test('every N keeps a shorter last part by default, or joins it to the one before', () => {
  const keep = requestedPieces(VIDEO, settings(VIDEO, { mode: 'every', every: 10 }))
  assert.deepEqual(keep.pieces.map((p) => [p.start, p.end]), [[0, 10], [10, 20], [20, 30], [30, 31]])
  const join = requestedPieces(VIDEO, settings(VIDEO, { mode: 'every', every: 10, keepShortLast: false }))
  assert.deepEqual(join.pieces.map((p) => [p.start, p.end]), [[0, 10], [10, 20], [20, 31]])
  assert.ok(requestedPieces(VIDEO, settings(VIDEO, { mode: 'every', every: 0 })).problem)
  assert.ok(requestedPieces(VIDEO, settings(VIDEO, { mode: 'every', every: 0.01 })).problem, 'shorter than a frame')
  assert.ok(requestedPieces(VIDEO, settings(VIDEO, { mode: 'every', every: 0.01 * 0.5 })).problem)
})

test('markers snap to frames; duplicates, edges and outside markers are refused', () => {
  const r = requestedPieces(VIDEO, settings(VIDEO, { mode: 'markers', markers: [20.01, 5] }))
  assert.equal(r.problem, null)
  assert.deepEqual(r.pieces.map((p) => [p.start, +p.end.toFixed(6)]), [[0, 5], [5, 20], [20, 31]])
  assert.match(requestedPieces(VIDEO, settings(VIDEO, { mode: 'markers', markers: [5, 5.01] })).problem!, /same frame/)
  assert.match(requestedPieces(VIDEO, settings(VIDEO, { mode: 'markers', markers: [0] })).problem!, /start or end/)
  assert.match(requestedPieces(VIDEO, settings(VIDEO, { mode: 'markers', markers: [40] })).problem!, /outside/)
  assert.match(requestedPieces(VIDEO, settings(VIDEO, { mode: 'markers', markers: [] })).problem!, /marker/)
})

test('extracts may overlap but must be inside the file and not empty', () => {
  const r = requestedPieces(VIDEO, settings(VIDEO, { mode: 'ranges', ranges: [{ start: 2, end: 5 }, { start: 4, end: 31 }] }))
  assert.equal(r.problem, null)
  assert.equal(r.contiguous, false)
  assert.equal(r.pieces.length, 2)
  assert.match(requestedPieces(VIDEO, settings(VIDEO, { mode: 'ranges', ranges: [{ start: 5, end: 5 }] })).problem!, /empty/)
  assert.match(requestedPieces(VIDEO, settings(VIDEO, { mode: 'ranges', ranges: [{ start: 32, end: 33 }] })).problem!, /inside/)
  assert.ok(requestedPieces(VIDEO, settings(VIDEO, { mode: 'ranges', ranges: [] })).problem)
})

test('sound-only boundaries sit on samples', () => {
  const r = requestedPieces(SOUND, settings(SOUND, { count: 7 }))
  for (const p of r.pieces) assert.ok(Math.abs(p.start * 44100 - Math.round(p.start * 44100)) < 1e-6)
  const samples = r.pieces.map((p) => Math.round((p.end - p.start) * 44100))
  assert.equal(samples.reduce((a, b) => a + b, 0), 60 * 44100)
  assert.ok(Math.max(...samples) - Math.min(...samples) <= 1)
})

test('fast cuts move to keyframes: nearest for later cuts, at or before for the first and for extracts', () => {
  const keys = [0, 4, 8, 12, 16, 20, 24, 28]
  const pieces = requestedPieces(VIDEO, settings(VIDEO, { count: 3 })).pieces
  const { planned, joined } = snapToKeyframes(pieces, keys, true)
  assert.equal(joined, 0)
  assert.deepEqual(planned.map((p) => [p.at, +p.to.toFixed(6)]), [[0, 12], [12, 20], [20, 31]])
  assert.equal(movedPieces(planned).length, 3)
  // Back-to-back pieces still cover the file once.
  for (let i = 1; i < planned.length; i++) assert.equal(planned[i].at, planned[i - 1].to)
  const ex = snapToKeyframes([{ index: 0, start: 10, end: 15 }], keys, false).planned[0]
  assert.deepEqual([ex.at, ex.to], [8, 15])
  // Two cuts on the same keyframe: the pieces are joined and counted.
  const close = snapToKeyframes([{ index: 0, start: 0, end: 5 }, { index: 1, start: 5, end: 6 }, { index: 2, start: 6, end: 31 }], keys, true)
  assert.equal(close.joined, 1)
  assert.equal(close.planned.length, 2)
  assert.deepEqual(close.planned.map((p) => [p.at, p.to]), [[0, 4], [4, 31]])
  // Keyframes that start a little after 0 (B-frame delay): the first piece still starts at the file start.
  const late = snapToKeyframes(pieces, keys.map((k) => k + 0.021), true).planned
  assert.deepEqual(late.map((p) => +p.at.toFixed(3)), [0, 12.021, 20.021])
})

test('sound copies cut on packet edges; the file end stays where it is', () => {
  const p = snapToPackets([{ index: 0, start: 0, end: 10.01 }, { index: 1, start: 10.01, end: 60 }], 1024 / 48000, 60)
  assert.ok(Math.abs(p[0].to - Math.round(10.01 / (1024 / 48000)) * (1024 / 48000)) < 1e-9)
  assert.equal(p[1].to, 60)
  // MP3 packets that start at the encoder delay: cuts land on those edges, and the file start stays at 0.
  const mp3 = 1152 / 44100
  const q = snapToPackets([{ index: 0, start: 0, end: 20.0095 }, { index: 1, start: 20.0095, end: 60 }], mp3, 60, 0.025057)
  assert.equal(q[0].at, 0)
  assert.ok(Math.abs(q[0].to - (0.025057 + 765 * mp3)) < 1e-9)
  assert.equal(q[1].at, q[0].to)
})

test('names: parts and extracts numbered as one set', () => {
  assert.equal(pieceSuffix('equal', 0, 4), '_part_001_of_004')
  assert.equal(pieceSuffix('ranges', 2, 3), '_extract_003_of_003')
  assert.equal(pieceSuffix('every', 9, 1200), '_part_0010_of_1200')
})

test('method: fast copies unless the output or fades need re-encoding, and says why', () => {
  assert.deepEqual(effectiveMethod(VIDEO, settings(VIDEO)), { method: 'fast', copy: true })
  const fade = effectiveMethod(VIDEO, settings(VIDEO, { fadeIn: 1 }))
  assert.equal(fade.copy, false)
  assert.match(fade.reason!, /Fades/)
  const fmt = effectiveMethod(VIDEO, settings(VIDEO, { output: 'mkv-hevc' }))
  assert.equal(fmt.copy, false)
  assert.match(fmt.reason!, /re-encodes/)
  // Sound only: AAC into M4A copies; into MP3 it is re-encoded.
  assert.equal(effectiveMethod(VIDEO, settings(VIDEO, { output: 'm4a' })).copy, true)
  assert.equal(effectiveMethod(VIDEO, settings(VIDEO, { output: 'mp3' })).copy, false)
  assert.equal(effectiveMethod(SOUND, settings(SOUND, { output: 'wav' })).copy, true)
  // Codecs without a matching encoder can't be cut precisely in their own format.
  const odd: SplitSource = { ...VIDEO, streams: [{ index: 0, type: 'video', codec: 'wmv3' }] }
  assert.match(effectiveMethod(odd, settings(odd, { method: 'precise', keep: [0] })).problem!, /WMV3/)
  assert.match(effectiveMethod(VIDEO, settings(VIDEO, { keep: [] })).problem!, /at least one stream/)
})

test('streams: what each container holds, defaults and the drop warning', () => {
  assert.equal(streamProblem(VIDEO.streams[3], 'mp4'), null)
  assert.ok(streamProblem({ index: 9, type: 'subtitle', codec: 'subrip' }, 'mp4'))
  assert.equal(streamProblem({ index: 9, type: 'subtitle', codec: 'subrip' }, 'mkv'), null)
  assert.ok(streamProblem(VIDEO.streams[4], 'mp4'))
  assert.deepEqual(defaultKeep(VIDEO, 'same'), [0, 1, 2, 3])
  assert.deepEqual(defaultKeep(VIDEO, 'm4a'), [1])
  const dropped = droppedStreams(VIDEO, { output: 'same', keep: [0, 1] })
  assert.deepEqual(dropped.map((d) => d.stream.index), [2, 3, 4])
  assert.match(dropped.find((d) => d.stream.index === 4)!.why, /data/)
  assert.deepEqual(keptStreams(VIDEO, { output: 'same', keep: [0, 1, 3, 4] }).map((x) => x.index), [0, 1, 3])
  assert.deepEqual(keptStreams(VIDEO, { output: 'mp3', keep: [0, 1, 3] }).map((x) => x.index), [1])
})

test('text subtitles: cues shown in the piece are clipped to it and moved to start at 0', () => {
  const ass = [
    '[Script Info]',
    'ScriptType: v4.00+',
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    'Dialogue: 0,0:00:11.00,0:00:14.00,Default,,0,0,0,,Before the cut',
    'Dialogue: 0,0:00:12.50,0:00:15.25,Default,,0,0,0,,Across the cut, with a comma',
    'Dialogue: 0,0:00:24.00,0:00:41.00,Default,,0,0,0,,Past the end',
    'Dialogue: 0,0:00:30.00,0:00:31.00,Default,,0,0,0,,After',
    ''
  ].join('\r\n')
  const out = clipAss(ass, 14, 30)
  assert.ok(out.startsWith('[Script Info]\r\nScriptType: v4.00+\r\n\r\n[Events]\r\nFormat:'))
  assert.deepEqual(out.split('\r\n').filter((l) => l.startsWith('Dialogue')), [
    'Dialogue: 0,0:00:00.00,0:00:01.25,Default,,0,0,0,,Across the cut, with a comma',
    'Dialogue: 0,0:00:10.00,0:00:16.00,Default,,0,0,0,,Past the end'
  ])
  assert.equal(clipAss(ass, 13.3, 14).split('\n').filter((l) => l.startsWith('Dialogue')).length, 2)
  assert.match(clipAss(ass, 3600, 3700), /\[Events\]\r\nFormat:[^\n]*\n$/)
  assert.equal(isTextSubtitle(VIDEO.streams[3]), true)
  assert.equal(isTextSubtitle({ index: 9, type: 'subtitle', codec: 'hdmv_pgs_subtitle' }), false)
  assert.equal(textSubtitleEncoder('subrip', 'mkv'), 'srt')
  assert.equal(textSubtitleEncoder('ass', 'mkv'), 'ass')
  assert.equal(textSubtitleEncoder('mov_text', 'mp4'), 'mov_text')
})

test('settings from the renderer are checked field by field', () => {
  const s = cleanSplitSettings({ mode: 'bogus', count: '3', markers: [1, 'x', 2], output: 'exe', fadeIn: 500, collision: 'replace', dir: '', audio: { codec: 'mp3', bitrate: 320, depth: 12 } })
  assert.equal(s.mode, 'equal')
  assert.equal(s.count, 2)
  assert.deepEqual(s.markers, [1, 2])
  assert.equal(s.output, 'same')
  assert.equal(s.fadeIn, 60)
  assert.equal(s.collision, 'replace')
  assert.equal(s.dir, null)
  assert.deepEqual(s.audio, { codec: 'mp3', bitrate: 320 })
  assert.deepEqual(cleanSplitSettings(null), DEFAULT_SPLIT)
})

test('estimates: copies follow disk speed, re-encodes the encoder; space status from free bytes', () => {
  const s = settings(VIDEO, { count: 4 })
  const planned = requestedPieces(VIDEO, s).pieces.map((p) => ({ ...p, at: p.start, to: p.end }))
  const copy = splitWork(VIDEO, s, planned, { method: 'fast', copy: true }, false)
  assert.ok(Math.abs(copy.copyBytes - VIDEO.size * ((7.8e6 + 192e3 + 128e3) / (7.8e6 + 192e3 + 128e3))) < 1)
  const fast = estimateSplit(copy, { cores: 16, workers: 2 }, {}, 100e9)
  const slowDisk = estimateSplit(copy, { cores: 16, workers: 2 }, { copyBps: 50e6 }, 100e9)
  assert.ok(slowDisk.time.mid > fast.time.mid, 'a slower measured disk takes longer')
  assert.equal(fast.basis, 'built-in')
  assert.equal(slowDisk.basis, 'measured')
  assert.ok(Math.abs(fast.size.mid - copy.copyBytes) < 1)
  const enc = splitWork(VIDEO, { ...s, method: 'precise' }, planned, { method: 'precise', copy: false }, false)
  assert.ok(enc.mpf > 0)
  const precise = estimateSplit(enc, { cores: 16, workers: 2 }, {}, 100e9)
  assert.ok(precise.time.mid > fast.time.mid * 3, 're-encoding is much slower than copying')
  assert.equal(estimateSplit(copy, { cores: 16, workers: 2 }, {}, 10e6).space, 'insufficient')
  assert.equal(estimateSplit(copy, { cores: 16, workers: 2 }, {}, null).space, 'unknown')
  // Dropping the second sound track copies less.
  const lighter = splitWork(VIDEO, { ...s, keep: [0, 1] }, planned, { method: 'fast', copy: true }, false)
  assert.ok(lighter.copyBytes < copy.copyBytes)
})
