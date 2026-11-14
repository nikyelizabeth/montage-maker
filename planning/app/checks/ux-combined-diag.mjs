// check: oneoff owner=ux-combined-diag retire-after=never
// temp diagnostic: rects inside the Combined music band
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const root = path.join(tmpdir(), `mm-combined-diag-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind combined --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture'); process.exit(1) }
const proj = path.join(root, 'projects', 'Demo Combined.montage.json')
const app = await startFresh({ port: 9398, data: path.join(root, 'profile'), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  await app.open(proj, { music: true })
  await wait(2500)
  const res = await app.ev(`
    const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music|Combined)\\s*▾?$/.test(x.textContent.trim()) && /switch Studio/i.test(x.getAttribute('aria-label') || ''))
    let b = document.querySelector('[data-studio="combined"]')
    if (!b && t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Combined/.test(x.textContent.trim())) }
    b?.click()
    await new Promise((r) => setTimeout(r, 800))
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click()
    await new Promise((r) => setTimeout(r, 2500))
    const out = {}
    for (const s of ['.combined-video', '.combined-music', '.arrangement', '.arr-scroll', '.arr-ruler-row', '.arr-section-row', '.arr-corner-tools', '.music-lane', '.arr-plane']) {
      const e = document.querySelector(s); const r = e?.getBoundingClientRect()
      out[s] = r ? [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), e.scrollTop] : null
    }
    out.lanes = document.querySelectorAll('.music-lane').length
    return out`)
  console.log(JSON.stringify(res))
} catch (e) { console.log('FAIL', String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
