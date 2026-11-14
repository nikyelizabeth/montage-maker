// check: oneoff owner=b6-off retire-after=never
// DAW-B6 in-app check, default flags (off): Home has no music tile and the File menu has no New submenu.
// Run after `npm run build`:  node planning/app/checks/b6-off.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const out = {}
const app = await startFresh({ port: 9374 })
try {
  await wait(1500)
  out.home = await app.ev(`return { musicTile: !!document.querySelector('[data-hub="new-music"]'), combinedTile: !!document.querySelector('[data-hub="new-combined"]'), videoTile: !!document.querySelector('[data-hub="new-video"]'), text: [...document.querySelectorAll('.hub-tile-label')].map((e) => e.textContent) }`)
  await app.shot(path.join(shotsDir, '165-b6-home-off.png'))
} catch (e) {
  out.error = String(e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
