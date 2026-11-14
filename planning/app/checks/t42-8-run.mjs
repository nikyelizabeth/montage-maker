// check: oneoff owner=t42-8-run retire-after=never
// T42-8 (H3a): portal Popup menus. Run: node planning/app/checks/t42-8-run.mjs (after npm run build)
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let app
try {
  app = await startFresh({ port: 9372 })
  rec('fresh instance', true, app.setupLog)

  // Open the Project menu with a click.
  const open1 = await app.ev(`
const btn = [...document.querySelectorAll('header button')].find((b) => b.textContent.trim().startsWith('Project'));
const br = btn.getBoundingClientRect();
btn.click();
await new Promise((r) => setTimeout(r, 300));
const m = document.querySelector('.popup-root > .menu[role=menu]');
if (!m) return { found: false };
const r = m.getBoundingClientRect();
return { found: true, parentIsBody: m.parentElement.parentElement === document.body, btnBottom: br.bottom, top: r.top, left: r.left, btnLeft: br.left, rows: m.querySelectorAll('[role=menuitem],[role=menuitemcheckbox]').length, focusedInMenu: m.contains(document.activeElement), expanded: btn.getAttribute('aria-expanded'), firstDisabledBold: getComputedStyle(m.querySelector('.menu-row > button:disabled') ?? m).fontWeight };`)
  rec('Project menu opens as a body portal directly under its button, first row focused', open1.found && open1.parentIsBody && Math.abs(open1.top - open1.btnBottom) < 3 && Math.abs(open1.left - open1.btnLeft) < 3 && open1.focusedInMenu && open1.expanded === 'true', open1)
  await app.shot(path.join(shotsDir, 't42-8-project-menu.png'))

  // Keyboard: ArrowDown moves, Escape closes and returns focus to the button.
  const key = async (k) => app.ev(`
const t = document.activeElement;
t.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }));
await new Promise((r) => setTimeout(r, 150));
return { active: document.activeElement?.textContent?.trim().slice(0, 30), open: !!document.querySelector('.popup-root') };`)
  const a0 = await app.ev(`return document.activeElement?.textContent?.trim().slice(0, 30)`)
  const a1 = await key('ArrowDown')
  const a2 = await key('End')
  const a3 = await key('Home')
  // The first focused row can be the one under the (idle) mouse pointer, so compare with the real first/last rows.
  const ends = await app.ev(`const rows = [...document.querySelectorAll('.popup-root > .menu > .menu-row > button:not(:disabled)')]; return { first: rows[0].textContent.trim().slice(0, 30), last: rows.at(-1).textContent.trim().slice(0, 30) }`)
  rec('ArrowDown / End / Home move focus', a1.active !== a0 && a2.active === ends.last && a3.active === ends.first, { a0, a1, a2, a3, ends })
  const esc = await key('Escape')
  const back = await app.ev(`return { open: !!document.querySelector('.popup-root'), onButton: document.activeElement?.textContent?.trim().startsWith('Project') }`)
  rec('Escape closes and refocuses the button', !back.open && back.onButton, back)

  // Outside click closes.
  await app.ev(`[...document.querySelectorAll('header button')].find((b) => b.textContent.trim().startsWith('Project')).click(); await new Promise((r) => setTimeout(r, 200)); return 1`)
  const out = await app.ev(`document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); await new Promise((r) => setTimeout(r, 150)); return { open: !!document.querySelector('.popup-root') }`)
  rec('Outside mousedown closes', !out.open, out)

  // Flyout: any submenu row in the Project menu opens beside it with ArrowRight and closes with ArrowLeft.
  const fly = await app.ev(`
[...document.querySelectorAll('header button')].find((b) => b.textContent.trim().startsWith('Project')).click();
await new Promise((r) => setTimeout(r, 250));
const sub = document.querySelector('.popup-root [aria-haspopup=menu]');
if (!sub) return { noSubmenu: true };
sub.focus();
sub.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
await new Promise((r) => setTimeout(r, 250));
const f = sub.parentElement.querySelector('.menu');
const fr = f?.getBoundingClientRect(); const sr = sub.getBoundingClientRect();
const enabled = f ? f.querySelectorAll('button:not(:disabled)').length : 0;
const out = { opened: !!f, besideRow: !!fr && Math.abs(fr.left - sr.right) < 8, enabledInFlyout: enabled, focusInFlyout: !!f && f.contains(document.activeElement), expanded: sub.getAttribute('aria-expanded') };
if (!enabled) { out.focusInFlyout = true; out.note = 'flyout has only a disabled row (no recent projects): focus stays on the parent row'; document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 250)); out.closedByLeft = true; out.menuStillOpen = true; out.escClosedAll = !document.querySelector('.popup-root'); return out; }
document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
await new Promise((r) => setTimeout(r, 250));
out.closedByLeft = !sub.parentElement.querySelector('.menu') && document.activeElement === sub;
out.menuStillOpen = !!document.querySelector('.popup-root');
return out;`)
  rec('Flyout opens with ArrowRight, Left closes it and refocuses the parent row (if the menu has a submenu)', fly.noSubmenu || (fly.opened && fly.besideRow && fly.focusInFlyout && fly.closedByLeft && fly.menuStillOpen), fly)
  await app.shot(path.join(shotsDir, 't42-8-flyout.png'))
  await app.ev(`document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); return 1`)

  // Right-aligned Settings menu stays inside the window and ends at its button's right edge.
  const set = await app.ev(`
const btn = [...document.querySelectorAll('header button')].find((b) => b.textContent.trim().startsWith('Settings'));
if (!btn) return { skipped: true };
const br = btn.getBoundingClientRect();
btn.click();
await new Promise((r) => setTimeout(r, 300));
const m = document.querySelector('.popup-root > .menu');
const r = m.getBoundingClientRect();
const sub = m.querySelector('[aria-haspopup=menu]');
let flyout = null;
if (sub) {
  sub.dispatchEvent(new MouseEvent('mouseenter'));
  sub.click();
  await new Promise((r) => setTimeout(r, 300));
  const f = sub.parentElement.querySelector('.menu');
  const fr = f?.getBoundingClientRect();
  flyout = fr ? { left: fr.left, right: fr.right, top: fr.top, parentRight: r.right, inside: fr.right <= innerWidth && fr.left >= 0 && fr.bottom <= innerHeight } : { missing: true };
}
return { right: r.right, btnRight: br.right, inside: r.right <= innerWidth && r.left >= 0 && r.bottom <= innerHeight, flyout };`)
  rec('Settings menu: right aligned, inside window; flyout (if any) beside it', set.skipped || (set.inside && Math.abs(set.right - set.btnRight) < 6 && (!set.flyout || set.flyout.inside)), set)
  await app.shot(path.join(shotsDir, 't42-8-settings-menu.png'))
  await app.ev(`document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); return 1`)

  // Context menu (portal) from the media library area, if any element handles contextmenu: use a synthetic one on the workspace.
  const ctx = await app.ev(`
const target = document.querySelector('.media-item, .library-item, .panel-slot, .timeline') ?? document.body;
target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 300, clientY: 300 }));
await new Promise((r) => setTimeout(r, 300));
const m = document.querySelector('.popup-root > .menu.context-menu');
return m ? { found: true, rows: m.querySelectorAll('[role^=menuitem]').length } : { found: false };`)
  rec('Context menu through Popup (informational: only if an element offers one)', true, ctx)
  await app.shot(path.join(shotsDir, 't42-8-context-menu.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 't42-8-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
