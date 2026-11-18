// check: oneoff owner=R12b-retrospective-midi-record-b retire-after=1.6.14
// R12b Capture MIDI in the real app (deterministic test MIDI input + null audio engine), transport stopped:
// the button is disabled with a reason until notes are played, then turns the phrase into ONE clip at the playhead; one Undo removes it.
// Shots: transport with the Capture MIDI button (ready) in mirage, light and hc at 1366x768, plus the placed clip.
// Run via: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-retro-midi.mjs   (after `npm run build`)
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const app = await startFresh({ port: 9437, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_WINDOW_MODE: 'desktop' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body); if (r) return r; await wait(250) } return null }
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`
const btn = `document.querySelector('[data-testid="transport-capture-midi"]')`
try {
  await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(2)')
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2000)
  await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
  await app.ev(`document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(800)
  check('Capture MIDI button is in the transport', await poll(`return !!${btn}`))
  check('select test MIDI input', (await app.ev(`return await window.api.audio.midi.selectInputs(['mm-test-midi-input'])`))?.ok)
  const sel = await app.ev(`const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')].find(x => !/^Audio/.test(x.textContent)); b?.click(); return !!b`)
  check('MIDI track selected', sel)
  const idle = await poll(`const b = ${btn}; return b && b.disabled && /Nothing to capture/.test(b.title) ? b.title : null`)
  check('disabled with a reason before any notes', idle, idle ?? await app.ev(`const b = ${btn}; return b && { disabled: b.disabled, title: b.title }`))
  await app.shot(path.join(shotsDir, 'r12b-retro-midi-idle-mirage-1366x768.png'))
  const clips = () => app.ev(`return document.querySelectorAll('[data-testid="midi-clip-select"] option').length`)
  const before = await clips()
  // Play a short phrase while the transport is stopped (nothing records).
  await app.ev(`return await window.api.audio.midi.debugInput([[0x90,60,100]])`)
  await app.ev(`return await window.api.audio.debugAdvance(9600)`)
  await wait(150)
  await app.ev(`return await window.api.audio.midi.debugInput([[0x80,60,0],[0x90,64,90]])`)
  await app.ev(`return await window.api.audio.debugAdvance(9600)`)
  await wait(150)
  await app.ev(`return await window.api.audio.midi.debugInput([[0x80,64,0]])`)
  await app.ev(`return await window.api.audio.debugAdvance(4800)`)
  const ready = await poll(`await window.api.audio.debugAdvance(480); const b = ${btn}; return b && !b.disabled`)
  check('enabled after notes were played (history kept while stopped)', ready, ready ? undefined : await app.ev(`const b = ${btn}; return { title: b?.title, state: await window.api.audio.midiRetro({ action: 'state', trackIds: [] }) }`))
  check('nothing was recorded as a take', (await app.ev(`return (await window.api.audio.midiCapture({ action: 'state' }))?.state?.capture?.phase`)) === 'idle')
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `r12b-retro-midi-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))
  await app.ev(`${btn}.click(); return true`)
  const placed = await poll(`return document.querySelectorAll('[data-testid="midi-clip-select"] option').length > ${before}`)
  check('Capture MIDI placed one new clip', placed && (await clips()) === before + 1, { before, after: await clips(), err: await app.ev(`return document.querySelector('[data-testid="transport-error"]')?.textContent ?? null`) })
  await wait(500)
  await app.shot(path.join(shotsDir, 'r12b-retro-midi-placed-mirage-1366x768.png'))
  await app.ev(`document.querySelector('[data-testid="transport"]').focus(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })); return true`)
  await wait(600)
  check('one Undo removes the captured clip', (await clips()) === before, { now: await clips() })
  const again = await poll(`const b = ${btn}; return b && !b.disabled`)
  check('history kept after capture (can capture again)', again)
} catch (error) { check('check completed', false, String(error)); await app.shot(path.join(shotsDir, 'r12b-retro-midi-failure.png')).catch(() => {}) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
