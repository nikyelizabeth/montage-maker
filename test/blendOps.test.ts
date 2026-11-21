import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegStatic from 'ffmpeg-static'
import { FF_BLEND as FF_BLEND_REEXPORT } from '../src/main/bgSegments'
import { BLEND_LABELS, BLEND_MODES, COMPOSITE, FF_BLEND, isBlendMode } from '../src/shared/montage/blendOps'
import { blendOf } from '../src/shared/montage/layers'
import type { BlendMode } from '../src/shared/montage/model'
import { operation, OPERATIONS } from '../src/shared/vor/registry'

const vendor = path.join(process.cwd(), 'vendor/ffmpeg/ffmpeg.exe')
const FFMPEG_BIN = existsSync(vendor) ? vendor : (ffmpegStatic as unknown as string)

const CANVAS: Record<BlendMode, string> = {
  normal: 'source-over',
  screen: 'screen',
  multiply: 'multiply',
  add: 'lighter',
  overlay: 'overlay',
  darken: 'darken',
  lighten: 'lighten',
  softLight: 'soft-light',
  hardLight: 'hard-light',
  difference: 'difference',
  exclusion: 'exclusion',
  colorDodge: 'color-dodge',
  colorBurn: 'color-burn'
}

const FF_NAMES: Record<BlendMode, string> = {
  normal: 'normal',
  screen: 'screen',
  multiply: 'multiply',
  overlay: 'overlay',
  add: 'addition',
  darken: 'darken',
  lighten: 'lighten',
  softLight: 'softlight',
  hardLight: 'hardlight',
  difference: 'difference',
  exclusion: 'exclusion',
  colorDodge: 'dodge',
  colorBurn: 'burn'
}

test('BLEND_MODES, COMPOSITE, FF_BLEND and BLEND_LABELS cover the same BlendMode set', () => {
  assert.deepEqual([...BLEND_MODES].sort(), Object.keys(COMPOSITE).sort())
  assert.deepEqual([...BLEND_MODES].sort(), Object.keys(FF_BLEND).sort())
  assert.deepEqual([...BLEND_MODES].sort(), Object.keys(BLEND_LABELS).sort())
  assert.equal(BLEND_MODES.length, 13)
})

test('preview COMPOSITE and export FF_BLEND map one-to-one for every registered mode', () => {
  for (const m of BLEND_MODES) {
    assert.equal(COMPOSITE[m], CANVAS[m], m)
    assert.equal(FF_BLEND[m], FF_NAMES[m], m)
  }
  assert.deepEqual(FF_BLEND_REEXPORT, FF_BLEND)
})

test('every blend mode is a VOR operation with shared impl symbols', () => {
  for (const m of BLEND_MODES) {
    const op = operation(`blend.${m}`)
    assert.ok(op, `blend.${m}`)
    assert.equal(op!.group, 'blend')
    assert.ok(op!.impls.some((i) => i.file.includes('blendOps.ts') && i.symbol === 'COMPOSITE'))
    assert.ok(op!.impls.some((i) => i.file.includes('blendOps.ts') && i.symbol === 'FF_BLEND'))
  }
  const blendOps = OPERATIONS.filter((o) => o.group === 'blend')
  assert.equal(blendOps.length, BLEND_MODES.length)
})

test('isBlendMode / blendOf: unknown and unset fall back to normal; new modes accepted', () => {
  assert.equal(isBlendMode('softLight'), true)
  assert.equal(isBlendMode('dissolve'), false)
  assert.equal(isBlendMode(42), false)
  assert.equal(blendOf({}), 'normal')
  assert.equal(blendOf({ blend: 'normal' }), 'normal')
  assert.equal(blendOf({ blend: 'colorBurn' }), 'colorBurn')
  assert.equal(blendOf({ blend: 'nope' as BlendMode }), 'normal')
})

test('FFmpeg accepts every FF_BLEND all_mode (solid colour parity smoke)', { skip: !existsSync(FFMPEG_BIN) && 'no ffmpeg binary' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-blend-'))
  try {
    for (const m of BLEND_MODES) {
      const out = path.join(dir, `${m}.png`)
      const mode = FF_BLEND[m]
      // Two solids: under #4080c0, over #c04080 at full opacity — proves the filter graph parses.
      const r = spawnSync(
        FFMPEG_BIN,
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-f',
          'lavfi',
          '-i',
          'color=c=0x4080c0:s=16x16:d=0.04',
          '-f',
          'lavfi',
          '-i',
          'color=c=0xc04080:s=16x16:d=0.04',
          '-filter_complex',
          `[0:v]format=gbrp[a];[1:v]format=gbrp[b];[a][b]blend=all_mode=${mode}:all_opacity=1:shortest=1,format=rgb24[v]`,
          '-map',
          '[v]',
          '-frames:v',
          '1',
          '-y',
          out
        ],
        { encoding: 'utf8' }
      )
      assert.equal(r.status, 0, `${m} (${mode}): ${r.stderr || r.stdout}`)
      assert.ok(readFileSync(out).length > 50, m)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
