import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AUDIO_CODECS,
  audioBitrate,
  audioEncodeArgs,
  audioPresets,
  cleanAudio,
  CONTAINER_CODECS,
  defaultAudio,
  MIX_SOURCE,
  presetOfAudio,
  probeCodec,
  type AudioCodec,
  type AudioContainer
} from '../src/shared/audioQuality'
import { canCopyAudio, DEFAULT_CONVERT, OPS, outputExt, planUnit, unitBytes, type ConvertSettings, type ConvertSource } from '../src/shared/convert'
import { estimateOutputBytes, exportAudio, exportFormat } from '../src/shared/exportFormats'
import { audioBps, fileSize, type BatchWorkload } from '../src/shared/estimate'
import { isOutputKey } from '../src/shared/montage/model'

const CONTAINERS = Object.keys(CONTAINER_CODECS) as AudioContainer[]

test('the export keeps its old audio when nothing is chosen', () => {
  assert.deepEqual(audioEncodeArgs(defaultAudio('mp4'), MIX_SOURCE), ['-c:a', 'aac', '-b:a', '192k'])
  assert.deepEqual(audioEncodeArgs(defaultAudio('mkv'), MIX_SOURCE), ['-c:a', 'aac', '-b:a', '192k'])
  assert.deepEqual(audioEncodeArgs(defaultAudio('mov'), MIX_SOURCE), ['-c:a', 'pcm_s24le'])
  assert.deepEqual(audioEncodeArgs(defaultAudio('webm'), MIX_SOURCE), ['-c:a', 'libopus', '-b:a', '160k'])
  assert.equal(probeCodec(defaultAudio('mov'), MIX_SOURCE), 'pcm_s24le')
  for (const id of ['mp4-h264', 'mov-prores', 'webm-vp9'] as const) {
    const f = exportFormat(id)
    assert.equal(exportAudio({ format: id }).codec, f.audio)
    // Size estimate with no choice is what it was (192 / 2304 / 160 kbps of audio).
    const without = estimateOutputBytes(f, 'standard', 1920, 1080, 30, 60, false)
    const old = { aac: 192_000, pcm: 2_304_000, opus: 160_000 }[f.audio as 'aac' | 'pcm' | 'opus']
    assert.equal(estimateOutputBytes(f, 'standard', 1920, 1080, 30, 60, true) - without, (old * 60) / 8)
  }
  // A choice the format can't hold falls back to the format's default; switching back keeps the choice.
  assert.deepEqual(exportAudio({ format: 'mp4-h264', audioQuality: { codec: 'flac' } }), { codec: 'aac', bitrate: 192 })
  assert.deepEqual(exportAudio({ format: 'mkv-h264', audioQuality: { codec: 'flac' } }), { codec: 'flac' })
  assert.ok(isOutputKey('audioQuality'))
})

test('only valid combinations are offered and kept', () => {
  for (const c of CONTAINERS) {
    for (const codec of Object.keys(AUDIO_CODECS) as AudioCodec[]) {
      const q = cleanAudio(c, { codec, bitrate: 999, rate: 12345, channels: 2, depth: 32 })
      const info = AUDIO_CODECS[q.codec]
      assert.ok(CONTAINER_CODECS[c].includes(q.codec), `${c} got ${q.codec}`)
      if (info.bitrates) assert.ok(info.bitrates.includes(q.bitrate!))
      else assert.equal(q.bitrate, undefined)
      if (q.rate != null) assert.ok(info.rates.includes(q.rate))
      if (info.depths && q.depth != null) assert.ok(info.depths.includes(q.depth))
      if (!info.depths) assert.equal(q.depth, undefined)
      if (codec === q.codec && info.depths) assert.ok(info.depths.includes(q.depth!))
    }
    for (const p of audioPresets(c, { keepSource: true })) {
      assert.ok(CONTAINER_CODECS[c].includes(p.q.codec))
      assert.equal(presetOfAudio(c, cleanAudio(c, p.q), { keepSource: true }), p.id)
    }
  }
  assert.deepEqual(cleanAudio('mp3', { codec: 'mp3', bitrate: 200 }), { codec: 'mp3', bitrate: 192 })
  assert.equal(cleanAudio('mkv', { codec: 'opus', rate: 44100 }).rate, 48000)
  assert.equal(cleanAudio('flac', { codec: 'flac', depth: 32 }).depth, 24)
  assert.deepEqual(OPS.extractAudio.accepts({ kind: 'audio' } as ConvertSource), true)
})

