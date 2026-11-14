// check: oneoff owner=ux-version-history retire-after=never
// UX-never-lose-work-b cp3: Version history dialog (name a version, restore with confirmation). Run via planning/hw.ps1 check.
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
const app = await startFresh({ port: 9392, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '') }
const clickMenu = (top, item) => app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === ${JSON.stringify(top)}); b.click(); await new Promise((r) => setTimeout(r, 250)); const m = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.includes(${JSON.stringify(item)})); if (!m) throw Error('menu item missing: ' + [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim()).join(' | ')); m.click(); return true`)
try {
  const file = await app.makeProject({ name: 'versions-demo', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const saved = await app.ev(`const s = await window.api.getSession(); return await window.api.saveProject(s.project, { filePath: ${JSON.stringify(file)} })`)
  check('save of the opened file succeeded', !!saved, JSON.stringify(saved)?.slice(0, 200))
  await clickMenu('File', 'Version history')
  await wait(800)
  check('dialog opens', await app.ev(`return [...document.querySelectorAll('.ui-dialog')].some((x) => x.textContent.includes('Version history'))`))
  await app.ev(`const i = document.querySelector('input[aria-label="Name for this version"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'before the new intro'); i.dispatchEvent(new Event('input', { bubbles: true })); return true`)
  await app.ev(`[...document.querySelectorAll('.ui-dialog button')].find((x) => x.textContent.trim() === 'Save version').click(); return true`)
  await wait(800)
  check('named version is listed', await app.ev(`return document.querySelector('.ui-dialog').textContent.includes('before the new intro')`))
  await app.shot(path.join(shotsDir, 'ux-version-history.png'))
  await app.ev(`[...document.querySelectorAll('.preset-row button')].find((x) => x.textContent.trim() === 'Restore…').click(); return true`)
  await wait(300)
  check('restore asks for confirmation first', await app.ev(`return [...document.querySelectorAll('.ui-dialog button')].some((x) => x.textContent.trim() === 'Restore') && document.querySelector('.ui-dialog').textContent.includes('saves the current project as a new version first')`))
  await app.ev(`[...document.querySelectorAll('.ui-dialog button')].find((x) => x.textContent.trim() === 'Cancel')?.click(); [...document.querySelectorAll('.ui-dialog button')].find((x) => x.textContent.trim() === 'Close')?.click(); return true`)
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'ux-version-history-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
