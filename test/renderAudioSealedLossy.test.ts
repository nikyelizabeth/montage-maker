import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { renderAudio } from '../src/main/renderAudio'
import { FFMPEG, runFfmpeg } from '../src/main/ffmpeg'
import { mmencWriteUsable } from '../src/main/mmencOutput'
import { destroyScratch, resetScratch, scratchRemove, sealedLossyOk, setScratchRoot } from '../src/main/scratch'
import { audioEncodeArgs, MIX_SOURCE, type AudioQuality } from '../src/shared/audioQuality'
import { DEFAULT_RENDER_SETTINGS, type AudioTrack } from '../src/shared/types'

/**
 * SEC-scratch-intermediates-sealed-audio-lossy-segments cp1/cp2: the lossy final mix (AAC/MP3/Opus) of a protected export is
 * a sealed PCM (f32) scratch file that the compose run encodes; the decoded samples of the finished file must equal today's
 * path (encode to a plain audio.* then copy into the video). Codecs that cannot be proven equal stay a SECURITY.md exception.
 */
const skip = !existsSync(FFMPEG) ? 'no FFmpeg' : false

const make = (file: string, freq: number, seconds: number): void => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${freq}:sample_rate=44100:duration=${seconds}`, '-ac', '1', file], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
}
const hasEncoder = (name: string): boolean => spawnSync(FFMPEG, ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout.includes(` ${name} `)
const sampleHash = (file: string): string => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', '0:a', '-c:a', 'pcm_s16le', '-f', 'md5', '-'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim()
}
const count = (file: string): number => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', '0:a', '-c:a', 'pcm_s16le', '-f', 's16le', '-'], { encoding: 'buffer', maxBuffer: 1 << 28 })
  return r.stdout.length / 4
}
const track = (file: string, duration: number, id: string): AudioTrack => ({ id, path: file, name: path.basename(file), duration } as AudioTrack)

// Only the combinations a video export can produce (CONTAINER_CODECS: mp4 aac, mov aac, mkv aac/opus, webm opus). MP3 exists only as an
// audio-only file, which never goes through this compose path.
const CASES: { name: string; q: AudioQuality; encoder: string; container: string }[] = [
  { name: 'AAC mp4', q: { codec: 'aac', bitrate: 192 }, encoder: 'aac', container: 'mp4' },
  { name: 'AAC mov', q: { codec: 'aac', bitrate: 192 }, encoder: 'aac', container: 'mov' },
  { name: 'AAC mkv', q: { codec: 'aac', bitrate: 192 }, encoder: 'aac', container: 'mkv' },
  { name: 'Opus mkv', q: { codec: 'opus', bitrate: 160 }, encoder: 'libopus', container: 'mkv' },
  { name: 'Opus webm', q: { codec: 'opus', bitrate: 160 }, encoder: 'libopus', container: 'webm' }
]

test('lossy mix sealed as PCM and encoded in the compose has the same decoded samples as the plain path', { skip }, async (t) => {
  if (!(await mmencWriteUsable(FFMPEG))) return t.skip('this FFmpeg cannot write sealed MMENC2 files')
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-audiolossy-'))
  setScratchRoot(() => path.join(dir, 'scratch'))
  resetScratch()
  try {
    const a = path.join(dir, 'a.wav')
    make(a, 440, 2)
    const audio = [track(a, 2, 'a')]
    const s = { ...DEFAULT_RENDER_SETTINGS, loopAudio: true, audioFadeOut: 0.3 }
    const signal = new AbortController().signal
    const plainWork = path.join(dir, 'plain')
    const sealedWork = path.join(dir, 'sealed')
    mkdirSync(plainWork)
    mkdirSync(sealedWork)
    const mux = (src: string, out: string, codec: string[], video: string): Promise<void> =>
      runFfmpeg(['-y', '-f', 'lavfi', '-i', 'color=c=black:s=64x48:r=10:d=5', '-i', src, '-map', '0:v', '-map', '1:a', '-c:v', video, ...codec, '-t', '5', out], { signal })
    for (const c of CASES) {
      const video = c.container === 'webm' ? 'libvpx-vp9' : 'mpeg4'
      if (!hasEncoder(c.encoder) || !hasEncoder(video)) continue
      const plain = await renderAudio(audio, s, 5, plainWork, signal, c.q, undefined, false)
      // Measure with the mix sealed regardless of the policy, then check that the policy (sealedLossyOk) matches the measurement.
      const sealed = await renderAudio(audio, s, 5, sealedWork, signal, c.q, undefined, true, true)
      assert.ok(plain && sealed)
      assert.notEqual(path.dirname(sealed!), sealedWork, `${c.name}: the mix is not a plain file in the work folder`)
      assert.deepEqual(readdirSync(sealedWork).filter((n) => /^audio\./.test(n)), [], `${c.name}: no plain audio.* in work`)
      const out = (k: string): string => path.join(dir, `${k}-${c.name}.${c.container}`)
      await mux(plain!, out('plain'), ['-c:a', 'copy'], video)
      await mux(sealed!, out('sealed'), audioEncodeArgs(c.q, MIX_SOURCE), video)
      const same = count(out('sealed')) === count(out('plain')) && sampleHash(out('sealed')) === sampleHash(out('plain'))
      console.log(`parity ${c.name}: ${same ? 'equal' : `DIFFERENT (${count(out('sealed'))} vs ${count(out('plain'))} samples)`}`)
      assert.equal(same, sealedLossyOk(c.q.codec, c.container), `${c.name}: sealedLossyOk must match the measurement`)
      await scratchRemove(sealed!)
      rmSync(plain!, { force: true })
    }
    assert.deepEqual(existsSync(path.join(dir, 'scratch')) ? readdirSync(path.join(dir, 'scratch')) : [], [], 'nothing left in scratch')
  } finally {
    await destroyScratch()
    resetScratch()
    rmSync(dir, { recursive: true, force: true })
  }
})
