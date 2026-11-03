import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { FFMPEG, probeMedia } from '../src/main/ffmpeg'
import { gifDuration, kindFromFrames, stillImageInput, usableDuration } from '../src/shared/stillGif'

test('kind follows the frame count, not the extension', () => {
  assert.equal(kindFromFrames('gif', 1), 'image')
  assert.equal(kindFromFrames('gif', 2), 'gif')
  assert.equal(kindFromFrames('gif', null), 'gif')
  assert.equal(kindFromFrames('video', 1), 'video')
  assert.equal(kindFromFrames('image', 1), 'image')
})

test('zero / missing durations are never used', () => {
  assert.equal(usableDuration(0), null)
  assert.equal(usableDuration(null), null)
  assert.equal(usableDuration(NaN), null)
  assert.equal(usableDuration(Infinity), null)
  assert.equal(usableDuration(-1), null)
  assert.equal(usableDuration(0.5), 0.5)
  assert.equal(gifDuration(0, 2), 0.2)
  assert.equal(gifDuration(null, 20), 2)
  assert.equal(gifDuration(1.5, 20), 1.5)
  assert.equal(gifDuration(0, 1), null)
  assert.equal(gifDuration(null, null), null)
})

test('a .gif is read through the still-image reader', () => {
  assert.deepEqual(stillImageInput('a.png', 30), ['-framerate', '30', '-i', 'a.png'])
  assert.deepEqual(stillImageInput('A.GIF', 30), ['-f', 'image2', '-c:v', 'gif', '-framerate', '30', '-i', 'A.GIF'])
})

const dir = mkdtempSync(path.join(os.tmpdir(), 'mm-gif-'))
after(() => rmSync(dir, { recursive: true, force: true }))

function make(name: string, rate: number, frames: number, extra: string[] = []): string {
  const out = path.join(dir, name)
  const r = spawnSync(FFMPEG, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=64x48:r=${rate}`, '-frames:v', String(frames), ...extra, out])
  assert.equal(r.status, 0, String(r.stderr))
  return out
}

test('probe: still GIF has one frame, animated has many, zero-delay GIF gets a usable length', async () => {
  const still = await probeMedia(make('still.gif', 10, 1))
  assert.equal(still.frames, 1)
  assert.equal(kindFromFrames('gif', still.frames), 'image')

  const anim = await probeMedia(make('anim.gif', 10, 20))
  assert.equal(anim.frames, 20)
  assert.equal(kindFromFrames('gif', anim.frames), 'gif')
  assert.ok(anim.duration && anim.duration > 1)

  const zero = await probeMedia(make('zero.gif', 1000, 2, ['-r', '1000', '-final_delay', '0']))
  assert.equal(zero.frames, 2)
  assert.ok(zero.duration && zero.duration > 0 && Number.isFinite(zero.duration))
})
