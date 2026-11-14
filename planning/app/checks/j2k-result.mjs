// check: oneoff owner=j2k-result retire-after=never
// FIX-UX-jpeg2000-master-export-review (3514mb1a) cp3: evidence the review asked for —
//  - Audio section of the Advanced view with the fixed PCM 24-bit line (sequence: WAV next to the pictures; MXF: inside),
//  - keyboard walk: Tab from the JPEG 2000 format radio through both segmented controls, the selects, "Show technical
//    summary", Export; focus ring visible (mirage + hc),
//  - the result after a real image-sequence export (names the <name>_j2k folder) and an MXF export (names the .mxf),
//    started with the dialog's own Export button.
// Shots: planning/app/shots/j2k-audio-pcm-*.png, j2k-focus-*.png, j2k-result-*.png (READ them).
// Run: node planning/app/checks/j2k-result.mjs [1366x768|1440x900]   (after `npm run build`)
import path from 'node:path'
import { existsSync, readdirSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = process.argv.find((a) => /^\d+x\d+$/.test(a)) ?? '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const look = (app, t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = 'dark'; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const MIRAGE = { id: 'mirage', skin: 'mirage' }
const HC = { id: 'hc', skin: 'mirage', contrast: 'high' }

/** Real key presses through DevTools (Tab / Shift+Tab), so focus moves the way it does for a user. */
async function keys(app, list) {
  const t = (await app.targets())[0]
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => { ws.onopen = r })
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  try {
    await send('Emulation.setFocusEmulationEnabled', { enabled: true })
    for (const k of list) {
      const shift = k.startsWith('Shift+')
      const key = shift ? k.slice(6) : k
      const base = { key, code: key, windowsVirtualKeyCode: key === 'Tab' ? 9 : 0, modifiers: shift ? 8 : 0 }
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
      await wait(120)
    }
  } finally { ws.close() }
}

/** What has focus, and whether it draws a visible focus indicator. */
const focused = (app) =>
  app.ev(`const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e);
    const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
    const name = e.getAttribute('aria-label') || (e.closest('[role="tablist"]') ? e.closest('[role="tablist"]').getAttribute('aria-label') + ': ' + e.textContent.trim() : '') || e.textContent.trim().slice(0, 40) || e.tagName;
    return { tag: e.tagName, name, ring, outline: cs.outlineStyle + ' ' + cs.outlineWidth + ' ' + cs.outlineColor, shadow: cs.boxShadow.slice(0, 60) }`)

