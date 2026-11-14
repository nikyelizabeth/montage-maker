// check: oneoff owner=ux-profile-dialog-shot retire-after=never
// UX-profile-dialog-shot cp1: Settings > Profile… (Security menu) shot over the Home at 1440x900 in Mirage, Light and High contrast.
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-profile-dialog-shot.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const out = { shots: [], notes: [] }
const note = (m) => { out.notes.push(m); console.log('NOTE', m) }
const app = await startFresh({ port: 9401, env: { MM_TEST_WINDOW_SIZE: '1440x900' } })
const clickItem = (menu, label) => app.ev(`
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === ${JSON.stringify(menu)}); if (!b) return false;
b.click(); await new Promise((r) => setTimeout(r, 400));
const it = [...document.querySelectorAll('[role="menuitem"]')].find((i) => i.textContent.trim() === ${JSON.stringify(label)}); if (!it) return false;
it.click(); await new Promise((r) => setTimeout(r, 900));
return !!document.querySelector('[role="dialog"], .modal')`)
const closeAll = () => app.ev(`
const w = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 4; i++) {
  const dlgs = document.querySelectorAll('[role="dialog"], .modal');
  if (!dlgs.length) break;
  const top = dlgs[dlgs.length - 1];
  const el = top.contains(document.activeElement) ? document.activeElement : top;
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
  await w(400);
  const still = [...document.querySelectorAll('[role="dialog"], .modal')];
  if (still.length === dlgs.length) { const b = [...still[still.length - 1].querySelectorAll('button')].find((x) => /^(Close|Cancel|Done)$/.test(x.textContent.trim())); if (b) { b.click(); await w(400) } }
}
return document.querySelectorAll('[role="dialog"], .modal').length`)
// Moves the pointer off the dialog (a real CDP mouse move, so no hover tooltip is left showing).
async function mouseAway() {
  const t = (await app.targets()).find((x) => !/picker|#view|#popout/i.test(x.url))
  if (!t) throw new Error('no app window for the mouse move')
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('ws')) })
  ws.send(JSON.stringify({ id: 1, method: 'Input.dispatchMouseEvent', params: { type: 'mouseMoved', x: 1, y: 1 } }))
  await wait(400)
  ws.close()
}
const THEMES = [
  { name: 'mirage', set: `document.documentElement.dataset.theme = 'dark'; delete document.documentElement.dataset.contrast; return 1` },
  { name: 'light', set: `document.documentElement.dataset.theme = 'light'; delete document.documentElement.dataset.contrast; return 1` },
  { name: 'hc', set: `document.documentElement.dataset.theme = 'dark'; document.documentElement.dataset.contrast = 'high'; return 1` }
]
try {
  await wait(2000)
  for (const th of THEMES) {
    await app.ev(th.set)
    await wait(300)
    const opened = await clickItem('Security', 'Profile…')
    if (!opened) { note(`no Profile dialog for ${th.name}`); await closeAll(); continue }
    await mouseAway()
    const f = path.join(shotsDir, `ux-profile-${th.name}-1440x900.png`)
    await app.shot(f)
    out.shots.push(f)
    await closeAll()
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
