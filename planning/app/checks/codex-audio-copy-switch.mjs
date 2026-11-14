// check: oneoff owner=codex-audio-copy-switch retire-after=never
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import path from 'node:path'

const app = await startFresh({ port: 9384, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
try {
  const file = await app.makeProject({ name: 'codex-audio-copy', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const source = app.path('original.wav')
  const audio = Buffer.alloc(44 + 4800 * 4)
  audio.write('RIFF'); audio.writeUInt32LE(audio.length - 8, 4); audio.write('WAVEfmt ', 8)
  audio.writeUInt32LE(16, 16); audio.writeUInt16LE(1, 20); audio.writeUInt16LE(2, 22)
  audio.writeUInt32LE(48000, 24); audio.writeUInt32LE(192000, 28); audio.writeUInt16LE(4, 32); audio.writeUInt16LE(16, 34)
  audio.write('data', 36); audio.writeUInt32LE(audio.length - 44, 40)
  for (let i = 44; i < audio.length; i += 2) audio.writeInt16LE((i * 7919 % 50000) - 25000, i)
  writeFileSync(source, audio)
  const project = JSON.parse(readFileSync(file, 'utf8'))
  project.music = { version: 1, sampleRate: 48000, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], tracks: [], master: { gainDb: 0 }, markers: [], sources: [{ id: 'fixture-audio', ref: source, name: 'Original recording', duration: 0.1, channels: 2, sampleRate: 48000 }] }
  writeFileSync(file, JSON.stringify(project))
  await app.open(file)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Security'); if (!b) throw Error('Security menu missing'); b.click(); return true`)
  await wait(250)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.includes('Protect with password')); if (!b) throw Error('Protect menu item missing'); b.click(); return true`)
  await wait(300)
  await app.ev(`const inputs = [...document.querySelectorAll('[aria-labelledby="proj-protect-title"] input[type="password"]')]; if (inputs.length !== 2) throw Error('Password fields missing'); for (const input of inputs) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Isolated-test-password-1!'); input.dispatchEvent(new Event('input', { bubbles: true })); } return true`)
  await wait(250)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Protect project'); if (!b || b.disabled) throw Error('Protect button unavailable'); b.click(); return true`)
  for (let i = 0; i < 50; i++) {
    const done = await app.ev(`return document.body.textContent.includes('Save the recovery key for this project')`)
    if (done) break
    await wait(250)
  }
  check('protection returns the recovery key while migration runs in the background', await app.ev(`return document.body.textContent.includes('Save the recovery key for this project')`))
  await app.ev(`const b = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === "I've saved it"); if (!b) throw Error('Recovery confirmation missing'); b.click(); return true`)
  for (let i = 0; i < 40; i++) {
    if (await app.ev(`return !!document.getElementById('audio-originals-title')`)) break
    await wait(250)
  }
  check('originals notice appears with both actions', await app.ev(`return !!document.getElementById('audio-originals-title') && [...document.querySelectorAll('button')].some((b) => b.textContent === 'Show files') && [...document.querySelectorAll('button')].some((b) => b.textContent.includes('Remove unencrypted originals'))`))
  check('original remains byte-for-byte intact', existsSync(source) && readFileSync(source).equals(audio))
  await app.ev(`const b = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Show files'); b.click(); return true`)
  await wait(250)
  check('Show files lists the original path', await app.ev(`return document.body.textContent.includes(${JSON.stringify(source)})`))
  await app.shot(path.join(shotsDir, 'codex-audio-copy-switch-originals.png'))
  const sourceState = await app.ev(`return window.__mmPreview.project.music.sources[0].ref`)
  check('the editor source switches to an opaque encrypted reference', sourceState?.startsWith('mmaudio:'), sourceState)
  const peaks = await app.ev(`return await window.api.audio.playback.peaks(${JSON.stringify(sourceState)}, 'fixture-audio', 2, 48000)`)
  check('the switched source generates its real waveform', peaks?.ok === true, peaks?.error)
  check('saved project is a protected envelope', JSON.parse(readFileSync(file, 'utf8')).format === 'montage-maker-protected-project')
  await app.ev(`const b = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Keep originals'); b.click(); return true`)
  await wait(250)
  check('Keep originals dismisses the notice without deleting audio', await app.ev(`return !document.getElementById('audio-originals-title')`) && existsSync(source))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'codex-audio-copy-switch-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
