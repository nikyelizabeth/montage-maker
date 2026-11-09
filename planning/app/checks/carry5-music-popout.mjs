// DAW-CARRY-5: the Music mixer in its own window. Opens it from the Window menu, edits there (one intent, one music step),
// undoes from the editor, checks editor-only controls are absent, then docks it back. Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isMixer = (t) => /[?&]view=musicMixer/.test(t.url)
const music = async () => (await app.ev(`return (await window.api.getSession()).project.music`))
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2200)
  check('docked mixer shows before pop-out', await app.ev(`return document.querySelectorAll('[data-testid="mixer-mute"]').length > 0`))
  const menu = await app.ev(`const w = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Window'); w.click(); await new Promise((r) => setTimeout(r, 250)); const item = [...document.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].find((i) => i.textContent.includes('Music mixer in its own window')); if (!item) return 'missing'; item.click(); return 'clicked'`)
  check('Window menu offers "Music mixer in its own window"', menu === 'clicked', menu)
  await wait(2500)
  const wins = (await app.targets()).map((t) => t.url.replace(/^.*\?/, '?'))
  check('a musicMixer pop-out window opened', (await app.targets()).some(isMixer), wins)
  check('docked place shows "in a separate window" with Dock back', await app.ev(`const d = document.querySelector('.panel-detached'); return !!d && /music mixer/i.test(d.textContent) && [...d.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Dock back') && document.querySelectorAll('[data-testid="mixer-mute"]').length === 0`))
  const pop = await app.evOn(isMixer, `await new Promise((r) => setTimeout(r, 300)); return { strips: document.querySelectorAll('[data-testid="mixer-mute"]').length, master: !!document.querySelector('[data-testid="mixer-master"]'), tools: !!document.querySelector('[data-testid="mixer-tools"]'), arm: document.querySelectorAll('[data-testid="mixer-arm"]').length, title: document.title, head: document.querySelector('.view-head')?.textContent ?? '' }`)
  check('pop-out shows the real mixer strips and master', pop.strips > 0 && pop.master, pop)
  check('recorder/metronome/tuner and record arm are absent in the pop-out (editor-only audio IPC)', !pop.tools && pop.arm === 0, pop)
  check('pop-out title and header carry no path', !/[\\/]|\.montage/i.test(pop.title + pop.head), pop)
  const before = await music()
  const firstId = before.tracks[0].id
  await app.evOn(isMixer, `document.querySelector('[data-testid="mixer-mute"]').click(); return true`)
  await wait(1200)
  const after = await music()
  check('mute in the pop-out reaches the editor project (intent, music only)', after.tracks.find((t) => t.id === firstId).mute === !before.tracks[0].mute, { before: before.tracks[0].mute, after: after.tracks.find((t) => t.id === firstId).mute })
  const popSees = await app.evOn(isMixer, `return document.querySelector('[data-testid="mixer-mute"]').getAttribute('aria-pressed')`)
  check('the pop-out follows the editor result', popSees === String(!before.tracks[0].mute), popSees)
  await app.shot(path.join(shotsDir, 'carry5-editor-mixer-detached-1366.png'))
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5-music-mixer-popout.png'))
  // One undo history: the editor's Undo takes the pop-out's step back.
  await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); return true`)
  await wait(1000)
  const undone = await music()
  check('editor Undo reverts the pop-out edit (one history)', undone.tracks.find((t) => t.id === firstId).mute === before.tracks[0].mute, undone.tracks.find((t) => t.id === firstId).mute)
  // Dock back from the editor placeholder.
  await app.ev(`[...document.querySelectorAll('.panel-detached button')].find((b) => b.textContent.trim() === 'Dock back').click(); return true`)
  await wait(1500)
  check('Dock back closes the window and the docked mixer returns', !(await app.targets()).some(isMixer) && (await app.ev(`return document.querySelectorAll('[data-testid="mixer-mute"]').length > 0`)))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5-music-popout-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
