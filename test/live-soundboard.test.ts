import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  danglingMacros, handlePadEvent, initialPadRuntime, lightCueFor, padEnded, setDeviceConnected, stopAllSounds,
  validatePadSet, validateLights, validSoundPath, PAD_DEBOUNCE_MS, type PadContext, type PadSet
} from '../src/shared/live/soundboard'

const ctx: PadContext = { focused: true, locked: false, armed: true }
const base = (): PadSet => validatePadSet({
  sounds: [{ id: 'airhorn', label: 'Air horn', path: 'C:\\sfx\\horn.wav' }, { id: 'bed', path: 'C:\\m\\bed.mp3', loop: true, bed: true }],
  macros: [
    { id: 'm1', source: 'hotkey', trigger: 'Ctrl+1', action: 'scene', target: 'sc1' },
    { id: 'm2', source: 'midi', trigger: '1:36', action: 'mute', target: 'mic' },
    { id: 'm3', source: 'hid', trigger: '4057:96:1', action: 'marker', target: 'Highlight' },
    { id: 'm4', source: 'midi', trigger: '1:37', action: 'replay', target: '' },
    { id: 'm5', source: 'midi', trigger: '1:38', action: 'soundboard', target: 'airhorn' }
  ],
  duck: { padId: 'bed', keyTrackId: 'mic' }
}).set

test('five commands each fire from synthetic pad events', () => {
  const s = base()
  const types: string[] = []
  let t = 1000
  for (const [src, trig] of [['hotkey', 'ctrl+1'], ['midi', '1:36'], ['hid', '4057:96:1'], ['midi', '1:37'], ['midi', '1:38']] as const) {
    const r = handlePadEvent(s, initialPadRuntime(), { source: src, trigger: trig, at: (t += 500) }, ctx)
    types.push(r.effect?.type ?? 'none')
  }
  assert.deepEqual(types, ['scene', 'mute', 'marker', 'replay', 'sound-start'])
})

test('debounce, release, and second press toggles a playing pad off', () => {
  const s = base()
  let r = handlePadEvent(s, initialPadRuntime(), { source: 'midi', trigger: '1:38', at: 1000 }, ctx)
  assert.equal(r.effect?.type, 'sound-start')
  const bounced = handlePadEvent(s, r.runtime, { source: 'midi', trigger: '1:38', at: 1000 + PAD_DEBOUNCE_MS - 1 }, ctx)
  assert.equal(bounced.ignored, 'Debounced.')
  assert.equal(handlePadEvent(s, r.runtime, { source: 'midi', trigger: '1:38', at: 5000, down: false }, ctx).ignored, 'release')
  r = handlePadEvent(s, r.runtime, { source: 'midi', trigger: '1:38', at: 5000 }, ctx)
  assert.equal(r.effect?.type, 'sound-stop')
  assert.deepEqual(r.runtime.playing, [])
})

test('locked, unarmed and unfocused hotkeys do nothing; MIDI works unfocused', () => {
  const s = base()
  const ev = { source: 'hotkey' as const, trigger: 'Ctrl+1', at: 1 }
  assert.ok(handlePadEvent(s, initialPadRuntime(), ev, { ...ctx, locked: true }).ignored)
  assert.ok(handlePadEvent(s, initialPadRuntime(), ev, { ...ctx, armed: false }).ignored)
  assert.ok(handlePadEvent(s, initialPadRuntime(), ev, { ...ctx, focused: false }).ignored)
  assert.equal(handlePadEvent(s, initialPadRuntime(), { source: 'midi', trigger: '1:36', at: 1 }, { ...ctx, focused: false }).effect?.type, 'mute')
})

test('reconnect resets debounce; stop-all stops playing pads; one-shot end clears', () => {
  const s = base()
  let r = handlePadEvent(s, initialPadRuntime(), { source: 'midi', trigger: '1:38', at: 1000 }, ctx)
  let rt = setDeviceConnected(r.runtime, 'midi', false)
  rt = setDeviceConnected(rt, 'midi', true)
  r = handlePadEvent(s, { ...rt, playing: [] }, { source: 'midi', trigger: '1:38', at: 1001 }, ctx)
  assert.equal(r.effect?.type, 'sound-start')
  const stopped = stopAllSounds(r.runtime)
  assert.deepEqual(stopped.effects, [{ type: 'sound-stop', padId: 'airhorn' }])
  assert.deepEqual(padEnded(r.runtime, 'airhorn').playing, [])
})

test('imports are data only: duplicates, bad paths, unknown actions and extra fields are dropped', () => {
  const v = validatePadSet({
    sounds: [
      { id: 'a', path: 'https://x.test/a.wav' },
      { id: 'b', path: '\\\\srv\\share\\b.wav' },
      { id: 'c', path: '..\\..\\c.wav' },
      { id: 'd', path: 'C:\\d.exe' },
      { id: 'ok', path: 'C:\\ok.wav', run: 'calc.exe' },
      { id: 'ok', path: 'C:\\ok2.wav' }
    ],
    macros: [
      { id: 'x1', source: 'hotkey', trigger: 'Ctrl+1', action: 'scene', target: 's' },
      { id: 'x2', source: 'hotkey', trigger: 'ctrl + 1', action: 'mute', target: 'm' },
      { id: 'x3', source: 'hotkey', trigger: 'F1', action: 'exec', target: 'calc' }
    ],
    duck: { padId: 'nope', keyTrackId: 'mic' }
  })
  assert.deepEqual(v.set.sounds.map((p) => p.id), ['ok'])
  assert.equal('run' in v.set.sounds[0]!, false)
  assert.deepEqual(v.set.macros.map((m) => m.id), ['x1'])
  assert.equal(v.set.duck, undefined)
  assert.ok(v.errors.length >= 7)
  assert.equal(validSoundPath('C:\\a.WAV'), true)
  assert.equal(validatePadSet(null).errors.length, 1)
})

test('duck is a descriptor only; dangling targets are reported', () => {
  const s = base()
  assert.deepEqual(s.duck, { padId: 'bed', keyTrackId: 'mic' })
  assert.deepEqual(danglingMacros(s, ['sc1'], ['mic']), [])
  assert.deepEqual(danglingMacros(s, [], ['mic']).map((m) => m.id), ['m1'])
})

test('lights are opt-in, validated, and silent when locked', () => {
  const { config, errors } = validateLights({
    enabled: true,
    cues: [{ on: 'scene:sc1', color: '#FF0000', brightness: 2 }, { on: 'bogus', color: '#fff' }, { on: 'live:start', color: 'red' }, { on: 'scene:sc1', color: '#00ff00' }]
  })
  assert.equal(config.cues.length, 1)
  assert.equal(config.cues[0]!.color, '#ff0000')
  assert.equal(config.cues[0]!.brightness, 1)
  assert.equal(errors.length, 3)
  assert.equal(lightCueFor(config, 'scene:sc1')?.color, '#ff0000')
  assert.equal(lightCueFor(config, 'scene:sc1', true), null)
  assert.equal(lightCueFor({ ...config, enabled: false }, 'scene:sc1'), null)
  assert.equal(validateLights(undefined).config.enabled, false)
})
