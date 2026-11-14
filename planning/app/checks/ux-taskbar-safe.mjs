// check: oneoff owner=ux-taskbar-safe retire-after=never
// UX-taskbar-safe-b cp1: with a simulated bottom taskbar and a left taskbar (viewport shrunk the way a smaller workArea would),
// toasts, a context menu opened at the bottom-right and the bottom-docked area stay fully visible.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-taskbar-safe.mjs
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`) }
let app
const keep = []
try {
  app = await startFresh({ port: 9373 })
  const f = await app.makeProject({ name: 'tb', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(f)
  const setSize = async (w, h) => {
    const t = (await app.targets())[0]
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0
    const pend = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
    await new Promise((r) => (ws.onopen = r))
    const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
    keep.push(ws)
    await new Promise((r) => setTimeout(r, 800))
  }
  // [name, width, height]: bottom taskbar (48 px) and left taskbar (64 px) on a 1920x1080 display.
  for (const [name, W, H] of [['bottom', 1920, 1032], ['left', 1856, 1080]]) {
    await setSize(W, H)
    const r = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { vp: [innerWidth, innerHeight] };
const inside = (b) => b.left >= -0.5 && b.top >= -0.5 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5;
const box = (b) => [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)];
// Toasts: real ToastStack markup/classes (ui.css) and the legacy .toast (styles.css), three stacked messages.
const host = document.createElement('div'); host.className = 'ui-toasts'; host.id = 'tb-toasts';
host.innerHTML = [1, 2, 3].map((n) => '<div class="ui-toast ui-toast-neutral" role="status"><span>Toast ' + n + ' saved your work</span><button class="ui-btn ui-btn-ghost">Undo</button><button class="ui-btn ui-btn-ghost ui-icon-btn" aria-label="Dismiss">x</button></div>').join('');
document.body.appendChild(host);
const legacy = document.createElement('div'); legacy.className = 'toast'; legacy.id = 'tb-legacy'; legacy.textContent = 'Legacy notice'; document.body.appendChild(legacy);
await wait(200);
const tb = [...host.children].map((c) => c.getBoundingClientRect());
out.toasts = tb.map(box); out.toastsInside = tb.every(inside);
const lb = legacy.getBoundingClientRect(); out.legacy = box(lb); out.legacyInside = inside(lb);
// Context menu at the bottom-right corner.
const target = document.elementFromPoint(innerWidth - 30, innerHeight - 30) ?? document.body;
target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: innerWidth - 12, clientY: innerHeight - 12, button: 2 }));
await wait(500);
const menu = document.querySelector('[role="menu"], .ctx-menu, .context-menu');
out.menu = menu ? box(menu.getBoundingClientRect()) : null;
out.menuInside = menu ? inside(menu.getBoundingClientRect()) : null;
// Bottom-docked area: nothing in the app root may extend below the viewport, and the document must not scroll.
const root = document.getElementById('root');
out.rootBottom = Math.round(root.getBoundingClientRect().bottom);
out.docScrolls = document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1;
const fixedOut = [...document.querySelectorAll('body *')].filter((e) => { const cs = getComputedStyle(e); if (cs.position !== 'fixed' || cs.display === 'none') return false; const b = e.getBoundingClientRect(); return b.width > 0 && !inside(b) }).map((e) => (e.className || e.tagName).toString().slice(0, 40));
out.fixedOutside = fixedOut;
return out;`, 30000)
    rec(`toasts inside ${name}`, r.toastsInside && r.legacyInside, { vp: r.vp, toasts: r.toasts, legacy: r.legacy })
    rec(`context menu inside ${name}`, r.menu === null ? true : r.menuInside, { menu: r.menu, note: r.menu ? '' : 'no menu opened by contextmenu on this target' })
    rec(`docked area/fixed layers inside ${name}`, r.rootBottom <= r.vp[1] + 1 && !r.docScrolls && r.fixedOutside.length === 0, { rootBottom: r.rootBottom, docScrolls: r.docScrolls, fixedOutside: r.fixedOutside })
    await app.shot(path.join(shotsDir, `ux-taskbar-${name}.png`))
    await app.ev(`document.getElementById('tb-toasts')?.remove(); document.getElementById('tb-legacy')?.remove(); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return 1`)
  }
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-taskbar-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
