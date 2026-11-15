import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { renderAudio } from '../src/main/renderAudio'
import { FFMPEG } from '../src/main/ffmpeg'
import { mmencWriteUsable } from '../src/main/mmencOutput'
import { destroyScratch, resetScratch, setScratchRoot } from '../src/main/scratch'
import { DEFAULT_RENDER_SETTINGS, type AudioTrack } from '../src/shared/types'

/**
 * SEC-scratch-intermediates-j2k-wav cp2: the legacy music mix of a protected export joins its per-track PCM through sealed
 * scratch (NUT) and loops the joined sequence, giving the same samples as the plain track_i.wav + concat-list path.
 */
const skip = !existsSync(FFMPEG) ? 'no FFmpeg' : false

const make = (file: string, freq: number, seconds: number): void => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${freq}:sample_rate=44100:duration=${seconds}`, '-ac', '1', file], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
}
const sampleHash = (file: string): string => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', '0:a', '-c:a', 'pcm_s16le', '-f', 'md5', '-'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim()
}
const track = (file: string, duration: number, id: string): AudioTrack => ({ id, path: file, name: path.basename(file), duration } as AudioTrack)

test('sealed music mix equals the plain mix (loop), leaves no track_*.wav and no scratch files', { skip }, async (t) => {
  if (!(await mmencWriteUsable(FFMPEG))) return t.skip('this FFmpeg cannot write sealed MMENC2 files')
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-audiosealed-'))
  setScratchRoot(() => path.join(dir, 'scratch'))
  resetScratch()
  try {
    const a = path.join(dir, 'a.wav')
    const b = path.join(dir, 'b.wav')
    make(a, 440, 1)
    make(b, 660, 0.7)
    const audio = [track(a, 1, 'a'), track(b, 0.7, 'b'), track(a, 1, 'a2')]
    const s = { ...DEFAULT_RENDER_SETTINGS, loopAudio: true, audioFadeOut: 0 }
    const q = { codec: 'pcm' as const, depth: 16 as const }
    const plainWork = path.join(dir, 'plain')
    const sealedWork = path.join(dir, 'sealed')
    mkdirSync(plainWork)
    mkdirSync(sealedWork)
    const signal = new AbortController().signal
    const plain = await renderAudio(audio, s, 7, plainWork, signal, q, undefined, false)
    const sealed = await renderAudio(audio, s, 7, sealedWork, signal, q, undefined, true)
    assert.ok(plain && sealed)
    assert.equal(sampleHash(sealed!), sampleHash(plain!), 'same samples as today')
    assert.ok(readdirSync(plainWork).some((n) => /^track_\d+\.wav$/.test(n)), 'the plain path still writes track_i.wav (control)')
    assert.deepEqual(readdirSync(sealedWork).filter((n) => /^track_/.test(n) || n === 'audio.txt'), [], 'no per-track WAV or concat list in the work folder')
    const left = existsSync(path.join(dir, 'scratch')) ? readdirSync(path.join(dir, 'scratch')) : []
    assert.deepEqual(left, [], 'scratch files are removed when the mix is done')

    // A range (the export's audio cut) and a single track take the same path.
    const rs = { start: 0.5, end: 2.5 }
    const p2 = await renderAudio([track(a, 1, 'a')], s, 3, plainWork, signal, q, rs, false)
    const s2 = await renderAudio([track(a, 1, 'a')], s, 3, sealedWork, signal, q, rs, true)
    assert.equal(sampleHash(s2!), sampleHash(p2!), 'single track + range: same samples')
  } finally {
    await destroyScratch()
    resetScratch()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a lock (scratch destroyed) while the sealed mix runs fails it and leaves nothing', { skip }, async (t) => {
  if (!(await mmencWriteUsable(FFMPEG))) return t.skip('this FFmpeg cannot write sealed MMENC2 files')
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-audiosealed-lock-'))
  setScratchRoot(() => path.join(dir, 'scratch'))
  resetScratch()
  try {
    const a = path.join(dir, 'long.wav')
    make(a, 330, 900)
    const work = path.join(dir, 'work')
    mkdirSync(work)
    const s = { ...DEFAULT_RENDER_SETTINGS, loopAudio: false, audioFadeOut: 0 }
    const run = renderAudio([track(a, 900, 'long')], s, 900, work, new AbortController().signal, { codec: 'pcm', depth: 16 }, undefined, true)
    setTimeout(() => void destroyScratch(), 150)
    await assert.rejects(run, /closed|locked|exited|gone|stopped|cancel/i)
    await destroyScratch()
    assert.deepEqual(readdirSync(work).filter((n) => /^track_/.test(n)), [])
    const left = existsSync(path.join(dir, 'scratch')) ? readdirSync(path.join(dir, 'scratch')) : []
    assert.deepEqual(left, [], 'no scratch file left after the lock')
  } finally {
    await destroyScratch()
    resetScratch()
    rmSync(dir, { recursive: true, force: true })
  }
})
