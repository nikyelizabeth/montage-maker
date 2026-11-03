import test from 'node:test'
import assert from 'node:assert/strict'
import { canHide, countdownMayFinish, defaultBackground, doneText, finishDecision, finishedSince, freshStretch, normalizeBackground, trayText } from '../src/shared/background'

const j = (id: string, status: string, type = 'render'): any => ({ id, type, status })

test('defaults are safe and bad values fall back', () => {
  const d = defaultBackground()
  assert.equal(d.closeBehavior, 'ask')
  assert.equal(d.done.render.then, 'nothing')
  const n = normalizeBackground({ closeBehavior: 'x', countdown: 5000, done: { render: { then: 'explode', notify: 3 } }, queueWhileLocked: 'continue' })
  assert.equal(n.closeBehavior, 'ask')
  assert.equal(n.countdown, 600)
  assert.equal(n.done.render.then, 'nothing')
  assert.equal(n.done.render.notify, true)
  assert.equal(n.queueWhileLocked, 'continue')
  assert.equal(normalizeBackground({ queueWhileLocked: 'continue' }, true).queueWhileLocked, 'finish-current')
  assert.equal(normalizeBackground(null).countdown, 60)
})

test('hide needs running work of allowed types', () => {
  const s = defaultBackground()
  assert.equal(canHide([], s).ok, false)
  assert.equal(canHide([j('a', 'paused')], s).ok, false)
  assert.equal(canHide([j('a', 'running')], s).ok, true)
  s.hiddenTypes.extract = false
  const r = canHide([j('a', 'running'), j('b', 'queued', 'extract')], s)
  assert.equal(r.ok, false)
  assert.match(r.reason ?? '', /Downloads/)
})

test('completion is reported once and never for jobs loaded finished', () => {
  const first = finishedSince(null, [j('a', 'done')])
  assert.equal(first.finished.length, 0)
  const run = finishedSince(first.next, [j('a', 'done'), j('b', 'running')])
  assert.equal(run.finished.length, 0)
  const end = finishedSince(run.next, [j('a', 'done'), j('b', 'done')])
  assert.deepEqual(end.finished.map((f) => f.id), ['b'])
  assert.equal(finishedSince(end.next, [j('a', 'done'), j('b', 'done')]).finished.length, 0)
  assert.equal(finishedSince(run.next, [j('a', 'done'), j('b', 'failed')]).finished[0].status, 'failed')
})

test('quit/sleep only when idle and clean', () => {
  const st = freshStretch()
  assert.equal(finishDecision([j('a', 'done')], st, 'nothing').action, 'nothing')
  assert.equal(finishDecision([j('a', 'done')], st, 'quit').action, 'quit')
  assert.equal(finishDecision([j('a', 'running')], st, 'quit').action, 'nothing')
  assert.equal(finishDecision([j('a', 'paused')], { ...st, then: 'sleep' }, 'nothing').action, 'nothing')
  const bad = finishDecision([j('a', 'failed')], { then: 'sleep', trouble: true }, 'nothing')
  assert.equal(bad.action, 'nothing')
  assert.ok(bad.why)
  assert.equal(countdownMayFinish([j('a', 'done')], false, false), true)
  assert.equal(countdownMayFinish([j('a', 'queued')], false, false), false)
  assert.equal(countdownMayFinish([], true, false), false)
  assert.equal(countdownMayFinish([], false, true), false)
})

test('tray and notification text never carry names or counts when locked', () => {
  assert.equal(trayText([j('a', 'running')], true, false), 'Montage Maker')
  assert.equal(trayText([j('a', 'running')], false, true), 'Montage Maker')
  assert.match(trayText([j('a', 'running'), j('b', 'queued')], false, false), /2 jobs/)
  assert.equal(doneText('done', 'render', true).body, 'A job finished.')
  assert.equal(doneText('failed', 'extract', false).body.startsWith('Download failed'), true)
})
