// check: oneoff owner=codex-instrument-transport-app retire-after=never
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const app = await startFresh({ port: 9392, env: { MM_FLAG_MUSIC_STUDIO: '1' } })
try {
  const file = app.path('instrument-transport.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const music = starterMusicSection({})
  music.tracks.push({ id: 'inst1', type: 'instrument', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false })
  music.midi = { formatVersion: 1, clips: [{ id: 'c1', trackId: 'inst1', startTick: 0, lengthTicks: 7680, events: [], notes: [0, 3840].map((tick, i) => ({ id: 'n' + i, tick, duration: 960, channel: 0, pitch: 60, velocity: 100 })) }] }
  project.music = music; fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  assert.equal((await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(0)')).ok, true)
  assert.equal((await app.ev(`return await window.api.audio.playback.sync(${JSON.stringify(music)}, {})`)).ok, true)
  await app.ev('window.__f1states = []; window.api.audio.playback.onTransportState(s => window.__f1states.push(s)); return true')
  async function transport(action) {
    const r = await app.ev(`return await window.api.audio.playback.transport(${JSON.stringify(action)})`)
    assert.equal(r.ok, true, JSON.stringify(r)); return r
  }
  async function advance() {
    assert.equal((await app.ev('return await window.api.audio.debugAdvance(4800)')).ok, true)
    await wait(450)
    return app.ev('return window.__f1states.at(-1)')
  }
  await transport({ action: 'play' })
  let state = await advance()
  assert.equal(state.playing, true, JSON.stringify(state))
  assert.equal(state.samplePosition, 3840, JSON.stringify(state))
  console.log('PASS actual app IPC: play starts at aligned MIDI clock', JSON.stringify(state))
  await transport({ action: 'locate', position: 192000 })
  state = await advance()
  assert.equal(state.playing, true, JSON.stringify(state))
  assert.equal(state.samplePosition, 195840, JSON.stringify(state))
  console.log('PASS actual app IPC: playing locate reseeds and resumes at aligned clock', JSON.stringify(state))
  await transport({ action: 'stop' })
  await transport({ action: 'play' })
  await transport({ action: 'stop' }) // stop inside the scheduled-start lead
  state = await advance()
  assert.equal(state.playing, false, JSON.stringify(state))
  console.log('PASS actual app IPC: stop before scheduled start does not resume audio')
  await app.ev('document.querySelector(\'[data-studio=music]\')?.click(); return true')
  await wait(1000)
  await app.shot(path.join(shotsDir, 'codex-instrument-transport-f1.png'))
} finally { await app.stop() }
