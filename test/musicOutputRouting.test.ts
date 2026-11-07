import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultRouting, getStandardLayout } from '../src/shared/music/channelLayout'
import { applyMusicCommand, emptyMusicSection, readMusic, type MusicCommand, type MusicSection } from '../src/shared/music/model'
import { mixOrder, trackOutput } from '../src/shared/music/mixer'

// DAW-C13: per-track output (master, group bus, aux return) stored as a C1 RoutingMatrix.

function run(raw: unknown, ...cmds: MusicCommand[]): MusicSection {
  let cur = raw
  for (const cmd of cmds) {
    const r = applyMusicCommand(cur, cmd)
    assert.ok(r.ok, r.ok ? '' : r.reason)
    cur = r.section
  }
  return cur as MusicSection
}

const base = (): MusicSection =>
  run(
    emptyMusicSection(),
    { op: 'addTrack', id: 'a', name: 'Kick' },
    { op: 'addTrack', id: 'g1', name: 'Group 1', type: 'bus' },
    { op: 'addTrack', id: 'g2', name: 'Group 2', type: 'bus' },
    { op: 'addTrack', id: 'r', name: 'Verb', type: 'aux' },
    { op: 'addTrack', id: 'f', name: 'Folder', type: 'folder' }
  )

test('default output is master with the stereo identity map; mono to stereo folds to both sides', () => {
  const s = base()
  const o = trackOutput(s, 'a')
  assert.equal(o.to, 'master')
  assert.deepEqual(o.matrix, { sourceCount: 2, destCount: 2, routes: [{ from: 0, to: 0, gain: 1 }, { from: 1, to: 1, gain: 1 }] })
  const mono = defaultRouting(getStandardLayout('mono')!, getStandardLayout('2.0')!)
  assert.equal(mono.sourceCount, 1)
  assert.equal(mono.destCount, 2)
  assert.deepEqual(mono.routes.map((r) => r.to).sort(), [0, 1])
  const set = run(s, { op: 'setOutput', id: 'a', to: 'g1', matrix: mono })
  assert.deepEqual(trackOutput(set, 'a').matrix, mono)
})

test('setOutput stores the default stereo matrix, to a group bus or an aux return', () => {
  const s = run(base(), { op: 'setOutput', id: 'a', to: 'g1' }, { op: 'setOutput', id: 'g1', to: 'r' })
  assert.equal(s.tracks.find((t) => t.id === 'a')!.output!.to, 'g1')
  assert.deepEqual(s.tracks.find((t) => t.id === 'a')!.output!.matrix, defaultRouting(getStandardLayout('2.0')!, getStandardLayout('2.0')!))
  assert.equal(s.tracks.find((t) => t.id === 'g1')!.output!.to, 'r')
})

test('loops, bad targets and bad matrices are refused', () => {
  const s = run(base(), { op: 'setOutput', id: 'a', to: 'g1' }, { op: 'setOutput', id: 'g1', to: 'g2' })
  const refused = (cmd: MusicCommand): string => {
    const r = applyMusicCommand(s, cmd)
    assert.equal(r.ok, false)
    return r.ok ? '' : r.reason
  }
  assert.match(refused({ op: 'setOutput', id: 'g2', to: 'g1' }), /loop/)
  assert.match(refused({ op: 'setOutput', id: 'g1', to: 'g1' }), /loop|goes to/)
  assert.match(refused({ op: 'setOutput', id: 'a', to: 'f' }), /goes to master/)
  assert.match(refused({ op: 'setOutput', id: 'a', to: 'a' }), /goes to master/)
  assert.match(refused({ op: 'setOutput', id: 'f', to: 'master' }), /no output/)
  assert.match(refused({ op: 'setOutput', id: 'a', to: 'nope' }), /goes to master/)
  assert.match(refused({ op: 'setOutput', id: 'a', to: 'master', matrix: { sourceCount: 2, destCount: 2, routes: [{ from: 5, to: 0, gain: 1 }] } }), /outside/)
})

