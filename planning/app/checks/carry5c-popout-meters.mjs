// check: oneoff owner=carry5c-popout-meters retire-after=never
// DAW-CARRY-5c CP4: the Music mixer pop-out's meters move while the editor plays (relayed frames, no input level, ≤ 30 Hz), a
// non-mixer pop-out gets no frames even when it asks, and closing the mixer pop-out stops the editor's relay.
// Fixture: 8 s stereo 440 Hz tone (peak 0.75 = -2.5 dBFS). Isolated data (startFresh). Run after `npm run build`:
//   powershell -File planning/hw.ps1 check planning/app/checks/carry5c-popout-meters.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-carry5c')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 8
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const env = 0.15 + 0.6 * Math.abs(Math.sin((i / frames) * Math.PI * 4))
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * env * 32767)
    buf.writeInt16LE(v, 44 + i * 4)
    buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const app = await startFresh({ port: 9395, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isMixer = (t) => /[?&]view=musicMixer/.test(t.url)
const isTl = (t) => /[?&]view=timeline/.test(t.url)
const popMeters = () => app.evOn(isMixer, `const m = document.querySelector('[data-testid="mixer-strip-meters"]'); const ms = document.querySelector('[data-testid="mixer-master-meter"]'); return { l: m ? Number(m.dataset.peakL) : null, r: m ? Number(m.dataset.peakR) : null, master: ms ? Number(ms.dataset.peak) : null }`)
// Counts the music meter messages a window receives for `ms` (and whether any carried an input level).
const countFrames = (pick, ms) => app.evOn(pick, `let n = 0, input = false, maxTracks = 0; const off = window.api.ui.onMessage((m) => { if (m && m.kind === 'musicMeters') { n++; if (m.frame && 'inputPeak' in m.frame) input = true; maxTracks = Math.max(maxTracks, m.frame?.tracks?.length ?? 0) } }); await new Promise((r) => setTimeout(r, ${ms})); off(); return { n, input, maxTracks }`)
const hook = () => app.ev(`const h = window.__mmMusicMeters; return h ? { asking: h.asking(), relaying: h.relaying(), sent: h.sent() } : null`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  // "Add audio…" (music.addAudio) through Command Search; the file dialog is answered by MM_TEST_PICK_AUDIO (as carry5-arrangement-popout).
  const add = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 600))
    const input = document.querySelector('[role="dialog"] input') ?? document.querySelector('input[role="combobox"]')
    if (!input) return 'no search'
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Add audio')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const opt = [...document.querySelectorAll('[role="option"], [role="dialog"] button, [role="dialog"] li')].find((o) => /Add audio/i.test(o.textContent))
    if (!opt) return 'no option'
    opt.click(); return 'clicked'`)
  if (add !== 'clicked') throw new Error('Add audio via Command Search: ' + add)
  await wait(3500)
  const h0 = await hook()
  check('editor: no relay before any pop-out asks', h0 && h0.asking === 0 && h0.relaying === false && h0.sent === 0, h0)
  await app.ev(`return await window.api.workspace.popOut('musicMixer')`)
  await wait(3000)
  check('Music mixer pop-out opened', (await app.targets()).some(isMixer))
  const h1 = await hook()
  check('editor: the mixer pop-out asked and the editor listens to its own meters', h1?.asking === 1 && h1.relaying === true, h1)
  // (-Infinity dB serializes to null over DevTools, so flatness is decided in the page.)
  const idle = await app.evOn(isMixer, `for (let i = 0; i < 30 && !document.querySelector('[data-testid="mixer-strip-meters"]'); i++) await new Promise((r) => setTimeout(r, 100)); const m = document.querySelector('[data-testid="mixer-strip-meters"]'); return { strip: !!m, peakL: m?.dataset.peakL, flat: !!m && !(Number(m.dataset.peakL) > -100) }`)
  check('pop-out strip meter is flat before playing', idle.strip && idle.flat, idle)
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`)
  await wait(600)
  const samples = []
  for (let i = 0; i < 16; i++) { samples.push(await popMeters()); await wait(150) }
  const peak = Math.max(...samples.map((s) => Math.max(s.l ?? -Infinity, s.r ?? -Infinity)).filter(Number.isFinite), -Infinity)
  const master = Math.max(...samples.map((s) => s.master ?? 0))
  check('playing moves the pop-out strip meter (peak near the fixture, -2.5 dBFS)', peak > -6 && peak < 0.5, { peak })
  check('playing moves the pop-out master meter', master > 0.3, { master })
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5c-mixer-popout-meters-playing.png'))
  const fr = await countFrames(isMixer, 2000)
  const nTracks = (await app.ev(`return (await window.api.getSession()).project.music.tracks.length`))
  check('pop-out receives frames at ≤ 30 Hz, never an input level, only the section\'s tracks', fr.n >= 5 && fr.n <= 61 && !fr.input && fr.maxTracks >= 1 && fr.maxTracks <= nTracks, { ...fr, nTracks })
  // A Timeline pop-out gets no frames, even when it asks itself (main names it timeline; the editor ignores the ask).
  await app.ev(`return await window.api.workspace.popOut('timeline')`)
  await wait(2500)
  await app.evOn(isTl, `window.api.ui.send({ kind: 'cmd', name: 'musicMeters', args: { on: true } }); return true`)
  const tlFr = await countFrames(isTl, 1500)
  const h2 = await hook()
  check('a Timeline pop-out gets no music meter frames even if it asks', tlFr.n === 0 && h2.asking === 1, { tlFr, h2 })
  await app.evOn(isTl, `setTimeout(() => window.close(), 50); return true`).catch(() => {})
  await wait(1000)
  // Close the mixer pop-out while still playing: the editor stops relaying.
  await app.evOn(isMixer, `setTimeout(() => window.close(), 50); return true`).catch(() => {})
  await wait(4000)
  const h3 = await hook()
  await wait(1000)
  const h4 = await hook()
  check('closing the mixer pop-out stops the relay (no asker, not listening, no more frames)', !(await app.targets()).some(isMixer) && h3.asking === 0 && h3.relaying === false && h4.sent === h3.sent, { h3, h4 })
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); return true`)
  await wait(800)
  // The editor's own mixer meters are unchanged (its own audio:meters path).
  await app.shot(path.join(shotsDir, 'carry5c-editor-after-popout-closed.png'))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5c-popout-meters-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
