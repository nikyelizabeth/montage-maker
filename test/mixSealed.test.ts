import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { audioEvents } from '../src/shared/montage/audio'
import { effectiveArrangement } from '../src/shared/montage/effects'
import { generateArrangement } from '../src/shared/montage/generate'
import type { Recipe } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

// Main-process modules import electron and worker bundles: the stub hooks must be on before they load.
process.env['MM_STUB_USERDATA'] ??= mkdtempSync(path.join(tmpdir(), 'mm-mixsealed-user-'))
const { measureMix, mixAudio } = await import('../src/main/mix')
const { FFMPEG } = await import('../src/main/ffmpeg')
const { mmencWriteUsable } = await import('../src/main/mmencOutput')
const { destroyScratch, resetScratch, scratchFfmpegRead, scratchRemove, setScratchRoot } = await import('../src/main/scratch')

/**
 * SEC-scratch-intermediates-sealed-segments cp1: the arrangement mixer's group partials (mix_*.wav) and sum rounds
 * (sum_*_*.wav) of a protected export are sealed scratch (NUT, session key); the mix has the same samples as the plain path.
 */
const skip = !existsSync(FFMPEG) ? 'no FFmpeg' : false
const FPS = 30
// More events than one FFmpeg process takes (32), so there are several groups and a sum round.
const CLIPS = 40

const makeClip = (file: string): void => {
  const r = spawnSync(
    FFMPEG,
    ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=64x48:r=5:d=1', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=1', '-c:v', 'mpeg4', '-c:a', 'aac', '-shortest', file],
    { encoding: 'utf8' }
  )
  assert.equal(r.status, 0, r.stderr)
}
const sampleHash = (file: string): string => {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-i', file, '-map', '0:a', '-c:a', 'pcm_s16le', '-f', 'md5', '-'], { encoding: 'utf8' })
  assert.equal(r.status, 0, r.stderr)
  return r.stdout.trim()
}

const sealedHash = async (file: string): Promise<string> =>
  (await scratchFfmpegRead({ files: [file], bin: FFMPEG, args: ([i]) => ['-loglevel', 'error', ...i, '-map', '0:a', '-c:a', 'pcm_s16le', '-f', 'md5', '-'] })).toString().trim()

function build(clip: string, normalize: boolean): Project {
  const media: MediaItem[] = Array.from({ length: CLIPS }, (_, i) => ({
    id: `m${i}`,
    path: clip,
    name: `${i}`,
    kind: 'video',
    naturalDuration: 1,
    width: 64,
    height: 48,
    durationOverride: null,
    filter: 'inherit',
    panels: [],
    hasAudio: true
  }))
  const r: Recipe = {
    media,
    audio: [],
    render: { ...DEFAULT_RENDER_SETTINGS, fps: FPS, videoUseNatural: true, audioMix: { panelsMute: false, ...(normalize ? { normalize: { target: -14 } } : {}) } } as Recipe['render'],
    panels: normalizePanels([], 64),
    seed: 3
  }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}

const leftIn = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir) : [])

