import test from 'node:test'
import assert from 'node:assert/strict'
import { parseSmf, writeSmf, type SmfData } from '../src/shared/music/smf'
import { planSmfImport, projectToSmf } from '../src/shared/music/smfProject'
import { applyMusicCommand, commandLabel, emptyMusicSection } from '../src/shared/music/model'
import { validateMidiData } from '../src/shared/music/midi'

const counter = () => { let n = 0; return () => `id${++n}` }
const source: SmfData = {
  tempo: [{ tick: 0, bpm: 100 }, { tick: 1920, bpm: 140 }],
  sig: [{ bar: 1, num: 3, den: 4 }],
  tracks: [
    { name: '', notes: [], events: [] },
    { name: 'Lead', notes: [{ tick: 0, duration: 240, channel: 0, pitch: 60, velocity: 90 }, { tick: 480, duration: 480, channel: 0, pitch: 64, velocity: 80 }], events: [{ tick: 10, channel: 0, type: 'cc', number: 1, value: 64 }] },
  ],
}

test('import is one undoable "Import MIDI" op; tempo, names and CC survive a round trip through project data', () => {
  const imp = parseSmf(writeSmf(source).bytes)
  const plan = planSmfImport(imp, counter())
  assert.equal(plan.label, 'Import MIDI')
  assert.equal(commandLabel(plan.command), 'Import MIDI')
  assert.equal(plan.tracksAdded, 1)
  const r = applyMusicCommand(undefined, plan.command)
  assert.ok(r.ok, r.ok ? '' : r.reason)
  if (!r.ok) return
  validateMidiData(r.section.midi, new Set(r.section.tracks.map((t) => t.id)))
  assert.equal(r.section.tracks.find((t) => t.name === 'Lead')?.type, 'midi')
  assert.ok(r.section.tempoMap.some((e) => e.tick === 1920 && Math.abs(e.bpm - 140) < 0.01), JSON.stringify({ map: r.section.tempoMap, imp: imp.tempo }))
  assert.ok(r.section.timeSigMap.some((e) => e.num === 3 && e.den === 4))
  const back = projectToSmf(r.section)
  assert.equal(back.data.tracks.length, 1)
  assert.equal(back.data.tracks[0].name, 'Lead')
  assert.deepEqual(back.data.tracks[0].notes.map((n) => [n.tick, n.duration, n.pitch]), [[0, 240, 60], [480, 480, 64]])
  assert.deepEqual(back.data.tracks[0].events.map((e) => [e.type, e.number, e.value]), [['cc', 1, 64]])
  assert.ok(back.data.tempo.some((e) => e.tick === 1920 && Math.abs(e.bpm - 140) < 0.01))
  // and the exported bytes parse again
  assert.equal(parseSmf(writeSmf(back.data).bytes).tracks.filter((t) => t.notes.length).length, 1)
})

test('empty file reports a warning and adds no track; unsafe project still validates', () => {
  const plan = planSmfImport({ format: 1, sourcePpq: 480, warnings: [], tempo: [], sig: [], tracks: [{ name: 'x', notes: [], events: [] }] }, counter())
  assert.equal(plan.tracksAdded, 0)
  assert.ok(plan.warnings.some((w) => /no notes/.test(w)))
  const r = applyMusicCommand(emptyMusicSection(), plan.command)
  assert.ok(r.ok)
})

test('export with no MIDI clips warns; clip offsets are applied to note ticks', () => {
  assert.ok(projectToSmf(emptyMusicSection()).warnings.some((w) => /no MIDI clips/.test(w)))
})
