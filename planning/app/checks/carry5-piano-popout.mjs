// DAW-CARRY-5: the Piano roll in its own window. Opens it from the Window menu, adds a note there (one intent, one music step),
// checks main/editor refuse a non-music intent from that window but accept a music one, undoes from the editor, docks back.
// Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9392, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isPiano = (t) => /[?&]view=pianoRoll/.test(t.url)
const project = async () => (await app.ev(`return (await window.api.getSession()).project`))
const notes = (p) => (p.music.midi?.clips ?? []).reduce((n, c) => n + c.notes.length, 0)
// Sends one raw intent from the pop-out at the editor's current revision and returns the editor's answer.
const rawIntent = (patches) => app.evOn(isPiano, `
  const api = window.api.replica
  const rev = await new Promise((resolve) => { const off = api.onMessage((m) => { if (m.kind === 'snapshot') { off(); resolve(m.rev) } }); api.request() })
  return await new Promise((resolve) => { const off = api.onResult((r) => { off(); resolve(r) }); api.sendIntent({ kind: 'edit', id: 900001, baseRev: rev, label: 'Harness', patches: ${JSON.stringify(patches)} }) })`)
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2200)
  await app.ev(`document.querySelector('[data-testid="lower-tab-piano"]')?.click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="midi-new-clip"]').click(); return true`)
  await wait(1200)
  const p0 = await project()
  check('a MIDI clip exists (docked piano roll)', (p0.music.midi?.clips ?? []).length === 1, (p0.music.midi?.clips ?? []).length)
  const menu = await app.ev(`const w = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Window'); w.click(); await new Promise((r) => setTimeout(r, 250)); const item = [...document.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].find((i) => i.textContent.includes('Piano roll in its own window')); if (!item) return 'missing'; item.click(); return 'clicked'`)
  check('Window menu offers "Piano roll in its own window"', menu === 'clicked', menu)
  await wait(2500)
  check('a pianoRoll pop-out window opened', (await app.targets()).some(isPiano))
  check('docked piano tab shows "in a separate window" with Dock back', await app.ev(`const d = document.querySelector('#lower-body-piano .panel-detached'); return !!d && /piano roll/i.test(d.textContent) && !document.querySelector('[data-testid="piano-roll"]')`))
  const pop = await app.evOn(isPiano, `await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="piano-more"]')?.setAttribute('open', ''); await new Promise((r) => setTimeout(r, 200)); return { roll: !!document.querySelector('[data-testid="piano-roll"]'), clipSelect: !!document.querySelector('[data-testid="midi-clip-select"]'), freeze: !!document.querySelector('[data-testid^="instrument-freeze"], [data-testid="instrument-bounce-btn"]'), sampler: !!document.querySelector('[data-testid^="sampler"]'), picker: !!document.querySelector('[data-testid="instrument-picker"]'), title: document.title, head: document.querySelector('.view-head')?.textContent ?? '', grid: document.querySelector('[data-testid="piano-scroll"]')?.getBoundingClientRect().height ?? 0, inner: window.innerHeight }`)
  check('pop-out shows the real piano roll with the clip', pop.roll && pop.clipSelect, pop)
  check('freeze/bounce and sampler (editor-only audio IPC) are absent in the pop-out', !pop.freeze && !pop.sampler, pop)
  check('the note grid takes the window height left by the toolbar/ruler/velocity (100vh - 300 px, min 260)', Math.abs(pop.grid - Math.max(260, pop.inner - 300)) <= 2, { grid: pop.grid, inner: pop.inner })
  check('pop-out title and header carry no path', !/[\\/]|\.montage/i.test(pop.title + pop.head), pop)
  await app.evOn(isPiano, `document.querySelector('[data-testid="piano-more"]')?.removeAttribute('open'); document.querySelector('[data-testid="midi-add-note"]').click(); return true`)
  await wait(1200)
  const p1 = await project()
  check('Add note in the pop-out reaches the editor project', notes(p1) === notes(p0) + 1, { before: notes(p0), after: notes(p1) })
  const popNotes = await app.evOn(isPiano, `return document.querySelectorAll('[data-testid="piano-note"], .piano-note').length`)
  check('the pop-out shows the note from the editor result', popNotes >= 1, popNotes)
  await app.shotOf(isPiano, path.join(shotsDir, 'carry5-piano-popout.png'))
  await app.shot(path.join(shotsDir, 'carry5-editor-piano-detached-1366.png'))
  // Role allowlist, end to end through main: a piano-roll window may not touch render settings; a music patch is accepted.
  const res0 = p1.render.resolution
  const refused = await rawIntent([{ op: 'replace', path: ['render', 'resolution'], value: '320x240' }])
  await wait(400)
  check('a non-music intent from the piano-roll window is refused and changes nothing', refused?.ok === false && (await project()).render.resolution === res0, { refused, resolution: (await project()).render.resolution })
  const bpm0 = p1.music.tempoMap[0].bpm
  const accepted = await rawIntent([{ op: 'replace', path: ['music', 'tempoMap', 0, 'bpm'], value: bpm0 + 1 }])
  await wait(1500)
  check('a music intent from the same window is accepted', accepted?.ok === true && (await project()).music.tempoMap[0].bpm === bpm0 + 1, { accepted, bpm: (await project()).music.tempoMap[0].bpm })
  // One undo history: two editor Undos take back the tempo step and the note.
  for (let i = 0; i < 2; i++) { await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); return true`); await wait(700) }
  await wait(1500)
  const p2 = await project()
  check('editor Undo reverts the pop-out steps (one history)', notes(p2) === notes(p0) && p2.music.tempoMap[0].bpm === bpm0, { notes: notes(p2), bpm: p2.music.tempoMap[0].bpm })
  await app.ev(`[...document.querySelectorAll('#lower-body-piano .panel-detached button')].find((b) => b.textContent.trim() === 'Dock back').click(); return true`)
  await wait(1500)
  check('Dock back closes the window and the docked piano roll returns', !(await app.targets()).some(isPiano) && (await app.ev(`return !!document.querySelector('[data-testid="piano-roll"]')`)))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5-piano-popout-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
