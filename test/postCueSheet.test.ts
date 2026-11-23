import test from 'node:test'
import assert from 'node:assert/strict'
import { cueSheetFileName, parsePostCueSheet, postCueSheetCsv, postCueSheetText, PostCueError, CUE_CAPS } from '../src/shared/music/postCueSheet'
import { FPS } from '../src/shared/music/timebase'
import { applyMusicCommand, emptyMusicSection, readMusic } from '../src/shared/music/model'

const cue = (id: string, extra: Record<string, unknown> = {}) => ({ id, title: `Cue ${id}`, kind: 'music', inSec: 1, outSec: 3, ...extra })

test('parse: valid sheet keeps unknown keys and blanks empty rights fields', () => {
  const s = parsePostCueSheet({ title: 'Ep 1', future: 1, cues: [{ ...cue('a'), licence: '', extra: true }] })
  assert.equal(s.future, 1)
  assert.equal(s.cues[0]!.licence, undefined)
  assert.equal(s.cues[0]!.extra, true)
})

test('parse refuses bad cues with plain messages', () => {
  for (const bad of [null, { cues: 3 }, { cues: [cue('a'), cue('a')] }, { cues: [cue('b', { kind: 'cd' })] }, { cues: [cue('c', { inSec: 5, outSec: 2 })] },
    { cues: [cue('d', { title: '' })] }, { cues: [cue('e', { title: 'x'.repeat(CUE_CAPS.text + 1) })] }, { cues: [cue('f', { licence: 5 })] }, { cues: [cue('bad id')] }, { cues: [cue('g', { inSec: -1 })] }]) {
    assert.throws(() => parsePostCueSheet(bad), PostCueError)
  }
})

test('CSV: BOM, CRLF, time order, formula guard on every text cell, no invented rights', () => {
  const s = parsePostCueSheet({ cues: [cue('b', { inSec: 5, outSec: 6, title: '=HYPERLINK("x")', source: '@src', composer: '+c', licence: '-l', attribution: 'a,b', notes: 'two\nlines' }), cue('a', { inSec: 1, outSec: 2 })] })
  const csv = postCueSheetCsv(s, { fps: FPS['25'] })
  assert.ok(csv.startsWith('﻿#,Title,Type'))
  const lines = csv.split('\r\n')
  assert.equal(lines[1], '1,Cue a,Music,1.000,2.000,1.000,00:00:01:00,00:00:02:00,,,,,')
  assert.ok(lines[2]!.startsWith('2,"\'=HYPERLINK(""x"")",Music,5.000,6.000,1.000,00:00:05:00,00:00:06:00,\'@src,\'+c,\'-l,"a,b","two'))
  assert.equal(postCueSheetCsv(s).split('\r\n')[1]!.split(',')[6], '')
})

test('music command setPostCueSheet: additive, round trips, empty removes the key, invalid refused', () => {
  const base = emptyMusicSection()
  const before = JSON.stringify(base)
  const set = applyMusicCommand(base, { op: 'setPostCueSheet', postCueSheet: { title: 'Ep', vendor: 'kept', cues: [cue('a')] } })
  assert.ok(set.ok)
  if (!set.ok) return
  const round = readMusic(JSON.parse(JSON.stringify(set.section)))
  assert.equal(round.status, 'ok')
  assert.equal((round.status === 'ok' ? round.section.postCueSheet : undefined)?.vendor, 'kept')
  assert.equal(JSON.stringify(base), before, 'the input section is untouched (undo restores it)')
  const cleared = applyMusicCommand(set.section, { op: 'setPostCueSheet', postCueSheet: { cues: [] } })
  assert.ok(cleared.ok)
  assert.equal(JSON.stringify((cleared as { section: unknown }).section), before, 'an empty sheet removes the key: older projects resave unchanged')
  assert.equal(applyMusicCommand(base, { op: 'setPostCueSheet', postCueSheet: null }).ok, true)
  assert.equal(applyMusicCommand(base, { op: 'setPostCueSheet', postCueSheet: { cues: [cue('a'), cue('a')] } }).ok, false)
})

test('text export and file names (never the CD cue sheet name)', () => {
  const s = parsePostCueSheet({ title: 'Ep', cues: [cue('a', { licence: 'CC BY 4.0', attribution: 'Ann' })] })
  assert.equal(postCueSheetText(s), 'Ep\n1. 0:01.000-0:03.000  Cue a [Music] (CC BY 4.0) - Ann\n')
  assert.equal(cueSheetFileName('a/b:c', 'csv'), 'a_b_c - cue sheet.csv')
  assert.equal(postCueSheetText({ cues: [] }), '')
})
