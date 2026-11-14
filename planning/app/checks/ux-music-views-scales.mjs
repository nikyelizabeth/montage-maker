// check: oneoff owner=ux-music-views-scales retire-after=never
// UX-fidelity-music-n cp1: Arrange / Mix / Edit at 150% scale, Light, High contrast, 1366x768 and 2560x1440, with overflow check.
// PNG: planning/reports/fidelity/music-view-<mode>-<variant>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-views-scales.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 500))
const VARIANTS = [
  ['scale150', '1440x900', "document.documentElement.style.zoom='1.5'"],
  ['light', '1440x900', "document.documentElement.dataset.theme='light'; document.documentElement.dataset.skin='light'"],
  ['contrast', '1440x900', "document.documentElement.dataset.contrast='high'"],
  ['1366x768', '1366x768', ''],
  ['1366x768-150', '1366x768', "document.documentElement.style.zoom='1.5'"],
  ['2560x1440', '2560x1440', '']
]
for (const [variant, size, setup] of VARIANTS) {
  const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    const file = app.path('views.montage.json')
    const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
    project.music = starterMusicSection({})
    fs.writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
    await wait(2500)
    if (setup) await app.ev(`${setup}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((r) => setTimeout(r, 500)); return 1`)
    for (const mode of ['arrange', 'mix', 'edit']) {
      const res = await app.ev(`
        document.querySelector('[data-testid="music-view-${mode}"]')?.click()
        await new Promise((r) => setTimeout(r, 700))
        for (const s of document.querySelectorAll('.music-workspace, .arr-scroll')) s.scrollTop = 0
        const z = parseFloat(document.documentElement.style.zoom || '1')
        // UX-fidelity-music-o cp4: recorder text must not wrap letter per line (text boxes at least 8 characters wide on average)
        const lw = [...document.querySelectorAll('.mixer-inputs p, .mixer-inputs output')].map((e) => { const t = e.textContent.trim(); const r = e.getBoundingClientRect(); const lines = r.height / (parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3); return { t: t.slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), perLine: Math.round(t.length / Math.max(1, lines)) } }).filter((x) => x.t.length > 12 && x.perLine < 8)
        const letterWrap = lw.length
        return { letterWrap, lw, w: innerWidth, h: innerHeight, hScroll: document.documentElement.scrollWidth > innerWidth / 1 + 1, theme: document.documentElement.dataset.theme, contrast: document.documentElement.dataset.contrast ?? null, zoom: z,
          clipped: [...document.querySelectorAll('[data-testid^="music-view-"], .music-view-modes button')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth / z + 1 || r.bottom > innerHeight / z + 1) }).length }`)
      log(!res.clipped && !res.letterWrap, `${variant} ${mode}`, res)
      await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', `music-view-${mode}-${variant}.png`))
      await app.shot(path.join(process.cwd(), 'planning', 'app', 'shots', `music-view-${mode}-${variant}.png`))
    }
  } catch (err) { log(false, 'variant ' + variant, String(err?.stack ?? err)) }
  await app.stop()
}
process.exit(0)
