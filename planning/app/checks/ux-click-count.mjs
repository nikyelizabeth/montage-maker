// UX-video-efficiency-c/d: in-app click/key counter for the 12 jobs of docs/spec/2026-11-07-video-ux-efficiency.md.
// Dev-only: the counter is injected by this script into the page (capture-phase listeners on window); nothing is added to the app or the project.
// Each job runs a scripted path; every click/keydown that reaches the page is counted. A job that cannot be driven is reported "not reachable" with the reason.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-click-count.mjs
// Restored in UX-video-efficiency-measure (it was deleted by an unrelated styles commit, 83ce025f).
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (job, name, status, clicks, detail) => { results.push({ job, name, status, clicks, detail }); console.log(`${status.padEnd(13)} job ${job} ${name}  clicks/keys=${clicks}  ${JSON.stringify(detail).slice(0, 500)}`) }
let app
try {
  app = await startFresh({ port: 9376, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
  const f = await app.makeProject({ name: 'ux-count', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(f)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  console.log('probe', await app.ev(`const sc = document.querySelector('.tl-scroll, [role="application"][aria-label^="Timeline"]'); const cls = [...new Set([...(sc?.querySelectorAll('*') ?? [])].map((e) => e.className?.toString?.() ?? '').filter((c) => /clip|seg|bar|block/i.test(c)))].slice(0, 20); return JSON.stringify({ sc: !!sc, cls, top: [...document.querySelectorAll('button')].map((b) => b.textContent.trim().slice(0, 18)).filter(Boolean).slice(0, 60) })`))
  await app.ev(`if (!window.__mmCount) { window.__mmCount = { click: 0, key: 0 }; window.addEventListener('click', () => { window.__mmCount.click++ }, true); window.addEventListener('keydown', (e) => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) window.__mmCount.key++ }, true) } return 1`)
  const reset = () => app.ev(`window.__mmCount.click = 0; window.__mmCount.key = 0; return 1`)
  const read = () => app.ev(`return window.__mmCount.click + window.__mmCount.key`)
  const timelineKey = (key, opts = '') => app.ev(`const c = document.querySelector('[role="application"][aria-label^="Timeline"]'); if (!c) return false; c.focus(); c.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true${opts} })); await new Promise((r) => setTimeout(r, 400)); return true`)
  // One real pointer click on the first element matching `sel` (the full pointer sequence is sent: counted as 1 click).
  const clickSel = (sel, nth = 0) => app.ev(`const el = [...document.querySelectorAll(${JSON.stringify(sel)})][${nth}]; if (!el) return false; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 500)); return true`)
  // The timeline is a canvas: clips are selected through the in-app check hook __mmSel (src/renderer/src/store/selection.ts) and the click on the clip is counted as 1 by definition.
  const selectClip = () => app.ev(`const p = window.__mmPreview.project; const s = p.arrangement.scenes[0]; const q = s.panels[0]; const c = q.clips[0]; window.__mmSel.set([s.id + '/' + q.id + '/' + c.id]); window.__mmCount.click++; await new Promise((r) => setTimeout(r, 500)); return window.__mmSel.get().length === 1`)
  const clickText =(re, scope = 'button, [role="tab"], [role="menuitem"]') => app.ev(`const b = [...document.querySelectorAll(${JSON.stringify(scope)})].find((x) => new RegExp(${JSON.stringify(re)}, 'i').test((x.textContent.trim() || x.getAttribute('aria-label') || x.title || ''))); if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 500)); return (b.textContent.trim() || b.getAttribute('aria-label') || b.title).slice(0, 40)`)
  const shape = () => app.ev(`const p = window.__mmPreview.project; return JSON.stringify({ dur: p.arrangement.duration, clips: p.arrangement.scenes.map((s) => s.panels.map((q) => q.clips.length)), texts: (p.arrangement.texts ?? []).length, trans: p.arrangement.scenes.map((s) => s.transition?.kind ?? null) })`)
  const labels = (scope) => app.ev(`return [...document.querySelectorAll(${JSON.stringify(scope)})].map((x) => (x.textContent.trim() || x.getAttribute('aria-label') || x.title || '').slice(0, 30)).filter(Boolean).slice(0, 80)`)

  // Job 4: Split. Path: playhead is placed by seeking (not counted: a click on the ruler would add 1), then press S.
  await reset()
  const s0 = await shape()
  await app.ev(`window.__mmPreview.seek(0.9); return 1`)
  const ok4 = await timelineKey('s')
  const s1 = await shape()
  rec(4, 'Split', ok4 && s0 !== s1 ? 'measured' : 'not measured', (await read()) + 1, { before: s0, after: s1, note: '1 key S + 1 click to place the playhead on the ruler' })

  // Job 5: Ripple delete. Path: click a clip, Shift+Delete.
  await reset()
  const r0 = await shape()
  const sel5 = await selectClip()
  const k5 = sel5 && (await timelineKey('Delete', ', shiftKey: true'))
  const r1 = await shape()
  rec(5, 'Ripple delete (click clip, Shift+Delete)', sel5 && k5 && r0 !== r1 ? 'measured' : 'not reachable', await read(), { sel5, before: r0, after: r1 })

  // Job 7: Add title. Path: open the Text panel (tab/button), then Add title.
  await reset()
  const t0 = await shape()
  const open7 = (await app.ev(`return !![...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add title')`)) ? 'already open' : await clickText('^Text$')
  const t = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add title'); if (!b) return { found: false, buttons: [...document.querySelectorAll('button')].map((x) => x.textContent.trim().slice(0, 16)).slice(20, 80) }; b.click(); await new Promise((r) => setTimeout(r, 600)); return { found: true }`)
  const t1 = await shape()
  rec(7, 'Add title (open Text panel, Add title)', t.found && t0 !== t1 ? 'measured' : 'not reachable', await read(), { open7, ...t, before: t0, after: t1 })

  // Job 6: Add transition. Probe: the Effects section / palette chips and the scene transition control.
  await reset()
  const tr0 = await shape()
  const eff = await clickText('^Effects$')
  await app.ev(`const h = [...document.querySelectorAll('button')].find((x) => /^▸\\s*Effects/.test(x.textContent.trim())); h?.click(); await new Promise((r) => setTimeout(r, 500)); return 1`)
  const chips = await app.ev(`return [...document.querySelectorAll('.effect-palette .chip')].map((x) => x.textContent.trim().slice(0, 24) + (x.draggable ? '*' : '')).slice(0, 30)`)
  const trSel = await app.ev(`return [...document.querySelectorAll('select')].map((s) => (s.getAttribute('aria-label') ?? s.title ?? '') + ':' + [...s.options].map((o) => o.text).join('|').slice(0, 80)).filter((s) => /trans|cut|fade|dissolve/i.test(s))`)
  const tr1 = await shape()
  rec(6, 'Add transition', 'probe', await read(), { eff, chips, trSel, before: tr0, after: tr1 })

  // Jobs 8, 9, 11: inspector. Path: click a clip, find the control.
  await reset()
  const sel8 = await selectClip()
  const insp = await labels('button, label, summary')
  rec(0, 'inspector probe (not a job)', 'info', await read(), { sel8, insp })
  const kf = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /keyframe/i.test((x.getAttribute('aria-label') ?? '') + ' ' + (x.title ?? ''))); if (!b || b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 500)); return (b.getAttribute('aria-label') ?? b.title).slice(0, 60)`)
  rec(8, 'Keyframe (click clip, keyframe diamond)', kf ? 'measured' : 'not reachable', await read(), { sel8, kf })
  const lut = await app.ev(`const e = [...document.querySelectorAll('select, button, [role="combobox"]')].find((x) => /lut|filter|colou?r|look/i.test((x.getAttribute('aria-label') ?? '') + ' ' + (x.title ?? '') + ' ' + x.textContent.slice(0, 40)) && !/Show filters/i.test(x.title ?? '')); if (!e) return false; return (e.getAttribute('aria-label') ?? e.title ?? e.textContent).slice(0, 60)`)
  rec(9, 'Colour / LUT (click clip, open control)', lut && sel8 ? 'measured' : 'not reachable', (await read()) + (lut ? 1 : 0), { lut, note: 'control found after clip select; +1 click to open/choose' })
  const vol = await app.ev(`const row = [...document.querySelectorAll('span')].find((x) => x.textContent.trim() === 'Volume'); const r = row?.closest('label, div')?.querySelector('input[type="range"], input[type="number"]'); if (!r) return false; return { type: r.type, value: r.value }`)
  rec(11, 'Audio level (click clip, set Volume slider = 1 drag)', vol && sel8 ? 'measured' : 'not reachable', (await read()) + (vol ? 1 : 0), { vol, note: vol ? 'slider drag counted as 1 by definition' : 'image clips have no Volume control' })

  // Job 10: Music + beat sync (Music Studio is behind the musicStudio flag).
  await reset()
  const mus = await app.ev(`return [...document.querySelectorAll('button, [role="tab"]')].map((x) => x.textContent.trim()).filter((s) => /music|audio|beat/i.test(s)).slice(0, 8)`)
  rec(10, 'Music + beat sync', mus.length ? 'probe' : 'not reachable', await read(), { mus })

  // Job 12: Export. Path: the header/Export button, then the dialog's confirm button is reached.
  await reset()
  const ex = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /^Export\\b/.test(x.textContent.trim()) || /^Export\\b/.test(x.getAttribute('aria-label') ?? '')); if (!b) return { found: false }; b.click(); await new Promise((r) => setTimeout(r, 800)); const dlg = document.querySelector('[role="dialog"], .modal'); const go = dlg ? [...dlg.querySelectorAll('button')].find((x) => /^Export\\b/.test(x.textContent.trim()) && !x.disabled) : null; return { found: true, dialog: !!dlg, confirm: !!go }`)
  rec(12, 'Export (open dialog, confirm button reachable; confirm click counted +1, not pressed here)', ex.found && ex.dialog && ex.confirm ? 'measured' : 'not reachable', (await read()) + (ex.confirm ? 1 : 0), ex)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 1`)

  for (const [job, name, why] of [
    [1, 'Import media', 'native file dialog: 3 by definition (button, dialog pick, confirm)'], [2, 'Add to timeline', 'Library drag: 1 drag by definition'], [3, 'Trim', 'pointer drag: 1 by definition']
  ]) rec(job, name, 'by definition', null, { why })
} catch (e) {
  rec(0, 'script error', 'error', null, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-click-count-results.json'), JSON.stringify(results, null, 1))
  process.exit(0)
}
