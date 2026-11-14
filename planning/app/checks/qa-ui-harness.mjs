// check: regression owner=qa-ui retire-after=never
// qa:ui harness stage (UX-ui-qa-gate). Started by `npm run qa:ui` (scripts/qa-ui/run.mjs) or directly:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/qa-ui-harness.mjs [--matrix=pr|nightly] [--update-baselines]
// Per size x scale it starts an isolated app (MM_TEST_WINDOW_SIZE / MM_TEST_DPR), opens a fixture project, then for each theme walks the
// reachable surfaces: screenshot vs baseline (test/ui/baselines/<id>.png), axe-core, fixed elements inside the viewport, toolbars not
// clipped, focusable controls named and with a focus ring. Writes planning/app/shots/qa-ui/results.json in the run.mjs result format.
// A surface that cannot be reached is reported "untested" (never "pass"). Dev-only: nothing is added to the app.
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import path from 'node:path'
import { tmpdir } from 'node:os'
import { mkdtempSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
// planning/ is a shared junction in lane B; hw.ps1 resolves to lane A. Keep the caller's build and helpers.
const repoArg = args.find((a) => a.startsWith('--repo='))
if (repoArg) process.chdir(repoArg.slice(7))
const { mergeResults, reservePortRanges } = await import(pathToFileURL(path.resolve('scripts/qa-ui/run.mjs')))
const { startFresh, shotsDir, wait } = await import('./lib/fresh.mjs')
const { decodePng, diffImages } = await import(pathToFileURL(path.resolve('scripts/qa-ui/png.mjs')))
if (args.includes('--coordinator')) {
  const groups = args.find((a) => a.startsWith('--groups=')).slice(9).split('/').map((g) => g.split(','))
  const dir = args.find((a) => a.startsWith('--results-dir=')).slice(14)
  mkdirSync(dir, { recursive: true })
  const reservation = await reservePortRanges(groups.length)
  await reservation.release()
  const outcomes = await Promise.allSettled(groups.map(async (group, i) => {
    const temp = mkdtempSync(path.join(tmpdir(), 'mm-qa-shard-'))
    const file = path.join(dir, `results-${i}.json`)
    rmSync(file, { force: true })
    const childArgs = args.filter((a) => a !== '--coordinator' && !a.startsWith('--groups='))
    childArgs.push(`--combos=${group.join(',')}`, `--result-file=${file}`, `--port=${reservation.ports[i]}`, ...(i ? ['--skip-common'] : []))
    await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [process.argv[1], ...childArgs], { env: { ...process.env, TEMP: temp, TMP: temp, TMPDIR: temp, MM_QA_FIXTURE_ROOT: process.env.MM_QA_FIXTURE_ROOT ?? tmpdir() }, stdio: 'inherit', windowsHide: true })
      child.on('error', reject)
      child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`shard ${i} exited ${code}`)))
    })
    return JSON.parse(readFileSync(file, 'utf8'))
  }))
  const failures = outcomes.filter((r) => r.status === 'rejected')
  if (failures.length) throw new AggregateError(failures.map((r) => r.reason), 'QA shards failed')
  writeFileSync(path.join(dir, 'results.json'), JSON.stringify(mergeResults(outcomes.map((r) => r.value)), null, 2))
  process.exit(0)
}
const selected = (args.find((a) => a.startsWith('--combos=')) ?? '').slice(9).split(',').filter(Boolean)
const common = !args.includes('--skip-common')
// Parallel windows occlude each other. Keep their timers/painting scheduled without changing shot preparation.
const launchArgs = ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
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
const menuPick = (triggerRe, itemRe) => `${sleep} const t = [...document.querySelectorAll('header button[aria-label]')].find((x) => /${triggerRe}/i.test(x.getAttribute('aria-label'))); if (!t) return false; t.click(); await sleep(400); const it = [...document.querySelectorAll('[role^="menuitem"]')].reverse().find((x) => /${itemRe}/i.test(x.textContent.trim().replace(/^[●•\\s]+/, ''))); if (!it) { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return false } it.click(); await sleep(1000); return true`
// Command Search (Ctrl+Shift+P, the real shortcut): type a query, click the first enabled result matching the label. Commands only, nothing is typed into a project.
const palette = (q, labelRe) => `${sleep} document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await sleep(600); const i = document.querySelector('input[aria-label="Search commands"]'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(q)}); i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(500); const o = [...document.querySelectorAll('[role="option"]')].find((x) => /${labelRe}/i.test(x.textContent.trim()) && x.getAttribute('aria-disabled') !== 'true'); if (!o) { i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return false } o.click(); await sleep(1200); return true`
const nav = (re) => `${sleep} const b = [...document.querySelectorAll('nav[aria-label="Workspace"] button')].find((x) => /${re}/i.test(x.textContent.trim())); if (!b) { ${menuPick('^(Workspace|Page:)', re).replace('const sleep = (ms) => new Promise((r) => setTimeout(r, ms));', '')} } b.click(); await sleep(900); return true`
const studio = (m, label) => `const b = document.querySelector('[data-studio="${m}"]'); if (b) { if (b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 2500)); return true } ${menuPick('switch Studio', label).replace('await sleep(1000)', 'await sleep(2500)')}`
// Close an open dialog: its Close/Done/Cancel button when it has one, else Escape on the dialog itself.
const closeDialog = `const d = document.querySelector('[role="dialog"], [role="alertdialog"]'); if (d) { const b = [...d.querySelectorAll('button')].find((x) => /^(close|done|cancel|×|✕)$/i.test(x.textContent.trim()) || /^close$/i.test(x.getAttribute('aria-label') ?? '')); if (b) b.click(); else d.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) } await new Promise((r) => setTimeout(r, 600)); return !document.querySelector('[role="dialog"], [role="alertdialog"]')`
const pressEsc = `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`
// Close through the real dock control, and verify that it has gone before continuing navigation.
const CLOSE_PLAYER = `const d = document.querySelector('.player-dock'); if (d) { const b = d.querySelector('button[aria-label="Close the player"], button[aria-label="Close player"]'); if (!b) throw new Error('Player close control missing'); b.click(); await new Promise((r) => setTimeout(r, 500)) } if (document.querySelector('.player-dock')) throw new Error('Player dock stayed open'); return true`
const SURFACES = [
  // Studio menu items are anchored: "Music Video Studio" (was "Combined Studio", UX-rename-combined-to-music-video) also matches /Video/ and /Music/.
  { id: 'video', go: `const r = await (async () => { ${nav('^Montage')} })(); ${studio('video', '^Video Studio$')}` },
  { id: 'music', go: studio('music', '^Music Studio$') },
  { id: 'combined', go: studio('combined', '^Music Video Studio$') },
  { id: 'library', go: nav('^Library') },
  { id: 'convert', go: nav('^Convert') },
  { id: 'split', go: nav('^Split') },
  { id: 'jobs', go: nav('^Jobs') },
  { id: 'browser', go: nav('^Browser') },
  // Home runs after the project surfaces: from Home the project tabs (Montage/Convert/Split/Jobs) and the Studio switch are gone. command file.home
  { id: 'home', go: palette('Home', '^Home') },
  // Command Search is Ctrl+Shift+P (Ctrl K is the timeline blade key); the key goes to document.body like a real press with nothing focused.
  { id: 'dialog-command-search', go: `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return !!document.querySelector('[role="dialog"][aria-label="Command Search"]')` },
  { id: 'dialog-close', go: pressEsc, silent: true },
  { id: 'settings', go: palette('Preferences', '^Preferences'), close: closeDialog },
  { id: 'profile', go: palette('Profile', '^Profile'), close: closeDialog },
  // Player is a page with its own tab in the Home nav (OP-2); the palette label is "Media Player", no "Open" prefix.
  { id: 'player', go: nav('^Player'), close: CLOSE_PLAYER },
  // From Home the Montage tab is not in the nav: use the command (workspace.montage). Leaves the next theme on the project surfaces.
  { id: 'back-to-montage', go: palette('Go to the Montage workspace', 'Montage'), silent: true }
]
// Not present in this build: no command, window or feature flag exists for them (grep of src/shared/commands.ts and src/shared/testHooks.ts, 2026-11-07).
// They are reported "untested: not present" (medium) so the gap stays visible and a later release that adds them must drive them here.
const NOT_PRESENT = ['login', 'live', 'capture', 'image', 'documents']
const NOT_DRIVEN = [] // drivers now live in drivers() below (UX-ui-qa-gate-d cp1)

