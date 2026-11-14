// check: oneoff owner=164-qp-run retire-after=1.6.4
// QP-1.6.4: Stop with compare on frees side B and the extracted-audio element. Run: node planning/app/checks/164-qp-run.mjs (after npm run build)
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const click = (sel, text) => `[...document.querySelectorAll(${JSON.stringify(sel)})].find((b) => ${text ? `(b.getAttribute('aria-label') || b.textContent).includes(${JSON.stringify(text)})` : 'true'})?.click(); await new Promise((r) => setTimeout(r, 900)); return true`
let app
try {
  app = await startFresh({ port: 9379 })
  const file = await app.makeProject({ name: 'qp', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'videos/clip01.mp4' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'videos/clip02.mp4' }
  ] })
  await app.open(file)
  await wait(2500)
  await app.ev(`document.querySelectorAll('.card .thumb')[0]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 1800)); return true`)
  // second item into the queue via the Library context menu path is UI-heavy; use the player store through the Queue panel if the app exposes it
  const n0 = await app.ev(`return document.querySelectorAll('.player video').length`)
  rec('player open with a video', n0 >= 1, n0)
  await app.ev(click('.player button', 'Queue'))
  const rows = await app.ev(`return document.querySelectorAll('.player-queue [data-testid=queue-row]').length`)
  rec('queue rows', rows >= 1, rows)
  await app.ev(click('.player button', 'Compare'))
  const picks = await app.ev(`return document.querySelectorAll('[data-testid=compare-pick]').length`)
  if (picks) {
    await app.ev(click('[data-testid=compare-pick]'))
    const vOn = await app.ev(`return document.querySelectorAll('.player video').length`)
    rec('compare on shows two videos', vOn === 2, vOn)
    await app.shot(path.join(shotsDir, '164-qp-compare.png'))
    await app.ev(click('.player button', 'Stop'))
    const vOff = await app.ev(`return [...document.querySelectorAll('.player video')].map((v) => !!v.getAttribute('src'))`)
    rec('Stop: no video keeps a source (A and B released)', vOff.every((x) => !x), vOff)
    const aud = await app.ev(`return document.querySelectorAll('.player audio').length`)
    rec('Stop: no audio element left', aud === 0, aud)
    await app.shot(path.join(shotsDir, '164-qp-stopped.png'))
    await app.ev(click('.player-resume'))
    await wait(800)
    const vBack = await app.ev(`return [...document.querySelectorAll('.player video')].map((v) => !!v.getAttribute('src'))`)
    rec('Play after Stop reattaches A and B', vBack.length === 2 && vBack.every(Boolean), vBack)
    await app.shot(path.join(shotsDir, '164-qp-resumed.png'))
  } else {
    rec('compare needs a second queued video (only one in this project)', false, picks)
  }
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-qp-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