test('a stored loop in a project file is reported as corrupt', () => {
  const s = run(base(), { op: 'setOutput', id: 'g1', to: 'g2' })
  const m = defaultRouting(getStandardLayout('2.0')!, getStandardLayout('2.0')!)
  const raw = JSON.parse(JSON.stringify(s))
  raw.tracks.find((t: { id: string }) => t.id === 'g2').output = { to: 'g1', matrix: m }
  assert.equal(readMusic(raw).status, 'corrupt')
})

test('removing a bus sends its members back to master; save and reload keeps outputs and unknown keys', () => {
  let s = run(base(), { op: 'setOutput', id: 'a', to: 'g1' }, { op: 'setOutput', id: 'r', to: 'g2' })
  const reloaded = readMusic(JSON.parse(JSON.stringify(s)))
  assert.equal(reloaded.status, 'ok')
  assert.deepEqual(reloaded.status === 'ok' ? reloaded.section : null, s)
  const withExtra = JSON.parse(JSON.stringify(s))
  withExtra.tracks[0].output.future = { x: 1 }
  const after = run(withExtra, { op: 'setOutput', id: 'a', to: 'g2' })
  assert.deepEqual(after.tracks[0].output!.future, { x: 1 })
  s = run(s, { op: 'removeTrack', id: 'g1' })
  assert.equal(s.tracks.find((t) => t.id === 'a')!.output, undefined)
  assert.equal(trackOutput(s, 'a').to, 'master')
  assert.equal(s.tracks.find((t) => t.id === 'r')!.output!.to, 'g2')
})

test('mix order puts every source before the bus it feeds', () => {
  const s = run(base(), { op: 'setOutput', id: 'a', to: 'g1' }, { op: 'setOutput', id: 'g1', to: 'g2' }, { op: 'setOutput', id: 'g2', to: 'r' })
  const order = mixOrder(s)
  assert.equal(order.length, s.tracks.length)
  for (const [from, to] of [['a', 'g1'], ['g1', 'g2'], ['g2', 'r']]) assert.ok(order.indexOf(from) < order.indexOf(to), `${from} before ${to}`)
})

// DAW-CARRY-2: sends are graph edges too: loops through sends and outputs are refused, and returns render after their senders.
test('a send plus an output cannot close a loop; stored loops are corrupt', () => {
  const send = { id: 's1', to: 'r', level: -6, post: true }
  const s = run(base(), { op: 'setSend', trackId: 'g1', send }, { op: 'setOutput', id: 'a', to: 'g1' })
  const r1 = applyMusicCommand(s, { op: 'setOutput', id: 'r', to: 'g1' })
  assert.equal(r1.ok, false)
  assert.match(r1.ok ? '' : r1.reason, /loop/)
  const s2 = run(base(), { op: 'setOutput', id: 'r', to: 'g1' })
  const r2 = applyMusicCommand(s2, { op: 'setSend', trackId: 'g1', send })
  assert.equal(r2.ok, false)
  assert.match(r2.ok ? '' : r2.reason, /loop/)
  const raw = JSON.parse(JSON.stringify(s2))
  raw.tracks.find((t: { id: string }) => t.id === 'g1').sends = [send]
  assert.equal(readMusic(raw).status, 'corrupt')
})

test('mix order renders an aux return after every track that sends into it', () => {
  const s = run(
    base(),
    { op: 'setSend', trackId: 'a', send: { id: 's1', to: 'r', level: 0, post: false } },
    { op: 'setOutput', id: 'r', to: 'g2' },
    { op: 'setOutput', id: 'g1', to: 'g2' }
  )
  const order = mixOrder(s)
  assert.equal(order.length, s.tracks.length)
  assert.ok(order.indexOf('a') < order.indexOf('r'))
  assert.ok(order.indexOf('r') < order.indexOf('g2'))
  assert.ok(order.indexOf('g1') < order.indexOf('g2'))
})
