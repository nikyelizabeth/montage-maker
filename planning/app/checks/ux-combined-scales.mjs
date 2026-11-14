// check: oneoff owner=ux-combined-scales retire-after=never
// UX-fidelity-combined cp3: Combined Studio at Light, High contrast, 150%, 1366x768, 2560x1440 with overflow check.
// PNG: planning/reports/fidelity/combined-<variant>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-combined-scales.mjs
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
  ['2560x1440', '2560x1440', ''],
  ['3440x1440', '3440x1440', '']
]
for (const [variant, size, setup] of VARIANTS) {
  const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    const file = app.path('combined.montage.json')
    const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
    project.music = starterMusicSection({})
    fs.writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await wait(1500)
    if (setup) await app.ev(`${setup}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((r) => setTimeout(r, 500)); return 1`)
    const res = await app.ev(`
      let b = document.querySelector('[data-studio="combined"]')
      if (!b) {
        const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music|Combined)\\s*▾?$/.test(x.textContent.trim()) && /switch Studio/i.test(x.getAttribute('aria-label') || ''))
        if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Combined/.test(x.textContent.trim())) }
      }
      if (!b) return { switched: false }
      b.click()
      await new Promise((r) => setTimeout(r, 800))
      const adv = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')
      if (adv) adv.click()
      else {
        // narrow windows: Quick/Advanced lives in the "More" overflow menu
        const more = [...document.querySelectorAll('button')].find((x) => /^(more|⋯|\\.\\.\\.|…)/i.test((x.getAttribute('aria-label') || x.textContent).trim()))
        more?.click()
        await new Promise((r) => setTimeout(r, 300))
        ;[...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Advanced/.test(x.textContent.trim()))?.click()
      }
      await new Promise((r) => setTimeout(r, 1500))
      const z = parseFloat(document.documentElement.style.zoom || '1')
      const rect = (s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) } : null }
      const music = rect('[data-testid="combined-music"]'), video = rect('.combined-video')
      return { switched: true, w: innerWidth, h: innerHeight, zoom: z, theme: document.documentElement.dataset.theme, contrast: document.documentElement.dataset.contrast ?? null, video, music,
        musicClipped: !!music && (music.right > innerWidth + 1 || music.bottom > innerHeight + 1),
        hScroll: document.documentElement.scrollWidth > innerWidth + 1, scrollW: document.documentElement.scrollWidth }`)
    log(!!res.switched && !!res.music && !res.musicClipped && !res.hScroll, `combined ${variant}`, res)
    await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', `combined-${variant}.png`))
  } catch (err) { log(false, 'variant ' + variant, String(err?.stack ?? err)) }
  await app.stop()
}
process.exit(0)
