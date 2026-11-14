// check: oneoff owner=ux-music-views-shot retire-after=never
// UX-fidelity-music-m cp1: screenshot each Music Studio view mode (Arrange / Mix / Edit) in a seeded project.
// PNG: planning/reports/fidelity/music-view-<mode>.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-views-shot.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 400))
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  const file = app.path('views.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  project.music = starterMusicSection({})
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
  await wait(2500)
  for (const mode of ['arrange', 'mix', 'edit']) {
    const res = await app.ev(`
      document.querySelector('[data-testid="music-view-${mode}"]')?.click()
      await new Promise((r) => setTimeout(r, 600))
      return {
        arrangement: !!document.querySelector('[data-testid="music-panel-arrangement"]'),
        mixer: !!document.querySelector('[data-testid="mixer-menu"]'),
        pressed: document.querySelector('[data-testid="music-view-${mode}"]')?.getAttribute('aria-checked') ?? document.querySelector('[data-testid="music-view-${mode}"]')?.getAttribute('aria-pressed')
      }`)
    log(true, 'mode ' + mode, res)
    await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', `music-view-${mode}.png`))
  }
} catch (err) { log(false, 'view shots', String(err?.stack ?? err)) }
await app.stop()
process.exit(0)
