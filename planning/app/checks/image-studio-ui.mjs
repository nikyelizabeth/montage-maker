// check: oneoff owner=IMG-core-c retire-after=never
// Image Studio (flag on): Library right-click > Edit in Image Studio opens the picture on the Image page. Shots in 2 themes.
// The native save dialog cannot be driven here, so the saved notice is not checked.
// PNGs: planning/app/shots/image-studio-*.png
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/image-studio-ui.mjs
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 600))
let failed = 0
const check = (ok, n, d) => { if (!ok) failed++; log(ok, n, d) }
const app = await startFresh({ port: 9552, env: { MM_FLAG_IMAGE_STUDIO: '1', MM_TEST_HOOKS: '1',MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_DPR: '1' } })
const setTheme = (light) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = '${light ? 'light' : 'mirage'}'; r.dataset.theme = '${light ? 'light' : 'dark'}'; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 400)); return true`)
// Pages are opened through Command Search (Ctrl K), the one registry path the page selector uses too.
const tab = (name) =>
  app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const top = document.querySelector('[data-testid=topbar-search]');
if (top) for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) top.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }));
else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }));
await wait(500);
const dlg = document.querySelector('.cmd-search[role="dialog"], [aria-label="Command Search"]');
const inp = dlg?.querySelector('input');
if (!inp) return false;
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ${JSON.stringify(name)});
inp.dispatchEvent(new Event('input', { bubbles: true }));
await wait(500);
const opt = [...dlg.querySelectorAll('[role="option"]')].find((o) => (o.textContent || '').trim().startsWith(${JSON.stringify(name)}));
if (!opt) return false;
for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) opt.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 }));
await wait(800);
if (document.querySelector('.cmd-search[role="dialog"], [aria-label="Command Search"]')) {
  inp.focus();
  for (const t of ['keydown', 'keyup']) inp.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
  await wait(1000);
}
return true`)
try {
  await app.makeLibrary(['images/photo01.png', 'images/photo02.png'])
  await app.restart({ graceful: true })
  await wait(2500)
  console.log('DIAG', JSON.stringify(await app.ev(`const f = await window.api.flags(); return { f, tabs: [...document.querySelectorAll('.view-tabs button, [role="tab"], nav button')].map((x) => x.textContent.trim()).slice(0, 20) }`)))
  check(await tab('Image'), 'Image page is in the page list with the flag on')
  await wait(2000)
  console.log('DIAG2', JSON.stringify(await app.ev(`return { toasts: [...document.querySelectorAll('[role="status"], [role="alert"], .toast, .notice')].map((e) => e.textContent.trim().slice(0, 120)), dialogs: [...document.querySelectorAll('[role="dialog"]')].map((e) => e.textContent.trim().slice(0, 120)), main: [...document.querySelectorAll('main, section')].map((e) => e.getAttribute('data-testid') || e.className).slice(0, 8) }`)))
  const empty = await app.ev(`return { empty: !!document.querySelector('[data-testid="image-empty"]'), ws: !!document.querySelector('[data-testid="image-workspace"]'), text: document.body.innerText.slice(0, 300) }`)
  check(empty.empty, 'Image page empty state shows', empty)
  await app.shot(path.join(shotsDir, 'image-studio-empty-mirage-1366x768.png'))
  await setTheme(true)
  await app.shot(path.join(shotsDir, 'image-studio-empty-light-1366x768.png'))
  await setTheme(false)

  check(await tab('Library'), 'Library page opens')
  await wait(1500)
  const menu = await app.ev(`
    const card = document.querySelector('.card')
    if (!card) return { ok: false, why: 'no card' }
    const r = card.getBoundingClientRect()
    card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 40, clientY: r.top + 40 }))
    await new Promise((x) => setTimeout(x, 400))
    const item = [...document.querySelectorAll('[role="menuitem"]')].find((el) => /Edit in Image Studio/i.test(el.textContent || ''))
    if (!item) return { ok: false, why: 'no menu item', items: [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent.trim()).slice(0, 12) }
    item.click()
    await new Promise((x) => setTimeout(x, 2500))
    return { ok: true, preview: !!document.querySelector('[data-testid="image-preview"]') }`)
  check(menu.ok && menu.preview, 'Library right-click > Edit in Image Studio opens the picture', menu)
  await app.shot(path.join(shotsDir, 'image-studio-opened-mirage-1366x768.png'))
  await setTheme(true)
  await app.shot(path.join(shotsDir, 'image-studio-opened-light-1366x768.png'))
} catch (e) {
  failed++
  console.log('FAIL exception', String(e).slice(0, 600))
} finally {
  await app.stop()
}
console.log(failed ? `FAILED ${failed}` : 'ALL PASS')
process.exit(failed ? 1 : 0)
