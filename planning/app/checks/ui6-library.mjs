// check: oneoff owner=ui6-library retire-after=never
// UI-6 in-app checks: Library banner, breadcrumbs, Copied/Linked badges.
//   node planning/app/checks/ui6-library.mjs   (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
let app
try {
  app = await startFresh({ port: 9388 })
  await wait(1500)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return !!b`)
  const r = await app.ev(`
await window.api.library.create();
const f = async (name, parent) => { const r = await window.api.library.op({ op: 'createFolder', name, parent }); return r.created };
const a = await f('Holidays', null), b = await f('Beach', a);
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
    const all = await app.ev(`
await new Promise((r) => setTimeout(r, 800));
return { banner: document.querySelector('[data-testid=lib-banner]')?.innerText, crumbs: document.querySelector('.lib-crumbs')?.innerText, chips: [...document.querySelectorAll('.lib-src')].map((c) => c.textContent.trim()) }`)
    log(`all media at ${w}: banner, crumb, Linked chips`, /shared by all projects/.test(all.banner ?? '') && all.crumbs === 'Library' && all.chips.includes('Linked'), all)
    await app.shot(path.join(shotsDir, `162-ui6-all-${w}.png`))
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('.lib-side button')].find((x) => x.textContent.trim().includes('Beach') && !x.classList.contains('lib-folder-menu')); if (b) clk(b); await new Promise((r) => setTimeout(r, 900)); return !!b`)
    const beach = await app.ev(`return { crumbs: document.querySelector('.lib-crumbs')?.innerText.replace(/\\s+/g, ' '), chips: [...document.querySelectorAll('.lib-src')].map((c) => c.textContent.trim()) }`)
    log(`folder at ${w}: breadcrumb and Copied chips`, /Library\s*›\s*Holidays\s*›\s*Beach/.test(beach.crumbs ?? '') && beach.chips.includes('Copied'), beach)
    await app.shot(path.join(shotsDir, `162-ui6-beach-${w}.png`))
    await app.ev(`${clickJs} const b = [...document.querySelectorAll('.lib-side button')].find((x) => x.textContent.trim().startsWith('All media')); if (b) clk(b); await new Promise((r) => setTimeout(r, 600)); return !!b`)
  }
} catch (e) {
  log('script', false, String(e))
} finally {
  if (app) await app.stop()
}
console.log(JSON.stringify({ failed: out.filter((o) => !o.pass).map((o) => o.name) }))
