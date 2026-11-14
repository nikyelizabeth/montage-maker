// check: oneoff owner=codex-restore-backup retire-after=never
// PQ-2: Restore from backup dialog + Preferences backup control screenshots. Run: node planning/app/checks/codex-restore-backup.mjs
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
const app = await startFresh({ port: 9391, env: { MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '') }
const clickMenu = (top, item) => app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === ${JSON.stringify(top)}); b.click(); await new Promise((r) => setTimeout(r, 250)); const m = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.includes(${JSON.stringify(item)})); if (!m) throw Error('menu item missing: ' + [...document.querySelectorAll('[role="menuitem"]')].map((x) => x.textContent.trim()).join(' | ')); m.click(); return true`)
try {
  const file = await app.makeProject({ name: 'restore-demo', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const saved = await app.ev(`const s = await window.api.getSession(); return await window.api.saveProject(s.project, { filePath: ${JSON.stringify(file)} })`)
  check('second save of the same file succeeded', !!saved, JSON.stringify(saved)?.slice(0, 200))
  await clickMenu('File', 'Restore from backup')
  await wait(800)
  check('dialog lists at least one backup', await app.ev(`return document.querySelectorAll('#restore-title').length === 1 && document.querySelectorAll('.preset-row').length >= 1`))
  await app.shot(path.join(shotsDir, 'pq2-restore-dialog.png'))
  await app.ev(`[...document.querySelectorAll('.preset-row button')][0].click(); return true`)
  await wait(300)
  check('restore asks for confirmation first', await app.ev(`return [...document.querySelectorAll('.modal button')].some((x) => x.textContent.trim() === 'Create copy')`))
  await app.ev(`[...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === 'Cancel')?.click(); [...document.querySelectorAll('.modal button')].find((x) => x.textContent.trim() === 'Close')?.click(); return true`)
  await wait(300)
  await clickMenu('Edit', 'Preferences')
  await wait(600)
  check('Preferences shows automatic backups control', await app.ev(`return document.body.textContent.includes('Automatic backups to keep')`))
  await app.shot(path.join(shotsDir, 'pq2-prefs-backups.png'))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'pq2-restore-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
