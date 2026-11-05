// Real-time isolation rules (ARCH-1 req 5), checked on the source so they hold even on a machine without the native build:
// the audio callback (device or null clock) never waits on IPC, the renderer, disk or a lock; commands reach it only through the
// lock-free queue; position reports are built by the control thread from atomics. The behavioural proofs (no allocation, queue
// stress, torn-read-free snapshot) are in native/audio-service/test/rt_test.cpp, run by test/rtEngine.test.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const main = readFileSync(new URL('../native/audio-service/src/Main.cpp', import.meta.url), 'utf8')
const rt = readFileSync(new URL('../native/audio-service/src/RtEngine.h', import.meta.url), 'utf8')

function bodyOf(src: string, signature: string): string {
  const at = src.indexOf(signature)
  assert.ok(at >= 0, `found ${signature}`)
  const open = src.indexOf('{', at)
  let depth = 0
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}' && --depth === 0) return src.slice(open, i + 1)
  }
  throw new Error('unbalanced braces')
}

const FORBIDDEN_IN_CALLBACK = [
  'sendJson', 'WriteFile', 'ReadFile', 'PeekNamedPipe', 'CreateFile', 'fopen', 'fwrite', 'printf', 'std::mutex', 'lock_guard', 'unique_lock', 'ScopedLock',
  'CriticalSection', 'condition_variable', 'Sleep', 'sleep_for', 'wait(', '.join(', 'std::thread', 'malloc', 'push_back', 'new ', 'juce::String', 'juce::var',
  'makeObject', 'eventMsg', 'transportJson', 'reportTransport', 'outbox', 'state()', 'deviceListed', 'scanForDevices', 'MessageManager'
]

test('the audio callback body contains no IPC, disk, lock, allocation or wait', () => {
  const body = bodyOf(main, 'void audioDeviceIOCallbackWithContext')
  for (const t of FORBIDDEN_IN_CALLBACK) assert.ok(!body.includes(t), `callback must not use ${t}`)
  assert.ok(body.includes('rt->render'), 'the callback renders through the lock-free engine')
  assert.ok(body.includes('clockSnap.publish'), 'the callback only publishes its position through the snapshot')
})

test('the null clock thread only calls the same callback (it is the audio thread there)', () => {
  const body = bodyOf(main, 'void runNull()')
  for (const t of ['sendJson', 'WriteFile', 'ReadFile', 'std::mutex', 'lock_guard', 'push_back', 'juce::var', 'outbox']) assert.ok(!body.includes(t), `null thread must not use ${t}`)
  assert.ok(body.includes('audioDeviceIOCallbackWithContext'))
})

test('the engine render path has no lock or blocking call; waiting exists only on the control side', () => {
  for (const sig of ['void render (float* outL', 'void renderBlock (']) {
    const body = bodyOf(rt, sig)
    for (const t of ['mutex', 'lock_guard', 'unique_lock', 'condition_variable', 'sleep', 'wait(', 'fopen', 'printf', 'push_back', 'new ', 'WriteFile', 'ReadFile']) assert.ok(!body.includes(t), `${sig}: ${t}`)
  }
  for (const t of ['std::mutex', 'lock_guard', 'unique_lock', 'condition_variable', 'WriteFile', 'ReadFile', 'CreateFile']) assert.ok(!rt.includes(t), `RtEngine.h must not use ${t}`)
})

test('commands reach the audio thread through the SPSC ring; reports are built on the control thread', () => {
  assert.match(rt, /bool tryPush \(const Command& c\)/)
  assert.match(rt, /class ClockSnap/)
  // transportJson / reportTransport live in the control-thread part of the class and are called only from the request loop and tick()
  const calls = [...main.matchAll(/reportTransport \(/g)].length
  assert.equal(calls, 2, 'defined once, called once (from tick)')
  const tick = bodyOf(main, 'void tick (HANDLE h)')
  assert.ok(tick.includes('reportTransport (h, now)'))
})

test('the callback publishes position with the three-store seqlock, not by sending anything', () => {
  const pub = bodyOf(rt, 'void publish (int64_t playhead, int64_t hostNs, bool playing) noexcept')
  assert.ok(!/mutex|lock|wait|new /.test(pub))
  assert.equal([...pub.matchAll(/\.store \(/g)].length, 5, 'seq begin, 3 data stores, seq end (a fence between, no other call)')
})
