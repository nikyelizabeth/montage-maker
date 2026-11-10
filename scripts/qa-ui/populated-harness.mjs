// Populated qa:ui harness (QA-populated-demo-projects-for-ui-review).
// Builds licence-clean demo fixtures, then shoots key surfaces in every theme at
// 1366x768@100 and 1920x1080@125. Baselines: test/ui/baselines/populated-*.png
//
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check scripts/qa-ui/populated-harness.mjs [--update-baselines] [--only=1366x768@100]
// Also invoked by: npm run qa:ui -- --populated
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { POPULATED_COMBOS, POPULATED_SURFACES, POPULATED_THEMES, populatedBaselineId } from './populated-surfaces.mjs'

const args = process.argv.slice(2)
const repoArg = args.find((a) => a.startsWith('--repo='))
if (repoArg) process.chdir(repoArg.slice(7))
const update = args.includes('--update-baselines')
const only = (args.find((a) => a.startsWith('--only=')) ?? '').slice(7)
const resultFile = (args.find((a) => a.startsWith('--result-file=')) ?? '').slice(14)

const { startFresh, shotsDir, wait } = await import(pathToFileURL(path.resolve('planning/app/checks/lib/fresh.mjs')).href)
const { decodePng, diffImages } = await import('./png.mjs')

const outDir = path.join(shotsDir, 'qa-ui-populated')
const baseDir = path.join(process.cwd(), 'test', 'ui', 'baselines')
mkdirSync(outDir, { recursive: true })
mkdirSync(baseDir, { recursive: true })

const results = []
const add = (stage, id, status, severity, detail = '') => results.push({ stage, id, status, severity, detail })

// Freeze + theme helpers (same intent as qa-ui-harness; kept local so Owns stays in scripts/qa-ui).
const FREEZE = `if (!document.getElementById('qa-freeze')) { const s = document.createElement('style'); s.id = 'qa-freeze'; s.textContent = '*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; scroll-behavior: auto !important }'; document.head.appendChild(s) }`
const NO_TITLES = `if (!document.getElementById('mm-qa-notip')) { const st = document.createElement('style'); st.id = 'mm-qa-notip'; st.textContent = '.tip-pop{display:none !important}'; document.head.appendChild(st) }`
const setTheme = (t) => `${NO_TITLES}; ${FREEZE}; const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`
const STABILIZE = `await document.fonts.ready; await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x))); for (const e of document.querySelectorAll('header *, [class*="export"]')) { if (e.children.length === 0 && /^Est\\. export:/.test(e.textContent.trim())) { const old = e.textContent.trim(); const b = e.closest('button'); e.textContent = 'Est. export: 2 s'; if (b?.getAttribute('aria-label')?.includes(old)) b.setAttribute('aria-label', b.getAttribute('aria-label').replace(old, 'Est. export: 2 s')) } } return true`

