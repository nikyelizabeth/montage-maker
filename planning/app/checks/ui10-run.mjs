// check: oneoff owner=ui10-run retire-after=never
// UI-10 in-app checks: empty states (Library none/empty, Jobs, Timeline) and the Jobs toolbar at 1280.
//   node planning/app/checks/ui10-run.mjs   (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const tab = (name) => `${clickJs} const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('${name}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return !!b`
let app
try {
  app = await startFresh({ port: 9390 })
  await wait(1500)
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await app.ev(`window.resizeTo(${w}, ${h}); return 1`)
    await wait(800)
    // Jobs: card with Convert / Export and no overlap in the toolbar
    await app.ev(tab('Jobs'))
    const j = await app.ev(`
const card = document.querySelector('[data-testid=empty-jobs]');
const btn = [...document.querySelectorAll('.bg-controls button')][0];
const lab = document.querySelector('.bg-controls label');
const r = (e) => e && e.getBoundingClientRect();
const a = r(btn), b = r(lab);
const overlap = !!(a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
return { card: card?.innerText.replace(/\\s+/g, ' '), buttons: card ? [...card.querySelectorAll('button')].map((x) => x.textContent.trim()) : [], overlap }`)
    log(`jobs empty at ${w}`, /No jobs yet/.test(j.card ?? '') && j.buttons.join() === 'Convert…,Export…' && !j.overlap, j)
    await app.shot(path.join(shotsDir, `162-ui10-jobs-${w}.png`))
    // Convert button goes to the Convert workspace
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('[data-testid=empty-jobs] button')].find((x) => x.textContent.startsWith('Convert')); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return 1`)
    const act = await app.ev(`return [...document.querySelectorAll('.view-tabs button')].map((x) => x.textContent.trim() + ':' + (x.getAttribute('aria-selected') ?? x.getAttribute('aria-pressed') ?? x.className.includes('active')))`)
    log(`Convert action at ${w}`, act.some((s) => /^Convert.*:(true)$/.test(s)), act)
    // Library: none yet
    await app.ev(tab('Library'))
    const l = await app.ev(`const c = document.querySelector('[data-testid=empty-library-none]'); return { t: c?.innerText.replace(/\\s+/g, ' '), buttons: c ? [...c.querySelectorAll('button')].map((x) => x.textContent.trim()) : [] }`)
    log(`library none at ${w}`, l.buttons.join() === 'Create the Library here,Choose another folder…', l)
    await app.shot(path.join(shotsDir, `162-ui10-library-none-${w}.png`))
  }
  await app.ev(`await window.api.library.create(); return 1`, 60000)
  await app.ev(tab('Jobs'))
  await app.ev(tab('Library'))
  await wait(800)
  const e = await app.ev(`const c = document.querySelector('[data-testid=empty-library-first]'); return { t: c?.innerText.replace(/\\s+/g, ' '), buttons: c ? [...c.querySelectorAll('button')].map((x) => x.textContent.trim()) : [] }`)
  log('library empty', e.buttons.join() === 'Import files,Import folder', e)
  await app.shot(path.join(shotsDir, `162-ui10-library-empty-1280.png`))
  // Timeline (Advanced mode, project without media)
  await app.ev(tab('Montage'))
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => /^Advanced/.test(x.textContent.trim())); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return !!b`)
  const t = await app.ev(`const c = document.querySelector('[data-testid=empty-timeline]'); return { t: c?.innerText.replace(/\\s+/g, ' '), buttons: c ? [...c.querySelectorAll('button')].map((x) => x.textContent.trim()) : [] }`)
  log('timeline empty', t.buttons.join() === 'Import media,From Library…', t)
  await app.shot(path.join(shotsDir, `162-ui10-timeline-1280.png`))
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
