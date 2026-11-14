// check: oneoff owner=pq1-report-dialog retire-after=never
// PQ-1: screenshot of Help > Report a problem… (review-then-save dialog) in the real app. Usage: node planning/app/checks/pq1-report-dialog.mjs
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const app = await startFresh({ port: 9381 })
try {
  const r = await app.ev(`
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const fire = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); };
const find = (t) => [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => b.textContent.trim().startsWith(t));
const help = [...document.querySelectorAll('button, [role="menuitem"]')].find((b) => b.textContent.trim() === 'Help');
fire(help); await wait(600);
const item = find('Report a problem');
fire(item); await wait(2500);
const dlg = document.querySelector('.modal, [role="dialog"]');
return { help: !!help, item: !!item, dialog: !!dlg, text: dlg ? dlg.innerText.slice(0, 700) : document.body.innerText.slice(0, 300) };`, 30000)
  console.log(JSON.stringify(r, null, 1))
  await wait(500)
  const file = path.join(process.cwd(), 'docs', 'help', 'images', 'report-a-problem.png')
  await app.shotNow?.(file)
  if (!app.shotNow) console.log('shot', await app.shot(file))
} finally {
  await app.stop()
}
