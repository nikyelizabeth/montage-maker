// check: oneoff owner=ux-combined-lane-names retire-after=never
// UX-combined-lane-names-shot: label column 200 px, M/S/R on one row at Height S/M/L, group tooltip keeps the real name.
// PNG: planning/reports/fidelity/combined-lanes-{small,normal,large}.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-combined-lane-names.mjs   (after npm run build)
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const log = (name, pass, detail) => console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 600))
const root = path.join(tmpdir(), `mm-combined-lanes-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind combined --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture:demo', gen.stderr); process.exit(1) }
const proj = path.join(root, 'projects', 'Demo Combined.montage.json')
const dir = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
mkdirSync(dir, { recursive: true })
const app = await startFresh({ port: 9399, data: path.join(root, 'profile'), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
try {
  await wait(1500)
  await app.open(proj, { music: true })
  await wait(2500)
  await app.ev(`
    let b = document.querySelector('[data-studio="combined"]')
    if (!b) {
      const t = [...document.querySelectorAll('button')].find((x) => /^(Video|Music|Combined)\\s*▾?$/.test(x.textContent.trim()) && /switch Studio/i.test(x.getAttribute('aria-label') || ''))
      if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Combined/.test(x.textContent.trim())) }
    }
    b?.click()
    await new Promise((r) => setTimeout(r, 800))
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click()
    await new Promise((r) => setTimeout(r, 2500))
    return 1`)
  const w = await app.ev(`const h = document.querySelector('[data-testid="arr-header"]'); const c = document.querySelector('.arr-head-corner'); return { header: h ? Math.round(h.getBoundingClientRect().width) : null, corner: c ? Math.round(c.getBoundingClientRect().width) : null }`)
  log('label column reads 200 in Combined', w.header === 200 || w.corner === 200, w)
  // Group header tooltip: hover the Text group header in the video timeline and read the scroller title.
  const tip = await app.ev(`
    const sc = document.querySelector('.tl-scroll')
    if (!sc) return { found: false }
    const r = sc.getBoundingClientRect()
    const titles = []
    for (let y = 2; y < r.height; y += 4) {
      sc.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + 20, clientY: r.top + y, pointerId: 1 }))
      await new Promise((res) => setTimeout(res, 30))
      if (sc.title && !titles.includes(sc.title)) titles.push(sc.title)
    }
    return { found: true, titles }`)
  log('group tooltip names the real Text group', !!tip.titles?.some((t) => /Text group \(shown as Titles/.test(t)), tip)
  for (const p of ['compact', 'normal', 'large']) {
    const rows = await app.ev(`
      document.querySelector('[data-testid="arr-height-${p}"]')?.click()
      await new Promise((r) => setTimeout(r, 900))
      const heads = [...document.querySelectorAll('[data-testid="arr-header"]')].filter((h) => h.querySelector('[data-testid="arr-mute"]')).slice(0, 6)
      return heads.map((h) => {
        const b = [...h.querySelectorAll('[data-testid="arr-mute"],[data-testid="arr-solo"],[data-testid="arr-arm"]')].map((x) => Math.round(x.getBoundingClientRect().top))
        return { name: (h.querySelector('[data-testid="arr-track-select"]')?.textContent ?? '').trim(), tops: b, oneRow: b.length > 0 && Math.max(...b) - Math.min(...b) <= 2 }
      })`)
    log(`M/S/R on one row at ${p}`, rows.length > 0 && rows.every((r) => r.oneRow), rows)
    const f = path.join(dir, `combined-lanes-${p}.png`)
    await app.shot(f)
    log(`shot ${path.basename(f)}`, existsSync(f))
    if (p === 'normal') { await app.shot(path.join(dir, 'combined.png')); log('shot combined.png', existsSync(path.join(dir, 'combined.png'))) }
  }
} catch (e) { log('combined lane names', false, String(e?.stack ?? e)) }
await app.stop()
process.exit(0)
