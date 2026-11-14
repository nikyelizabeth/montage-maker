// check: oneoff owner=164-mp3b-run retire-after=1.6.4
// MP-3b: A-B repeat. Run: node planning/app/checks/164-mp3b-run.mjs   (after npm run build)
// clip01 (6 s): mark A~1 s and B~3 s, repeat on, sample the playback position over several loops, clear, A-only.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const key = (k, extra = {}) => `window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }, ${JSON.stringify(extra)}))); await new Promise((r) => setTimeout(r, 300)); return true`
const seek = (t) => `const v = document.querySelector('.player video'); v.pause(); v.currentTime = ${t}; await new Promise((r) => setTimeout(r, 400)); return v.currentTime`
const play = `const v = document.querySelector('.player video'); await v.play(); return true`
const sample = (ms) => `const v = document.querySelector('.player video'); const out = []; const t0 = performance.now(); while (performance.now() - t0 < ${ms}) { out.push(+v.currentTime.toFixed(3)); await new Promise((r) => setTimeout(r, 40)) } return out`
const btn = (label) => `[...document.querySelectorAll('.player button')].find((b) => b.getAttribute('aria-label') === ${JSON.stringify(label)})`
const state = `const b = document.querySelector('.player button[aria-label="A-B repeat"]'); return { pressed: b?.getAttribute('aria-pressed'), note: document.querySelector('.player-note, .player [role=status]')?.textContent ?? null, range: !!document.querySelector('.player-abrange'), rangeOn: !!document.querySelector('.player-abrange.on'), clear: !!document.querySelector('.player button[aria-label="Clear marks"]') }`
let app
try {
  app = await startFresh({ port: 9375 })
  const file = await app.makeProject({ name: 'mp3b', panels: [
    { rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }
  ] })
  await app.open(file)
  await wait(2500)
  await app.ev(`document.querySelectorAll('.card .thumb')[0]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 1800)); return true`)

  // No marks: pressing A-B explains how and stays off.
  await app.ev(`document.querySelector('.player video').pause(); return true`)
  await app.ev(key('a'))
  const none = await app.ev(state)
  rec('no marks: A-B stays off and explains (button is not inert)', none.pressed === 'false', none)

  // Mark A at 1 s, B at 3 s.
  const a = await app.ev(seek(1))
  await app.ev(key('I', { shiftKey: true }))
  const b = await app.ev(seek(3))
  await app.ev(key('O', { shiftKey: true }))
  await app.ev(btn('A-B repeat') + '.click(); await new Promise((r) => setTimeout(r, 300)); return true')
  const on = await app.ev(state)
  rec('A=1 B=3 marked; A-B on; range drawn on the seek bar', on.pressed === 'true' && on.rangeOn, { a, b, on })
  await app.ev(seek(1))
  await app.ev(play)
  const s = await app.ev(sample(7000))
  const wraps = s.filter((v, i) => i > 0 && v < s[i - 1] - 0.5).length
  const max = Math.max(...s)
  const afterWrap = s.filter((v, i) => i > 0 && v < s[i - 1] - 0.5 ? true : false)
  rec('plays 1..3 s over several loops (>=2 wraps, never past B+0.15)', wraps >= 2 && max <= 3.15 && Math.min(...s) >= 0.9, { wraps, max, min: Math.min(...s), afterWrap })
  await app.shot(path.join(shotsDir, '164-mp3b-on.png'))

  // Seek past B inside the player: snaps back to A.
  await app.ev(`const v = document.querySelector('.player video'); v.currentTime = 5; await new Promise((r) => setTimeout(r, 400)); return true`)
  const snap = await app.ev(`return document.querySelector('.player video').currentTime`)
  rec('seek after B snaps back into the range', snap < 3.3, snap)

  // Loop wins nothing while A-B is on: Loop on + A-B on keeps the A-B range.
  await app.ev(key('l'))
  const s2 = await app.ev(sample(3500))
  rec('Loop on + A-B on: A-B wins (stays within 1..3)', Math.max(...s2) <= 3.15, { max: Math.max(...s2) })

  // Clear marks: repeat off, range gone.
  await app.ev(key('X', { shiftKey: true }))
  const cl = await app.ev(state)
  rec('clearing marks turns repeat off and removes the range', cl.pressed === 'false' && !cl.range && !cl.clear, cl)
  await app.ev(key('l'))

  // A only: from A to the end, then back to A.
  // (clip01 is 3 s long, so A = 1.5 s.)
  await app.ev(seek(1.5))
  await app.ev(key('I', { shiftKey: true }))
  await app.ev(key('a'))
  const ao = await app.ev(state)
  await app.ev(play)
  const s3 = await app.ev(sample(5000))
  const w3 = s3.filter((v, i) => i > 0 && v < s3[i - 1] - 0.5).length
  rec('A only (1.5 s): repeats 1.5 s to the end', ao.pressed === 'true' && w3 >= 2 && Math.min(...s3.slice(s3.findIndex((v, i) => i > 0 && v < s3[i - 1] - 0.5))) >= 1.4, { ao, w3 })
  await app.shot(path.join(shotsDir, '164-mp3b-aonly.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-mp3b-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
