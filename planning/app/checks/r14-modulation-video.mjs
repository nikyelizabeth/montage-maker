// check: regression owner=R14-modulation-video-b retire-after=never
// "Modulate picture" (Labs labs.pictureModulation) in the Music Video studio's Modulation dialog: hidden with the flag off,
// shown on every modulator card with it on; notices (single layer not drawn yet, audio follower, switched off); adding a
// picture setting is one command; Ctrl K finds "Modulate picture…" and opens the dialog. Shots in 7 themes at 100% and 150%.
// Fresh isolated profile, desktop window mode. Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r14-modulation-video.mjs 1366x768
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
// The empty music section of shared/music/model.ts (emptyMusicSection); hw.ps1 runs plain node, so no .ts import here.
const emptySection = () => ({ version: 1, sampleRate: 48000, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], tracks: [], master: { gainDb: 0 }, markers: [] })

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1366x768'
const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' },
  { id: 'light', skin: 'light' }, { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true }
]
const SCALES = [100, 150]
const look = (t, scale) => `const r = document.documentElement; r.style.zoom = ${scale === 100 ? "''" : `'${scale / 100}'`}; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); window.dispatchEvent(new Event('resize')); await new Promise((x) => setTimeout(x, 600)); return true`
const labs = (on) => `const k = 'montage.labs.flags'; let v = {}; try { v = JSON.parse(localStorage.getItem(k) || '{}') } catch {} v['labs.pictureModulation'] = ${on}; localStorage.setItem(k, JSON.stringify(v)); window.dispatchEvent(new CustomEvent('montage-labs-changed', { detail: v })); await new Promise((r) => setTimeout(r, 400)); return true`
const toMusicVideo = `let b = document.querySelector('[data-studio="combined"]')
  if (!b) { const t = [...document.querySelectorAll('button')].find((x) => /switch Studio/i.test(x.getAttribute('aria-label') || '')); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^(Music Video|Combined)/.test(x.textContent.trim())) } }
  if (!b) return { switched: false }
  b.click(); await new Promise((r) => setTimeout(r, 1200))
  ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500))
  const t = document.querySelector('.mixer-drawer-toggle'); if (t && t.getAttribute('aria-expanded') !== 'true') t.click(); await new Promise((r) => setTimeout(r, 700))
  const full = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Full mixer…'); full?.click(); await new Promise((r) => setTimeout(r, 1200))
  return { switched: true, full: !!full, panel: !!document.querySelector('.mixer-panel [data-testid="mixer-song"]') }`
const DLG = '[data-testid="modulation-dialog"]'
const MOD_BTN = '.mixer-panel [data-testid="mixer-song"] [data-testid="mixer-modulation"]'

