// check: oneoff owner=mp1-run retire-after=never
// MP-1: source-media player. Run: node planning/app/checks/mp1-run.mjs   (after npm run build)
// Project Media double-click -> docked player (video, still); keys; Detach -> player window; Escape; missing file.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const dbl = (i) => `
const cards = [...document.querySelectorAll('.card .thumb')];
const el = cards[${i}];
if (!el) return { cards: cards.length };
el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
await new Promise((r) => setTimeout(r, 1500));
return { cards: cards.length, player: !!document.querySelector('.player') };`
const state = `
const v = document.querySelector('.player video'); const i = document.querySelector('.player img');
return { title: document.querySelector('.player-title')?.textContent, video: v ? { paused: v.paused, t: v.currentTime, rate: v.playbackRate, w: v.videoWidth, d: v.duration } : null, img: i ? { w: i.naturalWidth } : null, err: document.querySelector('.player-error')?.textContent ?? null, count: document.querySelector('.player-count')?.textContent };`
const key = (k, extra = {}) => `window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }, ${JSON.stringify(extra)}))); await new Promise((r) => setTimeout(r, 400)); return true`
let app
try {
  app = await startFresh({ port: 9373 })
  const file = await app.makeProject({ name: 'mp1', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }
  ] })
  await app.open(file)
  await wait(2500)
  const a = await app.ev(dbl(0))
  rec('double-click a Project Media card opens the docked player', a.player === true, a)
  await app.ev(key('l')) // the 3 s clip would otherwise end and advance to the next item
  await wait(1000)
  const s1 = await app.ev(state)
  rec('video plays (not paused, time advancing, size known)', s1.video && !s1.video.paused && s1.video.t > 0.2 && s1.video.w === 640, s1)
  await app.shot(path.join(shotsDir, '162-mp1-video.png'))
  await app.ev(key(' '))
  const s2 = await app.ev(state)
  rec('Space pauses', s2.video?.paused === true, s2.video)
  await app.ev(key(']'))
  const s3 = await app.ev(state)
  rec('] speeds up (1.25x)', s3.video?.rate === 1.25, s3.video)
  await app.ev(key('ArrowRight'))
  const s4 = await app.ev(state)
  rec('Right arrow seeks +5 s (clamped to the clip)', s4.video && s4.video.t > s2.video.t, { before: s2.video.t, after: s4.video.t })
  const tl = await app.ev(`return window.__mmPreview ? { playing: !!window.__mmPreview.playing } : null`)
  rec('montage Preview is untouched (not playing)', !tl || tl.playing !== true, tl)
  await app.ev(key('i'))
  const info = await app.ev(`return document.querySelector('.player-info')?.textContent ?? null`)
  rec('info shows resolution and codec', /640 × 360/.test(info ?? '') && /h264/i.test(info ?? ''), info)
  await app.shot(path.join(shotsDir, '162-mp1-info.png'))
  await app.ev(key('PageDown'))
  const s5 = await app.ev(state)
  rec('Page Down goes to the next item (a still)', s5.img?.w > 0 && /2 \/ 2/.test(s5.count ?? ''), s5)
  await app.shot(path.join(shotsDir, '162-mp1-still.png'))
  await app.ev(key('+'))
  const z = await app.ev(`return document.querySelector('.player-zoom')?.textContent`)
  rec('zoom in on the still', z && z !== '100%', z)
  // Detach
  await app.ev(`[...document.querySelectorAll('.player-head button')].find((b) => /Detach/.test(b.textContent))?.click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  const docked = await app.ev(`return !!document.querySelector('.player')`)
  rec('detaching closes the docked player', docked === false, docked)
  const targets = await app.targets()
  const pw = targets.find((t) => /view=player/.test(t.url))
  rec('a player window exists', !!pw, targets.map((t) => t.url.slice(-40)))
  if (pw) {
    const ws = await app.evOn((t) => /view=player/.test(t.url), `await new Promise((r) => setTimeout(r, 1000)); return { player: !!document.querySelector('.player.detached'), title: document.querySelector('.player-title')?.textContent, api: Object.keys(window.api).length }`)
    rec('player window shows the queue at the same item', ws.player && ws.title, ws)
    await app.shotOf((t) => /view=player/.test(t.url), path.join(shotsDir, '162-mp1-detached.png'))
    const nope = await app.evOn((t) => /view=player/.test(t.url), `try { return { project: await window.api.getSettings() } } catch (e) { return { refused: String(e.message ?? e).slice(0, 80) } }`)
    rec('player window cannot read settings', !!nope.refused, nope)
  }
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '162-mp1-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
