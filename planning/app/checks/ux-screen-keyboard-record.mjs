// check: oneoff owner=ux-screen-keyboard-record retire-after=never
// UX-onscreen-midi-keyboard-engine cp2b: a note sent through audio:midi:screenNote is recorded on an armed MIDI track.
// Also: the debugInput test hook is not used; blur of the on-screen keyboard leaves no lit/stuck key.
// Run via planning/hw.ps1 check planning/app/checks/ux-screen-keyboard-record.mjs (needs `npm run build` for the renderer).
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const app = await startFresh({ port: 9397, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body); if (r) return r; await wait(200) } return null }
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
  const inputs = await app.ev(`return await window.api.audio.midi.inputState()`)
  console.log('inputs', JSON.stringify(inputs).slice(0, 400))
  check('select on-screen keyboard input', (await app.ev(`return await window.api.audio.midi.selectInputs(['mm-screen-keyboard'])`))?.ok)
  const clips = () => app.ev(`return document.querySelectorAll('[data-testid="midi-clip-select"] option').length`)
  const before = await clips()
  check('Record MIDI enabled', await poll(`const b = document.querySelector('[data-testid="transport-record-midi"]'); return b && !b.disabled`))
  await app.ev(`document.querySelector('[data-testid="transport-record-midi"]').click(); return true`)
  check('recording started', await poll(`await window.api.audio.debugAdvance(480); return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'true'`))
  const on = await app.ev(`return await window.api.audio.midi.screenNote([{ kind: 'on', note: 64, velocity: 100 }])`)
  console.log('screenNote on ->', JSON.stringify(on))
  await app.ev(`return await window.api.audio.debugAdvance(24000)`)
  await wait(400)
  const off = await app.ev(`return await window.api.audio.midi.screenNote([{ kind: 'off', note: 64, velocity: 0 }])`)
  console.log('screenNote off ->', JSON.stringify(off))
  await app.ev(`return await window.api.audio.debugAdvance(4800)`)
  await wait(400)
  await app.ev(`document.querySelector('[data-testid="transport-stop"]').click(); return true`)
  check('stop ends the take', await poll(`return document.querySelector('[data-testid="transport-record-midi"]')?.getAttribute('aria-pressed') === 'false'`))
  await wait(800)
  check('on-screen note recorded as one new clip', (await clips()) === before + 1, { before, after: await clips() })
  // Stuck-note check: press a key by pointer, then blur the window; nothing may stay lit.
  await app.ev(`document.querySelector('[data-testid="lower-tab-keys"]')?.click(); return true`)
  await wait(600)
  const lit = await app.ev(`
    const k = document.querySelector('.osk-key'); if (!k) return -1
    const r = k.getBoundingClientRect()
    k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + 2, clientY: r.bottom - 2 }))
    await new Promise((x) => setTimeout(x, 200))
    const n = document.querySelectorAll('.osk-key.lit').length
    window.dispatchEvent(new Event('blur'))
    await new Promise((x) => setTimeout(x, 300))
    return { held: n, afterBlur: document.querySelectorAll('.osk-key.lit').length }`)
  check('blur releases held keys', lit && lit.held >= 1 && lit.afterBlur === 0, lit)
  await app.shot(path.join(shotsDir, 'ux-screen-keyboard-record.png'))
} catch (error) { check('check completed', false, String(error)) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
