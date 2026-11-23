import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createSoundboardController, duckInsertPlan, midiBytesToPadEvent, sendLightEvent, type PadSinks, type SoundPlayer
} from '../src/shared/live/soundboardRuntime'
import { validateLights, type LightCue, type PadContext, type SoundPad } from '../src/shared/live/soundboard'
import { storedKeyEdges } from '../src/shared/music/keyRouting'

const ctx: PadContext = { focused: true, locked: false, armed: true }
const RAW = {
  sounds: [{ id: 'horn', path: 'C:\\sfx\\horn.wav' }, { id: 'bed', path: 'C:\\m\\bed.mp3', loop: true, bed: true }],
  macros: [
    { id: 'm1', source: 'midi', trigger: '1:36', action: 'soundboard', target: 'horn' },
    { id: 'm2', source: 'midi', trigger: '1:37', action: 'soundboard', target: 'bed' },
    { id: 'm3', source: 'midi', trigger: '1:38', action: 'mute', target: 'mic' },
    { id: 'm4', source: 'midi', trigger: '1:39', action: 'marker', target: 'Hit' },
    { id: 'm5', source: 'midi', trigger: '1:40', action: 'replay', target: '' },
    { id: 'm6', source: 'midi', trigger: '1:41', action: 'scene', target: 'sc2' }
  ],
  duck: { padId: 'bed', keyTrackId: 'mic' }
}

function rig(store?: { load(): unknown; save(s: unknown): void }) {
  const log: string[] = []
  const ended: Array<() => void> = []
  const player: SoundPlayer = {
    start: (p: SoundPad, onEnded) => { log.push(`start:${p.id}`); ended.push(onEnded) },
    stop: (id) => { log.push(`stop:${id}`) }
  }
  const sinks: PadSinks = {
    scene: (s) => log.push(`scene:${s}`), mute: (s) => log.push(`mute:${s}`),
    marker: (l) => log.push(`marker:${l}`), replay: () => log.push('replay')
  }
  const c = createSoundboardController({ player, sinks, store: store as never })
  return { c, log, ended }
}

test('start and stop reach the player and Stop live stops everything', () => {
  const { c, log } = rig()
  c.replaceSet(RAW as never)
  c.handle({ source: 'midi', trigger: '1:36', at: 1000 }, ctx)
  c.handle({ source: 'midi', trigger: '1:37', at: 1000 }, ctx)
  assert.deepEqual(log, ['start:horn', 'start:bed'])
  c.stopAll()
  assert.deepEqual(log.slice(2).sort(), ['stop:bed', 'stop:horn'])
  assert.deepEqual(c.runtime().playing, [])
})

test('one-shot end clears playing so the next press starts again', () => {
  const { c, log, ended } = rig()
  c.replaceSet(RAW as never)
  c.handle({ source: 'midi', trigger: '1:36', at: 1000 }, ctx)
  ended[0]!()
  c.handle({ source: 'midi', trigger: '1:36', at: 2000 }, ctx)
  assert.deepEqual(log, ['start:horn', 'start:horn'])
})

test('mute, marker, replay and scene effects reach the sinks; locked refuses', () => {
  const { c, log } = rig()
  c.replaceSet(RAW as never)
  let t = 1000
  for (const n of [38, 39, 40, 41]) c.handle({ source: 'midi', trigger: `1:${n}`, at: (t += 500) }, ctx)
  assert.deepEqual(log, ['mute:mic', 'marker:Hit', 'replay', 'scene:sc2'])
  assert.match(c.handle({ source: 'midi', trigger: '1:38', at: 9000 }, { ...ctx, locked: true }) ?? '', /Locked/)
  assert.equal(log.length, 4)
})

test('pad set persists through validatePadSet and bad stored data loads empty', () => {
  let saved: unknown = null
  const a = rig({ load: () => null, save: (s) => { saved = s } })
  assert.equal(a.c.replaceSet({ ...RAW, sounds: [...RAW.sounds, { id: 'x', path: 'http://evil/x.wav' }] } as never).length > 0, true)
  assert.equal((saved as { sounds: unknown[] }).sounds.length, 2)
  const b = rig({ load: () => saved, save: () => {} })
  assert.equal(b.c.set().sounds.length, 2)
  const c = rig({ load: () => ({ sounds: 'nope' }), save: () => {} })
  assert.equal(c.c.set().sounds.length, 0)
})

test('removing a playing pad stops it', () => {
  const { c, log } = rig()
  c.replaceSet(RAW as never)
  c.handle({ source: 'midi', trigger: '1:36', at: 1000 }, ctx)
  c.replaceSet({ sounds: [], macros: [] })
  assert.deepEqual(log, ['start:horn', 'stop:horn'])
})

test('synthetic MIDI bytes fire pads; note-off, SysEx and CC release do not', () => {
  const { c, log } = rig()
  c.replaceSet(RAW as never)
  const ev = midiBytesToPadEvent([0x90, 36, 100], 1000)!
  assert.equal(ev.trigger, '1:36')
  assert.equal(c.handle(ev, ctx), null)
  assert.deepEqual(log, ['start:horn'])
  assert.equal(midiBytesToPadEvent([0x80, 36, 0], 1), null)
  assert.equal(midiBytesToPadEvent([0x90, 36, 0], 1), null)
  assert.equal(midiBytesToPadEvent([0xf0, 1, 0xf7], 1), null)
  assert.equal(midiBytesToPadEvent([0xb0, 36, 0], 1)?.down, false)
  assert.equal(midiBytesToPadEvent([0x95, 7, 90], 1)?.trigger, '6:7')
})

test('duck maps to the existing keyed compressor, with the key edge recognised by key routing', () => {
  const { c } = rig()
  c.replaceSet(RAW as never)
  const plan = duckInsertPlan(c.set(), (id) => (id === 'bed' ? 't-bed' : null))!
  assert.equal(plan.trackId, 't-bed')
  assert.deepEqual(plan.insert, { type: 'compressor', keyFrom: 'mic' })
  const edges = storedKeyEdges([{ id: 't-bed', inserts: [{ id: 'i1', ...plan.insert }] }, { id: 'mic' }])
  assert.deepEqual(edges.map((e) => [e.from, e.to]), [['mic', 't-bed']])
  assert.equal(duckInsertPlan(c.set(), () => null), null)
  assert.equal(duckInsertPlan({ sounds: [], macros: [] }, () => 'x'), null)
})

test('lights adapter: opt-in, local cue only, failures swallowed', async () => {
  const sent: LightCue[] = []
  const cfg = validateLights({ enabled: true, cues: [{ on: 'live:start', color: '#FF0000', brightness: 0.5 }] }).config
  assert.equal(await sendLightEvent(cfg, { name: 't', send: async (c) => { sent.push(c) } }, 'live:start'), true)
  assert.equal(sent[0]!.color, '#ff0000')
  assert.equal(await sendLightEvent(cfg, { name: 't', send: async () => { throw new Error('x') } }, 'live:start'), false)
  assert.equal(await sendLightEvent(cfg, { name: 't', send: async () => {} }, 'marker'), false)
  assert.equal(await sendLightEvent({ ...cfg, enabled: false }, { name: 't', send: async () => {} }, 'live:start'), false)
  assert.equal(await sendLightEvent(cfg, { name: 't', send: async () => {} }, 'live:start', true), false)
})
