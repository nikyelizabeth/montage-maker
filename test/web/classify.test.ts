import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyMedia } from '../../web/src/videoInput'

test('classifyMedia: image / video / audio by mime and extension', () => {
  assert.equal(classifyMedia('a.png', 'image/png'), 'image')
  assert.equal(classifyMedia('b.JPG'), 'image')
  assert.equal(classifyMedia('c.mp4', 'video/mp4'), 'video')
  assert.equal(classifyMedia('d.webm'), 'video')
  assert.equal(classifyMedia('e.wav', 'audio/wav'), 'audio')
  assert.equal(classifyMedia('f.mp3'), 'audio')
  assert.equal(classifyMedia('g.bin'), 'unknown')
})
