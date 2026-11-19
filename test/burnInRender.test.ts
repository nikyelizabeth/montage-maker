// FIX-REVIEW-1.6.16 H1 / M6 / M7 / L10: burn-in images are laid on the full montage timeline and the range / part
// cut comes after them, so output frame i shows the label of timeline frame f0 + i. Checked with real FFmpeg.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import sharp from 'sharp'
import { FFMPEG } from '../src/main/ffmpeg'
import { prepareBurnInOverlay, withCut } from '../src/main/burnInExport'
import {
  burnInConcatList,
  burnInFrameSvg,
  burnInImageOverlayXY,
  burnInImageRect,
  burnInRate,
  burnInRuns,
  cleanBurnIn,
  isBurnInImagePath,
  svgEscape
} from '../src/shared/montage/burnIn'
import { FPS } from '../src/shared/music/timebase'

const W = 320
const H = 180
const FPS30 = 30

type P = Parameters<typeof prepareBurnInOverlay>[1]
const project = (duration: number, scenes: unknown[] = []): P =>
  ({ media: [], arrangement: { duration, scenes }, render: { fps: FPS30 } }) as unknown as P

async function ref(frame: number, settings: ReturnType<typeof cleanBurnIn>): Promise<Buffer> {
  const svg = burnInFrameSvg(settings, { frame, fps: FPS['30'] }, W, H)
  return sharp(Buffer.from(svg)).flatten({ background: '#000000' }).removeAlpha().raw().toBuffer()
}

const diff = (a: Buffer, b: Buffer): number => {
  let s = 0
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i])
  return s / a.length
}

