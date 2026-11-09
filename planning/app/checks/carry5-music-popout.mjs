// DAW-CARRY-5: the Music mixer in its own window. Opens it from the Window menu, edits there (one intent, one music step),
// undoes from the pop-out's own Undo and from the editor, checks editor-only controls are absent, then docks it back.
// FIX-UX-DAW-CARRY-5-review: header (one title, Unsaved mark, Dock back flush right), Undo/Redo in the pop-out, strips + Master
// use the width, solid active M, slim docked placeholder that gives the width back. Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isMixer = (t) => /[?&]view=musicMixer/.test(t.url)
const music = async () => (await app.ev(`return (await window.api.getSession()).project.music`))
const dockW = () => app.ev(`const d = document.querySelector('[data-testid="music-dock"]'); return d ? Math.round(d.getBoundingClientRect().width) : null`)
// The column left of the dock (arrangement + lower panel): its on-screen width.
const arrW = () => app.ev(`const d = document.querySelector('[data-testid="music-dock"]'); const a = d?.parentElement?.firstElementChild; return a && a !== d ? Math.round(a.getBoundingClientRect().width) : null`)
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2200)
  check('docked mixer shows before pop-out', await app.ev(`return document.querySelectorAll('[data-testid="mixer-mute"]').length > 0`))
  const dock0 = await dockW(), arr0 = await arrW()
  const menu = await app.ev(`const w = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Window'); w.click(); await new Promise((r) => setTimeout(r, 250)); const item = [...document.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].find((i) => i.textContent.includes('Music mixer in its own window')); if (!item) return 'missing'; item.click(); return 'clicked'`)
  check('Window menu offers "Music mixer in its own window"', menu === 'clicked', menu)
  await wait(2500)
  const wins = (await app.targets()).map((t) => t.url.replace(/^.*\?/, '?'))
  check('a musicMixer pop-out window opened', (await app.targets()).some(isMixer), wins)
  check('docked place shows "in a separate window" with Dock back', await app.ev(`const d = document.querySelector('.panel-detached'); return !!d && /music mixer/i.test(d.textContent) && [...d.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Dock back') && document.querySelectorAll('[data-testid="mixer-mute"]').length === 0`))
  const dock1 = await dockW(), arr1 = await arrW()
  check('F10: detached dock is a slim placeholder and the arrangement gets the width', dock1 !== null && dock1 <= 200 && arr1 > arr0 + 150, { dock0, dock1, arr0, arr1 })
  const pop = await app.evOn(isMixer, `await new Promise((r) => setTimeout(r, 300)); return { strips: document.querySelectorAll('[data-testid="mixer-mute"]').length, master: !!document.querySelector('[data-testid="mixer-master"]'), tools: !!document.querySelector('[data-testid="mixer-tools"]'), arm: document.querySelectorAll('[data-testid="mixer-arm"]').length, hint: !!document.querySelector('[data-testid="mixer-popout-hint"] .info-tip'), title: document.title, head: document.querySelector('.view-head')?.textContent ?? '' }`)
  check('pop-out shows the real mixer strips and master', pop.strips > 0 && pop.master, pop)
  check('recorder/metronome/tuner and record arm are absent in the pop-out (editor-only audio IPC)', !pop.tools && pop.arm === 0, pop)
  check('U4: the pop-out has a short hint where those controls are', pop.hint, pop)
  check('pop-out title and header carry no path', !/[\\/]|\.montage/i.test(pop.title + pop.head), pop)
  const head = await app.evOn(isMixer, `const h = document.querySelector('.view-head'); const cs = getComputedStyle(h); const inner = h.getBoundingClientRect().right - parseFloat(cs.paddingRight); const dock = document.querySelector('[data-testid="view-dock-back"]').getBoundingClientRect(); return { title: document.querySelector('[data-testid="view-title"]').textContent, titles: document.querySelectorAll('.view-head h2').length, gap: Math.round(inner - dock.right), undo: !!document.querySelector('[data-testid="view-undo"]'), redo: !!document.querySelector('[data-testid="view-redo"]') }`)
  check('F1/U1: one title "Music mixer — <project>"', head.titles === 1 && /^Music mixer — Untitled/.test(head.title), head)
  check('F1: Dock back is the last item, flush with the header content edge', head.gap >= 0 && head.gap <= 2, head)
  check('U3: the pop-out shows Undo and Redo', head.undo && head.redo, head)
  const before = await music()
  const firstId = before.tracks[0].id
  await app.evOn(isMixer, `document.querySelector('[data-testid="mixer-mute"]').click(); return true`)
  await wait(1200)
  const after = await music()
  check('mute in the pop-out reaches the editor project (intent, music only)', after.tracks.find((t) => t.id === firstId).mute === !before.tracks[0].mute, { before: before.tracks[0].mute, after: after.tracks.find((t) => t.id === firstId).mute })
  const popSees = await app.evOn(isMixer, `return document.querySelector('[data-testid="mixer-mute"]').getAttribute('aria-pressed')`)
  check('the pop-out follows the editor result', popSees === String(!before.tracks[0].mute), popSees)
  const unsaved = await app.evOn(isMixer, `return document.querySelector('[data-testid="view-unsaved"]')?.textContent ?? ''`)
  check('U1: the title carries the Unsaved mark after an edit', /Unsaved/.test(unsaved), unsaved)
  const popM = await app.evOn(isMixer, `const b = document.querySelector('[data-testid="mixer-mute"]'); return getComputedStyle(b).backgroundColor`)
  const edM = await app.ev(`const b = document.querySelector('[data-testid="arr-mute"][aria-pressed="true"]'); return b ? getComputedStyle(b).backgroundColor : null`)
  check('F5: an active M in the pop-out has the same solid fill as the track header M', popM && popM === edM, { popM, edM })
  const lay = await app.evOn(isMixer, `const m = document.querySelector('[data-testid="mixer-master"]').getBoundingClientRect(); const s = [...document.querySelectorAll('[data-testid="mixer-strip"]')].map((x) => x.getBoundingClientRect()); const f = document.querySelector('[data-testid="mixer-strip"] .mu-fader-row').getBoundingClientRect(); return { vw: innerWidth, masterRight: Math.round(m.right), lastStripRight: Math.round(Math.max(...s.map((r) => r.right))), stripW: Math.round(s[0].width), fader: Math.round(f.height), strip: Math.round(s[0].height) }`)
  check('F2: Master is pinned at the right edge and the strips widen', lay.masterRight >= lay.vw - 24 && lay.stripW > 92, lay)
  await app.shot(path.join(shotsDir, 'carry5-editor-mixer-detached-1366.png'))
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5-music-mixer-popout.png'))
  // U3: the pop-out's own Undo / Redo run on the editor's one history.
  const undoBtn = await app.evOn(isMixer, `const b = document.querySelector('[data-testid="view-undo"]'); return { disabled: b.disabled, title: b.title }`)
  check('U3: pop-out Undo is enabled and names the step', !undoBtn.disabled && /^Undo /.test(undoBtn.title), undoBtn)
  // The editor's live state (its first track header M), polled: getSession() follows the autosave and can lag behind.
  const editorMute = (want) => app.ev(`for (let i = 0; i < 30; i++) { const v = document.querySelector('[data-testid="arr-mute"]')?.getAttribute('aria-pressed') === 'true'; if (v === ${want}) return v; await new Promise((r) => setTimeout(r, 100)) } return document.querySelector('[data-testid="arr-mute"]')?.getAttribute('aria-pressed') === 'true'`)
  const popClick = (id) => app.evOn(isMixer, `for (let i = 0; i < 20 && document.querySelector('[data-testid="${id}"]').disabled; i++) await new Promise((r) => setTimeout(r, 100)); document.querySelector('[data-testid="${id}"]').click(); return true`)
  const muted = !before.tracks[0].mute
  await popClick('view-undo')
  const u1 = await editorMute(!muted)
  check('U3: pop-out Undo reverts the pop-out edit in the editor', u1 === !muted, u1)
  await popClick('view-redo')
  const r1 = await editorMute(muted)
  check('U3: pop-out Redo applies it again', r1 === muted, r1)
  // One undo history: the editor's Undo takes the pop-out's step back.
  await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); return true`)
  const u2 = await editorMute(!muted)
  check('editor Undo reverts the pop-out edit (one history)', u2 === !muted, u2)
  // Dock back from the editor placeholder.
  await app.ev(`[...document.querySelectorAll('.panel-detached button')].find((b) => b.textContent.trim() === 'Dock back').click(); return true`)
  await wait(1500)
  check('Dock back closes the window and the docked mixer returns', !(await app.targets()).some(isMixer) && (await app.ev(`return document.querySelectorAll('[data-testid="mixer-mute"]').length > 0`)))
  const dock2 = await dockW(), arr2 = await arrW()
  check('F10: Dock back restores the dock width', dock2 === dock0 && arr2 === arr0, { dock0, dock2, arr0, arr2 })
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5-music-popout-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
