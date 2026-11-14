// check: oneoff owner=daw-keyboard-pads-chords-record retire-after=never
// DAW-keyboard-pads-chords-sound cp3: a pad hit and a chord button pressed on the on-screen keyboard are recorded
// as notes on an armed MIDI track (same screenNote path as the keys). Expect >= 1 (pad) + 3 (triad) = 4 notes.
// Run via planning/hw.ps1 check planning/app/checks/daw-keyboard-pads-chords-record.mjs (needs `npm run build`).
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body); if (r) return r; await wait(200) } return null }
const press = (id) => app.ev(`const b = document.querySelector('[data-testid="${id}"]'); if (!b) return false; const r = b.getBoundingClientRect(); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 4, clientY: r.bottom - 2 })); return true`)
const release = (id) => app.ev(`document.querySelector('[data-testid="${id}"]')?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); return true`)
try {
  await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(2)')
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2000)
  await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
  await app.ev(`document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(800)
  const sel = await app.ev(`const b = [...document.querySelectorAll('[data-testid="arr-track-select"]')].find(x => !/^Audio/.test(x.textContent)); b?.click(); return !!b`)
  check('MIDI track selected', sel)
  check('select on-screen keyboard input', (await app.ev(`return await window.api.audio.midi.selectInputs(['mm-screen-keyboard'])`))?.ok)
  await app.ev(`document.querySelector('[data-testid="lower-tab-keys"]')?.click(); return true`)
  await wait(600)
  const clips = () => app.ev(`return document.querySelectorAll('[data-testid="midi-clip-select"] option').length`)
  const before = await clips()
  check('Record MIDI enabled', await poll(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return b && !b.disabled`))
  await app.ev(`document.querySelector('[data-testid="transport-record-midi"]').click(); return true`)
  check('recording started', await poll(`await window.api.audio.debugAdvance(480); return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'true'`))
  // Pad hit
  await app.ev(`document.querySelector('[data-testid="osk-mode-pads"]').click(); return true`)
  await wait(300)
  check('pad pressed', await press('osk-pad-0'))
  await app.ev(`return await window.api.audio.debugAdvance(24000)`)
  await wait(300)
  await release('osk-pad-0')
  await app.ev(`return await window.api.audio.debugAdvance(4800)`)
  await wait(300)
  // Chord button (triad, strum off by default)
  await app.ev(`document.querySelector('[data-testid="osk-mode-chords"]').click(); return true`)
  await wait(300)
  check('chord pressed', await press('osk-chord-1'))
  await app.ev(`return await window.api.audio.debugAdvance(24000)`)
  await wait(300)
  await release('osk-chord-1')
  await app.ev(`return await window.api.audio.debugAdvance(4800)`)
  await wait(300)
  await app.ev(`document.querySelector('[data-testid="transport-stop"]').click(); return true`)
  check('stop ends the take', await poll(`return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'false'`))
  await wait(800)
  check('take recorded as one new clip', (await clips()) === before + 1, { before, after: await clips() })
  await app.ev(`const s = document.querySelector('[data-testid="midi-clip-select"]'); if (s) { s.value = s.options[s.options.length - 1].value; s.dispatchEvent(new Event('change', { bubbles: true })) } return true`)
  await wait(500)
  const total = await app.ev(`const m = /(\\d+) notes? total/.exec(document.querySelector('[data-testid="midi-selection-count"]')?.textContent ?? ''); return m ? Number(m[1]) : -1`)
  check('take holds pad note + chord notes (>= 4)', total >= 4, { total })
  await app.shot(path.join(shotsDir, 'daw-keyboard-pads-chords-record.png'))
} catch (error) { check('check completed', false, String(error)) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
