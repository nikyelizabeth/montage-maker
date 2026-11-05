import test from 'node:test'
import assert from 'node:assert/strict'
import { nativeServiceOptions, serviceBinaryPath } from '../src/main/audioService'

test('no service binary: options are null so the app runs without music features', () => {
  assert.equal(nativeServiceOptions(['a', 'b'], () => false), null)
  assert.equal(nativeServiceOptions([], () => true), null)
})

test('first existing candidate wins; packaged path is resources/audio-service', () => {
  const packaged = serviceBinaryPath('R')
  const o = nativeServiceOptions(['dev', packaged], (p) => p === packaged)
  assert.equal(o?.command, packaged)
  assert.ok(packaged.replace(/\\/g, '/').startsWith('R/audio-service/'))
})
