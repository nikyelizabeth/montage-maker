import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toSrt, toVtt } from '../src/shared/montage/captions'
import { CAPTION_STYLE_PRESETS, MAX_CUES, MAX_SUBTITLE_CHARS, parseSubtitles, textScale } from '../src/shared/montage/text'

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
