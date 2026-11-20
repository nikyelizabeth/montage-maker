/**
 * REVIEW-1.6.17 M2: the export gradient (lavfi geq) is centred like the preview canvas gradient at
 * every angle; before, 90° < angle < 270° exported a flat colour.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegStatic from 'ffmpeg-static'
import { gradientT, lavfiVideoSource } from '../src/shared/montage/generators'

const vendor = path.join(process.cwd(), 'vendor/ffmpeg/ffmpeg.exe')
const FFMPEG = existsSync(vendor) ? vendor : (ffmpegStatic as unknown as string)
const W = 64
const H = 36
const FROM = [0x10, 0x20, 0xf0]
const TO = [0xf0, 0x80, 0x10]

/** What the preview canvas gradient paints at a pixel centre (linear in t between the two stops). */
const preview = (x: number, y: number, angle: number): number[] => {
  const t = gradientT(x + 0.5, y + 0.5, W, H, angle)
  return FROM.map((f, i) => f + (TO[i]! - f) * t)
}

test('real FFmpeg: gradient matches the preview gradient at 0/90/180/270° (ends and centre)', { skip: !existsSync(FFMPEG) && 'no ffmpeg binary' }, () => {
  for (const angle of [0, 90, 180, 270, 45]) {
    const src = lavfiVideoSource({ kind: 'gradient', from: '#1020f0', to: '#f08010', angle }, { w: W, h: H, fps: 30 })!
    const r = spawnSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', src, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 })
    assert.equal(r.status, 0, r.stderr?.toString())
    const px = (x: number, y: number): number[] => Array.from(r.stdout.subarray((y * W + x) * 3, (y * W + x) * 3 + 3))
    const corners: [number, number][] = [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1], [W / 2, H / 2]]
    for (const [x, y] of corners) {
      const got = px(x, y)
      const want = preview(x, y, angle)
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(got[i]! - want[i]!) <= 2, `angle ${angle} (${x},${y}) ch${i}: ${got} vs ${want.map(Math.round)}`)
    }
    // Not flat: opposite ends along the angle differ.
    const a = px(0, 0)
    const b = px(W - 1, H - 1)
    const c = px(W - 1, 0)
    const d = px(0, H - 1)
    assert.ok(a.some((v, i) => v !== b[i]) || c.some((v, i) => v !== d[i]), `angle ${angle} is not flat`)
  }
})

test('gradientT: 180° mirrors 0°, 270° mirrors 90°', () => {
  assert.equal(gradientT(0, 18, W, H, 0) + gradientT(0, 18, W, H, 180), 1)
  assert.ok(Math.abs(gradientT(32, 0, W, H, 90) + gradientT(32, 0, W, H, 270) - 1) < 1e-12)
})
