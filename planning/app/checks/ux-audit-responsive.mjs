// check: oneoff owner=ux-audit-responsive retire-after=never
// UX audit cp4: for each size/scale, visit every top-level view and report clipped text, off-window and tiny (<24 px) controls + a screenshot.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-audit-responsive.mjs
// Env UXA_CONFIGS="1280x800@1,1024x640@1.5" overrides the default matrix.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import path from 'node:path'

const DEFAULT = '1024x640@1,1280x800@1,1280x800@1.25,1280x800@1.5,1366x768@1.25,1920x1080@1,1920x1080@1.5,2560x1080@1,3840x2160@2'
const configs = (process.env.UXA_CONFIGS ?? DEFAULT).split(',').map((c) => { const [s, k] = c.split('@'); return { size: s, scale: k } })
const results = []
const probe = `const bad = [], tiny = []; const W = window.innerWidth, H = window.innerHeight
  for (const e of document.querySelectorAll('button, label, input, select, [role="slider"], [role="tab"], a')) {
    const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue
    const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue
    const nm = (e.getAttribute('data-testid') || e.getAttribute('aria-label') || e.textContent || e.className || e.tagName).toString().trim().slice(0, 36)
    const clip = e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible' && e.tagName !== 'INPUT' && cs.textOverflow !== 'ellipsis'
    const off = r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1
    if (clip || off) bad.push({ t: nm, clip, off, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) })
    if ((r.width < 20 || r.height < 20) && e.tagName !== 'INPUT' && !e.closest('.arrangement, .piano-roll, canvas')) tiny.push({ t: nm, w: Math.round(r.width), h: Math.round(r.height) })
  }
  return { bad: bad.slice(0, 25), badCount: bad.length, tinyCount: tiny.length, tiny: tiny.slice(0, 8) }`
for (const { size, scale } of configs) {
  const tag = `${size}-s${scale}`
  const out = { size, scale, views: {} }
  const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: scale } })
  try {
    await wait(1500)
    out.views.home = await app.ev(probe)
    await app.shot(path.join(shotsDir, `uxa-home-${tag}.png`))
    const tabs = await app.ev(`return [...document.querySelectorAll('.view-tabs button')].map((b) => b.textContent.trim())`)
    out.tabs = tabs
    for (const name of tabs) {
      await app.ev(`const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim() === ${JSON.stringify(name)}); if (b) b.click(); await new Promise((r) => setTimeout(r, 900)); return true`)
      out.views[name] = await app.ev(probe)
      await app.shot(path.join(shotsDir, `uxa-${name.toLowerCase().replace(/\W+/g, '-')}-${tag}.png`))
    }
    out.headerOverflow = await app.ev(`const h = document.querySelector('.header'); return h ? { sw: h.scrollWidth, cw: h.clientWidth } : null`)
  } catch (e) {
    out.error = String(e)
  }
  await app.stop()
  results.push(out)
}
console.log(JSON.stringify(results.map((r) => ({ ...r, views: Object.fromEntries(Object.entries(r.views).map(([k, v]) => [k, { bad: v.badCount, tiny: v.tinyCount, sample: v.bad.slice(0, 5), tinySample: v.tiny.slice(0, 3) }])) })), null, 1))
