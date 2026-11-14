// check: oneoff owner=ux-music-menu-shot retire-after=never
// UX-fidelity-music-l cp1: open the first Mixer strip menu in a seeded music project and check the popup stays inside the window.
// PNG: planning/reports/fidelity/music-strip-menu.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-menu-shot.mjs
import fs from 'node:fs'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 400))
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  const file = app.path('menu.montage.json')
  const project = JSON.parse(fs.readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  project.music = starterMusicSection({})
  fs.writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
  await wait(2500)
  // check the first and the last strip: the last one is the most likely to clip at the right edge
  const res = await app.ev(`
    const menus = [...document.querySelectorAll('[data-testid="mixer-menu"]')]
    const out = []
    for (const idx of [0, menus.length - 1]) {
      const m = menus[idx]; if (!m) continue
      m.querySelector('summary').click()
      await new Promise((r) => setTimeout(r, 300))
      const panel = [...m.children].find((c) => c.tagName !== 'SUMMARY')
      const r = panel.getBoundingClientRect()
      out.push({ idx, l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: innerWidth, h: innerHeight })
      if (idx !== menus.length - 1) m.removeAttribute('open')
    }
    return { count: menus.length, out }`)
  log(res.count > 0 && res.out.every((o) => o.l >= 0 && o.t >= 0 && o.r <= o.w && o.b <= o.h), 'strip menu inside the window', res)
  await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'music-strip-menu.png'))
} catch (err) { log(false, 'strip menu shot', String(err?.stack ?? err)) }
await app.stop()
process.exit(0)
