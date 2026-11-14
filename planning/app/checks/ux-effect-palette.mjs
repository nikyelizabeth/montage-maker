// check: oneoff owner=ux-effect-palette retire-after=never
// UX-video-efficiency-c cp2: screenshot of the draggable effects/transitions palette in Video Studio (Advanced).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-effect-palette.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const app = await startFresh({ port: 9388, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
let ok = false
try {
  const f = await app.makeProject({ name: 'ux-palette', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(f)
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1200)); return 1`)
  // The Effects section is collapsed by default: open it through its header.
  await app.ev(`const tab = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Effects'); tab?.click(); await new Promise((r) => setTimeout(r, 600)); const h = [...document.querySelectorAll('button')].find((x) => /^▸\\s*Effects/.test(x.textContent.trim())); h?.click(); await new Promise((r) => setTimeout(r, 600)); return [!!tab, !!h]`)
  const info = await app.ev(`const p = document.querySelector('.effect-palette'); if (!p) return null; p.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 300)); const r = p.getBoundingClientRect(); return { chips: p.querySelectorAll('.chip[draggable="true"]').length, inView: r.top >= 0 && r.bottom <= window.innerHeight }`)
  console.log(JSON.stringify(info))
  if (!info) console.log(await app.ev(`return JSON.stringify([...document.querySelectorAll('button, summary, [role="button"], h2, h3')].map((x) => x.textContent.trim().slice(0, 30)).filter(Boolean).slice(60, 200))`))
  ok = !!info && info.chips > 0 && info.inView
  await app.shot(path.join(shotsDir, 'ux-effect-palette.png'))
} catch (e) {
  console.log('error', String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(ok ? 'PASS palette visible with draggable chips' : 'FAIL')
  process.exit(ok ? 0 : 1)
}
