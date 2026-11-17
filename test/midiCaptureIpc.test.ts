import test from 'node:test'
import assert from 'node:assert/strict'
import { registerMidiCaptureIpc, validateMidiCaptureRequest, MIDI_CAPTURE_CHANNEL } from '../src/main/midiCaptureIpc'
import { PLAYER_INVOKE, VIEW_INVOKE, mayInvoke } from '../src/main/windows'

type Fn = (e: unknown, ...a: unknown[]) => Promise<any> // eslint-disable-line @typescript-eslint/no-explicit-any
function setup(over: { enabled?: boolean; host?: unknown } = {}) {
  let fn: Fn | null = null
  let changed = 0
  const calls: string[] = []
  const host = over.host === undefined ? {
    state: { armed: [], capture: { phase: 'idle' } },
    arm: (ids: string[]) => { calls.push('arm:' + ids.join(',')); return { armed: ids } },
    disarm: (ids: string[]) => { calls.push('disarm:' + ids.join(',')); return { armed: [] } },
    start: async () => { calls.push('start'); throw new Error('Arm a MIDI track first') },
    stop: async () => { calls.push('stop'); return { armed: [] } },
    resetForProjectChange: async () => { calls.push('resetForProjectChange') }
  } : over.host
  registerMidiCaptureIpc((ch, f) => { assert.equal(ch, MIDI_CAPTURE_CHANNEL); fn = f as Fn }, { enabled: () => over.enabled ?? true, host: () => host as never, midiTracks: () => new Set(['m1']), onProjectChanged: () => { changed++ } })
  return { call: (raw: unknown) => fn!({}, raw), calls, changed: () => changed }
}

test('validator accepts only the strict union', () => {
  assert.ok(validateMidiCaptureRequest({ action: 'arm', trackIds: ['t1'] }).ok)
  assert.ok(validateMidiCaptureRequest({ action: 'start' }).ok)
  assert.ok(validateMidiCaptureRequest({ action: 'unplaced' }).ok)
  assert.ok(validateMidiCaptureRequest({ action: 'placeRecovered', id: 'ab'.repeat(16) }).ok)
  for (const bad of [{ action: 'placeRecovered' }, { action: 'placeRecovered', id: '../x' }, { action: 'placeRecovered', id: 'AB'.repeat(16) }, { action: 'placeRecovered', id: 'ab'.repeat(16), path: 'C:\\x' }, { action: 'unplaced', id: 'ab'.repeat(16) }])
    assert.equal(validateMidiCaptureRequest(bad).ok, false, JSON.stringify(bad))
  for (const bad of [null, [], 'start', {}, { action: 'nope' }, { action: 'start', extra: 1 }, { action: 'arm' }, { action: 'arm', trackIds: ['a/b'] },
    { action: 'arm', trackIds: [1] }, { action: 'arm', trackIds: Array(33).fill('a') }, { action: 'arm', trackIds: ['a'], routes: [] }, { action: 'state', path: 'C:\\x' }])
    assert.equal(validateMidiCaptureRequest(bad).ok, false, JSON.stringify(bad))
})

test('refused while disabled or without a host; project change still revokes', async () => {
  const off = setup({ enabled: false })
  assert.equal((await off.call({ action: 'start' })).ok, false)
  assert.equal(off.calls.length, 0)
  assert.deepEqual(await off.call({ action: 'projectChanged' }), { ok: true, state: { armed: [], capture: { phase: 'idle' } } })
  assert.equal(off.changed(), 1)
  assert.deepEqual(off.calls, ['resetForProjectChange'], 'dispose runs even while MIDI recording is unavailable')
  const none = setup({ host: null })
  assert.equal((await none.call({ action: 'arm', trackIds: ['a'] })).ok, false)
  assert.deepEqual(await none.call({ action: 'projectChanged' }), { ok: true, state: null })
  assert.equal(none.changed(), 1)
})

test('projectChanged always calls resetForProjectChange; a throw still returns ok after the generation bump', async () => {
  const resets: string[] = []
  const ok = setup({
    host: {
      state: { armed: ['m1'], capture: { phase: 'capturing' } },
      resetForProjectChange: async () => { resets.push('ok') }
    }
  })
  assert.deepEqual(await ok.call({ action: 'projectChanged' }), { ok: true, state: { armed: ['m1'], capture: { phase: 'capturing' } } })
  assert.equal(ok.changed(), 1)
  assert.deepEqual(resets, ['ok'])
  const boom = setup({
    host: {
      state: { armed: [], capture: { phase: 'idle' } },
      resetForProjectChange: async () => { throw new Error('dispose failed') }
    }
  })
  assert.deepEqual(await boom.call({ action: 'projectChanged' }), { ok: true, state: { armed: [], capture: { phase: 'idle' } } })
  assert.equal(boom.changed(), 1)
})

test('intents reach the host; host errors become { ok: false }; bad input never reaches it', async () => {
  const s = setup()
  assert.equal((await s.call({ action: 'arm', trackIds: ['m1', 'm2'] })).ok, true)
  assert.equal((await s.call({ action: 'state' })).ok, true)
  const started = await s.call({ action: 'start' })
  assert.deepEqual(started, { ok: false, error: 'Arm a MIDI track first' })
  assert.equal((await s.call({ action: 'stop' })).ok, true)
  assert.equal((await s.call({ action: 'arm', trackIds: [{}] })).ok, false)
  assert.deepEqual(s.calls, ['arm:m1,m2', 'start', 'stop'])
})

test('only the editor window may invoke midi:capture', () => {
  assert.equal(mayInvoke('editor', MIDI_CAPTURE_CHANNEL), true)
  for (const role of ['workspace', 'monitor', 'player', 'worker', undefined] as const) assert.equal(mayInvoke(role as never, MIDI_CAPTURE_CHANNEL), false, String(role))
  assert.equal(VIEW_INVOKE.has(MIDI_CAPTURE_CHANNEL), false)
  assert.equal(PLAYER_INVOKE.has(MIDI_CAPTURE_CHANNEL), false)
})