const results = []
const timing = {} // ms per stage, printed at the end ("harness timing") so a slow run can be cut where it matters
const tick = (k, t0) => { timing[k] = (timing[k] ?? 0) + Date.now() - t0 }
const runStart = Date.now()
const add = (stage, id, status, severity, detail = '') => results.push({ stage, id, status, severity, detail })

const AXE = readFileSync(path.join(process.cwd(), 'node_modules', 'axe-core', 'axe.min.js'), 'utf8')
// Freeze time-based paint (animations, transitions, caret) so identical runs give identical pixels (checkpoint 4 flake pass, docs/FLAKY.md).
const FREEZE = `if (!document.getElementById('qa-freeze')) { const s = document.createElement('style'); s.id = 'qa-freeze'; s.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; scroll-behavior: auto !important }'; document.head.appendChild(s) }`
// Run-dependent text (measured data, not layout): the header's export-time estimate reads "Est. export: 1–4 s" or "up to 4 s" depending on what was measured so far
// (found by the diff bounding box of two identical runs, UX-ui-qa-gate-d cp0). Its text is replaced by a fixed one before the shot; the element and its place stay.
// The existing measured CPU/disk placeholders can be overwritten by React between STABILIZE and Page.captureScreenshot.
// Keep precisely those measurements stable through capture; preserve controls, errors, engine readiness and layout.
const FIX_MEASUREMENTS = `if (!window.__mmQaMeasurements) { const fix = () => { for (const e of document.querySelectorAll('.strip-cpu, .strip-disk, .library-empty .field > .muted.small')) { let text = null; if (e.classList.contains('strip-cpu')) text = 'CPU 0%'; else if (e.classList.contains('strip-disk')) text = 'Disk 0 GB free'; else if (/^[0-9.,]+ [KMGT]?B free on this drive$/.test(e.textContent.trim())) text = '100 GB free on this drive'; if (text !== null && e.textContent !== text) e.textContent = text } }; const observer = new MutationObserver(fix); observer.observe(document.body, { childList: true, subtree: true, characterData: true }); window.__mmQaMeasurements = observer; fix() }`
const STABILIZE = `${FIX_MEASUREMENTS}; { const a = document.activeElement; if (a && !a.closest('[role="dialog"], dialog, [aria-modal="true"]')) a.blur?.() } /* dialog autofocus ring is real app UI: kept */ await document.fonts.ready; { const imgs = [...document.images].filter((i) => i.currentSrc || i.src); const pending = imgs.filter((i) => !i.complete); if (pending.length) await Promise.race([Promise.all(pending.map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }) }))), new Promise((r) => setTimeout(r, 5000))]); await Promise.race([Promise.all(imgs.map((i) => (i.decode ? i.decode().catch(() => {}) : null))), new Promise((r) => setTimeout(r, 3000))]) } await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x))); for (const e of document.querySelectorAll('header *, [class*="export"]')) { if (e.children.length === 0 && /^Est\\. export:/.test(e.textContent.trim())) { const old = e.textContent.trim(); const b = e.closest('button'); e.textContent = 'Est. export: 2 s'; if (b?.getAttribute('aria-label')?.includes(old)) b.setAttribute('aria-label', b.getAttribute('aria-label').replace(old, 'Est. export: 2 s')) } } for (const e of document.querySelectorAll('.strip-cpu, .strip-disk')) { if (e.children.length === 0) e.textContent = e.classList.contains('strip-cpu') ? 'CPU 0%' : 'Disk 0 GB free' } return true`
// The real OS cursor may rest over the window and pop a native title tooltip: strip title attributes as they appear (aria-label keeps the name).
// (The app's own tooltip layer is .tip-pop, see src/renderer/src/help/tooltips.ts: hide it in the harness only.)
const NO_TITLES = `if (!window.__mmFixedDate) { window.__mmFixedDate = true; const RD = Date; const fixed = new RD(2026, 10, 8, 8, 1, 0).getTime(); window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed) } static now() { return fixed } } } if (!document.getElementById('mm-qa-notip')) { const st = document.createElement('style'); st.id = 'mm-qa-notip'; st.textContent = '.tip-pop{display:none !important}'; document.head.appendChild(st) }`
const setTheme = (t) => `${NO_TITLES}; ${FREEZE};const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`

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
  const where = d.bbox ? ` (region x${d.bbox.x0}-${d.bbox.x1} y${d.bbox.y0}-${d.bbox.y1})` : ''
  if (d.sizeMismatch) add('visual', id, 'fail', 'high', 'screenshot size differs from baseline')
  else if (d.ratio > 0.02) add('visual', id, 'fail', 'high', `${pct}% of pixels differ (limit 2%)${where}`)
  else if (d.ratio > 0.002) add('visual', id, 'fail', 'medium', `${pct}% of pixels differ (limit 0.2%)${where}`)
  else add('visual', id, 'pass', 'info')
}

