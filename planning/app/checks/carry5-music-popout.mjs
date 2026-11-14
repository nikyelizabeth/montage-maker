// check: oneoff owner=carry5-music-popout retire-after=never
// DAW-CARRY-5: the Music mixer in its own window. Opens it from the Window menu, edits there (one intent, one music step),
// undoes from the pop-out's own Undo and from the editor, checks editor-only controls are absent, then docks it back.
// FIX-UX-DAW-CARRY-5-review: header (one title, Unsaved mark, Dock back flush right), Undo/Redo in the pop-out, strips + Master
// use the width, solid active M, slim docked placeholder that gives the width back. Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'
import { writeFileSync } from 'node:fs'
// FIX-UX-DAW-CARRY-5-review2: Master directly after the last strip (MixerV2/MainV3), 16+ strips scroll with Master visible, keyboard walk.
const ROW_FACTS = `const mx = document.querySelector('.view-body > .mixer'); const row = document.querySelector('[data-testid="mixer-strips"]'); const m = document.querySelector('[data-testid="mixer-master"]').getBoundingClientRect(); const ss = [...row.querySelectorAll(':scope > .mx-strip')].map((x) => x.getBoundingClientRect()); const rr = row.getBoundingClientRect(); const last = Math.min(Math.max(...ss.map((r) => r.right)), rr.right); const mr = mx.getBoundingClientRect(); return { iw: innerWidth, strips: ss.length, stripW: Math.round(ss[0].width), gap: Math.round(m.left - last), masterLeft: Math.round(m.left), masterRight: Math.round(m.right), freeRight: Math.round(mr.left + mx.clientWidth - m.right), masterVisible: m.left >= mr.left - 0.5 && m.right <= mr.left + mx.clientWidth + 0.5, rowScrolls: row.scrollWidth > row.clientWidth + 1, mixerScrollsX: mx.scrollWidth > mx.clientWidth + 1 }`
const ACTIVE = `const a = document.activeElement; if (!a || a === document.body) return { id: '', label: 'body' }; const c = getComputedStyle(a); return { id: a.dataset.testid ?? '', label: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 24), head: !!a.closest('.view-head'), strip: a.closest('[data-testid="mixer-strips"] > .mx-strip')?.getAttribute('aria-label') ?? null, outline: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 1 }`
const tab = async (send) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await wait(80) }
const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isMixer = (t) => /[?&]view=musicMixer/.test(t.url)
// One DevTools session on a pop-out for real key presses (Input.dispatchKeyEvent) plus evaluation in the same page.
const cdpOn = async (pick, fn) => {
  const t = (await app.targets()).find(pick)
  if (!t) throw new Error('no such window')
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  const ev = async (body) => { const r = await send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text); return r.result?.result?.value }
  try { return await fn({ send, ev }) } finally { ws.close() }
}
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
  check('F2: the strips widen (wide strips up to their cap)', lay.stripW > 92, lay)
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
  // FIX-UX-DAW-CARRY-5-review2 F2 (MixerV2/MainV3): Master sits directly after the last channel strip; free width stays right of it.
  for (const [w, h] of [[900, 600], [1280, 800]]) {
    const size = await app.evOn(isMixer, `window.resizeTo(${w}, ${h}); await new Promise((r) => setTimeout(r, 900)); return { iw: innerWidth, ih: innerHeight }`)
    const r = await app.evOn(isMixer, ROW_FACTS)
    check(`F2 ${w}x${h}: Master directly after the last strip (gap <= 12 px), no horizontal scroll`, r.gap >= 0 && r.gap <= 12 && r.masterVisible && !r.rowScrolls && !r.mixerScrollsX, { size, ...r })
  }
  // U9c: keyboard walk from the header to the first strip, and the focus ring next to an active (muted) M.
  await app.evOn(isMixer, `window.resizeTo(900, 600); await new Promise((r) => setTimeout(r, 900)); return true`)
  // Mute strip 1 by pointer first: Undo becomes enabled (part of the walk) and the muted M is the "active" look for the focus shot.
  await app.evOn(isMixer, `const b = document.querySelectorAll('[data-testid="mixer-mute"]')[0]; if (b.getAttribute('aria-pressed') !== 'true') b.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  const walk = await cdpOn(isMixer, async ({ send, ev }) => {
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
    await ev(`document.activeElement?.blur(); return true`)
    const seen = []
    for (let i = 0; i < 40; i++) {
      await tab(send)
      const a = await ev(ACTIVE)
      seen.push(a)
      if (a.strip) break
    }
    return seen
  })
  const idx = (id) => walk.findIndex((a) => a.id === id)
  const firstStrip = walk.findIndex((a) => a.strip)
  // Undo/Redo are disabled (skipped by Tab) when there is nothing to undo/redo, so the walk starts at the first enabled header button.
  check('U9c: Tab walks the header (Undo/Redo when enabled) → Dock back → mixer view controls → the first strip', walk[0]?.head && idx('view-dock-back') >= 0 && walk.slice(0, idx('view-dock-back') + 1).every((a) => a.head) && firstStrip > idx('view-dock-back') && walk.slice(idx('view-dock-back') + 1, firstStrip).every((a) => !a.head), walk.map((a) => a.id || a.label))
  check('U9c: every Tab stop shows a visible focus outline', walk.every((a) => a.outline), walk.filter((a) => !a.outline))
  check('U9c: the walk includes the enabled Undo before Dock back', idx('view-undo') === 0 && idx('view-undo') < idx('view-dock-back'), walk.map((a) => a.id || a.label))
  // Mute strip 1 by pointer (no focus ring), then Tab to strip 2's M: a focused non-muted M next to a muted unfocused M.
  await app.evOn(isMixer, `const b = document.querySelectorAll('[data-testid="mixer-mute"]')[0]; if (b.getAttribute('aria-pressed') !== 'true') b.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  const focus = await cdpOn(isMixer, async ({ send, ev }) => {
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    if (process.env.MM_TEST_WINDOW_MODE === 'foreground') await send('Page.bringToFront')
    await ev(`document.querySelectorAll('[data-testid="mixer-mute"]')[0].focus(); document.querySelectorAll('[data-testid="mixer-mute"]')[0].blur(); document.querySelector('[data-testid="view-dock-back"]').focus(); return true`)
    for (let i = 0; i < 60; i++) {
      await tab(send)
      if (await ev(`return document.activeElement === document.querySelectorAll('[data-testid="mixer-mute"]')[1]`)) break
    }
    const f = await ev(`const ms = document.querySelectorAll('[data-testid="mixer-mute"]'); const st = (b) => { const c = getComputedStyle(b); return { pressed: b.getAttribute('aria-pressed'), focused: document.activeElement === b, outline: c.outlineStyle + ' ' + c.outlineWidth, shadow: c.boxShadow, bg: c.backgroundColor } }; const r0 = ms[0].getBoundingClientRect(), r1 = ms[1].getBoundingClientRect(); return { muted: st(ms[0]), focused: st(ms[1]), clip: { x: Math.max(0, r0.left - 16), y: Math.max(0, Math.min(r0.top, r1.top) - 16), width: r1.right - r0.left + 32, height: Math.max(r0.height, r1.height) + 32, scale: 3 } }`)
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: -1, y: -1, button: 'none', buttons: 0 })
    await wait(400)
    const s = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, clip: f.clip })
    writeFileSync(path.join(shotsDir, 'carry5-fix-mixer-focus.png'), Buffer.from(s.result.data, 'base64'))
    return f
  })
  check('U9c: focused non-muted M shows the outer focus outline; muted unfocused M shows the fill + inset ring and no outline', focus.focused.focused && focus.focused.pressed === 'false' && /solid 2px/.test(focus.focused.outline) && focus.muted.pressed === 'true' && !focus.muted.focused && /none/.test(focus.muted.outline) && /inset/.test(focus.muted.shadow) && focus.muted.bg !== focus.focused.bg, focus)
  // F2 overflow: 16+ strips at 900x600 scroll in the strip row; Master stays fully visible at the right.
  for (let i = 0; i < 12; i++) { await app.evOn(isMixer, `document.querySelector('[data-testid="mixer-add-group"]').click(); return true`); await wait(350) }
  await wait(1200)
  const many = await app.evOn(isMixer, ROW_FACTS)
  check('F2 900x600 with 16+ strips: the strip row scrolls and Master is fully visible', many.strips >= 16 && many.rowScrolls && many.masterVisible && !many.mixerScrollsX, many)
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5-fix-mixer-popout-16strips.png'))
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
