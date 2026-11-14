// check: oneoff owner=164-qa-run retire-after=1.6.4
// QA-1.6.4: player does not change playhead / Preview / export. Run: node planning/app/checks/164-qa-run.mjs (after npm run build)
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const small = (r) => ({ t: r.t, mean: r.meanAbsDiff, max: r.maxDiff, over8: r.pixelsOver8 })
const ctl = `return [...document.querySelectorAll('.player button')].map((b) => b.getAttribute('aria-label') || b.textContent.trim()).filter(Boolean)`
let app
try {
  app = await startFresh({ port: 9378 })
  const file = await app.makeProject({ name: 'qa', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }
  ] })
  await app.open(file)
  await wait(2500)
  const base = await app.compare({ t: 1, tag: 'qa-base' })
  rec('baseline Preview vs export (no player)', base.meanAbsDiff < 3, small(base))
  const ph0 = await app.ev(`return window.__mmPreview.time ?? window.__mmPreview.playhead ?? null`)
  await app.ev(`document.querySelectorAll('.card .thumb')[0]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 1800)); return true`)
  const c = await app.ev(ctl)
  rec('1.6.2 controls still present', ['Queue', 'Next item', 'Shuffle'].every((x) => c.includes(x)) && c.length > 8, c)
  await app.ev(`const v = document.querySelector('.player video'); if (v) { v.muted = true; await v.play().catch(() => {}) } await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.shot(path.join(shotsDir, '164-QA-player.png'))
  const withPlayer = await app.compare({ t: 1, tag: 'qa-player', exportFile: base.exportFile })
  rec('Preview vs export while the player is open and playing', withPlayer.meanAbsDiff < 3, small(withPlayer))
  const ph1 = await app.ev(`return window.__mmPreview.time ?? window.__mmPreview.playhead ?? null`)
  rec('project playhead unchanged by the player', ph0 === ph1, { ph0, ph1 })
  await app.ev(`[...document.querySelectorAll('.player button')].find((b) => b.getAttribute('aria-label') === 'Queue')?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  await app.shot(path.join(shotsDir, '164-QA-queue.png'))
  const rel = await app.ev(`return document.querySelectorAll('.player-queue [data-testid=queue-row]').length`)
  rec('queue panel opens', rel >= 1, rel)
  await app.ev(`[...document.querySelectorAll('.player-head button')].find((b) => /Close|Stop/.test(b.getAttribute('aria-label') || b.textContent))?.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  const vids = await app.ev(`return document.querySelectorAll('.player video').length`)
  rec('player closed, no player video element left', vids === 0, vids)
  const after = await app.compare({ t: 1, tag: 'qa-after', exportFile: base.exportFile })
  rec('Preview vs export after the player closes', after.meanAbsDiff < 3, small(after))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-QA-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
