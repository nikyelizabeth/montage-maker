import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildOutline, buildTimecodeLink, cueAt, editLyricCue, estimateSpeakingTime, extractTimecodeLinks, formatLyricCues,
  formatTimecode, linkAtOffset, parseLyricCues, parseTimecode, patchLyricCueInText, timecodeLinkStatus
} from '../src/shared/documents/timing'

test('timecode parse/format round trip', () => {
  assert.equal(parseTimecode('01:23.500'), 83_500)
  assert.equal(parseTimecode('1:02:03'), 3_723_000)
  assert.equal(parseTimecode('12'), 12_000)
  assert.equal(parseTimecode('00:75'), null)
  assert.equal(parseTimecode('abc'), null)
  assert.equal(formatTimecode(83_500), '01:23.500')
  assert.equal(formatTimecode(3_723_000), '1:02:03.000')
  assert.equal(parseTimecode(formatTimecode(61_007)), 61_007)
})

test('timecode links extract, build and respect SA4 link modes', () => {
  const text = `see ${buildTimecodeLink(83_500, 'chorus')} and ${buildTimecodeLink(5000, '', 'pinned', 3)} x [[tc:99:99]]`
  const links = extractTimecodeLinks(text)
  assert.equal(links.length, 2)
  assert.deepEqual([links[0].mode, links[0].ms, links[0].label], ['live', 83_500, 'chorus'])
  assert.deepEqual([links[1].mode, links[1].pinnedVersion], ['pinned', 3])
  assert.equal(linkAtOffset(links, links[0].index + 3), links[0])
  assert.equal(timecodeLinkStatus(links[0], { durationMs: 90_000 }), 'ok')
  assert.equal(timecodeLinkStatus(links[0], { durationMs: 60_000 }), 'out-of-range')
  assert.equal(timecodeLinkStatus(links[1], { versions: [1, 2] }), 'missing-version')
  assert.equal(timecodeLinkStatus(links[1], { versions: [3] }), 'ok')
  assert.equal(timecodeLinkStatus(links[0], { blocked: true }), 'blocked')
  const bad = extractTimecodeLinks('[[tc:00:05@pinned]]')[0]
  assert.equal(timecodeLinkStatus(bad, {}), 'invalid')
})

test('outline: markdown headings skip code fences; script scene headings', () => {
  const md = '# A\ntext\n```\n# not\n```\n## B ##\n'
  assert.deepEqual(buildOutline(md).map((e) => [e.level, e.title, e.line]), [[1, 'A', 0], [2, 'B', 5]])
  assert.equal(md.slice(buildOutline(md)[1].index, buildOutline(md)[1].index + 2), '##')
  assert.equal(buildOutline('# A', 'txt').length, 0)
  assert.deepEqual(buildOutline('INT. KITCHEN - DAY\nhi\nEXT. YARD', 'script').map((e) => e.title), ['INT. KITCHEN - DAY', 'EXT. YARD'])
})

test('lyric line cues: parse, sort, edit, active cue; no syllable timing', () => {
  const cues = parseLyricCues('[00:10.50] second\nnoise\n[00:02.00] first')
  assert.deepEqual(cues.map((c) => c.text), ['first', 'second'])
  assert.equal(cueAt(cues, 1000), undefined)
  assert.equal(cueAt(cues, 11_000)?.text, 'second')
  const edited = editLyricCue(cues, 0, { startMs: 20_000 })
  assert.deepEqual(edited.map((c) => c.text), ['second', 'first'])
  assert.equal(editLyricCue(cues, 9, { text: 'x' }), cues)
  assert.equal(formatLyricCues(cues), '[00:02.00] first\n[00:10.50] second')
  const patched = patchLyricCueInText('[00:10.50] second\nnoise\n[00:02.00] first', 0, { text: 'intro' })
  assert.equal(patched, '[00:10.50] second\nnoise\n[00:02.00] intro')
  assert.match(patchLyricCueInText(patched, 1, { startMs: 12_000 }), /\[00:12\.00\] second/)
})

test('speaking time is a labelled word-count estimate', () => {
  const t = estimateSpeakingTime('# Title\n[00:01.00] one two three\n[[tc:00:05|go there]]\n```\ncode words\n```\nfour', 60)
  assert.equal(t.words, 7)
  assert.equal(t.seconds, 7)
  assert.equal(estimateSpeakingTime('a b', 5).wordsPerMinute, 150)
})
