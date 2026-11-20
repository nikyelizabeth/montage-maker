// check: regression owner=CE-keyboard-first retire-after=never
// CE-keyboard-first cp2: keyboard-only walk. Setup (project open, Preview page, one clip selected for trim) is harness-provided;
// the walk itself sends only key events (no mouse): Ctrl K -> source monitor, I/O marks, Ctrl K -> subclip, `,` insert,
// Shift+T trim with N / . / L / K, Shift+J, V, Ctrl+Z, then an export.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/CE-keyboard-first.mjs
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 600))
let failed = 0
const check = (ok, name, detail) => {
  log(ok, name, detail)
  if (!ok) failed++
}
const key = (app, k, extra = {}, target = 'window') =>
  app.ev(
    `const t = ${target === 'window' ? 'window' : `document.querySelector(${JSON.stringify(target)}) ?? document.activeElement ?? window`}
     t.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }, ${JSON.stringify(extra)})))
     await new Promise((r) => setTimeout(r, 120)); return true`
  )
const SRC = '[data-testid="source-monitor"]'
/** Ctrl K, type the query, Enter: the Command Search path (all keyboard). */
const palette = async (app, query) => {
  await key(app, 'k', { ctrlKey: true, code: 'KeyK' })
  await wait(400)
  const typed = await app.ev(`
    const i = document.querySelector('[aria-label="Search commands"]')
    if (!i) return false
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    set.call(i, ${JSON.stringify(query)}); i.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 300))
    const top = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].slice(0, 3).map((o) => o.textContent.replace(/\\s+/g, ' ').slice(0, 80) + (o.getAttribute('aria-disabled') === 'true' ? ' [disabled]' : ''))
    console.log('INFO palette', ${JSON.stringify(query)}, JSON.stringify(top))
    i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 600)); return top`)
  console.log('INFO palette', query, JSON.stringify(typed))
  return typed
}
const proj = (app) => app.ev(`const p = window.__mmPreview.project; return { clips: p.arrangement.scenes[0].panels[0].clips.map((c) => ({ id: c.id, d: Math.round(c.duration * 1000) / 1000, off: !!c.disabled })), media: p.media.map((m) => ({ marks: m.marks ?? null, subclips: (m.subclips ?? []).length })), json: (() => { let h = 0; for (const ch of JSON.stringify(p.arrangement)) h = (h * 31 + ch.charCodeAt(0)) | 0; return h })() }`)

