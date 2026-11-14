// check: oneoff owner=ux-combined-shot retire-after=never
// UX-fidelity-combined cp3: screenshot Combined Studio (video timeline + music lanes, shared axis) in a seeded project.
// PNG: planning/reports/fidelity/combined-app.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-combined-shot.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 400))
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  const file = app.path('combined.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  project.music = starterMusicSection({})
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  const res = await app.ev(`
    let b = document.querySelector('[data-studio="combined"]')
    if (!b) {
      const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music|Combined)\\s*▾?$/.test(x.textContent.trim()) && /switch Studio/i.test(x.getAttribute('aria-label') || ''))
      if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Combined/.test(x.textContent.trim())) }
    }
    if (!b) return { switched: false }
    b.click()
    await new Promise((r) => setTimeout(r, 800))
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click()
    await new Promise((r) => setTimeout(r, 1500))
    const q = (s) => document.querySelector(s)
    const rect = (s) => { const r = q(s)?.getBoundingClientRect(); return r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null }
    return { switched: true, timeline: rect('[data-testid="combined-timeline"]'), music: rect('[data-testid="combined-music"]'), video: rect('.combined-video'), barCounter: !!q('[data-testid="bar-counter"]') }`)
  log(!!res.switched && !!res.music, 'combined layout', res)
  await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'combined-app.png'))
} catch (err) { log(false, 'combined shot', String(err?.stack ?? err)) }
await app.stop()
process.exit(0)
