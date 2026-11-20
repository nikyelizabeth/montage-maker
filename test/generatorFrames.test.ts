/**
 * REVIEW-1.6.17 M3 + M8: generator segments get the black filler's HDR mapping, and their PNG frame
 * folders (credits text!) are gone after the segment encode.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegStatic from 'ffmpeg-static'
import type { HdrSettings } from '../src/shared/color'
import { DEFAULT_BARS, DEFAULT_COUNTDOWN, DEFAULT_CREDITS_GEN, DEFAULT_GRADIENT, DEFAULT_SOLID, type ClipGenerator } from '../src/shared/montage/generators'
import { prepareGeneratorVideo } from '../src/main/generatorFrames'
import { graphicsToOutput } from '../src/main/hdr'
import { nullItemGraph } from '../src/main/segmentGraph'

const vendor = path.join(process.cwd(), 'vendor/ffmpeg/ffmpeg.exe')
const FFMPEG = existsSync(vendor) ? vendor : (ffmpegStatic as unknown as string)
const HDR: HdrSettings = { transfer: 'pq', refWhite: 203 }
const ALL: ClipGenerator[] = [DEFAULT_SOLID, DEFAULT_GRADIENT, DEFAULT_BARS, { ...DEFAULT_BARS, label: false } as ClipGenerator, DEFAULT_COUNTDOWN, DEFAULT_CREDITS_GEN]

test('M3: every generator kind maps graphics to the HDR output in an HDR export, like the black filler', async () => {
  const parent = mkdtempSync(path.join(tmpdir(), 'mm-genhdr-'))
  try {
    const signal = new AbortController().signal
    assert.ok(nullItemGraph('plain', HDR).includes(graphicsToOutput(HDR)))
    for (const g of ALL) {
      const hdr = await prepareGeneratorVideo(g, 64, 36, 30, 2, 0, parent, signal, 2, HDR)
      const sdr = await prepareGeneratorVideo(g, 64, 36, 30, 2, 0, parent, signal, 2, null)
      try {
        assert.ok(hdr.graph.includes(graphicsToOutput(HDR)), `${g.kind}: ${hdr.graph}`)
        assert.ok(!sdr.graph.includes('zscale'), `${g.kind} SDR unchanged: ${sdr.graph}`)
        assert.match(hdr.graph, /\[v\]$/)
      } finally {
        await hdr.dispose()
        await sdr.dispose()
      }
    }
    assert.deepEqual(readdirSync(parent), [])
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('M8: after a real segment encode no gen-seq-* / gen-bars-* folder is left next to the segment', { skip: !existsSync(FFMPEG) && 'no ffmpeg binary' }, async () => {
  const cache = mkdtempSync(path.join(tmpdir(), 'mm-gencache-'))
  try {
    const signal = new AbortController().signal
    for (const g of [DEFAULT_CREDITS_GEN, DEFAULT_COUNTDOWN, DEFAULT_BARS]) {
      const p = await prepareGeneratorVideo(g, 64, 36, 30, 3, 0, cache, signal, 2, null)
      assert.ok(readdirSync(cache).some((n) => /^gen-(seq|bars)-/.test(n)), `${g.kind} frames written next to the segment while encoding`)
      try {
        const out = path.join(cache, `seg-${g.kind}.mkv`)
        const r = spawnSync(FFMPEG, ['-v', 'error', '-y', ...p.input, '-filter_complex', p.graph, '-map', '[v]', '-frames:v', '3', '-c:v', 'ffv1', out], { maxBuffer: 1 << 24 })
        assert.equal(r.status, 0, r.stderr?.toString())
      } finally {
        await p.dispose()
      }
    }
    const left = readdirSync(cache)
    assert.deepEqual(left.filter((n) => /^gen-/.test(n)), [], `left: ${left.join(', ')}`)
    assert.equal(left.filter((n) => n.startsWith('seg-')).length, 3)
  } finally {
    rmSync(cache, { recursive: true, force: true })
  }
})

test('M8: a cancelled frame render removes its folder', async () => {
  const cache = mkdtempSync(path.join(tmpdir(), 'mm-gencancel-'))
  try {
    const ac = new AbortController()
    ac.abort()
    await assert.rejects(prepareGeneratorVideo(DEFAULT_CREDITS_GEN, 64, 36, 30, 3, 0, cache, ac.signal, 2, null), /cancelled/)
    assert.deepEqual(readdirSync(cache), [])
  } finally {
    rmSync(cache, { recursive: true, force: true })
  }
})
