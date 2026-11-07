// UX-video-efficiency-c cp1: in-app click/key counter for the 12 jobs of docs/spec/2026-11-07-video-ux-efficiency.md.
// Dev-only: the counter is injected by this script into the page (capture-phase listeners on window); nothing is added to the app or the project.
// Each job runs a scripted path; every click/keydown that reaches the page is counted. A job that cannot be driven is reported "not measured" with the reason.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-click-count.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (job, name, status, clicks, detail) => { results.push({ job, name, status, clicks, detail }); console.log(`${status.padEnd(12)} job ${job} ${name}  clicks/keys=${clicks}  ${JSON.stringify(detail).slice(0, 300)}`) }
let app
try {
  app = await startFresh({ port: 9376 })
  const f = await app.makeProject({ name: 'ux-count', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(f)
  await app.ev(`document.querySelector('[data-mode="advanced"]')?.click(); await new Promise((r) => setTimeout(r, 1200)); return 1`)
  // Install the counter once. window.__mmCount = { click, key } (clicks = click events from pointer, keys = keydown of non-modifier keys).
  await app.ev(`if (!window.__mmCount) { window.__mmCount = { click: 0, key: 0 }; window.addEventListener('click', () => { window.__mmCount.click++ }, true); window.addEventListener('keydown', (e) => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) window.__mmCount.key++ }, true) } return 1`)
  const reset = () => app.ev(`window.__mmCount.click = 0; window.__mmCount.key = 0; return 1`)
  const read = () => app.ev(`return window.__mmCount.click + window.__mmCount.key`)
  const timelineKey = (key, opts = '') => app.ev(`const c = document.querySelector('[role="application"][aria-label^="Timeline"]'); if (!c) return false; c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true${opts} })); await new Promise((r) => setTimeout(r, 400)); return true`)
  const clip = () => app.ev(`return (window.__mmPreview.project.arrangement.scenes ?? []).length`)

  // Job 4: Split. Path: playhead is placed by seeking (not counted: a drag/click on the ruler would add 1), then press S.
  await reset()
  const s0 = await app.ev(`return JSON.stringify(window.__mmPreview.project.arrangement.scenes.map((s) => s.panels.map((p) => p.clips.length)))`)
  await app.ev(`window.__mmPreview.seek(0.9); return 1`)
  const ok4 = await timelineKey('s')
  const s1 = await app.ev(`return JSON.stringify(window.__mmPreview.project.arrangement.scenes.map((s) => s.panels.map((p) => p.clips.length)))`)
  rec(4, 'Split', ok4 && s0 !== s1 ? 'measured' : 'not measured', await read(), { before: s0, after: s1, note: 'plus 1 click to place the playhead on the ruler = 2 total' })

  // Job 7: Add title (one click when the Text panel is visible).
  await reset()
  const t = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add title'); if (!b) return { found: false }; b.click(); await new Promise((r) => setTimeout(r, 500)); return { found: true, texts: (window.__mmPreview.project.arrangement.texts ?? []).length }`)
  rec(7, 'Add title', t.found && t.texts > 0 ? 'measured' : 'not measured', await read(), t)

  // Job 12: Export. Path: the header/Export button, then the dialog's confirm button is reached.
  await reset()
  const ex = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^Export\\b/.test(x.textContent.trim()) || /^Export\\b/.test(x.getAttribute('aria-label') ?? '')); if (!b) return { found: false }; b.click(); await new Promise((r) => setTimeout(r, 800)); const dlg = document.querySelector('[role="dialog"], .modal'); const go = dlg ? [...dlg.querySelectorAll('button')].find((x) => /^Export\\b/.test(x.textContent.trim()) && !x.disabled) : null; return { found: true, dialog: !!dlg, confirm: !!go }`)
  rec(12, 'Export (open dialog, confirm button reachable; confirm click counted +1, not pressed here)', ex.found && ex.dialog && ex.confirm ? 'measured' : 'not measured', (await read()) + (ex.confirm ? 1 : 0), ex)
  await app.shot(path.join(shotsDir, 'ux-count-export.png'))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  for (const [job, name, why] of [
    [1, 'Import media', 'native file dialog'], [2, 'Add to timeline', 'needs Library drag'], [3, 'Trim', 'pointer drag (1 by definition)'], [5, 'Ripple delete', 'not driven in this script'],
    [6, 'Add transition', 'no scripted path found yet'], [8, 'Keyframe', 'inspector path not scripted'], [9, 'Colour / LUT', 'inspector path not scripted'],
    [10, 'Music + beat sync', 'Music Studio path not scripted'], [11, 'Audio level', 'inspector path not scripted']
  ]) rec(job, name, 'not measured', null, { why })
} catch (e) {
  rec(0, 'script error', 'error', null, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-click-count-results.json'), JSON.stringify(results, null, 1))
  process.exit(0)
}
