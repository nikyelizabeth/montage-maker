// check: oneoff owner=ui6b-library retire-after=never
// UI-6b in-app checks: folder tree fold/keys, toolbar rows, selection action bar, details, empty states.
//   node planning/app/checks/ui6b-library.mjs   (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const place = (label) => `const b = [...document.querySelectorAll('.lib-side button.lib-place')].find((x) => x.textContent.trim().includes(${JSON.stringify(label)})); if (b) clk(b); await sleep(700); return !!b`
let app
try {
  app = await startFresh({ port: 9389 })
  await wait(1500)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
  const r = await app.ev(`
await window.api.library.create();
const f = async (name, parent) => { const r = await window.api.library.op({ op: 'createFolder', name, parent }); return r.created };
const a = await f('Holidays', null), b = await f('Beach', a); await f('Empty folder', null);
const tm = ${JSON.stringify(path.join(process.cwd(), 'planning', 'spikes', 'tm').replace(/\\/g, '/'))};
const img = (i) => tm + '/images/photo' + String(i).padStart(2, '0') + '.png';
await window.api.library.import([img(1), img(2)], 'copy', b, false, 'keep');
await window.api.library.import([img(3), img(4)], 'reference', null, false, 'keep');
await new Promise((r) => setTimeout(r, 2500));
return 1`, 90000)
  log('library built', r === 1)
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    await app.ev(`window.resizeTo(${w}, ${h}); return 1`)
    await wait(1000)
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('.library-bar button.link')].find((x) => x.textContent.trim() === 'clear'); if (b) clk(b); await sleep(400); return !!b`)
    // toolbar: two rows, action bar hidden with no selection
    const t = await app.ev(`await new Promise((r) => setTimeout(r, 500)); return { rows: document.querySelectorAll('.lib-toolbar-row').length, bar: !!document.querySelector('[data-testid=lib-actionbar]'), details: !!document.querySelector('[data-testid=lib-details]'), icons: document.querySelectorAll('.lib-ficon').length, folds: document.querySelectorAll('.lib-fold[aria-expanded]').length }`)
    log(`toolbar rows and no action bar at ${w}`, t.rows === 2 && !t.bar && !t.details && t.icons >= 3 && t.folds === 1, t)
    await app.shot(path.join(shotsDir, `162-ui6b-all-${w}.png`))
    // select one linked item
    await app.ev(`${clickJs} const c = document.querySelector('.lib-card .thumb'); if (c) clk(c); await sleep(500); return !!c`)
    const s = await app.ev(`return { bar: document.querySelector('[data-testid=lib-actionbar]')?.innerText.replace(/\\s+/g, ' '), details: document.querySelector('[data-testid=lib-details]')?.innerText.replace(/\\s+/g, ' ') }`)
    log(`action bar and details after selecting one at ${w}`, /Favourite/.test(s.bar ?? '') && /Remove/.test(s.bar ?? '') && /Stored as/.test(s.details ?? ''), s)
    await app.shot(path.join(shotsDir, `162-ui6b-selected-${w}.png`))
    // favourite via the bar
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('[data-testid=lib-actionbar] button')].find((x) => /Favourite/.test(x.textContent)); if (b) clk(b); await sleep(700); return !!b`)
    const fav = await app.ev(`return { bar: document.querySelector('[data-testid=lib-actionbar]')?.innerText.replace(/\\s+/g, ' '), on: document.querySelectorAll('.lib-fav.on').length }`)
    log(`favourite from action bar at ${w}`, /Unfavourite/.test(fav.bar ?? '') && fav.on >= 1, fav)
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('[data-testid=lib-actionbar] button')].find((x) => /Unfavourite/.test(x.textContent)); if (b) clk(b); await sleep(500); return !!b`)
    // fold / unfold
    await app.ev(`${clickJs} const b = document.querySelector('.lib-fold[aria-expanded]'); clk(b); await sleep(400); return 1`)
    const folded = await app.ev(`return [...document.querySelectorAll('.lib-side button.lib-place')].some((x) => x.textContent.includes('Beach'))`)
    await app.ev(`${clickJs} const b = document.querySelector('.lib-fold[aria-expanded]'); clk(b); await sleep(400); return 1`)
    const unfolded = await app.ev(`return [...document.querySelectorAll('.lib-side button.lib-place')].some((x) => x.textContent.includes('Beach'))`)
    log(`fold hides and unfold shows subfolder at ${w}`, folded === false && unfolded === true, { folded, unfolded })
    // keyboard
    const k = await app.ev(`
const first = document.querySelector('.lib-side button.lib-place'); first.focus();
first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
await new Promise((r) => setTimeout(r, 200));
return document.activeElement !== first && document.activeElement.classList.contains('lib-place')`)
    log(`ArrowDown moves between places at ${w}`, k === true)
    // empty folder
    await app.ev(`${clickJs} ${place('Empty folder')}`)
    const e1 = await app.ev(`return document.querySelector('[data-testid=lib-empty]')?.innerText.replace(/\\s+/g, ' ')`)
    log(`empty folder state at ${w}`, /This folder is empty/.test(e1 ?? ''), e1)
    await app.shot(path.join(shotsDir, `162-ui6b-emptyfolder-${w}.png`))
    await app.ev(`${clickJs} ${place('All media')}`)
    // no results
    await app.ev(`
const i = document.querySelector('.lib-toolbar input[type=search]');
const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'zzzqqq'); i.dispatchEvent(new Event('input', { bubbles: true }));
await new Promise((r) => setTimeout(r, 700)); return 1`)
    const e2 = await app.ev(`return document.querySelector('[data-testid=lib-empty]')?.innerText.replace(/\\s+/g, ' ')`)
    log(`no results state at ${w}`, /No results/.test(e2 ?? ''), e2)
    await app.shot(path.join(shotsDir, `162-ui6b-noresults-${w}.png`))
    await app.ev(`
const i = document.querySelector('.lib-toolbar input[type=search]');
const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true }));
await new Promise((r) => setTimeout(r, 500)); return 1`)
  }
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
