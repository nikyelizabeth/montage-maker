// check: oneoff owner=CA-text-edit retire-after=never
// CA-text-edit + FIX-CA-text-edit-review: Titles & text > "Edit by transcript" at 1280x800.
//  - Quick: panel absent. Advanced: words listed, 3-word selection shot in Mirage, Light, Gray, High contrast.
//  - M2: arrowing a word is handled by the list and never reaches the window shortcut listener.
//  - M1: Tab from "Cut selection" reaches the word list (one stop) and leaves it on the next Tab.
//  - Fillers/pauses: transcript patched to contain "um" and a 1 s gap; tick one, apply, undo.
//  - Cut selection shortens the montage; undo restores.
// Hooks (unpackaged + isolated data only): MM_TEST_TRANSCRIPT=1 (stub speech engine).
// Run (after npm run build): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ca-text-edit.mjs
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
const VK = { Tab: 9, ArrowRight: 39, ArrowLeft: 37, Delete: 46 }
let app

/** Real (trusted) key presses through DevTools in the editor window. */
async function press(keysSeq, mods = 0) {
  const t = (await app.targets()).find((x) => !/picker|#view|#popout|[?&]view=/i.test(x.url))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => { ws.onopen = r })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    for (const key of keysSeq) {
      for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: VK[key], modifiers: mods })
      await wait(250)
    }
  } finally { ws.close() }
}

function findFile(dir, name) {
  for (const e of readdirSync(dir, { withFileTypes: true, recursive: true })) if (e.isFile() && e.name === name) return path.join(e.parentPath ?? e.path, e.name)
  return null
}

const openPanel = async () => {
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('nav.home-tabs button')].find((x) => x.textContent.trim() === 'Video Studio'); if (b) clk(b); await sleep(1500); return !!b`)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('button, [role=tab]')].find((x) => /^Text\\b/.test(x.textContent.trim())); if (b) clk(b); await sleep(900); return !!b`)
  await app.ev(`${clickJs} const h = [...document.querySelectorAll('button, summary, [role=button]')].find((x) => /Titles & text/.test(x.textContent)); if (h && !document.querySelector('[data-testid=transcript-details]')) clk(h); await sleep(800); return !!h`)
  return app.ev(`${clickJs} const d = document.querySelector('[data-testid=transcript-details]'); if (d && !d.open) clk(d.querySelector('summary')); await sleep(900); document.querySelector('[data-testid=transcript-panel]')?.scrollIntoView({ block: 'start' }); await sleep(300); return { details: !!d }`)
}
const mode = (label) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button, [role=radio], [role=tab]')].find((x) => x.textContent.trim() === ${JSON.stringify(label)}); if (b) clk(b); await sleep(800); return !!b`)

