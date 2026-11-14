// check: oneoff owner=t42-15-run retire-after=never
// UI plan task 15 (H8): contextual toolbar + Preferences. Run: node planning/app/checks/t42-15-run.mjs  (after npm run build)
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
let app
const tools = `return [...document.querySelectorAll('.header-tools [data-tool]')].map((b) => b.dataset.tool)`
const wait = (ms) => `await new Promise((r) => setTimeout(r, ${ms}));`
try {
  app = await startFresh({ port: 9375 })
  rec('fresh instance', true, app.setupLog)
  const shot = (n) => app.shot(path.join(shotsDir, `t42-15-${n}.png`))

  await app.ev(`${wait(300)} const q = document.querySelector('[data-mode="quick"]'); q && q.click(); ${wait(500)} return 1`)
  const quick = await app.ev(tools)
  rec('Quick: Save, Import, Text, Effects, Audio', JSON.stringify(quick) === JSON.stringify(['file.save', 'media.importFiles', 'section.text', 'section.effects', 'view.mixer']), quick)
  await shot('quick')

  await app.ev(`document.querySelector('[data-mode="advanced"]').click(); ${wait(700)} return 1`)
  const adv = await app.ev(tools)
  rec('Advanced adds Folder and Focus', adv.includes('media.importFolder') && adv.includes('view.focusPreview') && adv.length === 7, adv)
  const rows = await app.ev(`return { rows: document.querySelector('.header').dataset.rows, h: document.querySelector('.header').offsetHeight, w: innerWidth }`)
  rec('header stays two rows at this width', rows.rows === '2', rows)
  await shot('advanced')

  // Preferences: hide Text, check it is gone, reset
  const openPrefs = `
const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'Edit'); b.click(); ${wait(300)}
const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((i) => i.textContent.includes('Preferences')); it.click(); ${wait(400)}
return !!document.querySelector('[data-testid="toolbar-prefs"]')`
  rec('Preferences shows the Toolbar list', (await app.ev(openPrefs)) === true, null)
  await shot('prefs')
  await app.ev(`const l = [...document.querySelectorAll('[data-testid="toolbar-prefs"] label')].find((x) => x.textContent.includes('Text')); l.querySelector('input').click(); ${wait(500)} return 1`)
  const closePrefs = `[...document.querySelectorAll('.modal button')].find((b) => b.textContent.trim() === 'Close').click(); ${wait(400)} return 1`
  await app.ev(closePrefs)
  const hidden = await app.ev(tools)
  rec('unticking Text removes it from the toolbar', !hidden.includes('section.text') && hidden.includes('section.effects'), hidden)
  await app.ev(openPrefs)
  await app.ev(`[...document.querySelectorAll('[data-testid="toolbar-prefs"] button')].find((b) => b.textContent.includes('Reset')).click(); ${wait(500)} return 1`)
  await app.ev(closePrefs)
  const reset = await app.ev(tools)
  rec('Reset toolbar brings Text back', reset.includes('section.text'), reset)

  // clicking Text opens the Text section in Properties
  await app.ev(`const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.trim() === 'View'); b.click(); ${wait(300)}
const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((i) => i.textContent.includes('Collapse all sections')); it.click(); ${wait(600)} return 1`)
  const before = await app.ev(`return [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Add title')`)
  await app.ev(`document.querySelector('[data-tool="section.text"]').click(); ${wait(600)} return 1`)
  const open = await app.ev(`return [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Add title')`)
  rec('clicking Text opens the Titles & text section (closed before)', before === false && open === true, { before, open })
  await shot('after-text')

  // narrow window: tools wrap to row 3 or overflow, no crash
  await app.ev(`window.resizeTo(900, 700); ${wait(700)} return 1`)
  const narrow = await app.ev(`return { rows: document.querySelector('.header').dataset.rows, tools: document.querySelectorAll('.header-tools [data-tool]').length, w: document.querySelector('.header').clientWidth }`)
  rec('narrow header still lays out (rows 2 or 3)', ['2', '3'].includes(narrow.rows), narrow)
  await shot('narrow')
} catch (e) {
  rec('run', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
}
console.log(JSON.stringify({ passed: results.filter((r) => r.pass).length, failed: results.filter((r) => !r.pass).length }))
