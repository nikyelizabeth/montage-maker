import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import ffmpegStatic from 'ffmpeg-static'
import {
  applyLumaKeyRgba,
  arrangementUsesLumaKey,
  cleanKey,
  DEFAULT_LUMA_KEY,
  ffLumaKey,
  keyActive,
  keyCachePart,
  luma709,
  lumaKeyKeep,
  lumaParamsOf,
  LUMA_KEY_FEATURE,
  setKey,
  type KeySpec
} from '../src/shared/montage/keyOps'
import type { Arrangement } from '../src/shared/montage/model'
import { KNOWN_FEATURES } from '../src/shared/montage/migrate'
import { operation } from '../src/shared/vor/registry'

const vendor = path.join(process.cwd(), 'vendor/ffmpeg/ffmpeg.exe')
const FFMPEG_BIN = existsSync(vendor) ? vendor : (ffmpegStatic as unknown as string)

test('KNOWN_FEATURES lists luma-key', () => {
  assert.ok(KNOWN_FEATURES.includes(LUMA_KEY_FEATURE))
})

test('VOR key.luma is registered with shared impl symbols', () => {
  const op = operation('key.luma')
  assert.ok(op)
  assert.equal(op!.group, 'key')
  assert.ok(op!.impls.some((i) => i.symbol === 'applyLumaKeyRgba'))
  assert.ok(op!.impls.some((i) => i.symbol === 'ffLumaKey'))
})

test('cleanKey: off / chroma / junk drop; luma keeps additive fields', () => {
  assert.equal(cleanKey(undefined), undefined)
  assert.equal(cleanKey({ mode: 'chroma', color: '#00ff00' }), undefined)
  assert.equal(cleanKey({ mode: 'luma' })?.mode, 'luma')
  assert.deepEqual(cleanKey({ mode: 'luma', threshold: 0.5, softness: 0.1 }), { mode: 'luma' })
  assert.deepEqual(cleanKey({ mode: 'luma', threshold: 0.2, softness: 0.3, invert: true }), {
    mode: 'luma',
    threshold: 0.2,
    softness: 0.3,
    invert: true
  })
  assert.equal(keyActive(undefined), false)
  assert.equal(keyActive({ mode: 'luma' }), true)
})

test('lumaKeyKeep softstep: dark keyed out; invert flips; hard edge when softness 0', () => {
  const soft = { threshold: 0.5, softness: 0.2, invert: false }
  assert.equal(lumaKeyKeep(0, soft), 0)
  assert.equal(lumaKeyKeep(1, soft), 1)
  assert.ok(lumaKeyKeep(0.5, soft) > 0.4 && lumaKeyKeep(0.5, soft) < 0.6)
  const hard = { threshold: 0.5, softness: 0, invert: false }
  assert.equal(lumaKeyKeep(0.49, hard), 0)
  assert.equal(lumaKeyKeep(0.5, hard), 1)
  const inv = { threshold: 0.5, softness: 0, invert: true }
  assert.equal(lumaKeyKeep(1, inv), 0)
  assert.equal(lumaKeyKeep(0, inv), 1)
})

test('luma709 matches Rec.709 weights', () => {
  assert.equal(luma709(0, 0, 0), 0)
  assert.ok(Math.abs(luma709(255, 255, 255) - 1) < 1e-9)
  assert.ok(luma709(0, 255, 0) > luma709(255, 0, 0))
})

test('applyLumaKeyRgba zeros alpha on black; keeps white; defaults match DEFAULT_LUMA_KEY', () => {
  const p = lumaParamsOf({ mode: 'luma' })
  assert.deepEqual(p, DEFAULT_LUMA_KEY)
  const buf = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255])
  applyLumaKeyRgba(buf, p)
  assert.equal(buf[3], 0)
  assert.equal(buf[7], 255)
})

test('setKey mutates host; keyCachePart stable', () => {
  const host: { key?: KeySpec } = {}
  setKey(host, { mode: 'luma', threshold: 0.25, invert: true })
  assert.equal(host.key?.threshold, 0.25)
  assert.equal(host.key?.invert, true)
  assert.equal(keyCachePart(host.key), 'luma:0.2500,0.1000,1')
  setKey(host, null)
  assert.equal(host.key, undefined)
  assert.equal(keyCachePart(undefined), '')
})

test('arrangementUsesLumaKey scans layers, panels and clips', () => {
  const empty = { layers: [], scenes: [{ panels: [{ clips: [{}] }] }] } as unknown as Arrangement
  assert.equal(arrangementUsesLumaKey(empty), false)
  const withLayer = { layers: [{ key: { mode: 'luma' } }], scenes: [] } as unknown as Arrangement
  assert.equal(arrangementUsesLumaKey(withLayer), true)
  const withClip = {
    layers: [],
    scenes: [{ panels: [{ clips: [{ key: { mode: 'luma', invert: true } }] }] }]
  } as unknown as Arrangement
  assert.equal(arrangementUsesLumaKey(withClip), true)
})

test('ffLumaKey empty when off; uses lumakey; invert uses linear negate', () => {
  assert.equal(ffLumaKey(undefined), '')
  const graph = ffLumaKey({ mode: 'luma', threshold: 0.4, softness: 0.2 })
  assert.ok(graph.startsWith('format=rgba,lumakey='))
  assert.ok(graph.includes('threshold=0.4000'))
  assert.ok(graph.includes('softness=0.2000'))
  const inv = ffLumaKey({ mode: 'luma', invert: true })
  assert.ok(inv.includes(',negate,lumakey='))
  assert.ok(inv.endsWith(',negate'))
  assert.ok(!inv.includes(';'))
})

test('FFmpeg accepts lumakey on a solid colour (smoke)', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-luma-'))
  const out = path.join(dir, 'out.png')
  const outInv = path.join(dir, 'out-inv.png')
  try {
    const vf = `${ffLumaKey({ mode: 'luma', threshold: 0.5, softness: 0.1 })},format=rgba`
    const r = spawnSync(FFMPEG_BIN, ['-f', 'lavfi', '-i', 'color=c=white:s=64x64:d=0.04', '-vf', vf, '-frames:v', '1', '-update', '1', '-y', out], {
      encoding: 'utf8'
    })
    assert.equal(r.status, 0, r.stderr?.slice(-400) ?? 'ffmpeg failed')
    assert.ok(existsSync(out))
    assert.ok(readFileSync(out).length > 40)
    const vfInv = `${ffLumaKey({ mode: 'luma', threshold: 0.5, softness: 0.1, invert: true })},format=rgba`
    const r2 = spawnSync(FFMPEG_BIN, ['-f', 'lavfi', '-i', 'color=c=black:s=64x64:d=0.04', '-vf', vfInv, '-frames:v', '1', '-update', '1', '-y', outInv], {
      encoding: 'utf8'
    })
    assert.equal(r2.status, 0, r2.stderr?.slice(-400) ?? 'ffmpeg invert failed')
    assert.ok(existsSync(outInv))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