try {
  const env = { MM_TEST_TRANSCRIPT: '1', MM_TEST_WINDOW_SIZE: '1280x800' }
  const empty = path.join(tmpdir(), 'mm-h1-empty-cwd')
  mkdirSync(empty, { recursive: true })
  app = await startFresh({ port: 9392, env, cwd: empty })
  const proj = await app.makeProject({ name: 'ca-text-edit', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 3, kind: 'video' } }] })
  await app.open(proj)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
  const lib = await app.makeLibrary(['videos/clip01.mp4'])
  log('library built', lib.total >= 1, lib)
  const ids = await app.ev(`const s = await window.api.library.snapshot(); return (s.assets ?? []).map((a) => a.id)`)
  await app.ev(`await window.api.library.analyseNow(${JSON.stringify(ids)}); return 1`).catch(() => {})
  let has = false
  for (let i = 0; i < 60 && !has; i++) {
    await wait(1000)
    const r = await app.ev(`return await window.api.text.transcriptSegments(${JSON.stringify(ids[0])})`).catch((e) => String(e))
    has = !!r?.segments?.length
  }
  log('stub transcript stored on the item', has)
  // The project media must carry the Library asset id (as items added from the Library do): patch the saved project.
  const pj = JSON.parse(readFileSync(proj, 'utf8'))
  pj.media[0].assetId = ids[0]
  writeFileSync(proj, JSON.stringify(pj))
  // Filler + pause: rewrite the stub transcript in the isolated (unencrypted) Library index while the app is stopped.
  await app.stop({ keep: true })
  await wait(800)
  const ix = findFile(app.data, 'index-plain.json')
  let patched = false
  if (ix) {
    const j = JSON.parse(readFileSync(ix, 'utf8'))
    for (const a of j.assets ?? []) if (a.id === ids[0] && a.analysis?.transcript) {
      a.analysis.transcript.segments = [{ start: 0, end: 1.2, text: 'Hello um everyone' }, { start: 2.2, end: 3, text: 'second line here' }]
      patched = true
    }
    writeFileSync(ix, JSON.stringify(j, null, 2))
  }
  log('transcript patched with a filler and a 1 s pause', patched, { ix })
  await app.open(proj)
  await wait(1000)

  // Quick: the panel is not offered.
  await mode('Quick')
  await openPanel()
  const quick = await app.ev(`return { details: !!document.querySelector('[data-testid=transcript-details]'), panel: !!document.querySelector('[data-testid=transcript-panel]') }`)
  log('Quick hides Edit by transcript', !quick.details && !quick.panel, quick)
  await app.shot(path.join(shotsDir, 'ca-text-edit-quick.png'))

  await mode('Advanced')
  await openPanel()
  const panel = await app.ev(`const p = document.querySelector('[data-testid=transcript-panel]'); return { panel: !!p, words: p ? p.querySelectorAll('.transcript-word').length : 0, tabStops: p ? [...p.querySelectorAll('.transcript-word')].filter((w) => w.tabIndex === 0).length : 0, error: document.querySelector('[data-testid=transcript-error]')?.textContent ?? null }`)
  log('transcript words are listed', panel.panel && panel.words >= 6, panel)
  log('word list is one tab stop (roving tabindex)', panel.tabStops === 1, panel)
  await app.shot(path.join(shotsDir, 'ca-text-edit-panel.png'))

  // 3-word selection, every required theme.
  const sel = await app.ev(`${clickJs} const w = [...document.querySelectorAll('.transcript-word')]; clk(w[0]); await sleep(300); w[2].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })); await sleep(400); const cut = document.querySelector('[data-testid=transcript-cut]'); return { cutEnabled: cut && !cut.disabled, label: cut?.textContent, selected: document.querySelectorAll('.transcript-word.selected').length }`)
  log('three words selected', sel.cutEnabled && sel.selected === 3, sel)
  for (const t of THEMES) {
    const look = await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 500));
      const s = document.querySelector('.transcript-word.selected'); const u = [...document.querySelectorAll('.transcript-word')].find((x) => !x.classList.contains('selected'));
      const cs = (e) => e ? getComputedStyle(e) : null; return { selBg: cs(s)?.backgroundColor, selFg: cs(s)?.color, otherBg: cs(u)?.backgroundColor, otherFg: cs(u)?.color }`)
    log(`selection distinct in ${t.id}`, look.selBg && look.selBg !== look.otherBg && look.selFg !== look.otherFg, look)
    await app.ev(`document.querySelector('[data-testid=transcript-words]')?.scrollIntoView({ block: 'center' }); await new Promise((x) => setTimeout(x, 300)); return 1`)
    await app.shot(path.join(shotsDir, `ca-text-edit-sel-${t.id}.png`))
  }
  await app.ev(`const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; return 1`)

  // M2: a word key never reaches the window shortcut listener.
  await app.ev(`window.__trKeys = []; window.__trSpy = (e) => window.__trKeys.push(e.key); window.addEventListener('keydown', window.__trSpy); document.querySelector('.transcript-word.selected')?.focus(); return 1`)
  await press(['ArrowRight'], 8) // Shift+Right extends the selection
  await press(['ArrowLeft'])
  const leak = await app.ev(`window.removeEventListener('keydown', window.__trSpy); return { reached: window.__trKeys, active: document.activeElement?.dataset?.w ?? null, selected: document.querySelectorAll('.transcript-word.selected').length }`)
  log('arrow keys stay in the word list (window listener got none)', leak.reached.length === 0 && leak.active !== null, leak)

  // M1: Tab walk Cut selection -> word list -> next control.
  await app.ev(`document.querySelector('[data-testid=transcript-cut]')?.focus(); return 1`)
  const walk = []
  for (let i = 0; i < 3; i++) {
    await press(['Tab'])
    walk.push(await app.ev(`const a = document.activeElement; return a?.classList?.contains('transcript-word') ? 'word' : (a?.textContent?.trim().slice(0, 30) || a?.getAttribute('aria-label') || a?.tagName)`))
  }
  log('Tab: Cut selection -> one word stop -> next control', walk[0] === 'word' && walk[1] !== 'word', walk)

  // Fillers and pauses: tick one, apply, undo.
  const fl = await app.ev(`const f = document.querySelector('[data-testid=transcript-fillers]'); f?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return { shown: !!f, rows: f ? [...f.querySelectorAll('li')].map((li) => li.textContent.trim()) : [] }`)
  log('filler and pause listed', fl.shown && fl.rows.some((r) => /um/.test(r)) && fl.rows.length >= 2, fl)
  const dur0 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  await app.ev(`${clickJs} const i = document.querySelector('[data-testid=transcript-fillers] li input'); if (i) i.click(); await sleep(400); return !!i`)
  await app.shot(path.join(shotsDir, 'ca-text-edit-fillers.png'))
  await app.ev(`${clickJs} clk(document.querySelector('[data-testid=transcript-apply]')); await sleep(900); return 1`)
  const dur1 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  log('Cut ticked shortens the montage', dur1 < dur0 - 0.05, { dur0, dur1 })
  await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return 1`)
  const dur2 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  log('undo restores the length (fillers)', Math.abs(dur2 - dur0) < 0.01, { dur0, dur2 })

  // Selection cut with the Delete key on the focused list, then undo.
  await app.ev(`${clickJs} const w = [...document.querySelectorAll('.transcript-word')]; w[0].scrollIntoView({ block: 'center' }); clk(w[3]); await sleep(300); w[4].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })); await sleep(300); w[4].focus(); return 1`)
  await press(['Delete'])
  await wait(600)
  const dur3 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  log('Delete on the word list cuts the selection', dur3 < dur0 - 0.1, { dur0, dur3 })
  await app.shot(path.join(shotsDir, 'ca-text-edit-cut.png'))
  await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return 1`)
  const dur4 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  log('undo restores the length', Math.abs(dur4 - dur0) < 0.01, { dur0, dur4 })

  // M5: Ctrl K finds "Cut selected words" and runs the panel's cut.
  await app.ev(`${clickJs} const w = [...document.querySelectorAll('.transcript-word')]; clk(w[3]); await sleep(300); w[4].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })); await sleep(300); return 1`)
  const ck = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 700));
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return { search: false };
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Cut selected words'); inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 600));
    const rows = [...dlg.querySelectorAll('[role="option"], li, button')].map((x) => x.textContent.trim()).filter((t) => /Cut selected words/.test(t)).slice(0, 3);
    return { search: true, rows }`)
  log('Ctrl K lists Cut selected words with Delete', ck.search && ck.rows.length > 0 && ck.rows.some((r) => /Del/.test(r)), ck)
  await app.shot(path.join(shotsDir, 'ca-text-edit-ctrlk.png'))
  await app.ev(`const inp = document.querySelector('[role="dialog"][aria-label="Command Search"] input'); inp?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 900)); return 1`)
  const dur5 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  log('Ctrl K Cut selected words cuts', dur5 < dur0 - 0.1, { dur0, dur5 })
} catch (e) {
  log('check ran', false, String(e?.message ?? e))
} finally {
  await app?.stop()
}
const bad = out.filter((o) => !o.pass)
console.log(bad.length ? `FAILED ${bad.length}/${out.length}` : `ALL PASS ${out.length}`)
process.exit(bad.length ? 1 : 0)
