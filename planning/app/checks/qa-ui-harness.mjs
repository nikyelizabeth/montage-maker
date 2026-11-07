// qa:ui harness stage (UX-ui-qa-gate). Started by `npm run qa:ui` (scripts/qa-ui/run.mjs) or directly:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/qa-ui-harness.mjs [--matrix=pr|nightly] [--update-baselines]
// Per size x scale it starts an isolated app (MM_TEST_WINDOW_SIZE / MM_TEST_DPR), opens a fixture project, then for each theme walks the
// reachable surfaces: screenshot vs baseline (test/ui/baselines/<id>.png), axe-core, fixed elements inside the viewport, toolbars not
// clipped, focusable controls named and with a focus ring. Writes planning/app/shots/qa-ui/results.json in the run.mjs result format.
// A surface that cannot be reached is reported "untested" (never "pass"). Dev-only: nothing is added to the app.
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { decodePng, diffImages } from '../../../scripts/qa-ui/png.mjs'

const args = process.argv.slice(2)
const matrix = (args.find((a) => a.startsWith('--matrix=')) ?? '--matrix=pr').slice(9)
const update = args.includes('--update-baselines')
const outDir = path.join(shotsDir, 'qa-ui')
const baseDir = path.join(process.cwd(), 'test', 'ui', 'baselines')
mkdirSync(outDir, { recursive: true })
mkdirSync(baseDir, { recursive: true })

// Themes: skin -> [skin, high contrast]. Light is the only light-based skin; the rest are dark-based (styles.css).
const T = (id, skin, contrast = false) => ({ id, skin, contrast })
const PR = { themes: [T('mirage', 'mirage'), T('light', 'light'), T('hc', 'mirage', true)], sizes: ['1366x768', '1920x1080'], scales: [1, 1.5] }
const NIGHTLY = { themes: [T('mirage', 'mirage'), T('studio', 'studio'), T('hardware', 'hardware'), T('light', 'light'), T('gray', 'gray'), T('pink', 'pink'), T('hc', 'mirage', true), T('hc-light', 'light', true)], sizes: ['1366x768', '1920x1080', '3440x1440'], scales: [1, 1.5] }
const SMOKE = { themes: [T('mirage', 'mirage'), T('light', 'light')], sizes: ['1366x768'], scales: [1] } // quick self-check of the harness, never a release run
const M = matrix === 'nightly' ? NIGHTLY : matrix === 'smoke' ? SMOKE : PR

// Surfaces: a navigation step run in the page; returns true when the surface is showing. Anything else = "not reachable".
// At narrow widths the Workspace tabs and the Studio switch collapse into menus (Header layout.tabs / layout.studio === 'menu'): open the menu, click the item.
const sleep = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const menuPick = (triggerRe, itemRe) => `${sleep} const t = [...document.querySelectorAll('header button[aria-label]')].find((x) => /${triggerRe}/i.test(x.getAttribute('aria-label'))); if (!t) return false; t.click(); await sleep(400); const it = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /${itemRe}/i.test(x.textContent.trim())); if (!it) { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return false } it.click(); await sleep(1000); return true`
// Command Search (Ctrl+Shift+P, the real shortcut): type a query, click the first enabled result matching the label. Commands only, nothing is typed into a project.
const palette = (q, labelRe) => `${sleep} document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await sleep(600); const i = document.querySelector('input[aria-label="Search commands"]'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(q)}); i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(500); const o = [...document.querySelectorAll('[role="option"]')].find((x) => /${labelRe}/i.test(x.textContent.trim()) && x.getAttribute('aria-disabled') !== 'true'); if (!o) { i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return false } o.click(); await sleep(1200); return true`
const nav = (re) => `${sleep} const b = [...document.querySelectorAll('nav[aria-label="Workspace"] button')].find((x) => /${re}/i.test(x.textContent.trim())); if (!b) { ${menuPick('^Workspace', re).replace('const sleep = (ms) => new Promise((r) => setTimeout(r, ms));', '')} } b.click(); await sleep(900); return true`
const studio = (m, label) => `const b = document.querySelector('[data-studio="${m}"]'); if (b) { if (b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 2500)); return true } ${menuPick('switch Studio', label).replace('await sleep(1000)', 'await sleep(2500)')}`
// Close an open dialog: its Close/Done/Cancel button when it has one, else Escape on the dialog itself.
const closeDialog = `const d = document.querySelector('[role="dialog"], [role="alertdialog"]'); if (d) { const b = [...d.querySelectorAll('button')].find((x) => /^(close|done|cancel|×|✕)$/i.test(x.textContent.trim()) || /^close$/i.test(x.getAttribute('aria-label') ?? '')); if (b) b.click(); else d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) } await new Promise((r) => setTimeout(r, 600)); return !document.querySelector('[role="dialog"], [role="alertdialog"]')`
const pressEsc = `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`
const SURFACES = [
  { id: 'home', go: palette('Home', '^Home') }, // command file.home (Home is not a workspace tab)
  { id: 'video', go: `const r = await (async () => { ${nav('^Montage')} })(); ${studio('video', 'Video')}` },
  { id: 'music', go: studio('music', 'Music') },
  { id: 'combined', go: studio('combined', 'Combined') },
  { id: 'library', go: nav('^Library') },
  { id: 'convert', go: nav('^Convert') },
  { id: 'split', go: nav('^Split') },
  { id: 'jobs', go: nav('^Jobs') },
  { id: 'browser', go: nav('^Browser') },
  // Command Search is Ctrl+Shift+P (Ctrl K is the timeline blade key); the key goes to document.body like a real press with nothing focused.
  { id: 'dialog-command-search', go: `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return !!document.querySelector('[role="dialog"][aria-label="Command Search"]')` },
  { id: 'dialog-close', go: pressEsc, silent: true },
  { id: 'settings', go: palette('Preferences', '^Preferences'), close: closeDialog },
  { id: 'profile', go: palette('Profile', '^Profile'), close: closeDialog },
  { id: 'player', go: palette('Media Player', '^Open Media Player'), close: palette('Player: close', '^Player: close') },
  { id: 'back-to-montage', go: nav('^Montage'), silent: true }
]
// Not present in this build: no command, window or feature flag exists for them (grep of src/shared/commands.ts and src/shared/testHooks.ts, 2026-11-07).
// They are reported "untested: not present" (medium) so the gap stays visible and a later release that adds them must drive them here.
const NOT_PRESENT = ['login', 'live', 'capture', 'image', 'documents']
const NOT_DRIVEN = [] // drivers now live in drivers() below (UX-ui-qa-gate-d cp1)