test('sealed arrangement mix equals the plain mix, leaves no mix_*/sum_* plain file and no scratch files', { skip }, async (t) => {
  if (!(await mmencWriteUsable(FFMPEG))) return t.skip('this FFmpeg cannot write sealed MMENC2 files')
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-mixsealed-'))
  setScratchRoot(() => path.join(dir, 'scratch'))
  resetScratch()
  try {
    const clip = path.join(dir, 'clip.mp4')
    makeClip(clip)
    const signal = new AbortController().signal
    const q = { codec: 'pcm' as const, depth: 16 as const }
    for (const normalize of [false, true]) {
      const project = build(clip, normalize)
      const a = effectiveArrangement(project)
      const total = Math.round(a.duration * FPS) / FPS
      const evs = audioEvents(project, a)
      assert.ok(evs.length > 32, `events ${evs.length}, dur ${a.duration}, scenes ${a.scenes.length}`)
      const plainWork = path.join(dir, `plain-${normalize}`)
      const sealedWork = path.join(dir, `sealed-${normalize}`)
      mkdirSync(plainWork)
      mkdirSync(sealedWork)
      const plain = await mixAudio(project, a, total, plainWork, signal, undefined, q, undefined, false)
      const sealed = await mixAudio(project, a, total, sealedWork, signal, undefined, q, undefined, true)
      assert.ok(plain && sealed)
      assert.equal(await sealedHash(sealed!), sampleHash(plain!), `same samples as today (normalize ${normalize})`)
      assert.ok(readdirSync(plainWork).some((n) => /^audio\./.test(n)), 'the plain path writes audio.* in work (control)')
      assert.deepEqual(readdirSync(sealedWork).filter((n) => /^audio\./.test(n)), [], 'the final mix is no plain audio.* file in the work folder')
      assert.deepEqual(leftIn(path.join(dir, 'scratch')).length, 1, 'only the sealed final mix is left in scratch (the caller removes it)')
      await scratchRemove(sealed!)
      assert.ok(readdirSync(plainWork).some((n) => /^mix_\d+\.wav$/.test(n)), 'the plain path still writes mix_g.wav (control)')
      assert.ok(readdirSync(plainWork).some((n) => /^sum_\d+_\d+\.wav$/.test(n)), 'the plain path still writes sum_*.wav (control)')
      assert.deepEqual(readdirSync(sealedWork).filter((n) => /^(mix_|sum_)/.test(n)), [], 'no partial or sum WAV in the work folder')
      assert.deepEqual(leftIn(path.join(dir, 'scratch')), [], 'scratch files are removed when the mix is done')
      if (normalize) {
        const lp = await measureMix(project, a, total, plainWork, signal, false)
        const ls = await measureMix(project, a, total, sealedWork, signal, true)
        assert.ok(lp.lufs !== null, 'the control measures a loudness')
        assert.equal(ls.lufs, lp.lufs, 'same measured loudness')
        assert.deepEqual(leftIn(path.join(dir, 'scratch')), [], 'measuring leaves no scratch file')
      }
    }
    // Lossy final mix (AAC): a sealed float-PCM file, no plain audio.m4a; with sealedMix false (AAC in Matroska) the encoded plain file stays.
    const project = build(clip, false)
    const a = effectiveArrangement(project)
    const total = Math.round(a.duration * FPS) / FPS
    const lossyWork = path.join(dir, 'lossy')
    mkdirSync(lossyWork)
    const aac = { codec: 'aac' as const, bitrate: 192 }
    const lossy = await mixAudio(project, a, total, lossyWork, signal, undefined, aac, undefined, true, true)
    assert.ok(lossy)
    assert.notEqual(path.dirname(lossy!), lossyWork, 'the lossy mix is sealed scratch')
    assert.deepEqual(readdirSync(lossyWork).filter((n) => /^audio\./.test(n)), [], 'no plain audio.m4a in work')
    await scratchRemove(lossy!)
    const kept = await mixAudio(project, a, total, lossyWork, signal, undefined, aac, undefined, true, false)
    assert.equal(path.dirname(kept!), lossyWork, 'the documented exception keeps the plain audio.m4a')
    assert.deepEqual(leftIn(path.join(dir, 'scratch')), [], 'nothing left in scratch')
  } finally {
    await destroyScratch()
    resetScratch()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a lock (scratch destroyed) while the sealed arrangement mix runs fails it and leaves nothing', { skip }, async (t) => {
  if (!(await mmencWriteUsable(FFMPEG))) return t.skip('this FFmpeg cannot write sealed MMENC2 files')
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-mixsealed-lock-'))
  const scratchDir = path.join(dir, 'scratch')
  setScratchRoot(() => scratchDir)
  resetScratch()
  try {
    const clip = path.join(dir, 'clip.mp4')
    makeClip(clip)
    const project = build(clip, false)
    const a = effectiveArrangement(project)
    const work = path.join(dir, 'work')
    mkdirSync(work)
    const run = mixAudio(project, a, Math.round(a.duration * FPS) / FPS, work, new AbortController().signal, undefined, { codec: 'pcm', depth: 16 }, undefined, true)
    // The first sealed partial exists, the sum round and the encode are still to come: lock now.
    const poll = setInterval(() => {
      if (leftIn(scratchDir).length) {
        clearInterval(poll)
        void destroyScratch()
      }
    }, 5)
    await assert.rejects(run, /closed|locked|exited|gone|stopped|cancel/i)
    clearInterval(poll)
    await destroyScratch()
    assert.deepEqual(readdirSync(work).filter((n) => /^(mix_|sum_)/.test(n)), [])
    assert.deepEqual(leftIn(scratchDir), [], 'no scratch file left after the lock')
  } finally {
    await destroyScratch()
    resetScratch()
    rmSync(dir, { recursive: true, force: true })
  }
})
