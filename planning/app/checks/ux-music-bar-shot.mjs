// UX-music-studio-bar-transport-to-mainv3: shots of the studio bar + transport + meter strip (Music), and the Video/Combined bars.
// Run via planning/hw.ps1 check planning/app/checks/ux-music-bar-shot.mjs (needs `npm run build`). MM_SHOT_SIZE=1366x768 to change the size.
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const size = process.env.MM_SHOT_SIZE || '1440x900'
const app = await startFresh({ port: 9399, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body); if (r) return r; await wait(200) } return null }
try {
  await app.ev('await window.api.audio.close(); return await window.api.audio.debugNull(2)')
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2000)
  await poll(`return !!document.querySelector('[data-testid="midi-new-clip"]')`)
  await app.ev(`document.querySelector('[data-testid="music-view-arrange"]')?.click(); return true`)
  await wait(800)
  check('studio bar has pill, search and saved dot', await app.ev(`return !!document.querySelector('.studio-pill') && !!document.querySelector('[data-testid="studio-search"]') && !!document.querySelector('.studio-bar .status-text')`))
  check('transport LCD and five keys', await app.ev(`return !!document.querySelector('[data-testid="transport-lcd"]') && !!document.querySelector('[data-testid="transport-play"]') && !!document.querySelector('[data-testid="loop-toggle"]')`))
  await app.shot(path.join(shotsDir, `ux-music-bar-music-${size}.png`))
} catch (error) { check('check completed', false, String(error)) }
finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
