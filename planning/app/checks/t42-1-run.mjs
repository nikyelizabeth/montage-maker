// check: oneoff owner=t42-1-run retire-after=never
// T42-1 (P1): detach / dock the Timeline and Library in Advanced view; measure the regions. Run: node planning/app/checks/t42-1-run.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let app
try {
  app = await startFresh({ port: 9372 })
  const f = await app.makeProject({ name: 't42', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(f)
  await app.ev(`const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Advanced'); if(b) b.click(); await new Promise(r=>setTimeout(r,800)); return !!document.querySelector('.advanced')`)
  const measure = () => app.ev(`const r=(s)=>{const e=document.querySelector(s); if(!e) return null; const b=e.getBoundingClientRect(); return {x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height)}}; return {adv:r('.advanced'),left:r('.region.left'),center:r('.region.center'),right:r('.region.right'),bottom:r('.region.bottom')}`)
  const click = (label) => app.ev(`const b=document.querySelector('[aria-label=${JSON.stringify(label)}]'); if(!b) return false; b.click(); await new Promise(r=>setTimeout(r,1500)); return true`)

  const m0 = await measure()
  rec('Advanced view present', !!m0.adv && !!m0.bottom, m0)
  await click('Show Timeline in its own window')
  const m1 = await measure()
  await app.shot(path.join(shotsDir, 't42-1-timeline-detached.png'))
  rec('Timeline detached: bottom region is a 24 px strip, centre grows by the freed height', m1.bottom?.h === 24 && m1.center.h >= m0.center.h + m0.bottom.h - 24 - 8, { before: m0, after: m1 })
  await click('Dock Timeline back')
  const m2 = await measure()
  rec('Docked back: sizes restored exactly', JSON.stringify(m2) === JSON.stringify(m0), { m0, m2 })

  await click('Show Library in its own window')
  const m3 = await measure()
  await app.shot(path.join(shotsDir, 't42-1-library-detached.png'))
  rec('Library detached: left region is a 24 px rail, centre grows', m3.left?.w === 24 && m3.center.w > m0.center.w + 300, { before: m0, after: m3 })
  await click('Dock Library back')
  const m4 = await measure()
  rec('Library docked back: sizes restored exactly', JSON.stringify(m4) === JSON.stringify(m0), { m0, m4 })
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 't42-1-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
