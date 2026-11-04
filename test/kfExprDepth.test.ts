import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { kfExpr } from '../src/shared/montage/kfExpr'
import type { Keyframe } from '../src/shared/montage/keyframes'

const ffmpeg = path.join(process.cwd(), 'node_modules', 'ffmpeg-static', 'ffmpeg.exe')

function parses(expr: string): { ok: boolean; err: string } {
  const r = spawnSync(ffmpeg, ['-v', 'error', '-f', 'lavfi', '-i', `aevalsrc=exprs='${expr}':d=0.05:s=8000`, '-f', 'null', '-'], { encoding: 'utf8' })
  return { ok: r.status === 0, err: `${r.stderr}`.slice(0, 300) }
}

const lin = (n: number): Keyframe[] => Array.from({ length: n }, (_, i) => ({ t: i * 0.1, v: (i % 7) / 7, e: { k: 'linear' as const } }))
const bez = (n: number): Keyframe[] => Array.from({ length: n }, (_, i) => ({ t: i * 0.1, v: (i % 7) / 7, e: { k: 'bezier' as const, b: [0.25, 0.1, 0.25, 1] as [number, number, number, number] } }))

// Deep if() chains must be accepted by the bundled ffmpeg (expression nesting limit). Skipped when ffmpeg-static is missing.
for (const [name, keys] of [['10 linear keys', lin(10)], ['100 linear keys', lin(100)], ['200 linear keys (MAX_KEYS)', lin(200)], ['4 bezier segments', bez(5)], ['20 bezier segments', bez(21)]] as const) {
  test(`ffmpeg accepts the keyframe expression: ${name}`, { skip: !existsSync(ffmpeg) }, () => {
    const r = parses(kfExpr(keys))
    assert.ok(r.ok, r.err)
  })
}
