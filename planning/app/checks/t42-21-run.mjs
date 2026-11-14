// check: oneoff owner=t42-21-run retire-after=never
// T42-21 (plan task 21, W3): workspace presets in the app. Run after `npm run build`: node planning/app/checks/t42-21-run.mjs
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
const dirA = path.join(tmpdir(), 'mm-h1', `t42-21-A-${stamp}`)
const dirB = path.join(tmpdir(), 'mm-h1', `t42-21-B-${stamp}`)

const clickMenu = (app, top, item, sub) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const vis = (e) => e.getClientRects().length > 0
  const bar = document.querySelector('[role="menubar"]')
  const t = [...bar.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent.trim().replace(/\\s+/g, '') .startsWith(${JSON.stringify(top)}))
  if (!t) return { error: 'no top menu ' + ${JSON.stringify(top)} }
  t.click(); await wait(250)
  const find = (label) => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].filter(vis).find((e) => e.textContent.trim().startsWith(label))
  ${sub ? `const s = find(${JSON.stringify(sub)}); if (!s) return { error: 'no submenu ' + ${JSON.stringify(sub)} }; s.click(); await wait(250)` : ''}
  const it = find(${JSON.stringify(item)})
  if (!it) return { error: 'no item ' + ${JSON.stringify(item)}, items: [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim()) }
  it.click(); await wait(400)
  return { ok: true }`, 15000)

const ui = (app) => app.ev(`const s = await window.api.getSettings(); const a = s.ui.advanced; return { mode: s.ui.mode, left: a.left, right: a.right, bottom: a.bottom, hidden: a.hidden }`, 10000)
const setName = (app, v) => app.ev(`
  const i = document.querySelector('[role="dialog"] input'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true`, 5000)
const clickBtn = (app, text, scope = '[role="dialog"]') => app.ev(`
  const b = [...document.querySelectorAll(${JSON.stringify(scope)} + ' button')].find((e) => e.textContent.trim() === ${JSON.stringify(text)})
  if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 500)); return true`, 5000)
const names = (app) => app.ev(`return (await window.api.workspace.presets()).map((p) => p.name)`, 5000)

let app
try {
  app = await startFresh({ port: 9372, data: dirA })
  rec('fresh instance A', true, app.setupLog)
  rec('no custom presets at first', JSON.stringify(await names(app)) === '[]', await names(app))

  // Put the layout in a recognisable state, then save it from the Window menu.
  let r = await clickMenu(app, 'View', 'Advanced')
  await wait(600)
  rec('switched to Advanced via View menu', (await ui(app)).mode === 'advanced', r)
  r =await clickMenu(app, 'Window', 'Save workspace layout')
  rec('Window > Save workspace layout… opens the dialog', r.ok === true && (await app.ev(`return !!document.querySelector('[role="dialog"] input')`, 3000)), r)
  await setName(app, 'Mine')
  await app.shot(path.join(shotsDir, 't42-21-save-dialog.png'))
  await clickBtn(app, 'Save')
  rec('saved preset is listed', JSON.stringify(await names(app)) === '["Mine"]', await names(app))
  const fileA = path.join(dirA, 'window-state.json')
  await wait(600)
  rec('window-state.json holds the preset (profile-owned)', existsSync(fileA) && readFileSync(fileA, 'utf8').includes('"Mine"'), existsSync(fileA))

  // Apply a built-in from View > Workspace presets, check the layout, then re-apply "Mine".
  r = await clickMenu(app, 'View', 'Media organisation', 'Workspace presets')
  await wait(800)
  const media = await ui(app)
  rec('View > Workspace presets > Media organisation applies its layout', r.ok === true && media.hidden.right === true && media.hidden.bottom === true && media.left === 640, { r, media })
  await app.shot(path.join(shotsDir, 't42-21-media-preset.png'))
  r = await clickMenu(app, 'View', 'Mine', 'Workspace presets')
  await wait(800)
  const back = await ui(app)
  rec('applying "Mine" restores the saved layout', r.ok === true && back.hidden.right === false && back.hidden.bottom === false, { r, back })

  // Manage: rename, then delete.
  await clickMenu(app, 'Window', 'Manage presets')
  await app.shot(path.join(shotsDir, 't42-21-manage-dialog.png'))
  await clickBtn(app, 'Rename')
  await setName(app, 'Renamed')
  await clickBtn(app, 'Save')
  rec('rename works', JSON.stringify(await names(app)) === '["Renamed"]', await names(app))
  await clickBtn(app, 'Delete')
  rec('delete works', JSON.stringify(await names(app)) === '[]', await names(app))
  await clickBtn(app, 'Close')

  // Restore default workspace.
  await clickMenu(app, 'View', 'Media organisation', 'Workspace presets')
  await wait(600)
  r = await clickMenu(app, 'Window', 'Restore default workspace')
  await wait(800)
  const def = await ui(app)
  rec('Restore default workspace resets the layout', def.mode === 'advanced' && def.hidden.right === false && def.left === 420, def)

  // Leave one preset for the isolation check.
  await clickMenu(app, 'Window', 'Save workspace layout')
  await setName(app, 'Keep')
  await clickBtn(app, 'Save')
  rec('second preset saved', JSON.stringify(await names(app)) === '["Keep"]', await names(app))
  await wait(600)
  await app.stop()

  app = await startFresh({ port: 9373, data: dirB })
  const bNames = await names(app)
  const fileB = path.join(dirB, 'window-state.json')
  rec('profile B (other data folder) sees no presets of A', JSON.stringify(bNames) === '[]' && !(existsSync(fileB) && readFileSync(fileB, 'utf8').includes('Keep')), { bNames })
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
  try { await app?.shot(path.join(shotsDir, 't42-21-fail.png')) } catch { /* ignore */ }
} finally {
  await app?.stop()
}
console.log(results.every((x) => x.pass) ? 'ALL PASS' : 'SOME FAILED')
