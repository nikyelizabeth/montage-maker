import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegPath from 'ffmpeg-static'
import { onSliceGraph, type Look, type SlicePad } from '../src/main/graphs'
import { segmentKey, segmentPicture } from '../src/main/segmentGraph'
import { stillImageInput } from '../src/shared/stillGif'
import type { Clip } from '../src/shared/timeline'
import { DEFAULT_RENDER_SETTINGS, type MediaItem } from '../src/shared/types'

const FF = ffmpegPath as unknown as string
const dir = mkdtempSync(path.join(tmpdir(), 'mm-seethrough-'))
const png = path.join(dir, 'half.png')

const item = (alpha: boolean, kind: 'image' | 'gif' = 'image'): MediaItem => ({ id: 'a', path: png, name: 'half.png', kind, naturalDuration: null, width: 64, height: 64, durationOverride: 2, filter: 'inherit', panels: [], ...(alpha ? { alpha: true } : {}) })
const clip = (alpha: boolean, kind: 'image' | 'gif' = 'image'): Clip => ({ item: item(alpha, kind), start: 0, duration: 2, hold: 0, filter: 'none' })
const look = (background: string, fit: Look['fit'] = 'contain'): Look => ({ cw: 64, ch: 64, fit, focusX: 0.5, focusY: 0.5, letterbox: 'color', background })
const seg = (c: Clip, l: Look) => ({ clip: c, look: l, play: 3, skip: 0, lead: 0 })

function run(args: string[]): Buffer {
  const r = spawnSync(FF, ['-v', 'error', ...args], { maxBuffer: 1 << 24 })
  assert.equal(r.status, 0, r.stderr?.toString())
  return r.stdout
}

// A 64x64 PNG of pure red at 50% alpha.
run(['-f', 'lavfi', '-i', 'color=c=0xff0000@0.5:s=64x64,format=rgba', '-frames:v', '1', '-y', png])

const centre = (buf: Buffer): number[] => Array.from(buf.subarray((32 * 64 + 32) * 3, (32 * 64 + 32) * 3 + 3))

test('a see-through still keeps its alpha until it is laid on the cell colour', () => {
  const g = segmentPicture(seg(clip(true), look('#0000ff')), 30, () => '')
  assert.match(g, /format=rgba,tpad=stop=1:stop_mode=clone,split\[fa\]\[fb\]/)
  assert.match(g, /lutrgb=r=0:g=0:b=255:a=255.*overlay=format=auto/)
  assert.ok(g.endsWith('format=yuv420p'))
  // Opaque pictures keep exactly the old graph.
  assert.ok(!segmentPicture(seg(clip(false), look('#0000ff')), 30, () => '').includes('lutrgb'))
  // On a background slice the alpha plane is kept to the composite.
  const onSlice = segmentPicture({ ...seg(clip(true), look('#0000ff')), pad: { file: 'x', key: 'k', x: 0, y: 0, from: 0, flip: '' } as SlicePad }, 30, () => '')
  assert.ok(!onSlice.includes('lutrgb') && onSlice.includes('format=yuva420p') && onSlice.endsWith('format=yuva420p'))
})

test('segment keys change for see-through pictures and their cell colour', () => {
  const s = DEFAULT_RENDER_SETTINGS
  const plain = segmentKey(clip(false), 60, 60, s, look('#0000ff'), 'sig', '')
  const a = segmentKey(clip(true), 60, 60, s, look('#0000ff'), 'sig', '')
  const b = segmentKey(clip(true), 60, 60, s, look('#00ff00', 'cover'), 'sig', '')
  assert.notEqual(plain, a)
  assert.notEqual(a, b)
})

test('FFmpeg: a half-transparent PNG over a coloured cell blends 50/50 (Fit and Fill)', () => {
  for (const fit of ['contain', 'cover'] as const) {
    const g = `${segmentPicture(seg(clip(true), look('#0000ff', fit)), 30, () => '')},format=rgb24[v]`
    const out = run([...stillImageInput(png, 30), '-filter_complex', g, '-map', '[v]', '-frames:v', '3', '-f', 'rawvideo', '-'])
    assert.equal(out.length, 64 * 64 * 3 * 3, 'three frames of the cell')
    const [r, gr, b] = centre(out)
    // 50% red over blue = (128, 0, 127); 4:2:0 costs a few levels.
    assert.ok(Math.abs(r - 128) <= 8 && gr <= 8 && Math.abs(b - 127) <= 8, `${fit}: got ${r},${gr},${b}`)
  }
  // The old chain (alpha dropped) gave plain red.
  const old = run([...stillImageInput(png, 30), '-filter_complex', '[0:v]format=yuv420p,format=rgb24[v]', '-map', '[v]', '-frames:v', '1', '-f', 'rawvideo', '-'])
  assert.ok(centre(old)[0] > 240)
})

test('FFmpeg: on a background slice the picture blends over the slice', () => {
  const g0 = segmentPicture({ ...seg(clip(true), look('#000000')), pad: { file: 'x', key: 'k', x: 0, y: 0, from: 0, flip: '' } as SlicePad }, 30, () => '')
  const graph = onSliceGraph(g0, '[1:v]setpts=PTS-STARTPTS,setsar=1', 30).replace('[v]', ',format=rgb24[v]')
  const out = run([...stillImageInput(png, 30), '-f', 'lavfi', '-i', 'color=c=0x00ff00:s=64x64:r=30', '-filter_complex', graph, '-map', '[v]', '-frames:v', '2', '-f', 'rawvideo', '-'])
  const [r, g, b] = centre(out)
  assert.ok(Math.abs(r - 128) <= 8 && Math.abs(g - 127) <= 8 && b <= 8, `got ${r},${g},${b}`)
})

test('cleanup', () => {
  rmSync(dir, { recursive: true, force: true })
})