async function compare(id, file) {
  const base = path.join(baseDir, `${id}.png`)
  if (update || !existsSync(base)) {
    if (!update) { add('visual', id, 'fail', 'medium', 'no baseline: run `npm run qa:ui -- --populated --update-baselines`'); return }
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

// Build fixtures once.
const fixtureRoot = path.join(tmpdir(), `mm-demo-projects-${Date.now()}`)
console.log(`populated-harness: building fixtures -> ${fixtureRoot}`)
const gen = spawnSync(process.execPath, ['--import', './test/ts-hooks.mjs', 'test/fixtures/demo-projects/build.mjs', '--out', fixtureRoot], {
  encoding: 'utf8', cwd: process.cwd(), windowsHide: true, maxBuffer: 1 << 26
})
if (gen.status !== 0) {
  add('harness', 'demo-projects build', 'fail', 'critical', (gen.stderr || gen.stdout || '').slice(-600))
  writeResults()
  process.exit(1)
}
const manifest = JSON.parse(readFileSync(path.join(fixtureRoot, 'manifest.json'), 'utf8'))
add('harness', 'demo-projects build', 'pass', 'info', JSON.stringify(manifest.counts))

const sleep = `const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const palette = (q, labelRe) => `${sleep} document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await sleep(600); const i = document.querySelector('input[aria-label="Search commands"]'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(q)}); i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(500); const o = [...document.querySelectorAll('[role="option"]')].find((x) => /${labelRe}/i.test(x.textContent.trim()) && x.getAttribute('aria-disabled') !== 'true'); if (!o) { i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return false } o.click(); await sleep(1200); return true`
const studio = (m, label) => `const b = document.querySelector('[data-studio="${m}"]'); if (b) { if (b.disabled) return false; b.click(); await new Promise((r) => setTimeout(r, 2500)); return true } ${sleep} const t = [...document.querySelectorAll('header button[aria-label]')].find((x) => /switch Studio/i.test(x.getAttribute('aria-label'))); if (!t) return false; t.click(); await sleep(400); const it = [...document.querySelectorAll('[role^="menuitem"]')].reverse().find((x) => /${label}/i.test(x.textContent.trim().replace(/^[●•\\s]+/, ''))); if (!it) return false; it.click(); await sleep(2500); return true`

async function goSurface(app, surface) {
  if (surface.go === 'home') {
    return app.ev(palette('Home', '^Home'))
  }
  if (surface.go === 'video-step') {
    // Video Studio + Quick mode, then the Nth step button (labels show ✓ once visited — never match on the digit alone).
    const toVideo = await app.ev(`const r = await (async () => { ${palette('Go to the Montage workspace', 'Montage')} })(); if (!r) return false; ${studio('video', '^Video Studio$')}`)
    if (!toVideo) return false
    await app.ev(`${palette('Quick Mode', 'Quick')}`)
    return app.ev(`${sleep}
      let quick = document.querySelector('.quick');
      if (!quick) {
        const toggle = [...document.querySelectorAll('button')].find((b) => /\\bQuick\\b/i.test(b.textContent.trim()) || /Quick Mode/i.test(b.getAttribute('aria-label') ?? ''));
        if (toggle) { toggle.click(); await sleep(900); }
        quick = document.querySelector('.quick');
      }
      if (!quick) return false;
      const nav = document.querySelector('nav.steps, nav[aria-label="Steps"]');
      const buttons = nav ? [...nav.querySelectorAll('button')] : [];
      const btn = buttons[${surface.step - 1}] || buttons.find((b) => (b.getAttribute('title') || '').includes('Go to step ${surface.step}'));
      if (!btn) return false;
      btn.click();
      await sleep(900);
      return document.querySelector('.quick')?.dataset.step === '${surface.step}';`)
  }
  if (surface.go === 'music-view') {
    const toMusic = await app.ev(studio('music', '^Music Studio$'))
    if (!toMusic) return false
    return app.ev(`${sleep} const b = document.querySelector('[data-testid="music-view-${surface.mode}"]'); if (!b) return false; b.click(); await sleep(900); return true`)
  }
  if (surface.go === 'music-video') {
    return app.ev(studio('combined', '^Music Video Studio$'))
  }
  return false
}

async function shoot(app, surface, theme, combo) {
  const id = populatedBaselineId(surface.id, theme.id, combo.tag)
  await app.ev(setTheme(theme))
  let ok = false
  try { ok = await goSurface(app, surface) } catch { ok = false }
  if (!ok) { add('visual', id, 'untested', 'medium', `surface "${surface.id}" not reachable`); return }
  await app.ev(STABILIZE)
  await wait(400)
  const file = path.join(outDir, `${id}.png`)
  await app.shot(file)
  await compare(id, file)
}

function writeResults() {
  const target = resultFile || path.join(outDir, 'results.json')
  writeFileSync(target, JSON.stringify(results, null, 2))
  console.log(`populated-harness: wrote ${target} (${results.length} rows)`)
}

const combos = POPULATED_COMBOS.filter((c) => !only || only === c.tag)
let port = 9480
for (const combo of combos) {
  // ---- Home (recents profile, no project open) ----
  let app = await startFresh({
    port: port++,
    data: manifest.profile,
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: combo.size, MM_TEST_DPR: String(combo.scale) }
  })
  try {
    await wait(1800)
    for (const theme of POPULATED_THEMES) {
      await shoot(app, POPULATED_SURFACES.find((s) => s.id === 'home'), theme, combo)
    }
  } finally { await app.stop() }

  // ---- Video Quick steps 1–5 ----
  app = await startFresh({
    port: port++,
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: combo.size, MM_TEST_DPR: String(combo.scale) }
  })
  try {
    await app.open(manifest.projects.video)
    await wait(2000)
    for (const theme of POPULATED_THEMES) {
      for (const surface of POPULATED_SURFACES.filter((s) => s.go === 'video-step')) {
        await shoot(app, surface, theme, combo)
      }
    }
  } finally { await app.stop() }

  // ---- Music arrange / mix / edit ----
  app = await startFresh({
    port: port++,
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: combo.size, MM_TEST_DPR: String(combo.scale) }
  })
  try {
    await app.open(manifest.projects.song, { music: true })
    await wait(2500)
    for (const theme of POPULATED_THEMES) {
      for (const surface of POPULATED_SURFACES.filter((s) => s.go === 'music-view')) {
        await shoot(app, surface, theme, combo)
      }
    }
  } finally { await app.stop() }

  // ---- Music Video (combined) ----
  app = await startFresh({
    port: port++,
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'],
    env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: combo.size, MM_TEST_DPR: String(combo.scale) }
  })
  try {
    await app.open(manifest.projects.combined, { music: true })
    await wait(2500)
    for (const theme of POPULATED_THEMES) {
      await shoot(app, POPULATED_SURFACES.find((s) => s.id === 'music-video'), theme, combo)
    }
  } finally { await app.stop() }
}

writeResults()
const bad = results.filter((r) => r.status === 'fail' || (r.status === 'untested' && r.severity === 'critical'))
process.exit(bad.some((r) => r.severity === 'critical' || r.severity === 'high') ? 1 : 0)
