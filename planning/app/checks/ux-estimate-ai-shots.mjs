// UX-export-estimate-visible-and-ai-button: Home + Music Studio bar shots in mirage/light/hc at 1440x900.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-estimate-ai-shots.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const THEMES = [
  { id: 'mirage', skin: 'mirage', contrast: false },
  { id: 'light', skin: 'light', contrast: false },
  { id: 'hc', skin: 'mirage', contrast: true }
]
const setTheme = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`
try {
  for (const t of THEMES) {
    await app.ev(setTheme(t))
    await app.shot(path.join(shotsDir, `estimate-ai-home-${t.id}-1440x900.png`))
  }
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2500)
  const bar = await app.ev(`return { est: !!document.querySelector('.music-status [data-testid*="estimate"], .music-status [aria-label*="stimate"]'), ai: !!document.querySelector('.music-status [aria-label*="ssistant"], .music-status .ai-button') }`)
  check('Music bar rendered', !!bar, bar)
  for (const t of THEMES) {
    await app.ev(setTheme(t))
    await app.shot(path.join(shotsDir, `estimate-ai-music-${t.id}-1440x900.png`))
  }
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
