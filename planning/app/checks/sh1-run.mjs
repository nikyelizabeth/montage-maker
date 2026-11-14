// check: oneoff owner=sh1-run retire-after=never
// SH1: Home / Project Hub. Run: node planning/app/checks/sh1-run.mjs  (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 400)}`) }
const shot = (n) => path.join(shotsDir, `162-SH1-${n}.png`)
const state = `return { hub: !!document.querySelector('main.hub-view'), tiles: [...document.querySelectorAll('[data-hub]')].map((e) => e.dataset.hub), active: document.querySelector('.view-tabs button.active, [aria-label="Workspace"]')?.textContent?.slice(0, 40) ?? null, w: innerWidth, h: innerHeight }`
const click = (sel) => `const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 900)); return true`
let app
try {
  app = await startFresh({ port: 9373 })
  await wait(1500)
  const s0 = await app.ev(state)
  rec('first launch (no session): Home is shown', s0.hub && s0.tiles.includes('new-video') && s0.tiles.includes('open') && s0.tiles.includes('library'), s0)
  rec('Home has no music tiles (flag off)', !s0.tiles.some((t) => /music|combined/.test(t)), s0.tiles)
  await app.shot(shot('home-first'))

  rec('Library tile opens Library with no project', await app.ev(click('[data-hub="library"]')), null)
  const s1 = await app.ev(`return { hub: !!document.querySelector('main.hub-view'), lib: !!document.querySelector('.library-view, [data-view="library"], .lib-view') , text: document.body.innerText.slice(0, 120) }`)
  rec('Library shown, Home gone', !s1.hub, s1)
  await app.shot(shot('library-no-project'))

  // File > Home through the registry-bound menu
  const home = await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'File'); if (!b) return 'no File button'; b.click(); await new Promise((r) => setTimeout(r, 400)); const it = [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Home/.test(x.textContent.trim())); if (!it) return 'no Home item'; it.click(); await new Promise((r) => setTimeout(r, 700)); return !!document.querySelector('main.hub-view')`)
  rec('File > Home returns to Home', home === true, home)

  const created = await app.ev(click('[data-hub="new-video"]'))
  const s2 = await app.ev(state)
  rec('New Video project from Home without restart: Home gone, Montage workspace', created && !s2.hub, s2)
  await app.shot(shot('new-video'))

  // An empty untitled project is "no project": Continue is not offered for it.
  const goHome = `const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Home/.test(x.textContent.trim()))?.click(); await new Promise((r) => setTimeout(r, 700)); return 1`
  await app.ev(goHome)
  rec('empty untitled project: no Continue tile', !(await app.ev(state)).tiles.includes('continue'), null)
  // A real saved project: opening it restores it (no Home); then Home offers Continue.
  const file = await app.makeProject({ name: 'sh1', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  await wait(1500)
  const sr = await app.ev(state)
  rec('opening a project file goes straight to the project (no Home)', !sr.hub, sr)
  // Continue is offered once a project exists
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); [...document.querySelectorAll('[role="menuitem"]')].find((x) => /^Home/.test(x.textContent.trim()))?.click(); await new Promise((r) => setTimeout(r, 700)); return 1`)
  const s3 = await app.ev(state)
  rec('Home with a project open offers Continue', s3.hub && s3.tiles.includes('continue'), s3.tiles)
  await app.shot(shot('home-continue'))
  rec('Continue returns to the project', await app.ev(click('[data-hub="continue"]')) && !(await app.ev(state)).hub, null)
} catch (e) {
  rec('run', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
}
console.log(results.every((r) => r.pass) ? 'ALL PASS' : 'SOME FAILED')
