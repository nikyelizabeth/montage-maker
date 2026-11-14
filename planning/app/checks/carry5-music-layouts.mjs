// check: oneoff owner=carry5-music-layouts retire-after=never
// DAW-CARRY-5b CP4: music pop-outs in saved layouts and at the next start. Save a layout with the Music mixer and Piano roll
// detached, dock all, apply it -> both reopen at their bounds; the Music built-ins apply (the two-monitor one opens the mixer,
// placed automatically on one display); Remember pop-outs brings both back after a clean restart. Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9395, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isMixer = (t) => /[?&]view=musicMixer/.test(t.url)
const isPiano = (t) => /[?&]view=pianoRoll/.test(t.url)
const views = async () => { const t = await app.targets(); return { mixer: t.some(isMixer), piano: t.some(isPiano) } }
const boundsOf = (pred) => app.evOn(pred, `return { x: screenX, y: screenY, w: outerWidth, h: outerHeight }`)
const until = async (fn, ms = 6000) => { const end = Date.now() + ms; let v; while (Date.now() < end) { v = await fn(); if (v) return v; await wait(250) } return v }
const near = (a, b) => !!a && !!b && Math.abs(a.x - b.x) <= 16 && Math.abs(a.y - b.y) <= 16 && Math.abs(a.w - b.w) <= 16 && Math.abs(a.h - b.h) <= 16
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(600)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2400)
  await app.ev(`await window.api.workspace.popOut('musicMixer'); await window.api.workspace.popOut('pianoRoll'); return true`)
  check('Music mixer and Piano roll pop-outs open', await until(async () => { const v = await views(); return v.mixer && v.piano }), await views())
  await wait(800)
  const b0 = { mixer: await boundsOf(isMixer), piano: await boundsOf(isPiano) }
  const saved = await app.ev(`return await window.api.workspace.presetSave({ name: 'Two music windows', mode: 'advanced', layout: {}, mixer: false, assistant: false })`)
  const preset = saved?.ok ? saved.presets.find((p) => p.name === 'Two music windows') : null
  check('a layout with both music windows is saved', !!preset && preset.windows.map((w) => w.key).sort().join() === 'musicMixer,pianoRoll', { ok: saved?.ok, windows: preset?.windows?.map((w) => w.key) })
  await app.ev(`await window.api.workspace.dockAll(); return true`)
  check('Dock all closes both', await until(async () => { const v = await views(); return !v.mixer && !v.piano }), await views())
  const applied = await app.ev(`return await window.api.workspace.presetApply(${JSON.stringify(preset?.id ?? '')}, false)`)
  check('applying the saved layout succeeds', applied?.ok === true, applied)
  check('both music windows reopen', await until(async () => { const v = await views(); return v.mixer && v.piano }), await views())
  await wait(800)
  const b1 = { mixer: await boundsOf(isMixer), piano: await boundsOf(isPiano) }
  check('they reopen at their saved bounds (within 16 px)', near(b0.mixer, b1.mixer) && near(b0.piano, b1.piano), { b0, b1 })
  // Built-ins: "Music Studio" (all docked) and "Music Studio, two monitors" (mixer on the other display).
  const docked = await app.ev(`return await window.api.workspace.presetApply('builtin-music-studio', false)`)
  check('the Music Studio built-in applies and docks the music windows', docked?.ok === true && (await until(async () => { const v = await views(); return !v.mixer && !v.piano })), docked)
  const dual = await app.ev(`return await window.api.workspace.presetApply('builtin-music-dual', false)`)
  check('the two-monitor Music built-in applies and opens the mixer', dual?.ok === true && (await until(async () => (await views()).mixer)), dual)
  check('on one display it says the mixer was placed automatically', dual?.ok === true && dual.notes.length === 1, dual?.notes)
  await app.shot(path.join(shotsDir, 'carry5-layouts-editor-1366.png'))
  // Remember pop-outs (on by default): a clean restart brings both back with the project.
  // The project needs content to count as open at the next start (an empty new project never reopens windows): one MIDI clip.
  await app.ev(`await window.api.workspace.popOut('pianoRoll'); return true`)
  await until(async () => (await views()).piano)
  await wait(1200)
  await app.evOn(isPiano, `document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(1200)
  check('mixer and piano roll open before the restart', await until(async () => { const v = await views(); return v.mixer && v.piano }), await views())
  await wait(2500) // session autosave
  // Quit the way a user does: close the main window (it saves the open pop-outs before closing them). A process-wide graceful
  // taskkill would close the pop-outs first (each docks itself), which is not what the user's Close does.
  await app.ev(`setTimeout(() => window.close(), 50); return true`).catch(() => {})
  await wait(5000)
  await app.restart()
  await wait(3000)
  check('after a clean restart the music project is back', await until(() => app.ev(`return !!document.querySelector('[data-testid="music-workspace"]')`), 8000))
  check('Remember pop-outs reopens both music windows', await until(async () => { const v = await views(); return v.mixer && v.piano }, 8000), await views())
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5-music-layouts-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