async function renderWith(f0: number, f1: number | null, totalFrames: number): Promise<{ frames: Buffer[]; settings: ReturnType<typeof cleanBurnIn>; work: string }> {
  const settings = cleanBurnIn({ enabled: true, timecode: 'project', infoPosition: 'top-left' })
  const work = mkdtempSync(path.join(os.tmpdir(), 'mm-burn-'))
  const count = f1 === null ? totalFrames : f1 - f0
  const plan = await prepareBurnInOverlay(settings, project(totalFrames / FPS30), work, W, H, count, f0, new AbortController().signal)
  assert.ok(plan)
  const cut = f1 === null ? undefined : { f0, f1 }
  const graph = withCut(plan.graph('[0:v]', '[v]', 1, null), cut)
  const script = path.join(work, 'graph.txt')
  writeFileSync(script, graph)
  const r = spawnSync(
    FFMPEG,
    ['-v', 'error', '-f', 'lavfi', '-i', `color=c=black:s=${W}x${H}:r=${FPS30}:d=${totalFrames / FPS30},format=rgb24`, ...plan.inputs, '-/filter_complex', script, '-map', '[v]', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'],
    { maxBuffer: 1 << 28 }
  )
  assert.equal(r.status, 0, `${String(r.stderr)} ${String(r.error)}`)
  const size = W * H * 3
  const frames: Buffer[] = []
  for (let o = 0; o + size <= r.stdout.length; o += size) frames.push(r.stdout.subarray(o, o + size))
  return { frames, settings, work }
}

/** The timeline frame whose label the output frame shows best, among `candidates`. */
async function best(out: Buffer, candidates: number[], settings: ReturnType<typeof cleanBurnIn>): Promise<number> {
  let pick = -1
  let low = Infinity
  for (const c of candidates) {
    const d = diff(out, await ref(c, settings))
    if (d < low) {
      low = d
      pick = c
    }
  }
  return pick
}

test('H1: a ranged export (f0 > 0) starts on the label of timeline frame f0, not 2*f0, and does not freeze', async () => {
  const f0 = 20
  const f1 = 50
  const { frames, settings, work } = await renderWith(f0, f1, 60)
  try {
    assert.equal(frames.length, f1 - f0)
    assert.equal(await best(frames[0], [f0 - 1, f0, f0 + 1, 2 * f0], settings), f0)
    assert.equal(await best(frames[7], [f0 + 6, f0 + 7, f0 + 8, 2 * f0 + 7], settings), f0 + 7)
    // last output frame: still counting (the old path froze on the last image once f0 + i passed the end)
    assert.equal(await best(frames[f1 - f0 - 1], [f1 - 2, f1 - 1, 59], settings), f1 - 1)
    // a running timecode: one image per frame
    assert.equal(readdirSync(path.join(work, 'burnin')).filter((f) => f.endsWith('.png')).length, f1 - f0)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('H1: the full-length burn-in stays aligned (frame 0 and frame 30)', async () => {
  const { frames, settings, work } = await renderWith(0, null, 45)
  try {
    assert.equal(frames.length, 45)
    assert.equal(await best(frames[0], [0, 1], settings), 0)
    assert.equal(await best(frames[30], [29, 30, 31], settings), 30)
    assert.equal(await best(frames[44], [43, 44], settings), 44)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('M6: static labels write one image; clip names one per change', async () => {
  const work = mkdtempSync(path.join(os.tmpdir(), 'mm-burn-'))
  try {
    const stat = cleanBurnIn({ enabled: true, freeText: 'REVIEW' })
    const plan = await prepareBurnInOverlay(stat, project(100), work, W, H, 3000, 500, new AbortController().signal)
    assert.ok(plan)
    assert.deepEqual(readdirSync(path.join(work, 'burnin')).filter((f) => f.endsWith('.png')), ['burn_000001.png'])
    const list = readFileSync(path.join(work, 'burnin', 'burn.ffconcat'), 'utf8')
    assert.match(list, /duration 100\.000000/)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
  const runs = burnInRuns(10, (i) => (i < 4 ? 'a' : i < 7 ? 'b' : 'a'))
  assert.deepEqual(runs, [{ from: 0, to: 4, key: 'a' }, { from: 4, to: 7, key: 'b' }, { from: 7, to: 10, key: 'a' }])
})

test('L10: rational rate and drift-free durations', () => {
  assert.equal(burnInRate(FPS['29.97']), '30000/1001')
  const runs = Array.from({ length: 1000 }, (_, i) => ({ file: `b${i}.png`, from: i * 7, to: i * 7 + 7 }))
  const list = burnInConcatList(runs, FPS['29.97'])
  assert.match(list, /option framerate 30000\/1001/)
  const total = [...list.matchAll(/duration (\d+)\.(\d{6})/g)].reduce((s, m) => s + Number(m[1]) * 1e6 + Number(m[2]), 0)
  assert.equal(total, Math.round((7000 * 1001 * 1e6) / 30000))
})

test('L9: control characters never reach the SVG', () => {
  assert.equal(svgEscape('a\u0001b\u001Fc\uFFFE&<'), 'abc&amp;&lt;')
  assert.equal(svgEscape('ok\tline\nend'), 'ok\tline\nend')
  assert.equal(svgEscape('\uD83D\uDE00 \uD800x'), '\uD83D\uDE00 x')
})

test('M7: watermark image honours the corner (preview rect == FFmpeg x/y)', () => {
  assert.deepEqual(burnInImageRect('top-left', 1000, 500, 0.2, 200, 100), { x: 40, y: 20, w: 100, h: 50 })
  assert.deepEqual(burnInImageRect('bottom-right', 1000, 500, 0.2, 200, 100), { x: 860, y: 430, w: 100, h: 50 })
  assert.equal(burnInImageOverlayXY('top-left', 1000, 500), 'x=40:y=20')
  assert.equal(burnInImageOverlayXY('bottom-right', 1000, 500), 'x=W-w-40:y=H-h-20')
  assert.equal(isBurnInImagePath('C:/x/logo.PNG'), true)
  assert.equal(isBurnInImagePath('C:/x/secret.mmenc'), false)
  assert.equal(isBurnInImagePath('C:/x/clip.mp4'), false)
})
