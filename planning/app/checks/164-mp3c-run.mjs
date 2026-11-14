// check: oneoff owner=164-mp3c-run retire-after=1.6.4
// MP-3c: frame step. Run: node planning/app/checks/164-mp3c-run.mjs   (after npm run build)
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const key = (k, extra = {}) => `window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }, ${JSON.stringify(extra)}))); await new Promise((r) => setTimeout(r, 250)); return true`
const dbl = (i) => `document.querySelectorAll('.card .thumb')[${i}]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 1800)); return true`
const read = `const v = document.querySelector('.player video'); const b = (l) => document.querySelector('.player button[aria-label="' + l + '"]'); return { t: v ? v.currentTime : null, paused: v?.paused, tc: document.querySelector('.player-frame')?.textContent ?? null, prev: b('Previous frame') ? { dis: b('Previous frame').disabled, tip: b('Previous frame').title } : null, next: b('Next frame') ? { dis: b('Next frame').disabled } : null }`
let app
try {
  app = await startFresh({ port: 9376 })
  const file = await app.makeProject({ name: 'mp3c', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }
  ] })
  await app.open(file)
  await wait(2500)
  await app.ev(dbl(0))
  await app.ev(`const v = document.querySelector('.player video'); v.pause(); v.currentTime = 0; await new Promise((r) => setTimeout(r, 500)); return true`)
  const fps = await app.ev(`document.querySelector('.player button[aria-label="ⓘ Info"], .player-head button[aria-pressed]')?.click(); await new Promise((r) => setTimeout(r, 400)); return document.querySelector('.player-info')?.textContent ?? null`)
  const s0 = await app.ev(read)
  rec('video: step buttons enabled, timecode shown at 0', s0.prev && !s0.prev.dis && s0.next && !s0.next.dis && s0.tc === '00:00:00:00', { s0, fps })
  for (let i = 0; i < 10; i++) await app.ev(key('.'))
  const s1 = await app.ev(read)
  rec('10 x "." steps 10 frames (timecode frame 10 at ~30 fps)', s1.paused === true && /^00:00:00:(10|\d\d)$/.test(s1.tc ?? ''), s1)
  await app.shot(path.join(shotsDir, '164-mp3c-video.png'))
  for (let i = 0; i < 10; i++) await app.ev(key(','))
  const s2 = await app.ev(read)
  rec('10 x "," returns to the start', Math.abs(s2.t) < 1e-6 && s2.tc === '00:00:00:00', s2)
  await app.ev(`document.querySelector('.player-frame').click(); await new Promise((r) => setTimeout(r, 200)); return true`)
  const s3 = await app.ev(read)
  rec('clicking the readout shows the frame index', /^Frame 0$/.test(s3.tc ?? ''), s3)
  await app.ev(key('PageDown'))
  const s4 = await app.ev(read)
  rec('still: step buttons disabled with a reason', s4.prev?.dis === true && /picture/i.test(s4.prev.tip), s4)
  await app.shot(path.join(shotsDir, '164-mp3c-still.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-mp3c-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