const app = await startFresh({ port: size === '1366x768' ? 9431 : 9432, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_WINDOW_MODE: 'desktop' } })
const out = { size, shots: [] }
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600)) }
async function poll(body, timeout = 8000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const shot = async (name) => { const f = path.join(shotsDir, `r14-modulation-video-${name}-${size}.png`); await app.shot(f); out.shots.push(path.basename(f)) }
const openDialog = async () => {
  if (await app.ev(`return !!document.querySelector('${DLG}')`)) return true
  await app.ev(`document.querySelector('${MOD_BTN}')?.scrollIntoView({ block: 'nearest' }); document.querySelector('${MOD_BTN}')?.click(); return true`)
  return poll(`return !!document.querySelector('${DLG}')`, 5000)
}
const closeDialog = () => app.ev(`const d = document.querySelector('${DLG}')?.closest('[role="dialog"]'); d?.querySelector('[aria-label*="lose" i]')?.click(); await new Promise((r) => setTimeout(r, 400)); return !document.querySelector('${DLG}')`)
const picture = `return [...document.querySelectorAll('${DLG} [data-testid="mod-card"]')].map((c) => ({ id: c.dataset.modId, section: !!c.querySelector('[data-testid="mod-picture"]'), rows: [...c.querySelectorAll('[data-testid="mod-picture-row"]')].map((r) => ({ name: r.querySelector('.mod-target-name')?.textContent, why: r.querySelector('[data-testid="mod-picture-why"]')?.textContent?.trim() ?? null })), add: !!c.querySelector('[data-testid="mod-picture-add"]'), follower: c.querySelector('[data-testid="mod-picture-follower"]')?.textContent?.trim() ?? null }))`
const geometry = `const d = document.querySelector('${DLG}').closest('[role="dialog"]') ?? document.querySelector('${DLG}'); const r = d.getBoundingClientRect(); const l = document.querySelector('${DLG} .mod-list')
  const rows = [...document.querySelectorAll('${DLG} [data-testid="mod-picture-row"]')].map((x) => { const b = x.getBoundingClientRect(), c = x.closest('.mod-card').getBoundingClientRect(); return b.left >= c.left - 0.5 && b.right <= c.right + 0.5 })
  const z = parseFloat(document.documentElement.style.zoom || '1')
  // getBoundingClientRect is already in zoomed window pixels (150%: a 620 px dialog measures 930)
  return { inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, hScroll: l.scrollWidth > l.clientWidth + 1, rowsInCards: rows.every(Boolean), rows: rows.length, dialog: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], win: [innerWidth, innerHeight], z }`

try {
  await wait(1500)
  const file = app.path('r14mv.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  const s = emptySection()
  s.tracks = [{ id: 't1', type: 'audio', name: 'Beat', gainDb: 0, pan: 0, mute: false, solo: false, color: '#2ec4b6', clips: [] }]
  s.loop = { start: 0, end: 4 * s.sampleRate, enabled: true }
  s.modulators = [
    { id: 'm-step', name: 'Step sequence 1', kind: 'step', bipolar: false, stepBeats: 1, steps: [0, 1], targets: [] },
    { id: 'm-off', name: 'LFO 1', kind: 'lfo', bipolar: true, shape: 'sine', rateHz: 1, enabled: false, targets: [] },
    { id: 'm-fol', name: 'Audio follower 1', kind: 'follower', bipolar: false, source: { track: 't1' }, targets: [] }
  ]
  s.visualModulation = [
    { modulator: 'm-step', layer: 'output', prop: 'opacity', depth: -0.5 },
    { modulator: 'm-step', layer: 'p1', prop: 'scale', depth: 0.2 },
    { modulator: 'm-off', layer: 'output', prop: 'blur', depth: 0.2 }
  ]
  project.music = s
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1200)
  await app.ev(labs(false))
  const sw = await app.ev(toMusicVideo)
  check('Music Video full mixer shows the song mix', sw?.switched && sw.panel, sw)

  // flag off: the dialog has no picture section
  check('Modulation… opens in Music Video', await openDialog())
  out.off = await app.ev(picture)
  check('Labs off: no "Modulate picture" anywhere', out.off?.length === 3 && out.off.every((c) => !c.section), out.off)
  await closeDialog()

  // flag on
  await app.ev(labs(true))
  check('dialog opens again', await openDialog())
  out.on = await app.ev(picture)
  const card = (id) => out.on?.find((c) => c.id === id)
  check('Labs on: every card has the picture section', out.on?.length === 3 && out.on.every((c) => c.section), out.on)
  check('step card: Picture · Opacity plays; the single-layer row says it is not drawn yet', card('m-step')?.rows.some((r) => r.name === 'Picture · Opacity' && !r.why) && card('m-step')?.rows.some((r) => /^Layer p1/.test(r.name) && /single video layer/i.test(r.why ?? '')), card('m-step'))
  check('switched-off LFO: its blur row has a notice', card('m-off')?.rows.some((r) => /Blur/.test(r.name) && !!r.why), card('m-off'))
  check('audio follower: notice instead of the picture picker', /audio follower cannot move picture/i.test(card('m-fol')?.follower ?? '') && !card('m-fol')?.add, card('m-fol'))
  // add Saturation on the step card (one setVisualModulation command)
  out.added = await app.ev(`const sel = document.querySelector('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture-add"] select') ?? document.querySelector('${DLG} [data-mod-id="m-step"] select[data-testid="mod-picture-add"]')
    if (!sel) return { sel: false }
    const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, 'saturation'); sel.dispatchEvent(new Event('change', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 600))
    return { sel: true, rows: [...document.querySelectorAll('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture-row"] .mod-target-name')].map((x) => x.textContent) }`)
  check('choosing Saturation adds a "Picture · Saturation" row', out.added?.rows?.includes('Picture · Saturation'), out.added)
  out.undo = await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return [...document.querySelectorAll('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture-row"] .mod-target-name')].map((x) => x.textContent)`)
  out.undoNote = 'Ctrl+Z while the dialog is open (informational; undo naming is unit-tested)'

  for (const scale of SCALES) for (const t of THEMES) {
    await app.ev(look(t, scale))
    await app.ev(`const c = document.querySelector('${DLG} [data-mod-id="m-step"] [data-testid="mod-picture"]'); c?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); return true`)
    const g = await app.ev(geometry)
    check(`${t.id} ${scale}%: dialog inside the window, rows inside their cards, no sideways scroll`, g?.inside && g.rowsInCards && !g.hScroll, g)
    await shot(`${t.id}${scale === 150 ? '-150' : ''}`)
  }
  await app.ev(look(THEMES[0], 100))
  await closeDialog()

  // Ctrl K: the command is found and opens the dialog
  out.ctrlk = await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700))
    const input = document.querySelector('[role="dialog"] input[type="search"], [role="dialog"] input[type="text"], [role="combobox"]')
    if (!input) return { input: false }
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(input, 'Modulate picture'); input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 600))
    const hit = [...document.querySelectorAll('[role="option"], [role="dialog"] li, [role="dialog"] button')].find((x) => /Modulate picture/.test(x.textContent))
    return { input: true, hit: hit?.textContent?.trim().slice(0, 80) ?? null }`)
  await shot('ctrlk-mirage')
  out.ctrlkRun = await app.ev(`const hit = [...document.querySelectorAll('[role="option"], [role="dialog"] li, [role="dialog"] button')].find((x) => /Modulate picture/.test(x.textContent)); hit?.click(); await new Promise((r) => setTimeout(r, 800)); return !!document.querySelector('${DLG}')`)
  check('Ctrl K finds "Modulate picture…" and it opens Modulation', !!out.ctrlk?.hit && out.ctrlkRun, { ...out.ctrlk, opened: out.ctrlkRun })
} catch (e) {
  check('no exception', false, String(e?.stack ?? e))
} finally {
  out.passAll = results.every((r) => r.pass)
  out.results = results
  fs.writeFileSync(path.join(shotsDir, `r14-modulation-video-${size}.json`), JSON.stringify(out, null, 2))
  console.log(out.passAll ? 'passAll' : 'FAILED')
  await app.stop()
}
process.exit(out.passAll ? 0 : 1)
