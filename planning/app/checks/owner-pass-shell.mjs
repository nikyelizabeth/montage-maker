// check: oneoff owner=FIX-ui-owner-pass-shell-shots retire-after=none
// Home, Library, Jobs, Export > Advanced in Mirage and Light, per window size.
// Shots: planning/app/shots/owner-pass-shell-<screen>-<theme>-<size>.png. Isolated data (lib/fresh.mjs).
// Run after `npm run build`: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/owner-pass-shell.mjs [sizes comma list]
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const sizes = (process.argv[2] ?? '1366x768,2560x1440').split(',')
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' }
]
const out = {}
let port = 9571
for (const size of sizes) {
  const app = await startFresh({ port: port++, env: { MM_TEST_WINDOW_SIZE: size } })
  const o = {}
  const click = (sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 700)); return true`)
  const setTheme = (t) =>
    app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)
  const goPage = async (label) => {
    if (!(await click('[aria-label^="Page:"]'))) return false
    return app.ev(`const el = [...document.querySelectorAll('[role^="menuitem"]')].find((b) => b.textContent.trim().replace(/^●\\s*/, '').startsWith(${JSON.stringify(label)})); if (!el) return false; el.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
  }
  const shootAll = async (screen) => {
    for (const t of THEMES) {
      await setTheme(t)
      await app.shot(path.join(shotsDir, `owner-pass-shell-${screen}-${t.id}-${size}.png`))
    }
  }
  try {
    await wait(1800)
    await shootAll('home')
    o.home = await app.ev(`const b = document.querySelector('[data-hub="health-badge"]'); return { tone: b?.dataset.tone ?? null, text: b?.textContent?.trim() ?? null }`)
    o.library = await click('[data-hub="library"], [data-hub="side-library"]')
    await wait(800)
    await shootAll('library')
    await goPage('Home')
    o.jobs = await click('[data-hub="jobs-open"], [data-hub="side-jobs"]')
    await wait(800)
    await shootAll('jobs')
    o.jobsHeader = await app.ev(`const h = document.querySelector('[data-testid="jobs-header"], .jobs-header, .jobs-page header'); return h ? { h: Math.round(h.getBoundingClientRect().height), w: window.innerWidth } : null`)
    // Export > Advanced needs a project
    await goPage('Home')
    const file = await app.makeProject({
      name: 'owner-pass-shell',
      resolution: '1280x720',
      fps: 30,
      sceneLength: 2,
      panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }]
    })
    await app.open(file)
    await wait(2500)
    o.exportOpen = await app.ev(`const b = document.querySelector('.studio-export-btn') ?? [...document.querySelectorAll('button')].find((x) => /^Export( video)?$/.test(x.textContent.trim())); b?.click();
      for (let i = 0; i < 20 && !document.querySelector('.ui-dialog.export-window'); i++) await new Promise((r) => setTimeout(r, 200));
      return !!document.querySelector('.ui-dialog.export-window')`)
    o.exportAdvanced = await click('[data-testid="export-view-advanced"]')
    await wait(600)
    await shootAll('export-advanced')
  } catch (e) {
    o.error = String(e)
  } finally {
    out[size] = o
    await app.stop()
  }
}
console.log(JSON.stringify(out, null, 1))
