// check: oneoff owner=codex-drum-play retire-after=never
// DAW-D12b cp4 check: a drum pattern converted to a MIDI clip plays through the built-in instrument path in the real app.
// 1) Node side (same modules the app uses): the converted clip's wire score from buildInstrumentScore (the function instrumentLive
//    sends to the native service) has exactly two events (noteOn + noteOff) per drumPatternEvents event, with the same ticks.
// 2) App side: the project with that section opens, playback syncs, Play runs on the transport clock and the clock passes the clip
//    end with no built-in instrument notice. The engine's own event counter is not exposed to the harness; this is recorded as a limit.
// Run via planning/hw.ps1 check planning/app/checks/codex-drum-play.mjs after `npm run build`.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const { applyMusicCommand } = await import('../../../src/shared/music/model.ts')
const { drumPatternEvents } = await import('../../../src/shared/music/drumPattern.ts')
const { buildInstrumentScore } = await import('../../../src/shared/music/instrumentScore.ts')

const out = { node: {}, app: {} }
let section = starterMusicSection({})
const run = (cmd) => {
  const r = applyMusicCommand(section, cmd)
  assert.equal(r.ok, true, JSON.stringify(r))
  section = r.section
}
run({ op: 'addDrumPattern', id: 'beat', length: 16, stepTicks: 120 })
run({ op: 'addDrumRow', patternId: 'beat', row: { id: 'kick', name: 'Kick', pitch: 36 } })
run({ op: 'addDrumRow', patternId: 'beat', row: { id: 'snare', name: 'Snare', pitch: 38 } })
run({ op: 'setDrumStep', patternId: 'beat', rowId: 'kick', index: 0, patch: { on: true } })
run({ op: 'setDrumStep', patternId: 'beat', rowId: 'kick', index: 4, patch: { on: true, ratchet: 2 } })
run({ op: 'setDrumStep', patternId: 'beat', rowId: 'kick', index: 8, patch: { on: true, probability: 50 } })
run({ op: 'setDrumStep', patternId: 'beat', rowId: 'kick', index: 12, patch: { on: true, velocity: 120 } })
run({ op: 'setDrumStep', patternId: 'beat', rowId: 'snare', index: 4, patch: { on: true, velocity: 90 } })
run({ op: 'setDrumStep', patternId: 'beat', rowId: 'snare', index: 12, patch: { on: true, ratchet: 3 } })
run({ op: 'addDrumTrack', id: 'drums', name: 'Drums' })
run({ op: 'drumPatternToMidiClip', patternId: 'beat', trackId: 'drums', clipId: 'drum-clip', startTick: 0 })

// Generator output for the same seed the conversion uses ('0|beat' when no project seed is set).
const pattern = section.drumPatterns[0]
const events = drumPatternEvents(pattern, { seed: '0|beat', cycle: 0 })
out.node.generatorEvents = events.length
out.node.clipNotes = section.midi.clips[0].notes.length
out.node.clipLengthTicks = section.midi.clips[0].lengthTicks
assert.equal(out.node.clipNotes, events.length)
assert.deepEqual(section.midi.clips[0].notes.map((n) => n.tick), events.map((e) => e.tick))
const seconds = 2 // the pattern is 16 steps of 120 ticks = 1920 ticks = 2 beats = 1 s at 120 bpm; the window is 2 s
const built = buildInstrumentScore(section, 0, section.sampleRate * seconds)
assert.equal(built.ok, true, JSON.stringify(built))
const wire = built.value.score
out.node.wireEvents = wire.length
out.node.wireNoteOn = wire.filter((e) => e.kind === 'noteOn').length
out.node.wireNoteOff = wire.filter((e) => e.kind === 'noteOff').length
assert.equal(out.node.wireNoteOn, events.length)
assert.equal(out.node.wireEvents, 2 * events.length)
out.node.matches = true

// App side: a project file carrying this section, played through the real playback service.
const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
project.music = section
const scratch = fs.mkdtempSync(path.join(process.env.TEMP ?? '.', 'mm-drum-play-'))
const file = path.join(scratch, 'drum-play.montage.json')
fs.writeFileSync(file, JSON.stringify(project))
const app = await startFresh({ port: 9400, env: { MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  await app.open(file, { music: true })
  assert.equal((await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(0)')).ok, true)
  const synced = await app.ev(`return await window.api.audio.playback.sync(${JSON.stringify(section)}, {})`)
  out.app.syncOk = synced.ok === true
  out.app.syncError = synced.ok === true ? null : synced.error ?? null
  await app.ev('window.__drumStates = []; window.__drumNotices = []; window.api.audio.playback.onTransportState((s) => window.__drumStates.push(s)); window.api.audio.playback.onInstrumentNotice((n) => window.__drumNotices.push(n)); return true')
  const play = await app.ev(`return await window.api.audio.playback.transport({ action: 'play' })`)
  out.app.playOk = play.ok === true
  let state = null
  for (let i = 0; i < 14; i++) {
    assert.equal((await app.ev('return await window.api.audio.debugAdvance(4800)')).ok, true)
    await wait(150)
    state = await app.ev('return window.__drumStates.at(-1) ?? null')
    if (state && state.samplePosition >= section.sampleRate * seconds) break
  }
  out.app.transport = state
  out.app.reachedClipEnd = !!state && state.samplePosition >= section.sampleRate
  out.app.notices = await app.ev('return window.__drumNotices')
  await app.ev(`return await window.api.audio.playback.transport({ action: 'stop' })`)
  out.app.stopped = true
  out.ok = out.node.matches && out.app.syncOk && out.app.playOk && out.app.reachedClipEnd && out.app.notices.length === 0
} catch (e) {
  out.error = String(e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
