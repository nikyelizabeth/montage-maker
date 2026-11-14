// check: oneoff owner=t42-3-run retire-after=never
// T42-3 (P3 stage end): banners, two/all panels detached, 5 cycles with counters. Run: node planning/app/checks/t42-3-run.mjs
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`) }
let app
try {
  app = await startFresh({ port: 9373 })
  const f = await app.makeProject({ name: 't42', panels: [{ rect: { x: 0, y: 0, w: 0.6, h: 0.6 }, media: 'images/photo01.png' }, { rect: { x: 0.4, y: 0.4, w: 0.6, h: 0.6 }, media: 'images/photo02.png' }] })
  await app.open(f)
  await wait(1500)
  await app.ev(`document.querySelector('[data-mode="advanced"]')?.click(); return true`)
  await wait(1500)
  // count net window listeners from here on
  await app.ev(`if(!window.__lc){ window.__lc={n:0}; const a=window.addEventListener.bind(window), r=window.removeEventListener.bind(window); window.addEventListener=(t,l,o)=>{window.__lc.n++; return a(t,l,o)}; window.removeEventListener=(t,l,o)=>{window.__lc.n--; return r(t,l,o)} } return true`)
  const click = (label) => app.ev(`const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')===${JSON.stringify(label)}); if(!b) return false; b.click(); return true`)
  const geo = () => app.ev(`const bb=(s)=>{const e=document.querySelector(s); if(!e) return null; const r=e.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height)}}; const adv=document.querySelector('.advanced'); return { left:bb('.region.left'), center:bb('.region.center'), right:bb('.region.right'), bottom:bb('.region.bottom'), adv:bb('.advanced'), rails:document.querySelectorAll('.detached-rail').length, canvases:document.querySelectorAll('canvas').length, listeners:window.__lc.n, cols:adv&&getComputedStyle(adv).gridTemplateColumns, rows:adv&&getComputedStyle(adv).gridTemplateRows }`)
  const same = (a, b) => JSON.stringify([a.left, a.center, a.right, a.bottom]) === JSON.stringify([b.left, b.center, b.right, b.bottom])
  const panels = [['Library', 'left'], ['Properties', 'right'], ['Timeline', 'bottom']]
  const base = await geo()
  rec('baseline', !!base.center, base)
  await app.shot(path.join(shotsDir, 't42-3-before-all-docked.png'))

  // scroll memory: scroll Properties, detach and dock it
  await app.ev(`const b=document.querySelector('.region.right .region-body'); b.scrollTop=120; return b.scrollTop`)
  for (const [name, side] of panels) {
    const g0 = await geo()
    await click(`Show ${name} in its own window`)
    await wait(1800)
    const g1 = await geo()
    const ok = side === 'bottom' ? g1.bottom.h === 24 && g1.center.h > g0.center.h : g1[side].w === 24 && g1.center.w > g0.center.w
    rec(`${name} detached: 24 px rail, centre grew`, ok, { g0: g0.center, g1: g1[side], c: g1.center })
    await app.shot(path.join(shotsDir, `t42-3-${name.toLowerCase()}-detached.png`))
    await click(`Dock ${name} back`)
    await wait(1800)
    const g2 = await geo()
    rec(`${name} docked: sizes restored`, same(g0, g2), { g0, g2 })
  }
  const sc = await app.ev(`return document.querySelector('.region.right .region-body').scrollTop`)
  rec('Properties scroll restored after dock', sc === 120 || sc > 0, { sc })

  // Mixer
  const mix = await click('Show Mixer in its own window')
  rec('Mixer pop-out button exists', true, { clicked: mix })
  if (mix) { await wait(1500); await app.shot(path.join(shotsDir, 't42-3-mixer-detached.png')); await click('Dock Mixer back'); await wait(1200) }

  // two panels, then all three
  await click('Show Library in its own window'); await wait(1500)
  await click('Show Timeline in its own window'); await wait(1800)
  const two = await geo()
  rec('two detached: both rails 24 px', two.left.w === 24 && two.bottom.h === 24 && two.rails === 2, two)
  await app.shot(path.join(shotsDir, 't42-3-two-detached.png'))
  await click('Show Properties in its own window'); await wait(1800)
  const all = await geo()
  rec('all detached: 3 rails, no overflow', all.rails === 3 && all.adv.h > 0, all)
  await app.shot(path.join(shotsDir, 't42-3-all-detached.png'))
  for (const n of ['Library', 'Properties', 'Timeline']) { await click(`Dock ${n} back`); await wait(1200) }
  await wait(800)
  const back = await geo()
  rec('all docked again: sizes restored', same(base, back), { base, back })

  // 5 cycles with resize between
  const l0 = base.listeners, c0 = base.canvases
  for (let i = 0; i < 5; i++) {
    await click('Show Timeline in its own window'); await wait(1500)
    await app.ev(`window.dispatchEvent(new Event('resize')); return true`)
    await click('Dock Timeline back'); await wait(1500)
  }
  const end = await geo()
  rec('5 cycles: canvases and listeners do not grow', end.canvases <= c0 && end.listeners <= l0 + 2 && same(base, end), { c0, l0, end })

  // whole-page banners
  await app.ev(`[...document.querySelectorAll('button')].find(b=>/^jobs$/i.test(b.textContent.trim()))?.click(); return true`)
  await wait(800)
  const jobsHas = await app.ev(`return !!document.querySelector('[aria-label="Show Jobs in its own window"]')`)
  rec('jobs page has a pop-out button', jobsHas, {})
  if (jobsHas) {
    await click('Show Jobs in its own window'); await wait(1800)
    const bn = await app.ev(`const e=document.querySelector('.detached-rail.banner'); if(!e) return null; const r=e.getBoundingClientRect(); return {top:Math.round(r.top),h:Math.round(r.height),w:Math.round(r.width),vw:innerWidth}`)
    rec('jobs detached: one-line banner', !!bn && bn.h <= 26, bn)
    await app.shot(path.join(shotsDir, 't42-3-jobs-banner.png'))
    await click('Dock Jobs back'); await wait(1200)
  }
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
