// check: oneoff owner=carry5-music-selection retire-after=never
// DAW-CARRY-5b CP3: one Music Studio selection across windows (uiSync `musicSelection`). Selecting a note in the Piano roll
// pop-out makes the editor's Inspector show that note; selecting a track in the editor clears the pop-out's note selection.
// Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9394, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isPiano = (t) => /[?&]view=pianoRoll/.test(t.url)
const project = async () => (await app.ev(`return (await window.api.getSession()).project`))
const popCount = () => app.evOn(isPiano, `return document.querySelector('[data-testid="midi-selection-count"]')?.textContent ?? ''`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(600)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2400)
  await app.ev(`document.querySelector('[data-testid="lower-tab-piano"]')?.click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="midi-new-clip"]').click(); await new Promise((r) => setTimeout(r, 900)); document.querySelector('[data-testid="midi-add-note"]').click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  let p0 = await project()
  for (let i = 0; i < 20 && !p0.music.midi?.clips?.[0]?.notes?.length; i++) { await wait(250); p0 = await project() }
  const note = p0.music.midi?.clips?.[0]?.notes?.[0]
  check('a MIDI clip with one note exists', !!note, p0.music.midi?.clips?.map((c) => c.notes.length))
  // Start from a track selection in the editor (no notes selected).
  await app.ev(`document.querySelector('[data-testid="arr-track-select"]').click(); return true`)
  await wait(400)
  const menu = await app.ev(`const w = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Window'); w.click(); await new Promise((r) => setTimeout(r, 250)); const item = [...document.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].find((i) => i.textContent.includes('Piano roll in its own window')); if (!item) return 'missing'; item.click(); return 'clicked'`)
  check('Piano roll pop-out opened from the Window menu', menu === 'clicked', menu)
  await wait(2800)
  check('pop-out window exists', (await app.targets()).some(isPiano))
  await app.evOn(isPiano, `for (let i = 0; i < 30 && !document.querySelector('[data-testid="piano-note"]'); i++) await new Promise((r) => setTimeout(r, 150)); return true`)
  const c0 = await popCount()
  check('pop-out starts with the editor selection (no notes selected)', /^0 notes selected/.test(c0), c0)
  // Select the note in the pop-out (keyboard-style click selects it).
  await app.evOn(isPiano, `document.querySelector('[data-testid="piano-note"]').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  const c1 = await popCount()
  check('the note is selected in the pop-out', /^1 note selected/.test(c1), c1)
  await wait(700)
  // Editor: the Inspector (Clip tab of the lower panel) shows that note.
  await app.ev(`document.querySelector('[data-testid="lower-tab-clip"]').click(); await new Promise((r) => setTimeout(r, 400)); const t = [...document.querySelectorAll('[data-testid="music-inspector"] [role="tab"], [data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'MIDI notes' && !b.closest('.chip')); t?.click(); return !!t`)
  await wait(600)
  const insp = await app.ev(`const i = document.querySelector('[data-testid="music-inspector"]'); return { kind: i?.dataset.kind ?? null, notes: !!document.querySelector('[data-testid="inspector-midi-notes"]'), text: (document.querySelector('[data-testid="inspector-midi-notes"]')?.innerText ?? '').slice(0, 80), pitch: document.querySelector('[data-testid="midi-note-pitch"] input, input[data-testid="midi-note-pitch"]')?.value ?? null }`)
  check('editor Inspector shows the note selected in the pop-out', insp.kind === 'midiNotes' && insp.notes && /^1 selected/.test(insp.text) && Number(insp.pitch) === note.pitch, { insp, pitch: note.pitch })
  await app.shot(path.join(shotsDir, 'carry5-selection-editor-inspector-1366.png'))
  await app.shotOf(isPiano, path.join(shotsDir, 'carry5-selection-piano-popout.png'))
  // And back: selecting a track in the editor clears the pop-out's note selection.
  await app.ev(`document.querySelector('[data-testid="arr-track-select"]').click(); return true`)
  await wait(900)
  const c2 = await popCount()
  check('a track selected in the editor clears the note selection in the pop-out', /^0 notes selected/.test(c2), c2)
  const kind2 = await app.ev(`return document.querySelector('[data-testid="music-inspector"]')?.dataset.kind ?? null`)
  check('editor Inspector follows its own selection (track)', kind2 === 'audioTrack', kind2)
  // A malformed selection from the view is refused by the editor's parser (nothing changes).
  await app.evOn(isPiano, `window.api.ui.send({ kind: 'set', key: 'musicSelection', value: { clips: [42], track: null } }); return true`)
  await wait(500)
  const kind3 = await app.ev(`return document.querySelector('[data-testid="music-inspector"]')?.dataset.kind ?? null`)
  check('a malformed musicSelection intent changes nothing in the editor', kind3 === 'audioTrack', kind3)
  await app.evOn(isPiano, `window.close(); return true`).catch(() => {})
  await wait(1200)
  check('closing the pop-out docks the piano roll back', !(await app.targets()).some(isPiano))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5-music-selection-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