const app = await startFresh({ port: 9473, env: { MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
try {
  const file = await app.makeProject({
    name: 'cekeys',
    sceneLength: 6,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4' }]
  })
  await app.open(file)
  await wait(2500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^4\\s*Preview/.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
  // Setup: two 3 s clips on the lane so insert / trim have neighbours.
  await app.ev(`
    const p = JSON.parse(JSON.stringify(window.__mmPreview.project))
    const pa = p.arrangement.scenes[0].panels[0]
    const c = pa.clips[0]
    pa.clips = [{ ...c, duration: 3, in: 1 }, { ...c, id: c.id + 'b', start: 3, duration: 3, in: 4 }]
    pa.itemCount = 2
    for (const m of p.media) if (m.kind === 'video') { m.hasAudio = true; m.naturalDuration = 10 }
    await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} })
    return true`)
  await app.open(file)
  await wait(2000)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^4\\s*Preview/.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
  // Setup: Advanced mode (the timeline is read-only in Quick).
  await app.ev(`const b = [...document.querySelectorAll('.mode-switch button')].find((x) => x.textContent.trim().startsWith('Advanced')); b?.click(); await new Promise((r) => setTimeout(r, 900)); return !!b`)
  // Setup: select the library card (harness-provided) so "Open in source monitor" has a target.
  await app.ev(`const card = document.querySelector('.card'); (card?.querySelector('.thumb') ?? card)?.click(); await new Promise((r) => setTimeout(r, 400)); return !!card`)
  const start = await proj(app)
  check(start.clips.length === 2, 'start: two clips', start.clips)

  // 1. Ctrl K -> Open in source monitor.
  await palette(app, 'Open in source monitor')
  await wait(1200)
  const open = await app.ev(`return !!document.querySelector(${JSON.stringify(SRC)})`)
  check(open, 'Ctrl K opens the source monitor', { open })
  if (open) {
    // 2. Mark a source range with I / O (the keys are registry commands now).
    await app.ev(`document.querySelector(${JSON.stringify(SRC)}).focus(); return true`)
    for (let i = 0; i < 3; i++) await key(app, 'ArrowRight', { code: 'ArrowRight' }, SRC)
    await key(app, 'i', { code: 'KeyI' }, SRC)
    for (let i = 0; i < 12; i++) await key(app, 'ArrowRight', { code: 'ArrowRight' }, SRC)
    await key(app, 'o', { code: 'KeyO' }, SRC)
    await wait(300)
    const marked = await proj(app)
    const m = marked.media.find((x) => x.marks)
    check(!!m && m.marks.in !== undefined && m.marks.out !== undefined && m.marks.out > m.marks.in, 'I and O mark a source range', m)

    // 3. Ctrl K -> Create subclip from In/Out.
    await palette(app, 'Create subclip')
    await wait(500)
    const sub = await proj(app)
    const note = await app.ev(`return { note: document.querySelector('.source-monitor-note')?.textContent ?? null, dialog: !!document.querySelector('[aria-label="Command Search"]') }`)
    check(sub.media.some((x) => x.subclips === 1), 'Ctrl K creates a subclip from the marks', { media: sub.media, ...note })

    // 4. 3-point insert with `,` (source monitor focus).
    await app.ev(`document.querySelector(${JSON.stringify(SRC)})?.focus(); return true`)
    await wait(300)
    await app.shot(path.join(shotsDir, 'ce-keyboard-first-source-1366x768.png'))
    await key(app, ',', { code: 'Comma' }, SRC)
    await wait(500)
    const ins = await proj(app)
    check(ins.clips.length === 3, 'comma inserts the marked range (3 clips)', ins.clips)

    // 5. Undo with Ctrl+Z, then redo the walk's insert state check.
    await key(app, 'z', { ctrlKey: true, code: 'KeyZ' })
    await wait(500)
    const undone = await proj(app)
    check(undone.clips.length === 2, 'Ctrl+Z undoes the insert (one step)', undone.clips)
  }

  // 6. Trim: select the first clip (harness-provided selection), Shift+T, N roll, `.` one frame, L...K dynamic, Esc Esc.
  await app.ev(`
    const s = window.__mmPreview.project.arrangement.scenes[0]
    const pa = s.panels[0]
    window.__mmTrim.select([s.id + '/' + pa.id + '/' + pa.clips[0].id])
    await new Promise((r) => setTimeout(r, 200)); return true`)
  const before = await proj(app)
  await key(app, 'T', { shiftKey: true, code: 'KeyT' })
  await wait(600)
  await key(app, 'n', { code: 'KeyN' })
  await key(app, '.', { code: 'Period' })
  const trimmed = await proj(app)
  check(Math.abs(trimmed.clips[0].d - (before.clips[0].d + 1 / 30)) < 0.002, 'Shift+T, N, period: one-frame roll trim', { before: before.clips[0].d, after: trimmed.clips[0].d })
  await key(app, 'l', { code: 'KeyL' })
  await wait(700)
  await key(app, 'k', { code: 'KeyK' })
  const dyn = await proj(app)
  check(dyn.clips[0].d > trimmed.clips[0].d + 0.1, 'L then K: dynamic trim kept', { before: trimmed.clips[0].d, after: dyn.clips[0].d })
  await key(app, 'Escape', { code: 'Escape' })
  await key(app, 'Escape', { code: 'Escape' })

  // 7. J cut (Shift+J) and disable (V) on the selected clip, then undo both.
  const sel = await app.ev(`return { trim: window.__mmTrim.state(), active: document.activeElement?.className ?? null, tl: !!document.querySelector('footer.timeline'), tlScroll: !!document.querySelector('.tl-scroll') }`)
  console.log('INFO before J/V', JSON.stringify(sel).slice(0, 400))
  const TL = '.tl-scroll'
  // Keyboard selection: focus the timeline and Ctrl+A (timeline.selectAll), no mouse.
  await app.ev(`const t = document.querySelector(${JSON.stringify(TL)}); t?.focus(); return !!t`)
  await key(app, 'a', { ctrlKey: true, code: 'KeyA' }, TL)
  console.log('INFO selection', JSON.stringify(await app.ev(`return { sel: document.querySelectorAll('.tl-scroll [aria-selected="true"], .tl-clip.selected, .tl-clip.sel').length, active: document.activeElement?.className ?? null, label: document.querySelector('.tl-scroll')?.getAttribute('aria-label') }`)))
  const preJL = await proj(app)
  await key(app, 'J', { shiftKey: true, code: 'KeyJ' }, TL)
  await wait(400)
  const jl = await proj(app)
  check(jl.json !== preJL.json, 'Shift+J changes the clip (J cut)', { before: preJL.json, after: jl.json })
  await key(app, 'v', { code: 'KeyV' }, TL)
  await wait(400)
  const off = await proj(app)
  check(off.clips.some((c) => c.off), 'V disables the selected clip', off.clips)
  await key(app, 'z', { ctrlKey: true, code: 'KeyZ' })
  await key(app, 'z', { ctrlKey: true, code: 'KeyZ' })
  await wait(400)

  // 8. Export from the keyboard: the app's export shortcut/command via Ctrl K, or the harness export when the dialog needs a mouse.
  await palette(app, 'Export')
  await wait(1500)
  const dlg = await app.ev(`return !!document.querySelector('[role="dialog"]')`)
  check(dlg, 'Ctrl K reaches Export', { dlg })
  await key(app, 'Escape', { code: 'Escape' })
  await app.shot(path.join(shotsDir, 'ce-keyboard-first-walk-1366x768.png'))
} catch (err) {
  failed++
  log(false, 'CE-keyboard-first', String(err?.stack ?? err))
}
await app.stop()
process.exit(failed ? 1 : 0)
