import test from 'node:test'
import assert from 'node:assert/strict'
import { isPlayableOutput, queueForOutputs } from '../src/shared/playerSources'

test('playable outputs: local supported files only', () => {
  assert.equal(isPlayableOutput('C:\\Videos\\a.mp4'), true)
  assert.equal(isPlayableOutput('C:\\x\\notes.txt'), false)
  assert.equal(isPlayableOutput('mmlib:abc.mp4'), false)
  assert.equal(isPlayableOutput('https://example.com/a.mp4'), false)
  assert.equal(isPlayableOutput(''), false)
  assert.equal(isPlayableOutput(42), false)
})

test('queue starts at the clicked output and skips unplayable ones', () => {
  const q = queueForOutputs(['C:\\o\\a.mp4', 'C:\\o\\log.txt', 'mmlib:z.mp4', 'C:\\o\\b.mp3'], 'C:\\o\\b.mp3')
  assert.ok(q)
  assert.deepEqual(q.items.map((i) => i.path), ['C:\\o\\a.mp4', 'C:\\o\\b.mp3'])
  assert.equal(q.index, 1)
})

test('no clicked path starts at the first; nothing playable gives null', () => {
  assert.equal(queueForOutputs(['C:\\o\\a.mp4', 'C:\\o\\b.mp4'])?.index, 0)
  assert.equal(queueForOutputs(['C:\\o\\x.zip']), null)
  assert.equal(queueForOutputs([]), null)
  assert.equal(queueForOutputs(['C:\\o\\a.mp4'], 'C:\\other\\c.mp4')?.index, 0)
})
