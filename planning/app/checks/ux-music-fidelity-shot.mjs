// UX-fidelity-music-c cp0: Music Studio at 1440x900 (mixer open, a track selected) + side-by-side with Main.png.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-fidelity-shot.mjs
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const fid = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
const appPng = path.join(fid, 'music-app.png')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 400))
{
  const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
  try {
    await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
    await wait(500)
    await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
    await wait(2500)
    const info = await app.ev(`const m = [...document.querySelectorAll('button')].find((b) => /mixer/i.test(b.getAttribute('aria-label') || b.textContent || '')); if (m && !document.querySelector('[data-testid="mixer-strip"]')) m.click(); await new Promise((r) => setTimeout(r, 600)); document.querySelector('[data-testid="mixer-select"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return { strips: document.querySelectorAll('[data-testid="mixer-strip"]').length, w: innerWidth, h: innerHeight }`)
    log(info.strips > 0, 'mixer open', info)
    await app.shot(appPng)
  } catch (e) { log(false, 'app shot', String(e?.stack ?? e)) }
  await app.stop()
}
{
  const b64 = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64')
  const app = await startFresh({ port: 9399, env: { MM_TEST_WINDOW_SIZE: '2900x1000' } })
  try {
    await wait(1200)
    const left = b64(appPng)
    const right = b64(path.join(process.cwd(), 'planning', 'designs', 'concept', 'Main.png'))
    await app.ev(`document.body.innerHTML = '<div style="position:fixed;inset:0;display:flex;gap:10px;background:#000"><img style="width:1440px;height:900px" src="${left}"><img style="width:1440px;height:900px" src="${right}"></div>'; await new Promise((r) => setTimeout(r, 800)); return 1`)
    await app.shot(path.join(fid, 'music.png'))
    log(true, 'side-by-side written')
  } catch (e) { log(false, 'compose', String(e?.stack ?? e)) }
  await app.stop()
}
process.exit(0)