const app = await startFresh({ port: 9495, env: { MM_TEST_WINDOW_SIZE: size } })
try {
  // Exports go to the run's own folder: the setting is read by the window at start, so set it, then restart.
  const outDir = app.path('export')
  await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(outDir)} }); return true`)
  await app.restart()
  const file = await app.makeProject({ name: 'j2k-result', resolution: '1280x720', fps: 25, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  await wait(1500)
  const dirNow = await app.ev(`return (await window.api.getSettings()).outputDir`)
  if (dirNow !== outDir) throw new Error(`output folder not isolated: ${dirNow}`)
  await look(app, MIRAGE)
  const openExport = () => app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /Export video/.test(x.textContent)); if (b) b.click(); await new Promise((r) => setTimeout(r, 1200));
    document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 400));
    const row = [...document.querySelectorAll('.format-list label.format-row')].find((l) => /JPEG 2000 master/.test(l.textContent)); row?.querySelector('input').click(); await new Promise((r) => setTimeout(r, 600));
    return !!document.querySelector('[data-testid="j2k-options"]')`)
  check('Export video › Advanced › JPEG 2000 master open', await openExport())

  // ---- keyboard walk (#8) ----
  for (const t of [MIRAGE, HC]) {
    await look(app, t)
    await app.ev(`const row = [...document.querySelectorAll('.format-list label.format-row')].find((l) => /JPEG 2000 master/.test(l.textContent)); row.querySelector('input').focus(); return true`)
    const walk = [await focused(app)]
    for (let i = 0; i < 9; i++) {
      await keys(app, ['Tab'])
      const f = await focused(app)
      walk.push(f)
      if (i === 0) await app.shot(path.join(shotsDir, `j2k-focus-quality-${t.id}-${size}.png`))
      if (f?.name === 'Bit depth') await app.shot(path.join(shotsDir, `j2k-focus-select-${t.id}-${size}.png`))
      if (/Export$/.test(f?.name ?? '') && f.tag === 'BUTTON') { await app.shot(path.join(shotsDir, `j2k-focus-export-${t.id}-${size}.png`)); break }
    }
    const names = walk.map((f) => f?.name ?? null)
    const want = ['Quality: Lossless', 'Save as: Image sequence', 'Bit depth', 'Colour', 'Picture files']
    const order = want.every((w, i) => names.indexOf(w) > 0 && (i === 0 || names.indexOf(w) > names.indexOf(want[i - 1])))
    check(`Tab order (${t.id}): radio → Quality → Save as → Bit depth → Colour → Picture files → technical summary → … → Export`, order && names.some((n) => /technical summary/i.test(n ?? '')) && names.some((n) => n === 'Export'), names)
    check(`focus ring visible on every J2K stop (${t.id})`, walk.filter((f) => f && want.includes(f.name)).every((f) => f.ring), walk.filter((f) => f && want.includes(f.name)))
  }
  await look(app, MIRAGE)

  // ---- Audio section (#5) ----
  const audio = async (wrapper) => app.ev(`
    const fmtNav = [...document.querySelectorAll('.export-window button, .export-window a, .export-window [role="tab"]')].find((b) => b.textContent.trim() === 'Format and encoder'); fmtNav?.click(); await new Promise((r) => setTimeout(r, 500));
    [...document.querySelectorAll('[role="tablist"][aria-label="Save as"] button')].find((b) => b.textContent === ${JSON.stringify(wrapper === 'mxf' ? 'MXF file' : 'Image sequence')}).click(); await new Promise((r) => setTimeout(r, 300));
    const nav = [...document.querySelectorAll('.export-window button, .export-window a, .export-window [role="tab"]')].find((b) => b.textContent.trim() === 'Audio'); nav?.click(); await new Promise((r) => setTimeout(r, 600));
    const p = document.querySelector('[data-testid="j2k-audio"]'); p?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300));
    return { nav: !!nav, text: p?.textContent ?? null }`)
  const aSeq = await audio('sequence')
  check('Audio section (image sequence): fixed "Uncompressed PCM, 24-bit, 48 kHz, as a WAV file next to the pictures."', /Uncompressed PCM, 24-bit, 48 kHz, as a WAV file next to the pictures/.test(aSeq.text ?? ''), aSeq)
  await app.shot(path.join(shotsDir, `j2k-audio-pcm-sequence-${size}.png`))
  const aMxf = await audio('mxf')
  check('Audio section (MXF): "…, inside the MXF file."', /Uncompressed PCM, 24-bit, 48 kHz, inside the MXF file/.test(aMxf.text ?? ''), aMxf)
  await app.shot(path.join(shotsDir, `j2k-audio-pcm-mxf-${size}.png`))

  // ---- real exports from the dialog's Export button, then the result (#5) ----
  const exportNow = async (wrapper) => {
    const before = await app.ev(`return (await window.api.jobs.list()).map((j) => j.id)`)
    await app.ev(`
      if (!document.querySelector('[data-testid="j2k-options"]')) { const nav = [...document.querySelectorAll('.export-window button, .export-window a, .export-window [role="tab"]')].find((b) => b.textContent.trim() === 'Format and encoder'); nav?.click(); await new Promise((r) => setTimeout(r, 500)); }
      [...document.querySelectorAll('[role="tablist"][aria-label="Save as"] button')].find((b) => b.textContent === ${JSON.stringify(wrapper === 'mxf' ? 'MXF file' : 'Image sequence')}).click(); await new Promise((r) => setTimeout(r, 400));
      const b = [...document.querySelectorAll('.export-window button')].find((x) => x.textContent.trim() === 'Export'); b.click(); await new Promise((r) => setTimeout(r, 1500));
      // A name/overwrite question, if any, is answered with its first plain choice.
      const q = [...document.querySelectorAll('[role="dialog"] button')].find((x) => /^(Export|Keep both|Replace|Continue)$/.test(x.textContent.trim())); q?.click(); return true`)
    let job = null
    for (let i = 0; i < 240; i++) {
      await wait(500)
      job = await app.ev(`return (await window.api.jobs.list()).find((j) => !${JSON.stringify(before)}.includes(j.id)) ?? null`)
      if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
    }
    return job
  }
  const seq = await exportNow('sequence')
  const seqOut = seq?.outputs?.[0] ?? ''
  check('sequence export from the dialog: done, output is the <name>_j2k folder with .jp2 frames in the run folder', seq?.status === 'done' && seqOut.startsWith(outDir) && /_j2k$/.test(seqOut) && existsSync(seqOut) && readdirSync(seqOut).some((f) => /\.jp2$/.test(f)), { status: seq?.status, error: seq?.error, out: seqOut })
  // The "Done!" dialog is the result message: the path is cut short on screen, so a line names the folder/file in words.
  const done = async (kind) => {
    await wait(800)
    const d = await app.ev(`const dlg = [...document.querySelectorAll('[role="dialog"]')].find((x) => /Done!/.test(x.innerText)); if (!dlg) return null;
      const li = dlg.querySelector('ul.outputs li'); return { names: [...dlg.querySelectorAll('[data-testid="j2k-result-name"]')].map((p) => p.textContent), buttons: li ? [...li.querySelectorAll('button')].map((b) => b.textContent.trim()) : [] }`)
    await app.shot(path.join(shotsDir, `j2k-result-${kind}-${size}.png`))
    return d
  }
  const closeDone = () => app.ev(`const dlg = [...document.querySelectorAll('[role="dialog"]')].find((x) => /Done!/.test(x.innerText)); [...(dlg?.querySelectorAll('button') ?? [])].find((b) => b.textContent.trim() === 'Close')?.click(); await new Promise((r) => setTimeout(r, 500)); return !!dlg`)
  const seqDone = await done('sequence')
  const seqName0 = seqOut.split(/[\\/]/).pop()
  check('Done dialog (sequence) names the _j2k folder and offers Open folder / Show in folder (no Play, no Split)', seqDone && seqDone.names.some((n) => n.startsWith(`Folder ${seqName0} `)) && seqDone.buttons.join('|') === 'Open folder|Show in folder', seqDone)
  await closeDone()
  const again = await openExport()
  if (!again) throw new Error('second Export dialog: ' + JSON.stringify(await app.ev(`return { dialog: !!document.querySelector('.export-window'), text: (document.querySelector('[role="dialog"]')?.innerText ?? document.body.innerText).slice(0, 300) }`)))
  const mxf = await exportNow('mxf')
  const mxfOut = mxf?.outputs?.[0] ?? ''
  check('MXF export from the dialog: done, output is one .mxf file in the run folder', mxf?.status === 'done' && mxfOut.startsWith(outDir) && /\.mxf$/.test(mxfOut) && existsSync(mxfOut), { status: mxf?.status, error: mxf?.error, out: mxfOut })
  const mxfDone = await done('mxf')
  check('Done dialog (MXF) names the .mxf file', mxfDone && mxfDone.names.some((n) => n.startsWith(`MXF file ${mxfOut.split(/[\\/]/).pop()} `)), mxfDone)
  await closeDone()

  // What the user sees: the notification centre's export cards and the Jobs rows.
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300));
    document.querySelector('[data-testid="topbar-notifications"]')?.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  const cards = await app.ev(`return [...document.querySelectorAll('[data-testid="notification-card"]')].map((c) => c.innerText.replace(/\\s+/g, ' ').trim()).slice(0, 4)`)
  const seqName = seqOut.split(/[\\/]/).pop()
  const mxfName = mxfOut.split(/[\\/]/).pop()
  // Not a check: the centre's export cards show the job title for every format (not J2K-specific; follow-up in the report).
  console.log('INFO notification cards', JSON.stringify({ cards, seqName, mxfName, namesSeq: cards.some((c) => c.includes(seqName)), namesMxf: cards.some((c) => c.includes(mxfName)) }))
  check('two "Export finished" cards in the notification centre', cards.filter((c) => /^Export finished/.test(c)).length >= 2, cards)
  await app.shot(path.join(shotsDir, `j2k-result-notifications-${size}.png`))
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