let port = Number((args.find((a) => a.startsWith('--port=')) ?? '--port=9380').slice(7))
const onlyCombo = (args.find((a) => a.startsWith('--only=')) ?? '').slice(7) // e.g. --only=1920x1080@150: run just that size/scale combo
const driversOnly = args.includes('--drivers-only') // quick loop while writing/fixing the drivers; results.json then holds only the driver rows
for (const size of driversOnly ? [] : M.sizes) {
  for (const scale of M.scales) {
    const tag = `${size}@${Math.round(scale * 100)}`
    if (onlyCombo && onlyCombo !== tag) continue
    if (selected.length && !selected.includes(tag)) continue
    let app
    try {
      // Fixed synthetic input, not a mask: exercise the missing-folder state without random worker paths.
      // This path is never created or deleted. Reject an occupied fixture instead of using somebody's data.
      const missingLibrary = path.join(process.env.MM_QA_FIXTURE_ROOT ?? tmpdir(), 'mm-qa-fixtures', 'missing-library')
      if (existsSync(missingLibrary)) throw new Error(`QA missing-library fixture exists: ${missingLibrary}`)
      app = await startFresh({ initialSettings: { libraryDir: missingLibrary }, port: port++, args: launchArgs, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_NO_AUDIO_SERVICE: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(scale) } })
      const f = await app.makeProject({ name: 'qa-ui', panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }, { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }], sceneLength: 4 })
      await app.ev(`const r = await window.api.browser.do('prefs', { prefs: { homepageBlank: true, startup: 'blank' } }); if (!r.ok) throw new Error(r.error); return true`)
      await app.open(f)
      // Deterministic Home "Today" card. makeProject opens the f1 base project in a first process that is killed right
      // after the save; the app's localStorage (the f1 Today row) is flushed to disk lazily, so whether the row survived
      // was a race (two rows in the 2026-11-11 baselines, one row in later runs). Write the row the app records when it
      // opens f1 (same shape as store/todaySteps.ts), so every run shows the same two rows.
      await app.ev(`const st = await window.api.getSettings(); const f1 = (st?.ui?.recent ?? []).find((p) => /f1\\.montage\\.json$/.test(p)); if (!f1) return false;
for (const k of Object.keys(localStorage)) { if (!k.startsWith('mm.todaySteps.')) continue; const rows = JSON.parse(localStorage.getItem(k) || '[]').filter((r) => r && r.file !== f1); rows.push({ file: f1, name: 'f1', label: '1 gap in coverage', kind: 'coverage', focus: { kind: 'coverage' }, at: Date.now() - 1000 }); localStorage.setItem(k, JSON.stringify(rows)) } return true`)
      await wait(1500)
      for (const t of M.themes) {
        await app.ev(setTheme(t))
        for (const s of SURFACES) {
          const id = `${s.id}-${t.id}-${tag}`
          let ok = false
          let t0 = Date.now()
          if (s.id !== 'player') await app.ev(CLOSE_PLAYER)
          try { ok = await app.ev(s.go, 15000) } catch (e) { ok = false }
          tick('nav', t0)
          if (s.silent) continue
          if (!ok) { add('visual', id, 'untested', 'medium', `surface "${s.id}" not reachable in this window/size`); continue }
          const file = path.join(outDir, `${id}.png`)
          t0 = Date.now()
          await app.ev(STABILIZE).catch(() => {})
          await app.shot(file)
          tick('shot', t0); t0 = Date.now()
          await compare(id, file)
          tick('compare', t0)
          if (scale === 1) {
            t0 = Date.now()
            const ax = await app.ev(AXE_RUN, 60000).catch((e) => [{ id: 'axe-error', impact: 'serious', n: 1, sample: String(e.message).slice(0, 80) }])
            tick('axe', t0)
            const crit = ax.filter((v) => v.impact === 'critical').length
            add('a11y', `axe ${id}`, ax.length ? 'fail' : 'pass', crit ? 'critical' : 'high', ax.map((v) => `${v.id}(${v.impact},${v.n}) ${v.sample}`).join('; '))
          }
          t0 = Date.now()
          const g = await app.ev(GEOMETRY, 20000)
          tick('geometry', t0)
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
          await app.ev(STABILIZE).catch(() => {})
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
for (const n of common ? NOT_PRESENT : []) add('harness', `${n} (untested: not present in this build)`, 'untested', 'medium', 'no command, window or feature flag exists for it yet')

// ---- Drivers (UX-ui-qa-gate-d cp1): pop-out + dock + restore, undo/redo through the real shortcuts. One app, 1920x1080, a project with a video clip. ----
const keyJs = (key, code, mods) => `document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, code: ${JSON.stringify(code)}, ctrlKey: true, altKey: ${!!mods.alt}, shiftKey: ${!!mods.shift}, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 700)); return true`
const PROJECT_JSON = `return JSON.stringify(window.__mmPreview.project)`
const LAYOUT_JSON = `const s = await window.api.getSettings(); return JSON.stringify({ ui: s.ui ?? null, detached: [...(await window.api.workspace.state())].sort() })`
async function drivers() {
  let app
  try {
    app = await startFresh({ port: port++, args: launchArgs, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1920x1080', MM_TEST_DPR: '1' } })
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
if (common && !onlyCombo) await drivers()

// ---- FIX-browser-header-clicks-dead-real-mouse: real OS mouse clicks on Browser chrome (not CDP). ----
async function browserRealClicks() {
  const id = 'browser real OS clicks (menus + page pill + account + All bookmarks)'
  try {
    const r = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [path.resolve('planning/app/checks/browser-real-clicks.mjs')], {
        env: { ...process.env, MM_TEST_WINDOW_MODE: 'foreground', MM_SHOT_SIZE: '1366x768', MM_SHOT_THEME: 'mirage' },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true
      })
      let buf = ''
      child.stdout.on('data', (b) => { buf += b })
      child.stderr.on('data', (b) => { buf += b })
      child.on('error', reject)
      child.on('exit', (code) => resolve({ code: code ?? 1, buf }))
    })
    // The driver prints one pretty-printed JSON object; stderr (warnings) may be interleaved before or after it.
    // Try each line that starts a top-level object, cut at the last closing brace line, and keep the first that parses.
    let parsed = null
    const end = r.buf.lastIndexOf('\n}')
    if (end >= 0) {
      const text = r.buf.slice(0, end + 2)
      for (let at = text.indexOf('{'); at >= 0 && !parsed; at = text.indexOf('\n{', at + 1) < 0 ? -1 : text.indexOf('\n{', at + 1) + 1) {
        if (at > 0 && text[at - 1] !== '\n') continue
        try { parsed = JSON.parse(text.slice(at)) } catch { /* try the next candidate */ }
      }
    }
    const ok = r.code === 0 && parsed?.ok === true
    add('driver', id, ok ? 'pass' : 'fail', 'high', ok ? `ok; shots ${parsed?.shots?.length ?? 0}` : `exit ${r.code}; ${String(parsed?.error || r.buf).slice(-280)}`)
  } catch (e) {
    add('driver', id, 'fail', 'high', String(e.message).slice(0, 220))
  }
}
if (common && !onlyCombo) await browserRealClicks()

// ---- UX-ui-qa-gate-d cp2: taskbar rule (work area smaller than the display) and uiScale 150 at 1366x768. No app change: the window is resized over DevTools (Browser.setWindowBounds). ----
async function browserCall(app, method, paramsOf) {
  const t = (await app.targets()).find((x) => !/#popout|#view|[?&]view=|picker/i.test(x.url))
  const ver = await (await fetch(`http://127.0.0.1:${app.port}/json/version`)).json() // the Browser domain lives on the browser endpoint, not the page's
  const ws = new WebSocket(ver.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  const send = (m, p = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method: m, params: p })) })
  try {
    const w = await send('Browser.getWindowForTarget', { targetId: t.id })
    if (!w.result) throw new Error(`Browser.getWindowForTarget: ${JSON.stringify(w.error)}`)
    const r = await send(method, { windowId: w.result.windowId, ...(await paramsOf(w.result.bounds)) })
    if (r.error) throw new Error(`${method}: ${JSON.stringify(r.error)}`)
    return { windowId: w.result.windowId, bounds: w.result.bounds, result: r.result }
  } finally { ws.close() }
}
// Every popup-like element (menu, listbox, tooltip, popover, dialog, toast) that is showing: must lie inside the visible window.
const POPUPS_INSIDE = `const vw = innerWidth, vh = innerHeight; const bad = []; let n = 0
for (const e of document.querySelectorAll('[role="menu"], [role="listbox"], [role="tooltip"], [role="dialog"], [role="alertdialog"], [class*="popover"], [class*="menu-pop"], [class*="dropdown"], .toast, .context-menu')) { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (r.width < 2 || r.height < 2 || s.visibility === 'hidden' || s.display === 'none') continue; n++; if (r.left < -1 || r.top < -1 || r.right > vw + 1 || r.bottom > vh + 1) bad.push((e.getAttribute('role') || e.className?.toString?.() || e.tagName).slice(0, 40) + ' [' + [r.left, r.top, r.right, r.bottom].map(Math.round) + '] in ' + vw + 'x' + vh) } return { n, bad }`
async function taskbarAndScale() {
  let app
  const rows = ['taskbar work area: window inside the display work area', 'taskbar work area: menus, popovers and toasts inside the visible window', 'uiScale 150 at 1366x768: layout checks']
  try {
    app = await startFresh({ port: port++, args: launchArgs, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
    const f = await app.makeProject({ name: 'qa-ui-tb', panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }, { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }], sceneLength: 4 })
    await app.open(f)
    await wait(2000)
    await app.ev(`${FREEZE}; return true`)
    // The display work area (screen.avail*) is smaller than the display when a taskbar is showing; restore the window into a smaller one still: avail minus 80 px high, 120 px wide.
    const avail = await app.ev(`return { l: screen.availLeft ?? 0, t: screen.availTop ?? 0, w: screen.availWidth, h: screen.availHeight, fullW: screen.width, fullH: screen.height }`)
    try {
      // A 1280x720 window flush with the bottom-right corner of the work area: popups near its edges are the ones that would run off.
      const W = Math.min(1280, avail.w), H = Math.min(720, avail.h)
      const target = { left: avail.l + avail.w - W, top: avail.t + avail.h - H, width: W, height: H }
      // Electron answers neither Browser.getWindowForTarget nor setWindowBounds; window.moveTo/resizeTo reach the BrowserWindow (dev hooks only: this is a test app on an isolated folder).
      await app.ev(`window.moveTo(${target.left}, ${target.top}); window.resizeTo(${target.width}, ${target.height}); await new Promise((r) => setTimeout(r, 1200)); return true`)
      await wait(1500)
      const got = await app.ev(`return { x: screenX, y: screenY, w: outerWidth, h: outerHeight, iw: innerWidth, ih: innerHeight }`)
      const inside = got.x >= avail.l - 8 && got.y >= avail.t - 8 && got.x + got.w <= avail.l + avail.w + 8 && got.y + got.h <= avail.t + avail.h + 8
      add('taskbar', rows[0], inside ? 'pass' : 'fail', 'high', `work area ${avail.w}x${avail.h} at ${avail.l},${avail.t} (display ${avail.fullW}x${avail.fullH}); window ${JSON.stringify(got)}`)
      // Open a menu, Command Search, a context menu and the toast style in the smaller window; every popup must be inside it.
      const problems = []
      let seen = 0
      const probe = async (what) => { const r = await app.ev(POPUPS_INSIDE); seen += r.n; if (r.bad.length) problems.push(`${what}: ${r.bad.join('; ')}`) }
      await app.ev(`const b = document.querySelector('button[aria-label="Menu"]') ?? [...document.querySelectorAll('header button')].find((x) => /^File$/.test(x.textContent.trim())); b?.click(); await new Promise((r) => setTimeout(r, 600)); const it = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^File/.test(x.textContent.trim())); it?.click(); await new Promise((r) => setTimeout(r, 600)); return !!b`)
      await probe('app menu')
      await app.ev(pressEsc)
      await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return true`)
      await probe('command search')
      await app.ev(pressEsc)
      await app.ev(`const c = document.querySelector('canvas.preview-canvas'); if (!c) return false; const r = c.getBoundingClientRect(); const cx = Math.round(r.right - 4), cy = Math.round(r.bottom - 4); c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: cx, clientY: cy, button: 2 })); await new Promise((r) => setTimeout(r, 600)); return true`)
      await probe('context menu at the window corner')
      await app.ev(pressEsc)
      // Toast: no stable UI trigger exists; the shared .toast rule is measured with a probe element holding a long message.
      await app.ev(`const d = document.createElement('div'); d.className = 'toast'; d.id = 'qa-toast-probe'; d.textContent = 'The project has unsaved work and no file yet, so it was left open. Save it, then lock again. '.repeat(3); document.body.appendChild(d); await new Promise((r) => setTimeout(r, 300)); return true`)
      await probe('toast (probe element, shared .toast rule)')
      await app.ev(`document.getElementById('qa-toast-probe')?.remove(); return true`)
      add('taskbar', rows[1], problems.length ? 'fail' : seen ? 'pass' : 'untested', problems.length ? 'high' : 'medium', problems.length ? problems.join(' | ') : `${seen} popups measured inside ${got.iw}x${got.ih}; toast measured with a probe element`)
    } catch (e) {
      for (const r of rows.slice(0, 2)) if (!results.some((x) => x.id === r)) add('taskbar', r, 'untested', 'medium', `could not resize the window: ${String(e.message).slice(0, 160)}`)
    }
    // uiScale 150 (Preferences > Accessibility) at 1366x768: layout checks over the surfaces.
    try {
      await app.ev(nav('^Montage'), 15000).catch(() => {})
      await app.ev(palette('Preferences', '^Preferences'), 15000)
      const set = await app.ev(`const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const tab = [...document.querySelectorAll('[role="dialog"] button, [role="dialog"] [role="tab"]')].find((x) => /^(Accessibility|Appearance)/i.test(x.textContent.trim())); tab?.click(); await sleep(700); const s = document.querySelector('[data-testid="ui-scale-pref"]'); if (!s) return false; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '150'); s.dispatchEvent(new Event('change', { bubbles: true })); await sleep(900); return document.documentElement.style.zoom`, 20000)
      await app.ev(closeDialog, 15000).catch(() => {})
      if (set !== '1.5') throw new Error(`uiScale 150 could not be set in Preferences > Accessibility (zoom=${JSON.stringify(set)})`)
      const bad = []
      let n = 0
      for (const s of SURFACES) {
        if (s.silent || s.id === 'player') continue
        let ok = false
        try { ok = await app.ev(s.go, 15000) } catch { ok = false }
        if (!ok) { continue }
        const g = await app.ev(GEOMETRY, 20000)
        if (s.close) await app.ev(s.close, 15000).catch(() => {})
        n++
        if (g.fixedOutside.length) bad.push(`${s.id}: fixed outside ${g.fixedOutside.join(',')}`)
        if (g.clippedBars.length) bad.push(`${s.id}: clipped ${g.clippedBars.join(',')}`)
      }
      add('layout', rows[2], bad.length ? 'fail' : n ? 'pass' : 'untested', bad.length ? 'high' : 'medium', bad.length ? bad.join(' | ') : `${n} surfaces checked at zoom ${set}`)
      await app.shot(path.join(outDir, 'uiscale150-1366x768.png')).catch(() => {})
    } catch (e) { add('layout', rows[2], 'fail', 'high', String(e.message).slice(0, 220)) }
  } catch (e) {
    for (const r of rows) if (!results.some((x) => x.id === r)) add('taskbar', r, 'fail', 'high', `app did not start: ${String(e.message).slice(0, 200)}`)
  } finally { await app?.stop().catch(() => {}) }
}
if (common && !onlyCombo) await taskbarAndScale()
void NOT_DRIVEN
writeFileSync((args.find((a) => a.startsWith('--result-file=')) ?? '').slice(14) || path.join(outDir, 'results.json'), JSON.stringify(results, null, 2))
console.log('harness timing (s): ' + Object.entries(timing).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}`).join(', ') + `, total ${((Date.now() - runStart) / 1000).toFixed(0)}`)
console.log(`harness: ${results.length} results, ${results.filter((r) => r.status === 'fail').length} fail, ${results.filter((r) => r.status === 'untested').length} untested`)
