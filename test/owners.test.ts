import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { PlaybackOwners, WantedOwners } from '../src/main/owners'

test('playback is on while any window reports it', () => {
  const p = new PlaybackOwners()
  assert.equal(p.active, false)
  assert.equal(p.set(1, true), true)
  assert.equal(p.set(2, true), false)
  assert.equal(p.set(1, false), false)
  assert.equal(p.active, true)
  assert.equal(p.set(2, false), true)
  assert.equal(p.active, false)
})

test('a window that goes away cannot leave playback on', () => {
  const p = new PlaybackOwners()
  p.set(1, true)
  p.set(2, true)
  assert.equal(p.drop(1), false)
  assert.equal(p.drop(2), true)
  assert.equal(p.active, false)
  assert.equal(p.drop(3), false)
})

test('locking clears every window', () => {
  const p = new PlaybackOwners()
  p.set(1, true)
  p.set(2, true)
  assert.equal(p.clear(), true)
  assert.equal(p.active, false)
  assert.equal(p.clear(), false)
})

test('background work is wanted while any window wants it', () => {
  const w = new WantedOwners()
  assert.equal(w.has('a'), false)
  w.set(1, new Set(['a', 'b']))
  w.set(2, new Set(['b', 'c']))
  assert.ok(w.has('a') && w.has('b') && w.has('c'))
  w.drop(1)
  assert.ok(!w.has('a'))
  assert.ok(w.has('b'))
  w.set(2, new Set(['c']))
  assert.ok(!w.has('b'))
  w.clear()
  assert.ok(!w.has('c'))
})

test('a window replaces only its own wishes', () => {
  const w = new WantedOwners()
  w.set(1, new Set(['a']))
  w.set(2, new Set(['x']))
  w.set(1, new Set(['b']))
  assert.ok(!w.has('a'))
  assert.ok(w.has('b') && w.has('x'))
})

test('the main process wires owners and the lock path', () => {
  const src = readSource('src/main/index.ts')
  assert.match(src, /setPlaybackActive\(!!on, e\.sender\.id\)/)
  assert.match(src, /setWanted\(e\.sender\.id,/)
  assert.match(src, /onWindowGone\(\(id\) => \{\s*releasePlayback\(id\)\s*dropWanted\(id\)/)
  // Views are destroyed while the key is still held: before the app lock drops it, before project and area keys go.
  // (G7: the extra Browser windows are remembered first, then every view window is destroyed without waiting for any of them.)
  assert.match(src, /beforeLock: \(recordingFlushKey\) => \{\s*(?:setHomePreviewBlocked\(false\)[^\n]*\s*)?void stopRecordingSafely\('lock', recordingFlushKey\)[^\n]*\s*freezeBrowserWindows\(\)[^\n]*\s*closeViews\(\)/)
  assert.match(src, /forgetTextWorker\(\)\s*closeViews\(\)\s*keyring\.lock\(ids\)/)
  assert.match(src, /broadcast\('library:locked', domains\)\s*closeViews\(\)/)
  assert.match(src, /shutdown \?\?= \(async \(\) => \{\s*await flushed\s*await stopRecordingSafely\(reason\)\s*(?:setHomePreviewBlocked\(false\)\s*)?(?:void saveLayout\(\)[^\n]*\s*)?(?:markExit\(\)\s*)?closeViews\(\)\s*(?:await shutBrowser\(\)[^\n]*\s*)?keyring\.lockAll\(\)/)
  // The app lock forgets what windows reported.
  assert.match(src, /releasePlayback\(\)\s*dropWanted\(\)/)
  const sec = readSource('src/main/security.ts')
  assert.match(sec, /locked = true\s*revokeMidiNow\(\)[^\n]*\s*try \{ hooks\?\.beforeLock\?\.\(liveKey\(\)\) \}\s*finally \{/)
})