test('nothing is resampled or remixed unless needed', () => {
  const cd = { rate: 44100, channels: 2, bits: 16 }
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 256 }, cd), ['-c:a', 'aac', '-b:a', '256k'])
  assert.deepEqual(audioEncodeArgs({ codec: 'pcm' }, cd), ['-c:a', 'pcm_s16le'])
  assert.deepEqual(audioEncodeArgs({ codec: 'pcm' }, { ...cd, bits: 24 }), ['-c:a', 'pcm_s24le'])
  assert.deepEqual(audioEncodeArgs({ codec: 'flac' }, cd), ['-c:a', 'flac', '-sample_fmt', 's16'])
  // Float stays float where the codec can hold it; FLAC has no float, so 24-bit.
  assert.deepEqual(audioEncodeArgs({ codec: 'pcm' }, { ...cd, bits: 32 }), ['-c:a', 'pcm_f32le'])
  assert.deepEqual(audioEncodeArgs({ codec: 'flac' }, { ...cd, bits: 32 }), ['-c:a', 'flac', '-sample_fmt', 's32', '-bits_per_raw_sample', '24'])
  assert.deepEqual(audioEncodeArgs({ codec: 'pcm' }, MIX_SOURCE), ['-c:a', 'pcm_s24le'])
  // The codec forces it: Opus is 48 kHz only, MP3 tops out at 48 kHz and two channels.
  assert.deepEqual(audioEncodeArgs({ codec: 'opus', bitrate: 128 }, cd).slice(-2), ['-ar', '48000'])
  assert.deepEqual(audioEncodeArgs({ codec: 'mp3', bitrate: 192 }, { rate: 96000, channels: 6 }).slice(-4), ['-ar', '48000', '-ac', '2'])
  // A chosen rate or channel count is never raised above the source's.
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 192, rate: 96000 }, cd), ['-c:a', 'aac', '-b:a', '192k'])
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 192, channels: 2 }, { ...cd, channels: 1 }), ['-c:a', 'aac', '-b:a', '192k'])
  // Lowering them is applied.
  assert.deepEqual(audioEncodeArgs({ codec: 'aac', bitrate: 128, rate: 44100, channels: 1 }, MIX_SOURCE).slice(-4), ['-ar', '44100', '-ac', '1'])
})

test('sizes follow the audio settings, in the export and in Convert', () => {
  assert.equal(audioBitrate({ codec: 'aac', bitrate: 320 }, MIX_SOURCE).bps, 320_000)
  assert.equal(audioBitrate({ codec: 'pcm', depth: 16 }, MIX_SOURCE).bps, 48000 * 2 * 16)
  const f = exportFormat('mp4-h264')
  const a = estimateOutputBytes(f, 'standard', 1280, 720, 30, 100, true, { codec: 'aac', bitrate: 128 })
  const b = estimateOutputBytes(f, 'standard', 1280, 720, 30, 100, true, { codec: 'aac', bitrate: 320 })
  assert.equal(b - a, ((320 - 128) * 1000 * 100) / 8)
  // The estimator's file size uses the workload's audio rate; older records without one keep the codec default.
  const w = { audio: { mode: 'mix' }, outFrames: 300, fps: 30, W: 1280, H: 720, video: 'h264', quality: 'standard', container: 'mp4', audioCodec: 'aac' } as unknown as BatchWorkload
  assert.equal(audioBps(w), 192_000)
  assert.equal(fileSize({ ...w, audioBps: 320_000 }, null).audioBytes, (320_000 * 10) / 8)

  const s: ConvertSettings = { ...DEFAULT_CONVERT, op: 'extractAudio', audioFormat: 'mp3', audioQuality: { codec: 'mp3', bitrate: 320 } }
  assert.equal(unitBytes({ size: 50e6, naturalDuration: 60 }, s), (320_000 * 60) / 8)
  assert.equal(outputExt({ ...s, audioFormat: 'flac' }, 'a.wav'), '.flac')
  const song: ConvertSource = { id: 'a', path: 'C:/m/song.flac', name: 'song.flac', kind: 'audio', naturalDuration: 60, hasAudio: true, width: 0, height: 0 }
  assert.deepEqual(planUnit(song, s), { ok: true })
})

test('Convert copies the sound only when nothing would change', () => {
  const m4a: ConvertSettings = { ...DEFAULT_CONVERT, op: 'extractAudio', audioFormat: 'm4a' }
  assert.ok(canCopyAudio(m4a, 'aac'))
  assert.ok(!canCopyAudio(m4a, 'mp3'))
  assert.ok(!canCopyAudio({ ...m4a, audioCopy: false }, 'aac'))
  assert.ok(!canCopyAudio({ ...m4a, audioQuality: { codec: 'aac', bitrate: 192, channels: 1 } }, 'aac'))
  assert.ok(canCopyAudio({ ...m4a, audioFormat: 'flac' }, 'flac'))
  assert.ok(!canCopyAudio({ ...m4a, audioFormat: 'flac', audioQuality: { codec: 'flac', depth: 16 } }, 'flac'))
  assert.ok(!canCopyAudio({ ...m4a, audioFormat: 'wav' }, 'pcm_s16le'))
})
