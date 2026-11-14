// check: oneoff owner=t42-10-run retire-after=never
// UI plan task 10 (H4a): integrated title bar checks. Run: node planning/app/checks/t42-10-run.mjs (after npm run build)
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let app
try {
  app = await startFresh({ port: 9371 })
  rec('fresh instance', true, app.setupLog)
  await wait(800)
  const a = await app.ev(`
const bar = document.querySelector('.topbar');
const cs = getComputedStyle(bar);
const wco = navigator.windowControlsOverlay;
const btn = bar.querySelector('button');
return { chrome: document.documentElement.dataset.chrome ?? null, region: cs.webkitAppRegion ?? cs.getPropertyValue('-webkit-app-region'), btnRegion: getComputedStyle(btn).getPropertyValue('-webkit-app-region'), h: bar.getBoundingClientRect().height, padRight: cs.paddingRight, wcoVisible: wco?.visible ?? null, rect: wco ? JSON.parse(JSON.stringify(wco.getTitlebarAreaRect())) : null, inner: innerWidth, dev: document.querySelector('.dev-badge')?.textContent ?? null, brand: document.querySelector('.brand')?.textContent ?? null };`)
  rec('integrated title bar: overlay visible, bar is drag region, buttons no-drag, 49 px, DEV badge', a.chrome === 'integrated' && a.wcoVisible === true && a.region === 'drag' && a.btnRegion === 'no-drag' && Math.round(a.h) === 49 && a.dev === 'DEV', a)
  await app.shot(path.join(shotsDir, 't42-10-header.png'))

  const z = await app.ev(`window.api.setZoom(1.5); await new Promise((r) => setTimeout(r, 700)); const bar = document.querySelector('.topbar'); const wco = navigator.windowControlsOverlay; return { h: bar.getBoundingClientRect().height, rect: JSON.parse(JSON.stringify(wco.getTitlebarAreaRect())), padRight: getComputedStyle(bar).paddingRight, inner: innerWidth };`)
  rec('zoom 150%: bar and overlay rect measured', true, z)
  await app.shot(path.join(shotsDir, 't42-10-zoom150.png'))
  const z2 = await app.ev(`window.api.setZoom(2); await new Promise((r) => setTimeout(r, 700)); const bar = document.querySelector('.topbar'); const wco = navigator.windowControlsOverlay; return { h: bar.getBoundingClientRect().height, rect: JSON.parse(JSON.stringify(wco.getTitlebarAreaRect())), padRight: getComputedStyle(bar).paddingRight, inner: innerWidth };`)
  rec('zoom 200%: bar and overlay rect measured', true, z2)
  await app.shot(path.join(shotsDir, 't42-10-zoom200.png'))
  await app.ev(`window.api.setZoom(1); await new Promise((r) => setTimeout(r, 500)); return true;`)

  const f = await app.ev(`
await window.api.window.toggleFullscreen();
await new Promise((r) => setTimeout(r, 1500));
const on = !!document.querySelector('.exit-fullscreen');
const info = await window.api.window.info();
return { exitButton: on, info };`)
  rec('fullscreen: Exit fullscreen button appears', f.exitButton && f.info.fullscreen === true, f)
  await app.shot(path.join(shotsDir, 't42-10-fullscreen.png'))
  const g = await app.ev(`
document.querySelector('.exit-fullscreen').click();
await new Promise((r) => setTimeout(r, 1500));
const info = await window.api.window.info();
return { exitButton: !!document.querySelector('.exit-fullscreen'), info };`)
  rec('Exit fullscreen button leaves fullscreen', !g.exitButton && g.info.fullscreen === false, g)

  const p = await app.ev(`
const ok = await window.api.workspace.popOut('jobs');
await new Promise((r) => setTimeout(r, 2500));
return { ok };`)
  rec('pop-out opened (checked by screenshot of the main window only; the pop-out has its own renderer)', p.ok === true, p)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 't42-10-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
