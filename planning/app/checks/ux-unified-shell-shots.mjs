// check: oneoff owner=ux-unified-shell-shots retire-after=never
// UX-unified-shell CP3: shared top bar + status strip on Home and the video studio (Quick, Advanced) at 1280x800.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-unified-shell-shots.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { shots: [], notes: [] }
const app = await startFresh({ port: 9377, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
try {
  await wait(1500)
  const shot = async (name) => { const f = path.join(shotsDir, `unified-shell-${name}.png`); await app.shot(f); out.shots.push(f) }
  await shot('home')
  const f = await app.makeProject({ name: 'shell-shots', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ], sceneLength: 4 })
  await app.open(f)
  await wait(1500)
  await shot('video-quick')
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1500)); return 1`)
  await shot('video-advanced')
  out.strip = await app.ev(`return { strip: !!document.querySelector('[data-testid="status-strip"], .status-strip'), search: !!document.querySelector('[data-testid="topbar-search"]') }`)
} catch (e) { out.error = String(e?.stack ?? e) }
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(0)
