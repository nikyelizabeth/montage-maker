import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyLiveGraphic, scrollTicker, setNowPlaying, setScore, tickerWindow } from '../src/shared/live/graphics'
import { tickCountdown } from '../src/shared/live/templates'
import { cloneSceneSet, popLiveUndo, pushLiveUndo } from '../src/shared/live/filters'
import type { LiveSceneSet } from '../src/shared/live/scene'

const empty = (): LiveSceneSet => ({ sources: [{ id: 'c1', kind: 'camera', label: 'Cam' }], scenes: [{ id: 'scene1', name: 'Main', layout: { id: 'single' }, sources: ['c1'] }] })

test('lower third adds a scene + two text sources, existing untouched', () => {
  const s = empty()
  const r = applyLiveGraphic(s, 'lower-third', { primary: 'Ada Lovelace', secondary: 'Engineer' })
  assert.equal(r.error, null)
  assert.equal(r.addedSourceIds.length, 2)
  assert.equal(r.set.scenes.length, 2)
  assert.deepEqual(r.set.sources[0], s.sources[0])
  assert.equal(s.sources.length, 1)
})

test('undo restores the before-set', () => {
  const s = empty()
  const r = applyLiveGraphic(s, 'name', { primary: 'Bo' })
  const h = pushLiveUndo([], cloneSceneSet(s))
  assert.deepEqual(popLiveUndo(h).restored, s)
  assert.equal(r.set.sources.length, 2)
})

test('scoreboard, timer and ticker operate', () => {
  let r = applyLiveGraphic(empty(), 'scoreboard', { primary: 'Red', secondary: 'Blue' })
  const sb = r.addedSourceIds[0]!
  assert.match(r.set.sources.find((x) => x.id === sb)!.text!, /Red 0 – 0 Blue/)
  assert.match(setScore(r.set, sb, 3, -4).sources.find((x) => x.id === sb)!.text!, /Red 3 – 0 Blue/)
  r = applyLiveGraphic(empty(), 'timer', { seconds: 90 })
  const t = r.addedSourceIds[0]!
  assert.equal(tickCountdown(r.set, t, 1).sources.find((x) => x.id === t)!.text, '01:29')
  r = applyLiveGraphic(empty(), 'ticker', { items: ['A'.repeat(30), 'B'.repeat(30)] })
  const k = r.addedSourceIds[0]!
  const before = r.set.sources.find((x) => x.id === k)!.text
  assert.notEqual(scrollTicker(r.set, k, 5).sources.find((x) => x.id === k)!.text, before)
  assert.equal(tickerWindow(['short']), 'short')
  assert.equal(applyLiveGraphic(empty(), 'ticker', { items: [] }).error, 'Add at least one ticker item.')
})

test('locked refuses; now-playing needs Music Studio', () => {
  const s = empty()
  assert.equal(applyLiveGraphic(s, 'name', { primary: 'x' }, { locked: true }).set, s)
  assert.ok(applyLiveGraphic(s, 'name', { primary: 'x' }, { locked: true }).error)
  assert.ok(applyLiveGraphic(s, 'now-playing', { primary: 'Song' }).error)
  const r = applyLiveGraphic(s, 'now-playing', { primary: 'Song', secondary: 'Band' }, { musicStudio: true })
  assert.equal(r.error, null)
  const id = r.addedSourceIds[0]!
  assert.match(setNowPlaying(r.set, id, 'Next', 'Duo', { musicStudio: true }).sources.find((x) => x.id === id)!.text!, /Next — Duo/)
  assert.equal(setNowPlaying(r.set, id, 'Next', 'Duo', { musicStudio: false }), r.set)
})

test('protected brand logo never enters the scene; text is sanitised', () => {
  const brand = { title: 'Show', primary: '#111111', accent: '#222222', titleFont: 'Inter' as const, bodyFont: 'Inter' as const, logoPath: 'C:/secret/vault/logo.png' }
  const r = applyLiveGraphic(empty(), 'name', { primary: '<b>Eve</b> http://evil.example/x' }, { brand, logoProtected: true })
  assert.equal(r.error, null)
  assert.ok(r.warnings.some((w) => /protected/.test(w)))
  assert.doesNotMatch(JSON.stringify(r.set), /secret|vault|logo\.png|<b>|evil\.example\/x/)
})
