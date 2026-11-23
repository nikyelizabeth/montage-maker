import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  bindSoundboardSession, createFacadePlayer, createMediaElementFacade, createMidiPadInput, createSoundboardController,
  type PadAudioElement
} from '../src/shared/live/soundboardRuntime'
import { MidiControlPump } from '../src/main/midiControlIpc'
import { registerLiveSoundboardMidi } from '../src/main/liveSoundboardMidi'
import { clearMidiControls } from '../src/shared/midiControlMap'

const RAW = {
  sounds: [{ id: 'horn', path: 'C:\\sfx\\horn.wav' }, { id: 'bed', path: 'C:\\m\\bed.mp3', loop: true, bed: true }],
  macros: [
    { id: 'm1', source: 'midi', trigger: '1:36', action: 'soundboard', target: 'horn' },
    { id: 'm4', source: 'midi', trigger: '1:39', action: 'marker', target: 'Hit' }
  ],
  duck: { padId: 'bed', keyTrackId: 'mic' }
}

function fakeEl(log: string[], els: PadAudioElement[]): PadAudioElement {
  const el: PadAudioElement = {
    src: '', loop: false, volume: 1, onended: null,
    play: () => { log.push(`play:${el.src}:${el.loop}:${el.volume}`) },
    pause: () => { log.push('pause') }
  }
  els.push(el)
  return el
}

test('pad press reaches the media-element facade; lock stops it', () => {
  const log: string[] = []
  const els: PadAudioElement[] = []
  const player = createFacadePlayer(createMediaElementFacade(() => fakeEl(log, els), (p) => `media://${p}`))
  const c = createSoundboardController({ player, sinks: { scene() {}, mute() {}, marker() {}, replay() {} } })
  c.replaceSet(RAW as never)
  const why = c.handle({ source: 'midi', trigger: '1:36', at: 1 }, { focused: true, locked: false, armed: true })
  assert.equal(why, null)
  assert.deepEqual(log, ['play:media://C:\\sfx\\horn.wav:false:1'])
  c.stopAll() // what the panel does when the session locks
  assert.deepEqual(log.slice(1), ['pause'])
  assert.equal(els[0]!.onended, null)
})

test('a finished one-shot frees the pad and a failing play() never throws', async () => {
  const els: PadAudioElement[] = []
  let ended = 0
  const f = createMediaElementFacade(() => {
    const el = fakeEl([], els)
    el.play = () => Promise.reject(new Error('blocked'))
    return el
  }, (p) => p)
  f.play('a.wav', { loop: false, gain: 3 }, () => { ended++ })
  await new Promise((r) => setImmediate(r))
  assert.equal(ended, 1)
  assert.equal(els[0]!.volume, 1)
})

test('main MIDI tap forwards pad bytes to the renderer, which fires the pad', async () => {
  const sent: number[][] = []
  const handlers = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
  let unlocked = true
  const sb = registerLiveSoundboardMidi((ch, fn) => { handlers.set(ch, fn) }, { enabled: () => true, unlocked: () => unlocked, send: (b) => { sent.push(b) } })
  // Not subscribed yet: pump has nothing to do and nothing is forwarded.
  sb.tap.packet([0x90, 36, 100])
  assert.deepEqual(sent, [])
  handlers.get('liveSoundboard:midi:subscribe')!({}, true)
  const requests: Array<Record<string, unknown>> = []
  let leased = false
  const pump = new MidiControlPump({
    request: async (m) => {
      requests.push(m)
      if (m['type'] === 'midiInputLease' && !leased) { leased = true; const t = { deviceTimeSeconds: 0, receivedDeviceTimeSeconds: 0, receivedHostNs: 0 }
        return { leaseId: 1, interrupted: false, pending: true, capturing: true, accepted: 2, unsupported: 0, refused: 0, timing: 0, packets: [{ ...t, data: [0x90, 36, 100] }, { ...t, data: [0xB0, 7, 0] }] }
      }
      return { ok: true }
    },
    map: () => clearMidiControls(), inputs: () => ['dev1'], recordingActive: () => false, dispatch: () => undefined, tap: sb.tap
  })
  await pump.tick()
  assert.deepEqual(sent, [[0x90, 36, 100], [0xB0, 7, 0]]) // both usable channel messages are forwarded; the controller applies pad rules

  const fired: string[] = []
  const c = createSoundboardController({
    player: { start: (p) => { fired.push(p.id) }, stop: () => undefined },
    sinks: { scene() {}, mute() {}, marker() {}, replay() {} }
  })
  c.replaceSet(RAW as never)
  createMidiPadInput(c, () => ({ focused: true, locked: false, armed: true }))(sent[0]!)
  assert.deepEqual(fired, ['horn'])

  // Locked profile: tap goes inactive and nothing is forwarded.
  unlocked = false
  assert.equal(sb.tap.active(), false)
  sb.tap.packet([0x90, 36, 100])
  assert.equal(sent.length, 2)
})

test('session binding: marker and replay reach the session; duck applies only with a mixer', () => {
  const calls: string[] = []
  const session = { addMarker: (l: string) => calls.push(`marker:${l}`), saveReplay: () => calls.push('replay'), setScene: () => undefined, toggleMute: () => undefined }
  const inserts: string[] = []
  const withMixer = bindSoundboardSession({ ...session, mixer: { addInsert: (t, i) => { inserts.push(`${t}:${i.keyFrom}`) } }, trackIdForPad: (p) => `trk-${p}` })
  const c = createSoundboardController({ player: { start() {}, stop() {} }, sinks: withMixer.sinks })
  c.replaceSet(RAW as never)
  c.handle({ source: 'midi', trigger: '1:39', at: 1 }, { focused: true, locked: false, armed: true })
  assert.deepEqual(calls, ['marker:Hit'])
  assert.equal(withMixer.applyDuck(c.set()), true)
  assert.deepEqual(inserts, ['trk-bed:mic'])
  assert.equal(bindSoundboardSession(session).applyDuck(c.set()), false)
})
