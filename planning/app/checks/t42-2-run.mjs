// check: oneoff owner=t42-2-run retire-after=never
// T42-2 (P2): DetachedRail, section rows, workspace.focus. Run: node planning/app/checks/t42-2-run.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
let app
try {
  app = await startFresh({ port: 9372 })
  const f = await app.makeProject({ name: 't42', panels: [{ rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: 'images/photo01.png' }, { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: 'images/photo02.png' }] })
  await app.open(f)
  await wait(1500)
  await app.ev(`document.querySelector('[data-mode="advanced"]')?.click(); return true`)
  await wait(1500)
  const click = (label) => app.ev(`const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')===${JSON.stringify(label)}); if(!b) return false; b.click(); return true`)
  const info = () => app.ev(`const q=(s)=>document.querySelector(s); const r=q('.detached-rail.horizontal'); const v=q('.detached-rail.vertical'); const sec=q('.detached-rail.row'); const adv=q('.advanced'); const bb=(e)=>e?{w:Math.round(e.getBoundingClientRect().width),h:Math.round(e.getBoundingClientRect().height)}:null; return { strip:bb(r), vrail:bb(v), secRow:bb(sec), preview:bb(q('.region.center')), grid:adv&&getComputedStyle(adv).gridTemplateRows, group: r?.getAttribute('role') }`)
  const before = await app.ev(`return { h: Math.round(document.querySelector('.region.center').getBoundingClientRect().height) }`)
  rec('pop out Timeline', await click('Show Timeline in its own window'), {})
  await wait(2000)
  const a = await info()
  rec('timeline rail: 24 px strip, preview grew', a.strip?.h === 24 && a.preview.h > before.h, { before, a })
  await app.shot(path.join(shotsDir, 't42-2-timeline-rail.png'))
  rec('Focus window works', await click('Focus the Timeline window'), {})
  await wait(500)
  rec('Dock back', await click('Dock Timeline back'), {})
  await wait(2000)
  const b = await info()
  const after = await app.ev(`return { h: Math.round(document.querySelector('.region.center').getBoundingClientRect().height) }`)
  rec('docked again: rail gone, preview height restored', !b.strip && after.h === before.h, { b, after })
  rec('pop out Library', await click('Show Library in its own window'), {})
  await wait(2000)
  const c = await info()
  rec('library vertical rail 24 px wide', c.vrail?.w === 24, c)
  await app.shot(path.join(shotsDir, 't42-2-library-rail.png'))
  await click('Dock Library back')
  await wait(1500)
  const sec = await click('Show Sound in its own window')
  await wait(2000)
  const d = await info()
  rec('section header-only row (Sound)', sec && d.secRow?.h === 24, d)
  await app.shot(path.join(shotsDir, 't42-2-section-row.png'))
  await click('Dock Sound back')
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