const results = []
const add = (stage, id, status, severity, detail = '') => results.push({ stage, id, status, severity, detail })

const AXE = readFileSync(path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
// Freeze time-based paint (animations, transitions, caret) so identical runs give identical pixels (checkpoint 4 flake pass, docs/FLAKY.md).
const FREEZE = `if (!document.getElementById('qa-freeze')) { const s = document.createElement('style'); s.id = 'qa-freeze'; s.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; scroll-behavior: auto !important }'; document.head.appendChild(s) }`
const setTheme = (t) => `${FREEZE}; const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`

const AXE_RUN = `if (!window.axe) { (0, eval)(${JSON.stringify(AXE)}) } const r = await window.axe.run(document, { resultTypes: ['violations'] }); return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0]?.target?.join(' ').slice(0, 80) }))`
const GEOMETRY = `const vw = innerWidth, vh = innerHeight; const out = { fixedOutside: [], clippedBars: [], unnamed: 0, noRing: [] }
const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' }
for (const e of document.querySelectorAll('body *')) { if (getComputedStyle(e).position !== 'fixed' || !vis(e)) continue; const r = e.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) out.fixedOutside.push((e.className?.toString?.() || e.tagName).slice(0, 50)) }
for (const e of document.querySelectorAll('header, [role="toolbar"], [class*="toolbar"], nav')) { if (!vis(e)) continue; if (e.scrollWidth > e.clientWidth + 2 && !/auto|scroll/.test(getComputedStyle(e).overflowX) && !e.querySelector('[aria-label*="More" i], [title*="More" i], [aria-haspopup]')) out.clippedBars.push((e.className?.toString?.() || e.tagName).slice(0, 50) + ' ' + e.scrollWidth + '>' + e.clientWidth) }
const tab = [...document.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((e) => !e.disabled && vis(e))
for (const e of tab) if (!(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.title || e.textContent.trim() || e.labels?.length || e.placeholder)) out.unnamed++
for (const e of tab.slice(0, 30)) { e.focus(); const s = getComputedStyle(e); if (document.activeElement === e && s.outlineStyle === 'none' && s.boxShadow === 'none') out.noRing.push((e.className?.toString?.() || e.tagName).slice(0, 40)) }
document.activeElement?.blur?.(); return out`

async function compare(id, file) {
  const base = path.join(baseDir, `${id}.png`)
  if (update || !existsSync(base)) {
    if (!update) { add('visual', id, 'fail', 'medium', 'no baseline: run `npm run qa:ui -- --update-baselines` and commit test/ui/baselines'); return }
    copyFileSync(file, base)
    add('visual', id, 'pass', 'info', 'baseline written')
    return
  }
  const d = diffImages(decodePng(readFileSync(base)), decodePng(readFileSync(file)), 8)
  const pct = (d.ratio * 100).toFixed(2)
  if (d.sizeMismatch) add('visual', id, 'fail', 'high', 'screenshot size differs from baseline')
  else if (d.ratio > 0.02) add('visual', id, 'fail', 'high', `${pct}% of pixels differ (limit 2%)`)
  else if (d.ratio > 0.002) add('visual', id, 'fail', 'medium', `${pct}% of pixels differ (limit 0.2%)`)
  else add('visual', id, 'pass', 'info')
}

let port = 9380
const driversOnly = args.includes('--drivers-only') // quick loop while writing/fixing the drivers; results.json then holds only the driver rows
for (const size of driversOnly ? [] : M.sizes) {
  for (const scale of M.scales) {
    const tag = `${size}@${Math.round(scale * 100)}`
    let app
    try {
      app = await startFresh({ port: port++, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(scale) } })
      const f = await app.makeProject({ name: 'qa-ui', panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }, { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }], sceneLength: 4 })
      await app.open(f)
      await wait(1500)
      for (const t of M.themes) {
        await app.ev(setTheme(t))
        for (const s of SURFACES) {
          const id = `${s.id}-${t.id}-${tag}`
          let ok = false
          try { ok = await app.ev(s.go, 15000) } catch (e) { ok = false }
          if (s.silent) continue
          if (!ok) { add('visual', id, 'untested', 'medium', `surface "${s.id}" not reachable in this window/size`); continue }
          const file = path.join(outDir, `${id}.png`)
          await app.shot(file)
          await compare(id, file)
          if (scale === 1) {
            const ax = await app.ev(AXE_RUN, 60000).catch((e) => [{ id: 'axe-error', impact: 'serious', n: 1, sample: String(e.message).slice(0, 80) }])
            const crit = ax.filter((v) => v.impact === 'critical').length
            add('a11y', `axe ${id}`, ax.length ? 'fail' : 'pass', crit ? 'critical' : 'high', ax.map((v) => `${v.id}(${v.impact},${v.n}) ${v.sample}`).join('; '))
          }
          const g = await app.ev(GEOMETRY, 20000)
          if (s.close) await app.ev(s.close, 15000).catch(() => {})
          add('layout', `fixed elements inside viewport ${id}`, g.fixedOutside.length ? 'fail' : 'pass', 'high', g.fixedOutside.join('; '))
          add('layout', `no clipped toolbar items ${id}`, g.clippedBars.length ? 'fail' : 'pass', 'high', g.clippedBars.join('; '))
          add('keyboard', `controls named + focus ring ${id}`, g.unnamed || g.noRing.length ? 'fail' : 'pass', 'medium', `${g.unnamed} unnamed; no ring: ${g.noRing.slice(0, 5).join(', ')}`)
        }
      }
      // Component gallery: the editor window is pointed at ?view=ui-gallery (a pure view of the shared library).
      for (const t of M.themes) {
        const id = `gallery-${t.id}-${tag}`
        try {
          await app.ev(`location.search = '?view=ui-gallery'; return true`, 8000).catch(() => true)
          await wait(2500)
          await app.ev(setTheme(t))
          const file = path.join(outDir, `${id}.png`)
          await app.shot(file)
          await compare(id, file)
        } catch (e) { add('visual', id, 'untested', 'medium', `gallery not reachable: ${String(e.message).slice(0, 100)}`) }
      }
    } catch (e) {
      add('harness', `launch ${tag}`, 'fail', 'high', String(e.message).slice(0, 300))
    } finally {
      await app?.stop().catch(() => {})
    }
  }
}
for (const n of NOT_PRESENT) add('harness', `${n} (untested: not present in this build)`, 'untested', 'medium', 'no command, window or feature flag exists for it yet')

