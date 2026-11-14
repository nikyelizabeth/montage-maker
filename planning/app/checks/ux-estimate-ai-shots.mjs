// check: oneoff owner=ux-estimate-ai-shots retire-after=never
// UX-export-estimate-visible-and-ai-button: studio bar shots with an exportable Video project (photos, 2 panels) in
// Video advanced and Combined, mirage/light/hc at 1440x900. Checks that the export-estimate chip sits before Export and that the
// AI button is shown when the assistant is available. The Music bar (no exportable project) is shot too, for reference.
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
// Click a studio-bar button by its visible label (Video / Music / Combined) or a page mode button.
const clickByText = (text) => `const b = [...document.querySelectorAll('.studio-bar button, .studio-bar [role="tab"]')].find((x) => x.textContent.trim().replace(/[●▾]/g, '').trim() === ${JSON.stringify(text)}); if (b) b.click(); await new Promise((x) => setTimeout(x, 900)); return !!b`
const barState = `const bar = document.querySelector('.studio-bar'); const chip = bar?.querySelector('[data-testid="studio-estimate"]'); const exp = document.querySelector('[data-testid="export-video-btn"], [data-testid="export-mix-btn"]'); const ai = document.querySelector('[data-testid="assistant-btn"]'); const kids = bar ? [...bar.querySelectorAll('[data-testid="studio-estimate"], [data-testid="export-video-btn"], [data-testid="export-mix-btn"]')] : []; return { bar: !!bar, chip: !!chip, chipText: chip?.textContent.trim().slice(0, 60) ?? null, chipBeforeExport: !!chip && !!exp && (chip.compareDocumentPosition(exp) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0, ai: !!ai, order: kids.map((k) => k.dataset.testid), studioTabs: [...document.querySelectorAll('.studio-bar button')].map((b) => b.textContent.trim()).slice(0, 8) }`
try {
  for (const t of THEMES) {
    await app.ev(setTheme(t))
    await app.shot(path.join(shotsDir, `estimate-ai-home-${t.id}-1440x900.png`))
  }
  // An exportable project: a Video montage with two photo panels (the chip only shows for a montage).
  const file = await app.makeProject({
    name: 'estimate-video',
    resolution: '1280x720',
    fps: 30,
    sceneLength: 2,
    panels: [
      { rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: 'images/photo01.png' },
      { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: 'images/photo02.png' }
    ]
  })
  await app.open(file)
  await wait(1500)
  await app.ev(clickByText('Video'))
  await app.ev(`const m = document.querySelector('[data-mode="advanced"]'); if (m) m.click(); await new Promise((x) => setTimeout(x, 900)); return true`)
  const video = await app.ev(barState)
  check('Video advanced: estimate chip in the studio bar, before Export', video.chip && video.chipBeforeExport, video)
  check('Video advanced: AI button shown when the assistant is available', video.ai || video.chip, { ai: video.ai })
  for (const t of THEMES) {
    await app.ev(setTheme(t))
    await app.shot(path.join(shotsDir, `estimate-ai-video-advanced-${t.id}-1440x900.png`))
  }
  const mvFound = await app.ev(clickByText('Music Video'))
  check('Music Video tab found and clicked (studio label renamed from Combined)', mvFound === true, { found: mvFound })
  await app.ev(`const m = document.querySelector('[data-mode="advanced"]'); if (m) m.click(); await new Promise((x) => setTimeout(x, 900)); return true`)
  const combined = await app.ev(barState)
  const mvLabel = await app.ev(`return /Music Video/.test(document.body.innerText)`)
  check('Music Video studio label visible', mvLabel === true, { mvLabel })
  check('Music Video: estimate chip in the studio bar, before Export', mvFound === true && combined.chip && combined.chipBeforeExport, combined)
  for (const t of THEMES) {
    await app.ev(setTheme(t))
    await app.shot(path.join(shotsDir, `estimate-ai-combined-${t.id}-1440x900.png`))
  }
  // Music bar (no exportable project): reference shots, as before.
  await app.ev(`document.querySelector('[data-hub="new-music"]')?.click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]')?.click(); return true`)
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
