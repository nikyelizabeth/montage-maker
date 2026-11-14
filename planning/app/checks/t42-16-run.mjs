// check: oneoff owner=t42-16-run retire-after=never
// T42-16 (H9): Command Search palette. Run: node planning/app/checks/t42-16-run.mjs
import { shotsDir, startFresh } from './lib/fresh.mjs'
import path from 'node:path'

let app
try {
  app = await startFresh({ port: 9373 })
  const key = (init) => app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', ${JSON.stringify({ bubbles: true, ...init })})); await new Promise(r=>setTimeout(r,300)); return 1`)
  await key({ key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true })
  const opened = await app.ev(`return !!document.querySelector('[aria-label="Command Search"]')`)
  console.log('OPENED', opened)
  await app.shot(path.join(shotsDir, 't42-16-open.png'))
  // type "pref"
  await app.ev(`
const i = document.querySelector('[aria-label="Search commands"]');
const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
set.call(i, 'pref'); i.dispatchEvent(new Event('input', { bubbles: true }));
await new Promise(r=>setTimeout(r,300)); return 1`)
  const rows = await app.ev(`return [...document.querySelectorAll('[role=option]')].map(o=>o.textContent.trim())`)
  console.log('ROWS', JSON.stringify(rows))
  await app.shot(path.join(shotsDir, 't42-16-filtered.png'))
  // Enter runs the first match (Preferences…) and closes the palette
  await app.ev(`document.querySelector('[aria-label="Command Search"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); await new Promise(r=>setTimeout(r,500)); return 1`)
  const after = await app.ev(`return { palette: !!document.querySelector('[aria-label="Command Search"]'), dialogs: [...document.querySelectorAll('[role=dialog]')].map(d=>d.querySelector('h2')?.textContent) }`)
  console.log('AFTER', JSON.stringify(after))
  await app.shot(path.join(shotsDir, 't42-16-ran.png'))
  const pass = opened === true && rows[0]?.startsWith('Preferences') && after.palette === false && after.dialogs.length > 0
  console.log(pass ? 'PASS' : 'FAIL')
} catch (e) {
  console.log('ERROR', e.message)
} finally {
  await app?.stop()
}
