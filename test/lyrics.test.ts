import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  LYRIC_ANALYSIS_ASSIST,
  applyLyricOp,
  cleanLyricEvents,
  eventsFromLrc,
  lyricTime,
  lyricsText,
  parseLrc,
  undoLyricApply,
  type LyricEvent,
} from '../src/shared/montage/lyrics'

test('add / set / remove each leave one undo snapshot', () => {
  const a0 = applyLyricOp([], { type: 'add', t: 2.5, text: '  Hello\nworld  ' })
  assert.equal(a0.ok, true)
  if (!a0.ok) return
  assert.deepEqual(a0.next, [{ id: 'ly1', t: 2.5, text: 'Hello world', source: 'manual' }])
  assert.deepEqual(undoLyricApply(a0), [])

  const a1 = applyLyricOp(a0.next, { type: 'add', t: 1, text: 'Intro', end: 2 })
  assert.equal(a1.ok, true)
  if (!a1.ok) return
  assert.equal(a1.next.length, 2)
  assert.equal(a1.next.find((e) => e.id === 'ly2')?.end, 2)
  assert.deepEqual(undoLyricApply(a1), a0.next)

  const a2 = applyLyricOp(a1.next, { type: 'set', id: 'ly1', t: 4, end: 6, text: 'Part' })
  assert.equal(a2.ok, true)
  if (!a2.ok) return
  assert.deepEqual(a2.next.find((e) => e.id === 'ly1'), {
    id: 'ly1',
    t: 4,
    end: 6,
    text: 'Part',
    source: 'manual',
  })

  // Moving a range keeps its length.
  const a3 = applyLyricOp(a2.next, { type: 'set', id: 'ly1', t: 5 })
  assert.equal(a3.ok, true)
  if (!a3.ok) return
  const moved = a3.next.find((e) => e.id === 'ly1')!
  assert.deepEqual([moved.t, moved.end], [5, 7])

  const a4 = applyLyricOp(a3.next, { type: 'set', id: 'ly1', end: null })
  assert.equal(a4.ok, true)
  if (!a4.ok) return
  assert.equal(a4.next.find((e) => e.id === 'ly1')!.end, undefined)

  const a5 = applyLyricOp(a4.next, { type: 'remove', id: 'ly1' })
  assert.equal(a5.ok, true)
  if (!a5.ok) return
  assert.equal(a5.next.length, 1)
  assert.deepEqual(undoLyricApply(a5), a4.next)
  const a6 = applyLyricOp(a5.next, { type: 'remove', id: 'ly2' })
  assert.equal(a6.ok, true)
  if (!a6.ok) return
  assert.deepEqual(a6.next, [])
})

test('ops refuse bad input; analysis source blocked while assist unfinished', () => {
  const base = applyLyricOp([], { type: 'add', t: 3, text: 'Line' })
  assert.equal(base.ok, true)
  if (!base.ok) return
  assert.equal(LYRIC_ANALYSIS_ASSIST.available, false)
  assert.match(LYRIC_ANALYSIS_ASSIST.label, /unfinished/i)

  for (const [op, reason] of [
    [{ type: 'add', t: 3, end: 2, text: 'x' }, 'end must be after start'],
    [{ type: 'add', t: -1, text: 'x' }, 'non-negative'],
    [{ type: 'add', t: 1, text: '   ' }, 'required'],
    [{ type: 'add', t: 1, text: 'x', source: 'analysis' }, 'unfinished'],
    [{ type: 'set', id: 'nope', t: 1 }, 'not found'],
    [{ type: 'set', id: 'ly1', end: 1 }, 'end must be after start'],
    [{ type: 'set', id: 'ly1', source: 'analysis' }, 'unfinished'],
    [{ type: 'remove', id: 'nope' }, 'not found'],
  ] as const) {
    const r = applyLyricOp(base.next, op as Parameters<typeof applyLyricOp>[1])
    assert.equal(r.ok, false, JSON.stringify(op))
    if (r.ok) continue
    assert.match(r.reason, new RegExp(reason, 'i'), r.reason)
  }
})

test('cleanLyricEvents drops bad rows; list export and times', () => {
  const cleaned = cleanLyricEvents([
    { id: 'a', t: 1, text: 'ok', source: 'manual' },
    { id: 'a', t: 2, text: 'dup' },
    { t: 3, text: 'noid' },
    { id: 'b', t: -1, text: 'neg' },
    { id: 'c', t: 4, end: 3, text: 'x\u0000y', source: 'import' },
    { id: 'd', t: 5, text: '', source: 'manual' },
    7,
  ])
  assert.deepEqual(cleaned, [
    { id: 'a', t: 1, text: 'ok', source: 'manual' },
    { id: 'c', t: 4, text: 'x y', source: 'import' },
  ])
  assert.equal(cleanLyricEvents([]), undefined)

  const list: LyricEvent[] = [
    { id: 'b', t: 75.5, text: 'Late', source: 'manual' },
    { id: 'a', t: 1.25, end: 2, text: 'One', source: 'import' },
  ]
  assert.equal(lyricTime(1.25), '0:01.250')
  assert.equal(lyricTime(75.5), '1:15.500')
  assert.equal(lyricsText(list), '0:01.250 -> 0:02.000  One\r\n1:15.500  Late\r\n')
})

test('parseLrc + importReplace / importAppend with undo', () => {
  const sample = `[ti:Demo]
[ar:Test]
[00:12.00]First line
[00:15.50][00:20.00]Chorus
[bad]skip
[01:00.123]End phrase
`
  const { events, skipped } = parseLrc(sample)
  assert.ok(skipped >= 2)
  assert.equal(events[0]?.text, 'First line')
  assert.equal(events[0]?.t, 12)
  assert.equal(events[0]?.end, 15.5)
  assert.equal(events[1]?.t, 15.5)
  assert.equal(events[2]?.t, 20)
  assert.equal(events[2]?.text, 'Chorus')
  assert.equal(events[3]?.t, 60.123)
  assert.equal(events.every((e) => e.source === 'import'), true)

  const built = eventsFromLrc(sample)
  assert.equal(built.events[0]?.id, 'ly1')
  const replaced = applyLyricOp([{ id: 'old', t: 0, text: 'gone', source: 'manual' }], {
    type: 'importReplace',
    events: built.events,
  })
  assert.equal(replaced.ok, true)
  if (!replaced.ok) return
  assert.equal(replaced.next[0]?.source, 'import')
  assert.equal(undoLyricApply(replaced)[0]?.text, 'gone')

  const appended = applyLyricOp(replaced.next.slice(0, 1), {
    type: 'importAppend',
    events: built.events.slice(0, 1),
  })
  assert.equal(appended.ok, true)
  if (!appended.ok) return
  assert.equal(appended.next.length, 2)
  // Duplicate id from import is remapped.
  assert.notEqual(appended.next[0]!.id, appended.next[1]!.id)
})
