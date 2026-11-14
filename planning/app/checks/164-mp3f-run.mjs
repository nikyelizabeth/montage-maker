// check: oneoff owner=164-mp3f-run retire-after=1.6.4
// MP-3f: comparison view. Run: node planning/app/checks/164-mp3f-run.mjs   (after npm run build)
// Queue clip01, clip02, photo01: wipe and side by side, shared transport (pause/seek), divider keys, still vs video, exit.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const key = (k, extra = {}) => `window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }, ${JSON.stringify(extra)}))); await new Promise((r) => setTimeout(r, 500)); return true`
const click = (label) => `[...document.querySelectorAll('.player button')].find((b) => b.getAttribute('aria-label') === ${JSON.stringify(label)} || b.textContent.trim() === ${JSON.stringify(label)})?.click(); await new Promise((r) => setTimeout(r, 600)); return true`
const state = `const a = document.querySelector('[data-testid=compare-a] video'); const b = document.querySelector('[data-testid=compare-b]'); const d = document.querySelector('[data-testid=compare-divider]'); return { stage: document.querySelector('.player-stage').className, a: a && { t: a.currentTime, paused: a.paused, muted: a.muted }, b: b && { tag: b.tagName, t: b.currentTime, paused: b.paused, muted: b.muted }, divider: d && d.getAttribute('aria-valuenow'), labels: [...document.querySelectorAll('.cmp-label')].map((l) => l.textContent), videos: document.querySelectorAll('.player video').length }`
let app
try {
  app = await startFresh({ port: 9376 })
  const file = await app.makeProject({ name: 'mp3f', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 0.5 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: 'videos/clip02.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
    { rect: { x: 0, y: 0.5, w: 0.5, h: 0.5 }, media: 'images/photo01.png' }
  ] })
  await app.open(file)
  await wait(2500)
  await app.ev(`document.querySelectorAll('.card .thumb')[0]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 1500)); return true`)
  // Single view unchanged: no compare markup.
  const s0 = await app.ev(state)
  rec('single view has no compare pane', s0.b === null && !/cmp /.test(s0.stage + ' ') && s0.videos === 1, s0)
  // Queue the rest from Project Media (right-click > Add to player queue), as a user would.
  // (Double-click already queued all three Project Media items.)
  const cnt = await app.ev(`return document.querySelector('.player-count')?.textContent`)
  rec('three items in the queue', /1 \/ 3/.test(cnt ?? ''), cnt)
  // Compare via the key; pick the second video.
  await app.ev(key('C', { shiftKey: true }))
  const pick = await app.ev(`return [...document.querySelectorAll('[data-testid=compare-pick]')].map((b) => b.textContent)`)
  rec('picker lists the other queued items only', pick.length === 2, pick)
  await app.ev(`document.querySelectorAll('[data-testid=compare-pick]')[0].click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  const w = await app.ev(state)
  rec('wipe: A and B shown, labels A / B, divider at 50', /cmp-wipe/.test(w.stage) && w.b?.tag === 'VIDEO' && w.divider === '50' && w.labels.length === 2 && /^A · /.test(w.labels[0]) && /^B · /.test(w.labels[1]), w)
  await app.shot(path.join(shotsDir, '164-mp3f-wipe.png'))
  // Divider keys.
  await app.ev(`document.querySelector('[data-testid=compare-divider]').focus(); return true`)
  const before = (await app.ev(state))
  await app.ev(`document.querySelector('[data-testid=compare-divider]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 300)); return true`)
  const after = await app.ev(state)
  rec('Left on the divider nudges it and does not seek', after.divider === '48' && Math.abs(after.a.t - before.a.t) < 1.5, { before: before.divider, after: after.divider, ta: [before.a.t, after.a.t] })
  // Shared transport: pause, seek.
  await app.ev(`document.querySelector('[data-testid=compare-divider]').blur(); const a = document.querySelector('[data-testid=compare-a] video'); a.currentTime = 1; await new Promise((r) => setTimeout(r, 500)); return true`)
  await app.ev(key(' ')) // A was at its end: Space plays it (from 1 s)
  await wait(400)
  await app.ev(key(' ')) // and Space again pauses
  await wait(600)
  const p =await app.ev(state)
  rec('pause pauses both', p.a.paused && p.b.paused, p)
  await app.ev(`document.querySelector('[data-testid=compare-a] video').currentTime = 0.5; await new Promise((r) => setTimeout(r, 1200)); return true`)
  const sk = await app.ev(state)
  rec('seek moves B to within a frame of A', Math.abs(sk.a.t - 0.5) < 0.1 && Math.abs(sk.a.t - sk.b.t) < 0.1, sk)
  await app.ev(key(' '))
  await wait(900)
  const pl = await app.ev(state)
  rec('play runs both, B stays within 0.15 s of A', !pl.a.paused && !pl.b.paused && Math.abs(pl.a.t - pl.b.t) < 0.15, pl)
  // Sound switch.
  await app.ev(key('B', { shiftKey: true }))
  const au = await app.ev(state)
  rec('Shift+B moves the sound to B (A muted, B not)', au.a.muted === true && au.b.muted === false, au)
  // Layout.
  await app.ev(key('L', { shiftKey: true }))
  const sd = await app.ev(state)
  rec('Shift+L switches to side by side (no divider)', /cmp-side/.test(sd.stage) && sd.divider === null, sd)
  await app.shot(path.join(shotsDir, '164-mp3f-side.png'))
  // Zoom is shared.
  await app.ev(key('+'))
  const zs = await app.ev(`return [...document.querySelectorAll('.player-stage video')].map((v) => v.style.transform)`)
  rec('zoom applies to both sides', zs.length === 2 && zs[0] === zs[1] && /scale/.test(zs[0]), zs)
  await app.ev(key('-'))
  // Still vs video: change B to the photo.
  await app.ev(click('Change B…'))
  await app.ev(`[...document.querySelectorAll('[data-testid=compare-pick]')].find((b) => b.textContent.includes('🖼'))?.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
  const st = await app.ev(state)
  rec('a picture can be B against a video A', st.b?.tag === 'IMG' && st.videos === 1, st)
  const note = await app.ev(`return document.querySelector('[data-testid=compare-size-note]')?.textContent ?? null`)
  rec('differing sizes show the fit note', typeof note === 'string' && /fitted into the same box/.test(note), note)
  await app.shot(path.join(shotsDir, '164-mp3f-still.png'))
  // Esc leaves compare, back to A alone; B released.
  await app.ev(key('Escape'))
  const ex = await app.ev(state)
  rec('Esc leaves compare: single view of A, one video element', ex.b === null && ex.videos === 1 && !/cmp /.test(ex.stage + ' ') && !!ex.a === false, ex)
  const still = await app.ev(`return !!document.querySelector('.player')`)
  rec('the player is still open after leaving compare', still, still)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-mp3f-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
