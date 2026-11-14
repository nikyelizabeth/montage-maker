// check: oneoff owner=ux-home-shell-150-width retire-after=never
// UX-home-shell-150-width CP1: Home must not scroll horizontally at 100% and 150% interface scale in a 1366x768 window.
// Run after `npm run build`: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-home-shell-150-width.mjs
import { startFresh, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
const app = await startFresh({ port: 9397, env: { MM_TEST_WINDOW_SIZE: '1366x768' } })
try {
  await wait(1500)
  for (const scale of [1, 1.5]) {
    await app.ev(`window.api.setZoom(${scale}); await new Promise((r) => setTimeout(r, 800)); return 1`)
    const m = await app.ev(`const wide = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 4).map((e) => e.tagName + '.' + String(e.className).slice(0, 30) + ':' + Math.round(e.getBoundingClientRect().right)); return { home: !!document.querySelector('[data-home-bar]'), sw: document.documentElement.scrollWidth, iw: window.innerWidth, wide }`)
    log(`Home shown at ${scale * 100}%`, m.home === true, m)
    log(`Home no horizontal page scroll at ${scale * 100}%`, m.sw <= m.iw, m)
  }
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
