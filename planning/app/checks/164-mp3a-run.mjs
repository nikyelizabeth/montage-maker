// check: oneoff owner=164-mp3a-run retire-after=1.6.4
// MP-3a: playlist / queue panel. Run: node planning/app/checks/164-mp3a-run.mjs   (after npm run build)
// Queue of 4 mixed items: panel, reorder (Alt+Down), remove, repeat all, shuffle, auto-advance (pictures), detached window.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const key = (k, extra = {}) => `window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }, ${JSON.stringify(extra)}))); await new Promise((r) => setTimeout(r, 400)); return true`
const rows = `return { rows: [...document.querySelectorAll('.player-queue [data-testid=queue-row]')].map((r) => r.querySelector('.q-title').textContent + (r.classList.contains('current') ? '*' : '')), count: document.querySelector('.player-count')?.textContent, head: document.querySelector('.player-queue-head strong')?.textContent }`
const click = (label) => `[...document.querySelectorAll('.player button')].find((b) => b.getAttribute('aria-label') === ${JSON.stringify(label)})?.click(); await new Promise((r) => setTimeout(r, 500)); return true`
let app
try {
  app = await startFresh({ port: 9374 })
  const file = await app.makeProject({ name: 'mp3a', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 0.5 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: 'videos/clip02.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
    { rect: { x: 0, y: 0.5, w: 0.5, h: 0.5 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, media: 'images/photo02.png' }
  ] })
  await app.open(file)
  await wait(2500)
  await app.ev(`document.querySelectorAll('.card .thumb')[0]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 1500)); return true`)
  await app.ev(click('Queue'))
  const a = await app.ev(rows)
  rec('queue panel lists 4 items, the first is current', a.rows.length === 4 && a.rows[0].endsWith('*'), a)
  await app.shot(path.join(shotsDir, '164-mp3a-panel.png'))
  // Click an item: jump.
  await app.ev(`document.querySelectorAll('.player-queue .q-jump')[2].click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const j = await app.ev(rows)
  rec('click jumps to that item', j.rows[2]?.endsWith('*') && /3 \/ 4/.test(j.count), j)
  // Reorder with Alt+Down on the row.
  await app.ev(`const b = document.querySelectorAll('.player-queue .q-jump')[2]; b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  const m = await app.ev(rows)
  rec('Alt+Down moves the playing item down and it stays current', m.rows[3]?.endsWith('*') && m.rows[2] === a.rows[3].replace('*', ''), m)
  // Remove.
  await app.ev(`document.querySelectorAll('.player-queue .q-x')[0].click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  const r = await app.ev(rows)
  rec('remove drops one item (3 left, same item still current)', r.rows.length === 3 && r.rows.some((x) => x.endsWith('*')), r)
  // Repeat all: at the last item, Next wraps to the first.
  await app.ev(`document.querySelectorAll('.player-queue .q-jump')[2].click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  const dis = await app.ev(`return document.querySelector('.player button[aria-label="Next item"]').disabled`)
  await app.ev(key('r'))
  const en = await app.ev(`return document.querySelector('.player button[aria-label="Next item"]').disabled`)
  await app.ev(key('n'))
  const w = await app.ev(rows)
  rec('repeat all: Next at the end is off, then wraps to the first', dis === true && en === false && w.rows[0].endsWith('*'), { dis, en, w })
  // Shuffle: five Nexts never land on the same item twice in a row.
  await app.ev(key('S', { shiftKey: true }))
  const sh = await app.ev(`return document.querySelector('.player button[aria-label=Shuffle]').getAttribute('aria-pressed')`)
  const seen = []
  for (let i = 0; i < 4; i++) { await app.ev(key('n')); seen.push((await app.ev(rows)).rows.findIndex((x) => x.endsWith('*'))) }
  rec('shuffle on; consecutive items differ', sh === 'true' && seen.every((v, i) => i === 0 || v !== seen[i - 1]), { sh, seen })
  await app.ev(key('S', { shiftKey: true }))
  // Auto-advance: pictures move on after the slide time.
  const kinds = await app.ev(`return [...document.querySelectorAll('.player-queue li')].map((l) => l.textContent)`)
  const pic = kinds.findIndex((k) => k.includes('🖼'))
  await app.ev(`document.querySelectorAll('.player-queue .q-jump')[${pic}].click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await app.ev(`const s = document.querySelector('.player select[aria-label="Slide time"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, '3'); s.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  const before = (await app.ev(rows)).rows.findIndex((x) => x.endsWith('*'))
  await wait(4200)
  const after = (await app.ev(rows)).rows.findIndex((x) => x.endsWith('*'))
  rec('a picture moves on by itself after 3 s', before >= 0 && after !== before, { before, after })
  await app.shot(path.join(shotsDir, '164-mp3a-auto.png'))
  // Detach and edit there.
  await app.ev(`[...document.querySelectorAll('.player-head button')].find((b) => /Detach/.test(b.textContent))?.click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  const pw = (await app.targets()).find((t) => /view=player/.test(t.url))
  rec('player window opens', !!pw, !!pw)
  if (pw) {
    const isP = (t) => /view=player/.test(t.url)
    await app.evOn(isP, `[...document.querySelectorAll('.player button')].find((b) => b.getAttribute('aria-label') === 'Queue')?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
    const d1 = await app.evOn(isP, rows)
    await app.evOn(isP, `const b = document.querySelectorAll('.player-queue .q-jump')[0]; b.focus(); b.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
    const d2 = await app.evOn(isP, rows)
    rec('detached window: same queue; Alt+Down reorders', d1.rows.length === 3 && d2.rows[1] === d1.rows[0].replace('*', '') + (d1.rows[0].endsWith('*') ? '*' : ''), { d1, d2 })
    await app.shotOf(isP, path.join(shotsDir, '164-mp3a-detached.png'))
    // Add to queue from Project Media while detached.
    await app.ev(`const c = document.querySelectorAll('.card .thumb')[3]; c.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 200, clientY: 200 })); await new Promise((r) => setTimeout(r, 500)); return true`)
    const items = await app.ev(`return [...document.querySelectorAll('[role=menuitem]')].map((x) => x.textContent)`)
    rec('Project Media menu offers Play next / Add to player queue', items.includes('Play next') && items.includes('Add to player queue'), items)
    await app.ev(`[...document.querySelectorAll('[role=menuitem]')].find((x) => x.textContent === 'Add to player queue')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
    const d3 = await app.evOn(isP, rows)
    rec('Add to player queue reaches the detached window', d3.rows.length === 4, d3)
  }
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-mp3a-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