// ---- Drivers (UX-ui-qa-gate-d cp1): pop-out + dock + restore, undo/redo through the real shortcuts. One app, 1920x1080, a project with a video clip. ----
const keyJs = (key, code, mods) => `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, code: ${JSON.stringify(code)}, ctrlKey: true, altKey: ${!!mods.alt}, shiftKey: ${!!mods.shift}, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 700)); return true`
const PROJECT_JSON = `return JSON.stringify(window.__mmPreview.project)`
const LAYOUT_JSON = `const s = await window.api.getSettings(); return JSON.stringify({ ui: s.ui ?? null, detached: [...(await window.api.workspace.state())].sort() })`
async function drivers() {
  let app
  try {
    app = await startFresh({ port: port++, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1920x1080', MM_TEST_DPR: '1' } })
    const f = await app.makeProject({ name: 'qa-ui-drv', panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { kind: 'video', width: 640, height: 360, naturalDuration: 6 } }, { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }], sceneLength: 4 })
    await app.open(f)
    await wait(2500)
    await app.ev(`${FREEZE}; return true`)
    await app.ev(`const b = [...document.querySelectorAll('.mode-switch button')].find((x) => x.textContent.trim().startsWith('Advanced')); b?.click(); await new Promise((r) => setTimeout(r, 900)); return !!b`)
    await app.ev(nav('^Montage'), 15000).catch(() => {})
    // 1. pop-out + dock + restore
    try {
      const pj0 = await app.ev(PROJECT_JSON), ly0 = await app.ev(LAYOUT_JSON)
      const popped = await app.ev(`const ok = await window.api.workspace.popOut('properties'); await new Promise((r) => setTimeout(r, 3000)); return { ok, state: await window.api.workspace.state() }`, 20000)
      const winOpen = (await app.targets()).some((t) => /#popout|#view|[?&]view=/i.test(t.url))
      await app.ev(`await window.api.workspace.dock('properties'); await new Promise((r) => setTimeout(r, 2500)); return true`, 20000)
      const pj1 = await app.ev(PROJECT_JSON), ly1 = await app.ev(LAYOUT_JSON)
      const detail = `popOut=${popped.ok} window=${winOpen} state=${JSON.stringify(popped.state)}; project ${pj0 === pj1 ? 'same' : 'DIFFERS'}; layout ${ly0 === ly1 ? 'same' : 'DIFFERS'}`
      add('driver', 'popout-dock-restore', popped.ok && winOpen && pj0 === pj1 && ly0 === ly1 ? 'pass' : 'fail', 'high', detail)
    } catch (e) { add('driver', 'popout-dock-restore', 'fail', 'high', String(e.message).slice(0, 200)) }
    // 2. undo / redo with the real keys (Ctrl+Z, Ctrl+Shift+Z): add title, add transition, clip volume
    const step = async (id, action) => {
      try {
        const before = await app.ev(PROJECT_JSON)
        await action()
        const after = await app.ev(PROJECT_JSON)
        if (after === before) { add('driver', id, 'fail', 'high', 'the action did not change the project'); return }
        await app.ev(keyJs('z', 'KeyZ', {}))
        const undone = await app.ev(PROJECT_JSON)
        await app.ev(keyJs('Z', 'KeyZ', { shift: true }))
        const redone = await app.ev(PROJECT_JSON)
        const okU = undone === before, okR = redone === after
        add('driver', id, okU && okR ? 'pass' : 'fail', 'high', `after undo ${okU ? 'equals before' : 'DIFFERS from before'}; after redo ${okR ? 'equals after' : 'DIFFERS from after'}`)
        if (!okU || !okR) { await app.ev(keyJs('z', 'KeyZ', {})) }
      } catch (e) { add('driver', id, 'fail', 'high', String(e.message).slice(0, 200)) }
    }
    // Click the left (video) panel in the Preview until the selection is a clip; different spots, in case a title sits on one of them.
    const selectClip = () => app.ev(`const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const r = document.querySelector('canvas.preview-canvas')?.getBoundingClientRect(); if (!r) return false
for (const [fx, fy] of [[0.25, 0.5], [0.12, 0.2], [0.12, 0.85], [0.35, 0.15]]) { const cx = Math.round(r.x + r.width * fx), cy = Math.round(r.y + r.height * fy); const o = { clientX: cx, clientY: cy, bubbles: true, button: 0, pointerId: 1, isPrimary: true }; const el = document.elementFromPoint(cx, cy); for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new (t.startsWith('pointer') ? PointerEvent : MouseEvent)(t, o)); await sleep(700); if ((window.__mmSel?.get?.() ?? []).some((k) => !/text/i.test(k))) return true } return false`)
    await step('undo-redo add title', () => app.ev(keyJs('t', 'KeyT', { alt: true })))
    await selectClip()
    await step('undo-redo add transition', async () => {
      const sel = await app.ev(`return window.__mmSel?.get?.() ?? null`).catch(() => null)
      console.log('transition: selection', JSON.stringify(sel))
      await app.ev(keyJs('r', 'KeyR', { alt: true }))
    })
    await selectClip()
    await step('undo-redo clip volume', () => app.ev(`const i = document.querySelector('[data-testid="clip-volume"]'); if (!i) throw new Error('no clip volume slider (clip not selected?)'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '-6'); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`))
  } catch (e) {
    for (const id of ['popout-dock-restore', 'undo-redo add title', 'undo-redo add transition', 'undo-redo clip volume']) if (!results.some((r) => r.id === id)) add('driver', id, 'fail', 'high', `driver app did not start: ${String(e.message).slice(0, 200)}`)
  } finally { await app?.stop().catch(() => {}) }
}
await drivers()
void NOT_DRIVEN
writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 2))
console.log(`harness: ${results.length} results, ${results.filter((r) => r.status === 'fail').length} fail, ${results.filter((r) => r.status === 'untested').length} untested`)
