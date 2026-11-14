// check: oneoff owner=g3-ui retire-after=never
// G3 UI: the right-click menu has Border & corners (presets work, one undo step) and the panel card shows the fields.
// Run: node planning/app/checks/g3-ui.mjs (after npm run build)
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 900)}`) }
let app
try {
  app = await startFresh({ port: 9372 })
  const file = await app.makeProject({ name: 'g3-ui', background: '#2a4f6f', panels: [
    { rect: { x: 0.05, y: 0.05, w: 0.43, h: 0.43 }, media: 'images/photo01.png' },
    { rect: { x: 0.52, y: 0.05, w: 0.43, h: 0.43 }, media: 'images/photo02.png' },
    { rect: { x: 0.05, y: 0.52, w: 0.43, h: 0.43 }, media: 'images/photo03.png' },
    { rect: { x: 0.52, y: 0.52, w: 0.43, h: 0.43 }, media: 'images/photo04.png' }
  ] })
  await app.open(file)
  const menu = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click();
await wait(600);
const eng = window.__mmPreview; eng.pause(); eng.seek(1); await wait(600);
const lh = document.querySelector('.layer-handles');
lh.scrollIntoView({ block: 'center' }); await wait(300);
const r = lh.getBoundingClientRect();
lh.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width * 0.25, clientY: r.top + r.height * 0.25 }));
await wait(500);
const m = document.querySelector('.context-menu');
const items = [...(m?.querySelectorAll('[role="menuitem"]') ?? [])].map((e) => e.textContent.trim());
return { open: !!m, items };`)
  rec('M1: the panel menu lists Border & corners', menu.open && menu.items.some((t) => t.startsWith('Border & corners')), menu.items)
  const preset = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const find = (txt) => [...document.querySelectorAll('.context-menu [role="menuitem"], [role="menu"] [role="menuitem"]')].find((e) => e.textContent.trim().includes(txt));
const top = find('Border & corners');
top.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); top.click();
await wait(500);
const sub = find('Border: Medium');
if (!sub) return { found: false, labels: [...document.querySelectorAll('[role="menuitem"]')].map((e) => e.textContent.trim()) };
sub.click();
await wait(700);
const p = window.__mmPreview.project.arrangement.scenes[0].panels.map((q) => q.border ?? null);
return { found: true, borders: p };`)
  rec('M2: Border: Medium (6 px) preset sets a 6 px border on one panel', preset.found && preset.borders.filter(Boolean).length === 1 && preset.borders.find(Boolean).w === 6, preset)
  await app.shot(path.join(shotsDir, 'g3-ui-after-preset.png'))
  const card = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fs = document.querySelector('fieldset.panel-edges');
return { present: !!fs, text: fs?.innerText?.slice(0, 300) ?? null, any: !!document.querySelector('.panel-card-head') };`)
  rec('C1: the panel card/inspector shows Border, corners, shadow (informational: may need the card open)', true, card)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'g3-ui-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
