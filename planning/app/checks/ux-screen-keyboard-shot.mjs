// check: oneoff owner=ux-screen-keyboard-shot retire-after=never
// UX-onscreen-midi-keyboard-engine cp5: screenshots of the Keys tab and the transport pop-up keyboard.
// Run via planning/hw.ps1 check planning/app/checks/ux-screen-keyboard-shot.mjs (needs `npm run build`).
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x1100' } })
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
  await app.ev(`document.querySelector('[data-testid="lower-tab-keys"]')?.click(); return true`)
  await wait(700)
  check('Keys tab shows keys', await app.ev(`return document.querySelectorAll('.osk-key').length > 12`))
  const held = await app.ev(`
    for (const key of ['a', 'd']) window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    await new Promise((x) => setTimeout(x, 300))
    return document.querySelectorAll('.osk-key.lit').length`)
  check('two keys held', held >= 2, held)
  await app.shot(path.join(shotsDir, 'ux-screen-keyboard-keys-tab.png'))
  await app.ev(`window.dispatchEvent(new Event('blur')); return true`)
  await wait(300)
  // music.png: ARRANGE view, mixer dock visible, MIDI Editor tab open (piano key column visible)
  await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); return true`)
  await wait(800)
  await app.ev(`document.querySelector('[data-testid="lower-tab-piano"]')?.click(); return true`)
  await wait(800)
  check('arrange view with mixer rows and piano roll', await app.ev(`return !!document.querySelector('.mixer.docked .mx-rows') && !!document.querySelector('[data-testid="lower-body-piano"], #lower-body-piano')`))
  await app.shot(path.join(shotsDir, 'ux-screen-music-arrange-editor.png'))
  await app.ev(`document.querySelector('[data-testid="lower-tab-keys"]')?.blur(); return true`)
  const toggled = await app.ev(`const b = document.querySelector('[data-testid="transport-keyboard"]'); b?.click(); return !!b`)
  check('transport keyboard button exists', toggled)
  await wait(700)
  await app.shot(path.join(shotsDir, 'ux-screen-keyboard-popup.png'))
} catch (error) { check('check completed', false, String(error)) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
