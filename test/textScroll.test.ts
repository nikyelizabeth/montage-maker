import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegPath from 'ffmpeg-static'
import sharp from 'sharp'
import { MAX_SCROLL_CUES, scrollCropExpr, scrollOf, scrollOffset, type Cue } from '../src/shared/montage/text'
import type { TextScript } from '../src/shared/montage/model'

test('scroll offset: whole pixels from 0 to the full travel', () => {
  assert.equal(scrollOffset(0, 10, 20), 0)
  assert.equal(scrollOffset(5, 10, 20), 10)
  assert.equal(scrollOffset(9, 10, 20), 18)
  assert.equal(scrollOffset(1, 3, 10), 3)
  assert.equal(scrollOffset(12, 10, 20), 20)
})

test('scrolling is off for texts with very many showings (drawn still in preview and export alike)', () => {
  const s = { scroll: 'up' } as TextScript
  const cues = (n: number): Cue[] => Array.from({ length: n }, (_, i) => ({ block: 0, f0: i * 2, f1: i * 2 + 1 }))
  assert.equal(scrollOf({ script: s, cues: cues(3) }), 'up')
  assert.equal(scrollOf({ script: s, cues: cues(MAX_SCROLL_CUES + 1) }), null)
  assert.equal(scrollOf({ script: {} as TextScript, cues: cues(3) }), null)
})

/** Runs the export's crop on a still 16 × 30 canvas with opaque rows 10–19 and returns, per frame, which window rows are opaque. */
async function cropRows(cues: Cue[], frames: number): Promise<boolean[][]> {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-scroll-'))
  try {
    const W = 16
    const H = 30
    const raw = Buffer.alloc(W * H * 4)
    for (let y = 10; y < 20; y++) for (let x = 0; x < W; x++) raw.set([255, 0, 0, 255], (y * W + x) * 4)
    const png = path.join(dir, 'c.png')
    await sharp(raw, { raw: { width: W, height: H, channels: 4 } }).png().toFile(png)
    const expr = scrollCropExpr(cues, 0, 10, () => 20)
    const graph = `[0:v]format=rgba,crop=16:10:0:'${expr}',format=rgba[o]`
    const r = spawnSync(ffmpegPath as unknown as string, ['-v', 'error', '-loop', '1', '-framerate', '10', '-i', png, '-filter_complex', graph, '-map', '[o]', '-frames:v', String(frames), '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 24 })
    assert.equal(r.status, 0, r.stderr?.toString())
    const out: boolean[][] = []
    for (let f = 0; f < frames; f++) out.push(Array.from({ length: 10 }, (_, row) => r.stdout[(f * 160 + row * 16) * 4 + 3] > 0))
    return out
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const expected = (y: number): boolean[] => Array.from({ length: 10 }, (_, row) => y + row >= 10 && y + row < 20)

test('export crop moves exactly as the preview offset (one showing)', async () => {
  const rows = await cropRows([{ block: 0, f0: 0, f1: 10 }], 10)
  rows.forEach((r, k) => assert.deepEqual(r, expected(scrollOffset(k, 10, 20)), `frame ${k}`))
})

test('export crop restarts for each showing', async () => {
  const cues: Cue[] = [
    { block: 0, f0: 0, f1: 5 },
    { block: 0, f0: 5, f1: 10 }
  ]
  const rows = await cropRows(cues, 10)
  rows.forEach((r, k) => {
    const c = cues[k < 5 ? 0 : 1]
    assert.deepEqual(r, expected(scrollOffset(k - c.f0, c.f1 - c.f0, 20)), `frame ${k}`)
  })
})
