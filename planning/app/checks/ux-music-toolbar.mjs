// check: oneoff owner=ux-music-toolbar retire-after=never
// UX-video-efficiency-c cp3: Music Studio status-bar toolbar (shared Toolbar) at 1280x800, one screenshot.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-toolbar.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const app = await startFresh({ port: 9387, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
try {
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2500)
  const tb = await app.ev(`const t = document.querySelector('.music-status [role="toolbar"]'); if (!t) return null; const r = t.getBoundingClientRect(); return { label: t.getAttribute('aria-label'), buttons: [...t.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()), inView: r.left >= 0 && r.right <= window.innerWidth && r.bottom <= window.innerHeight, w: window.innerWidth, h: window.innerHeight }`)
  check('Music Studio toolbar renders with both items inside the window', tb && tb.label === 'Music Studio' && tb.buttons.length >= 2 && tb.inView, tb)
  await app.shot(path.join(shotsDir, 'ux-music-toolbar-1280x800.png'))
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
