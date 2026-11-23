import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toSrt, toVtt } from '../src/shared/montage/captions'
import { CAPTION_STYLE_PRESETS, MAX_CUES, MAX_SUBTITLE_CHARS, parseSubtitles, placeTexts, textScale } from '../src/shared/montage/text'
import { DEFAULT_RENDER_SETTINGS } from '../src/shared/types'

const VTT = `﻿WEBVTT

NOTE a comment

00:00:01.000 --> 00:00:02.500 align:start
<v Ann>Hello <b>there</b>

cue2
00:00:03.000 --> 00:00:04.000
{\\an8}Second
line

00:00:05.000 --> 00:00:04.000
backwards

00:00:06.000 --> 00:00:07.000
`

test('VTT parses into timed blocks, dropping tags, notes and bad cues', () => {
  const r = parseSubtitles(VTT)
  assert.equal(r.error, undefined)
  assert.deepEqual(r.blocks, [
    { text: 'Hello there', at: 1, duration: 1.5 },
    { text: 'Second\nline', at: 3, duration: 1 }
  ])
  assert.equal(r.skipped, 2)
})

test('SRT still parses through the same entry point', () => {
  const r = parseSubtitles('1\n00:00:01,000 --> 00:00:02,000\nHi\n')
  assert.deepEqual(r.blocks, [{ text: 'Hi', at: 1, duration: 1 }])
})

test('VTT and SRT round-trip: export then import gives the same blocks', () => {
  const cues = [
    { start: 1, end: 2.5, text: 'One' },
    { start: 3.25, end: 5, text: 'Two\nlines' }
  ]
  const want = cues.map((c) => ({ text: c.text, at: c.start, duration: c.end - c.start }))
  assert.deepEqual(parseSubtitles(toVtt(cues)).blocks, want)
  assert.deepEqual(parseSubtitles(toSrt(cues)).blocks, want)
})

test('malformed, empty and oversized subtitle text is refused safely', () => {
  assert.ok(parseSubtitles('WEBVTT\n\nnothing here').error)
  assert.ok(parseSubtitles('just words').error)
  assert.ok(parseSubtitles('').error)
  const big = parseSubtitles('x'.repeat(MAX_SUBTITLE_CHARS + 1))
  assert.ok(big.error)
  assert.equal(big.blocks.length, 0)
})

test('a huge cue list is capped', () => {
  const n = MAX_CUES + 50
  let s = ''
  for (let i = 0; i < n; i++) s += `${i + 1}\n00:00:00,000 --> 00:00:00,500\nx\n\n`
  const r = parseSubtitles(s)
  assert.equal(r.blocks.length, MAX_CUES)
  assert.equal(r.skipped, 50)
})

test('caption presets are unique, complete and legible at 9:16, 1:1 and 16:9', () => {
  assert.equal(new Set(CAPTION_STYLE_PRESETS.map((p) => p.id)).size, CAPTION_STYLE_PRESETS.length)
  for (const p of CAPTION_STYLE_PRESETS) {
    assert.ok(p.name && p.style.font && p.style.size >= 12 && p.style.size <= 240, p.id)
    for (const [W, H] of [[1080, 1920], [1080, 1080], [1920, 1080]]) {
      // Size is in px at 1080 lines and scales with min(W, H): never below 12 px on screen.
      assert.ok(p.style.size * textScale(W, H) >= 12, `${p.id} ${W}x${H}`)
    }
  }
  // Styles are plain data: applying one twice is the same value (idempotent, one undo step).
  assert.deepEqual(JSON.parse(JSON.stringify(CAPTION_STYLE_PRESETS[0].style)), CAPTION_STYLE_PRESETS[0].style)
})

test('styled caption places with identical timing and an in-frame box at 16:9, 9:16 and 1:1', () => {
  const parsed = parseSubtitles('1\n00:00:01,000 --> 00:00:02,000\nHello\n')
  const style = CAPTION_STYLE_PRESETS.find((p) => p.id === 'caption-social')!.style
  const script: any = { id: 'C', name: 'C', kind: 'subtitle', target: 'frame', start: 0, x: 0.1, y: 0.7, w: 0.8, h: 0.2, blocks: parsed.blocks.map((b, i) => ({ id: `b${i}`, ...b })), perBlock: 1, gap: 0, style }
  const a: any = { scenes: [{ id: 's', start: 0, duration: 4, layout: { kind: 'custom', rects: [] }, panels: [] }], duration: 4, mediaDuration: 4, audioDuration: 0, unusedCount: 0, generatedFrom: '', edited: false, texts: [script] }
  const sig: string[] = []
  for (const [res, W, H] of [['1920x1080', 1920, 1080], ['1080x1920', 1080, 1920], ['1080x1080', 1080, 1080]] as const) {
    const placed = placeTexts({ render: { ...DEFAULT_RENDER_SETTINGS, fps: 30, resolution: res as any }, arrangement: a })
    assert.equal(placed.length, 1)
    const { x, y, w, h } = placed[0].box as any
    assert.ok(x >= 0 && y >= 0 && x + w <= W && y + h <= H, `${res} box inside frame`)
    sig.push(JSON.stringify(placed[0].cues))
  }
  assert.equal(new Set(sig).size, 1, 'same cue frames at every aspect')
})
