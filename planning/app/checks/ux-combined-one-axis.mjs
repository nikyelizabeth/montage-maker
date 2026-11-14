// check: oneoff owner=ux-combined-one-axis retire-after=never
// UX-combined-one-axis: ONE ruler stack on top; bar origin identical for video lanes and music lanes at 3 zoom levels.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-combined-one-axis.mjs
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const root = path.join(tmpdir(), `mm-combined-axis-${Date.now()}`)
const gen = spawnSync('npm run fixture:demo -- --kind combined --out "' + root + '"', { shell: true, cwd: process.cwd(), encoding: 'utf8', maxBuffer: 1 << 24 })
if (gen.status !== 0) { console.log('FAIL fixture'); process.exit(1) }
const proj = path.join(root, 'projects', 'Demo Combined.montage.json')
const app = await startFresh({ port: 9398, data: path.join(root, 'profile'), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
let fails = 0
const log = (ok, name, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`) }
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
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
    const snap = () => {
      const ruler = document.querySelector('[data-testid=arr-ruler]')
      const lane = document.querySelector('.arr-lane')
      const grip = document.querySelector('.tl-grip-x')
      const canvas = document.querySelector('.tl-canvas')
      const slot = document.querySelector('[data-testid=combined-ruler-slot]')
      const marks = [...document.querySelectorAll('.arr-ruler .arr-mark')].filter((m) => m.querySelector('span'))
      const bar2 = marks.find((m) => m.textContent.trim() === '2')
      const videoOrigin = canvas.getBoundingClientRect().x + grip.getBoundingClientRect().x + 5 - canvas.getBoundingClientRect().x
      const mScroll = document.querySelector('[data-testid=music-lanes]').scrollLeft
      const vScroll = document.querySelector('.tl-scroll').scrollLeft
      // on-screen x of time 0: the music ruler/lane origin scrolls away; the video's is its fixed label edge minus its own scroll
      return { mScroll, vScroll, rulerX: ruler.getBoundingClientRect().x, laneX: lane.getBoundingClientRect().x, videoX: videoOrigin - vScroll, bar2X: bar2 ? bar2.getBoundingClientRect().x : null, rulerInSlot: !!slot && slot.contains(ruler), rulerY: ruler.getBoundingClientRect().y, canvasY: canvas.getBoundingClientRect().y }
    }
    const out = { zooms: [snap()] }
    for (let i = 0; i < 2; i++) { document.querySelector('[data-testid=arr-bar-zoom-in]')?.click(); await sleep(500); out.zooms.push(snap()) }
    const prev = document.querySelector('.preview, [data-testid=preview]')
    out.previewH = prev ? prev.getBoundingClientRect().height : null
    out.winH = window.innerHeight
    out.oldMusicGroup = document.body.textContent.includes('Music (3)')
    return out`)
  console.log(JSON.stringify(res))
  log(res.zooms.every((z) => z.rulerInSlot && z.rulerY < z.canvasY), 'ruler stack sits in the top slot above the video lanes')
  log(res.zooms.every((z) => Math.abs(z.rulerX - z.laneX) < 1), 'ruler origin == music lane origin at 3 zooms', res.zooms.map((z) => `${z.rulerX}/${z.laneX}`).join(' '))
  log(res.zooms.every((z) => Math.abs(z.rulerX - z.videoX) < 2), 'ruler origin == video lane origin at 3 zooms', res.zooms.map((z) => `${z.rulerX}/${z.videoX}`).join(' '))
  log(res.previewH === null || res.previewH >= res.winH * 0.3, 'preview >= 30% of window', `${res.previewH}/${res.winH}`)
  await app.shot(path.join(process.cwd(), 'planning', 'reports', 'fidelity', 'combined-one-axis.png'))
} catch (e) { log(false, 'harness', String(e?.stack ?? e)) }
await app.stop()
process.exit(fails ? 1 : 0)
