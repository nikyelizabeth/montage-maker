// check: oneoff owner=claude-uireview-r12b retire-after=never
// UIREVIEW-R12b-input-presets: Labs-off hides Band setup; Labs-on opens the Multi-input dialog; shots + layout metrics (3 themes x 2 sizes).
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const SIZES = [process.env.R12B_SIZE ?? '1366x768']
const THEMES = [['mirage', false], ['light', false], ['mirage', true]]
const results = []
const rec = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const setTheme = (skin, contrast) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; ${contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`

for (const size of SIZES) {
  const app = await startFresh({ port: 9411, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    for (let i = 0; i < 30 && !(await app.ev(`return !!document.querySelector('[data-hub="new-music"]')`)); i++) await wait(500)
    await wait(1500)
    await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
    for (let i = 0; i < 30 && !(await app.ev(`return !!document.querySelector('[data-testid="nm-create"]')`)); i++) await wait(500)
    await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
    await wait(3000)
    // Re-mount the recorder strip after the device opens (it reads status only at mount): switch Mix -> Arrange.
    let opened = null
    for (let i = 0; i < 6 && !opened?.ok; i++) {
      await app.ev(`return await window.api.audio.close()`)
      opened = await app.ev(`return await window.api.audio.debugNull(4)`)
      if (!opened?.ok) await wait(2000)
    }
    rec(`${size} null device opened (4 in)`, opened?.ok === true, opened)
    console.log('INFO status', JSON.stringify(await app.ev(`return await window.api.audio.rec.status()`)))
    await wait(1200)
    for (const label of ['Mix', 'Arrange']) {
      await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === ${JSON.stringify(label)}); b?.click(); await new Promise((r) => setTimeout(r, 900)); return !!b`)
    }
    rec(`${size} Labs off: no Band setup button`, (await app.ev(`return document.querySelectorAll('[data-testid="rec-band-setup"]').length`)) === 0)
    // Labs on, then force a re-render of the recorder strip by a mixer-wide event (re-open via status refresh).
    await app.ev(`localStorage.setItem('montage.labs.flags', JSON.stringify({ 'labs.inputPresets': true })); return true`)
    await wait(1800)
    let present = await app.ev(`return document.querySelectorAll('[data-testid="rec-band-setup"]').length`)
    if (!present) { // re-render fallback: reload the renderer is not needed if status poll re-rendered; report either way
      await wait(2000)
      present = await app.ev(`return document.querySelectorAll('[data-testid="rec-band-setup"]').length`)
    }
    rec(`${size} Labs on: Band setup button present`, present > 0, present)
    await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 1500)); document.querySelector('[data-testid="rec-band-setup"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 500)); return true`)
    if (!present) { await app.shot(path.join(shotsDir, `uireview-r12b-nobutton-${size}.png`)); continue }
    // The recorder strip only learns deviceInputs from pushed status events; a configure call triggers one.
    console.log('INFO configure([]) ->', JSON.stringify(await app.ev(`return await window.api.audio.rec.configure([])`)))
    await wait(1500)
    if ((await app.ev(`return document.querySelector('[data-testid="rec-band-setup"]')?.disabled`)) !== false) {
      console.log('INFO still disabled with 0 tracks; configuring 4 monos to push status')
      await app.ev(`return await window.api.audio.rec.configure([[0],[1],[2],[3]])`)
      await wait(1500)
    }
    console.log('INFO tools text:', JSON.stringify(await app.ev(`return document.querySelector('[data-testid="mixer-tools"]')?.innerText.slice(0, 600)`)))
    console.log('INFO available:', JSON.stringify(await app.ev(`return await window.api.audio.rec.available()`)))
    const btn = await app.ev(`const b = document.querySelector('[data-testid="rec-band-setup"]'); const r = b.getBoundingClientRect(); return { disabled: b.disabled, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vis: r.right <= innerWidth && r.bottom <= innerHeight, setup: !!document.querySelector('[data-testid="rec-setup"]') }`)
    rec(`${size} Band setup button enabled + visible`, btn && !btn.disabled && btn.vis, btn)
    await app.shot(path.join(shotsDir, `uireview-r12b-strip-${size}.png`))
    await app.ev(`document.querySelector('[data-testid="rec-band-setup"]').click(); await new Promise((r) => setTimeout(r, 700)); return true`)
    const dlg = await app.ev(`
      const d = document.querySelector('.multi-input-setup') ?? document.querySelector('[role=dialog]')
      if (!d) return null
      const r = d.getBoundingClientRect()
      const g = document.querySelector('[data-testid="multi-input-grid"]')
      const gr = g.getBoundingClientRect()
      const rows = document.querySelectorAll('[data-testid="multi-input-row"]').length
      const clipped = [...d.querySelectorAll('select, input, button')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => (e.getAttribute('aria-label') || e.dataset.testid || e.textContent || e.tagName).slice(0, 30))
      const fo = document.activeElement
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight, gridScrollH: g.scrollHeight, gridClientH: g.clientHeight, gridScrollW: g.scrollWidth, gridClientW: g.clientWidth, rows, clipped, focusIn: d.contains(fo), focus: fo ? (fo.dataset.testid || fo.tagName) : null, title: d.querySelector('h1,h2,h3,[class*=title]')?.textContent ?? null, labelledby: d.getAttribute('aria-labelledby'), ariaModal: d.getAttribute('aria-modal') }`)
    rec(`${size} dialog opens`, !!dlg, dlg)
    if (!dlg) continue
    rec(`${size} dialog inside viewport`, dlg.x >= 0 && dlg.y >= 0 && dlg.x + dlg.w <= dlg.vw && dlg.y + dlg.h <= dlg.vh, { x: dlg.x, y: dlg.y, w: dlg.w, h: dlg.h })
    rec(`${size} grid no horizontal scroll`, dlg.gridScrollW <= dlg.gridClientW + 1, { sw: dlg.gridScrollW, cw: dlg.gridClientW })
    console.log('INFO', size, 'clipped controls:', JSON.stringify(dlg.clipped), 'focus:', dlg.focus, 'focusInDialog:', dlg.focusIn)
    for (const [skin, contrast] of THEMES) {
      const label = contrast ? 'hc' : skin
      await app.ev(setTheme(skin, contrast))
      await app.shot(path.join(shotsDir, `uireview-r12b-dialog-${label}-${size}.png`))
    }
    // Interaction: pair row 0, save preset, keyboard Tab order head, Escape closes.
    await app.ev(setTheme('mirage', false))
    await app.ev(`document.querySelector('[data-testid="multi-input-pair"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
    const afterPair = await app.ev(`return { rows: document.querySelectorAll('[data-testid="multi-input-row"]').length, ch: [...document.querySelectorAll('.multi-input-ch')].map((e) => e.textContent) }`)
    rec(`${size} pair merges two monos`, afterPair.rows === 3, afterPair)
    await app.ev(`document.querySelector('[data-testid="multi-input-preset-save"]').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
    const note = await app.ev(`return document.querySelector('[data-testid="multi-input-note"]')?.textContent ?? null`)
    rec(`${size} save preset shows note`, !!note, note)
    await app.shot(path.join(shotsDir, `uireview-r12b-saved-mirage-${size}.png`))
    await app.ev(`document.querySelector('[data-testid="multi-input-create"]').click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
    const after = await app.ev(`return { note: document.querySelector('[data-testid="multi-input-note"]')?.textContent ?? null, err: document.querySelector('[data-testid="multi-input-error"]')?.textContent ?? null }`)
    rec(`${size} create tracks gives note or error`, !!(after.note || after.err), after)
    await app.shot(path.join(shotsDir, `uireview-r12b-created-mirage-${size}.png`))
    const tabs = []
    await app.ev(`document.querySelector('[data-testid="multi-input-name"]').focus(); return true`)
    for (let i = 0; i < 6; i++) {
      await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })); return true`)
      tabs.push(await app.ev(`const e = document.activeElement; return e ? (e.dataset.testid || e.getAttribute('aria-label') || e.tagName) : null`))
    }
    console.log('INFO', size, 'synthetic-tab focus trail (informational):', JSON.stringify(tabs))
    await app.ev(`(document.activeElement ?? document).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
    let closed = await app.ev(`return !document.querySelector('[data-testid="multi-input-grid"]')`)
    rec(`${size} Escape closes dialog`, closed)
    if (!closed) await app.ev(`document.querySelector('[data-testid="multi-input-close"]')?.click(); return true`)
  } catch (e) { rec(`${size} no exception`, false, String(e)) }
  await app.close?.()
}
const failed = results.filter((r) => !r.pass).length
console.log(failed ? `${failed} FAILED` : 'ALL PASS')
process.exit(failed ? 1 : 0)
