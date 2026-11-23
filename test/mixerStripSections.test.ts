import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newInsert, type MusicInsert } from '../src/shared/audioInserts'
import { applyMusicCommand, emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import {
  MINI_EQ_H, eq4ResponseDb, eqBypassCommand, eqBypassState, gatePosition, markerLabel, miniEq, parseStripSections, sectionDefault, sectionOpen,
  setAllSections, toggleSection
} from '../src/renderer/src/components/music/stripSectionsModel'
import { eqBypassSelectedCommand } from '../src/renderer/src/components/music/mixerStripCommands'

const eq4 = (id: string, gains: [number, number, number, number], bypass = false): MusicInsert => {
  const ins = newInsert(id, 'eq')
  const params = ins.params.slice()
  gains.forEach((g, b) => { params[3 * b + 1] = g })
  return { ...ins, params, bypass }
}

test('sections: compact defaults collapsed, standard keeps inserts + sends open and EQ closed', () => {
  assert.equal(sectionDefault('inserts', true), false)
  assert.equal(sectionDefault('sends', true), false)
  assert.equal(sectionDefault('eq', true), false)
  assert.equal(sectionDefault('inserts', false), true)
  assert.equal(sectionDefault('sends', false), true)
  assert.equal(sectionDefault('eq', false), false)
})

test('sections: a user choice wins over the layout default and toggles from the shown state', () => {
  const s1 = toggleSection({}, 'eq', false)
  assert.equal(sectionOpen(s1, 'eq', false), true)
  assert.equal(sectionOpen(s1, 'eq', true), true, 'remembered choice applies in compact too')
  const s2 = toggleSection({}, 'inserts', true)
  assert.equal(sectionOpen(s2, 'inserts', true), true)
  const all = setAllSections(s2, false)
  assert.deepEqual(all, { inserts: false, eq: false, sends: false })
})

test('sections: stored prefs are parsed defensively', () => {
  assert.deepEqual(parseStripSections({ eq: true, sends: 'yes', extra: true }), { eq: true })
  assert.deepEqual(parseStripSections(null), {})
  assert.deepEqual(parseStripSections([1, 2]), {})
})

test('mini EQ: none without an EQ insert; flat EQ has no markers', () => {
  assert.equal(miniEq(undefined), null)
  assert.equal(miniEq([newInsert('c', 'compressor')]), null)
  const flat = miniEq([newInsert('e', 'eq')])
  assert.ok(flat)
  assert.equal(flat.markers.length, 0)
  assert.equal(flat.insertId, 'e')
})

test('mini EQ: 4-band markers sit on active bands at their gain; curve follows the engine shapes', () => {
  const m = miniEq([newInsert('c', 'compressor'), eq4('e', [0, 6, 0, -6])])
  assert.ok(m)
  assert.deepEqual(m.markers.map((x) => x.band), [2, 4])
  assert.ok(m.markers[0].y < MINI_EQ_H / 2, 'boost above the 0 dB line')
  assert.ok(m.markers[1].y > MINI_EQ_H / 2, 'cut below the 0 dB line')
  assert.match(markerLabel(m.markers[0]), /^Band 2: 400 Hz, \+6\.0 dB$/)
  const p = eq4('x', [0, 6, 0, 0]).params
  assert.ok(Math.abs(eq4ResponseDb(p, 400, 48000) - 6) < 0.05, 'peak band reaches its gain at its frequency')
  assert.ok(Math.abs(eq4ResponseDb(p, 20, 48000)) < 0.5, 'far from the band stays near flat')
})

test('mini EQ: parametric bands with gain (or a notch) get markers', () => {
  const ins = newInsert('p', 'parametricEq')
  const params = ins.params.slice()
  params[1 * 4 + 0] = 1 // band 2 peak
  params[1 * 4 + 2] = 4 // +4 dB
  const m = miniEq([{ ...ins, params }])
  assert.ok(m)
  assert.equal(m.type, 'parametricEq')
  assert.deepEqual(m.markers.map((x) => x.band), [2])
})

test('EQ BYP: one setInserts toggling only EQ inserts; locked or no EQ gives null', () => {
  const comp = newInsert('c', 'compressor')
  const chain = [comp, eq4('e1', [0, 3, 0, 0]), newInsert('e2', 'parametricEq')]
  assert.equal(eqBypassState(chain), 'off')
  const cmd = eqBypassCommand('t1', chain)
  assert.ok(cmd && cmd.op === 'setInserts')
  assert.deepEqual(cmd.inserts.map((i) => i.bypass), [false, true, true])
  assert.equal(eqBypassState(cmd.inserts), 'on')
  const back = eqBypassCommand('t1', cmd.inserts)
  assert.ok(back && back.op === 'setInserts')
  assert.deepEqual(back.inserts.map((i) => i.bypass), [false, false, false])
  assert.equal(eqBypassState([chain[0], { ...chain[1], bypass: true }, chain[2]]), 'mixed')
  assert.equal(eqBypassCommand('t1', chain, true), null)
  assert.equal(eqBypassCommand('t1', [comp]), null)
  assert.equal(eqBypassState([comp]), 'none')
})

test('EQ BYP applies through the model as one undo step and is refused on a locked track', () => {
  const base = { gainDb: 0, pan: 0, mute: false, solo: false, clips: [] }
  const section = {
    ...emptyMusicSection(48000),
    tracks: [
      { ...base, id: 't1', name: 'Vox', type: 'audio', inserts: [eq4('e1', [0, 3, 0, 0])] },
      { ...base, id: 't2', name: 'Gtr', type: 'audio', inserts: [newInsert('e2', 'parametricEq')] }
    ]
  } as unknown as MusicSection
  const cmd = eqBypassSelectedCommand(section.tracks, new Set(['t1', 't2']))
  assert.ok(cmd && cmd.op === 'batch', 'two strips: one batch = one undo step')
  const r = applyMusicCommand(section, cmd)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  assert.deepEqual(r.section.tracks.map((t) => t.inserts?.[0]?.bypass), [true, true])
  const locked = { ...section, tracks: [{ ...section.tracks[0], locked: true }] } as MusicSection
  assert.equal(eqBypassSelectedCommand(locked.tracks, new Set(['t1'])), null)
  assert.equal(eqBypassSelectedCommand(section.tracks, new Set()), null)
})

test('gate position: first gate insert in chain order, -1 without', () => {
  assert.equal(gatePosition(undefined), -1)
  assert.equal(gatePosition([newInsert('c', 'compressor')]), -1)
  assert.equal(gatePosition([newInsert('c', 'compressor'), newInsert('g', 'gate'), newInsert('g2', 'gate')]), 1)
})
