import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  applyDuckPlan, createFacadePlayer, createMidiPadInput, createSoundboardController, createStoragePadStore,
  duckInsertPlan, sinksForSession, type AudioPathFacade
} from '../src/shared/live/soundboardRuntime'
import type { PadContext } from '../src/shared/live/soundboard'

const ctx: PadContext = { focused: true, locked: false, armed: true }
const RAW = {
  sounds: [{ id: 'horn', path: 'C:\\sfx\\horn.wav' }, { id: 'bed', path: 'C:\\m\\bed.mp3', loop: true, bed: true }],
  macros: [
    { id: 'm1', source: 'midi', trigger: '1:36', action: 'soundboard', target: 'horn' },
    { id: 'm4', source: 'midi', trigger: '1:39', action: 'marker', target: 'Hit' },
    { id: 'm5', source: 'midi', trigger: '1:40', action: 'replay', target: '' }
  ],
  duck: { padId: 'bed', keyTrackId: 'mic' }
}

function mem() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) }, m }
}
function facade() {
  const log: string[] = []
  const f: AudioPathFacade = {
    play: (p, o) => { log.push(`play:${p}:${o.loop}`); return `h${log.length}` },
    stop: (h) => { log.push(`stop:${h}`) }
  }
  return { f, log }
}
const noSinks = { scene: () => undefined, mute: () => undefined, marker: () => undefined, replay: () => undefined }

test('saved pad set reloads per profile and is validated', () => {
  const st = mem()
  const a = createSoundboardController({ player: createFacadePlayer(facade().f), sinks: noSinks, store: createStoragePadStore(st, 'p1') })
  assert.deepEqual(a.replaceSet(RAW as never), [])
  const b = createSoundboardController({ player: createFacadePlayer(facade().f), sinks: noSinks, store: createStoragePadStore(st, 'p1') })
  assert.deepEqual(b.set().sounds.map((s) => s.id), ['horn', 'bed'])
  const other = createSoundboardController({ player: createFacadePlayer(facade().f), sinks: noSinks, store: createStoragePadStore(st, 'p2') })
  assert.equal(other.set().sounds.length, 0)
  st.setItem('mm.live.soundboard.p3', '{not json')
  const bad = createSoundboardController({ player: createFacadePlayer(facade().f), sinks: noSinks, store: createStoragePadStore(st, 'p3') })
  assert.equal(bad.set().sounds.length, 0)
})

test('start/stop reach the audio-path facade; stopAll stops everything', () => {
  const { f, log } = facade()
  const c = createSoundboardController({ player: createFacadePlayer(f), sinks: noSinks })
  c.replaceSet(RAW as never)
  c.handle({ source: 'midi', trigger: '1:36', at: 1000 }, ctx)
  assert.deepEqual(log, ['play:C:\\sfx\\horn.wav:false'])
  c.stopAll()
  assert.deepEqual(log, ['play:C:\\sfx\\horn.wav:false', 'stop:h1'])
})

test('synthetic main-process MIDI message fires a pad; junk is ignored', () => {
  const { f, log } = facade()
  const c = createSoundboardController({ player: createFacadePlayer(f), sinks: noSinks })
  c.replaceSet(RAW as never)
  const input = createMidiPadInput(c, () => ctx, () => 5000)
  assert.equal(input([0x90, 36, 100]), null)
  assert.equal(log.length, 1)
  assert.equal(input([0xf8]), 'not a pad message')
})

test('marker/replay sinks hit the live session and the duck plan is applied to the mixer', () => {
  const calls: string[] = []
  const sinks = sinksForSession({
    addMarker: (l) => calls.push(`marker:${l}`), saveReplay: () => calls.push('replay'),
    setScene: (s) => calls.push(`scene:${s}`), toggleMute: (s) => calls.push(`mute:${s}`)
  })
  const c = createSoundboardController({ player: createFacadePlayer(facade().f), sinks })
  c.replaceSet(RAW as never)
  c.handle({ source: 'midi', trigger: '1:39', at: 1000 }, ctx)
  c.handle({ source: 'midi', trigger: '1:40', at: 2000 }, ctx)
  assert.deepEqual(calls, ['marker:Hit', 'replay'])

  const inserts: string[] = []
  const plan = duckInsertPlan(c.set(), (id) => (id === 'bed' ? 'trk-bed' : null))
  assert.equal(applyDuckPlan(plan, { addInsert: (t, i) => inserts.push(`${t}:${i.type}:${i.keyFrom}`) }), true)
  assert.deepEqual(inserts, ['trk-bed:compressor:mic'])
  assert.equal(applyDuckPlan(null, { addInsert: () => inserts.push('x') }), false)
})
