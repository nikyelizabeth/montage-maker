// check: oneoff owner=h2b-run retire-after=never
// H2b: the Project / View / Settings dropdowns render from the command registry. Run: node planning/app/checks/h2b-run.mjs
import { shotsDir, startFresh } from './lib/fresh.mjs'
import path from 'node:path'

let app
try {
  app = await startFresh({ port: 9372 })
  const open = async (label) =>
    app.ev(`
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(label)}));
if (!b) return { err: 'no button' };
b.click();
await new Promise((r) => setTimeout(r, 300));
return [...document.querySelectorAll('[role=menuitem]')].map((i) => i.textContent.trim() + (i.disabled || i.getAttribute('aria-disabled') === 'true' ? ' [disabled]' : ''));`)
  const project = await open('Project')
  console.log('PROJECT', JSON.stringify(project))
  await app.shot(path.join(shotsDir, 'h2b-project-menu.png'))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); await new Promise(r=>setTimeout(r,200)); return 1`)
  let settings = await open('Settings')
  if (!Array.isArray(settings)) settings = await open('⋯')
  console.log('SETTINGS', JSON.stringify(settings))
  // Run a registry command through a menu click: Preferences…
  const ran = await app.ev(`
const it = [...document.querySelectorAll('[role=menuitem]')].find((i) => i.textContent.includes('Preferences'));
if (!it) return 'no item';
it.click();
await new Promise((r) => setTimeout(r, 400));
return !!document.querySelector('[role=dialog]');`)
  console.log('PREFS DIALOG', ran)
  await app.shot(path.join(shotsDir, 'h2b-prefs.png'))
  const okProject = Array.isArray(project) && project.some((s) => s.startsWith('Save')) && project.some((s) => s.startsWith('Protect with password'))
  console.log(okProject && ran === true && Array.isArray(settings) && settings.length >= 6 ? 'PASS' : 'FAIL')
} catch (e) {
  console.log('ERROR', e.message)
} finally {
  await app?.stop()
}
