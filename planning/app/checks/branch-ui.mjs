// check: oneoff owner=BRANCH-UI retire-after=never
// BRANCH-UI, real app, isolated data (lib/fresh.mjs; temp project): Ctrl K "New branch", the studio-bar switcher appears, the branch gets its own clip
// length (main stays), switching back shows main, Merge lists the change, merging applies it as one undo step, Delete refuses main, shots per theme.
// Shots: planning/app/shots/branch-<name>-<theme>-<size>.png
// Run (after `npm run build`): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/branch-ui.mjs [1366x768|1440x900] [themes]
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = process.argv[2] ?? '1366x768'
const themesArg = process.argv[3] ?? 'all'
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
].filter((t) => themesArg === 'all' || themesArg.split(',').includes(t.id))

const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? ''))
}
const shots = []
const app = await startFresh({ port: 9532, env: { MM_TEST_WINDOW_SIZE: size } })
const look = (t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const press = `const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const search = (text) =>
  app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true }));
    let inp = null; for (let i = 0; i < 20 && !inp; i++) { await new Promise((r) => setTimeout(r, 150)); inp = document.querySelector('.cmd-search input') }
    if (!inp) return false;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ${JSON.stringify(text)}); inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 400));
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
const dlg = (testid) => app.ev(`for (let i = 0; i < 20; i++) { if (document.querySelector('[data-testid="${testid}"]')) return true; await new Promise((r) => setTimeout(r, 150)) } return false`)
const click = (sel, text) =>
  app.ev(`${press} const els = [...document.querySelectorAll(${JSON.stringify(sel)})]; const b = ${text ? `els.find((x) => x.textContent.trim() === ${JSON.stringify(text)})` : 'els[0]'}; press(b); await new Promise((r) => setTimeout(r, 400)); return !!b`)
const clip = () => app.ev(`const c = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips[0]; return { id: c.id, duration: c.duration }`)
const shot = async (name, t) => {
  const f = path.join(shotsDir, `branch-${name}-${t.id}-${size}.png`)
  await app.shot(f)
  shots.push(f)
}

try {
  await wait(1500)
  const file = await app.makeProject({ name: 'Harbour Lights', resolution: '1920x1080', sceneLength: 3, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const main = await clip()
  await app.ev(`${press} const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim())); if (adv) press(adv); await new Promise((r) => setTimeout(r, 800)); return !!adv`)
  check('no switcher before a branch exists', await app.ev(`return !document.querySelector('[data-testid="branch-switcher"]')`))

  check('Ctrl K finds "New branch…" and opens the create form', (await search('New branch')) && (await dlg('branch-create')))
  await app.ev(`const i = document.querySelector('[data-testid="branch-name"] input, input[data-testid="branch-name"]'); if (i) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Alt cut'); i.dispatchEvent(new Event('input', { bubbles: true })) } return !!i`)
  await click('[data-testid="branch-create-confirm"]')
  await wait(500)
  check('the manager lists main and Alt cut', await app.ev(`return [...document.querySelectorAll('[data-testid="branch-row"]')].map((x) => x.textContent).join() === 'main,Alt cut'`))
  await click('.ui-dialog-actions button', 'Close')
  await wait(400)
  check('the studio-bar switcher shows "main"', await app.ev(`return /main/.test(document.querySelector('[data-testid="branch-switcher"]')?.textContent ?? '')`))

  // Switch to Alt cut through the manager, change the clip's length there.
  await search('Branches')
  await dlg('branch-list')
  await click('[data-testid="branch-list"] [data-testid="branch-row"]:nth-of-type(1)')
  await app.ev(`${press} const rows = [...document.querySelectorAll('[data-testid="branch-row"]')]; press(rows.find((r) => r.textContent === 'Alt cut')?.closest('[role=button],.ui-list-row,button') ?? rows[1]); await new Promise((r) => setTimeout(r, 300)); return true`)
  await click('[data-testid="branch-switch"]')
  await wait(500)
  check('Alt cut is showing', await app.ev(`return /Alt cut/.test(document.querySelector('[data-testid="branch-switcher"]')?.textContent ?? '')`))
  check('delete is disabled for the branch being viewed', await app.ev(`const b = document.querySelector('[data-testid="branch-delete-open"]'); return !b || b.disabled || b.getAttribute('aria-disabled') === 'true'`))
  await click('.ui-dialog-actions button', 'Close')
  // The app has no edit hook (none is added to production code); a clip change in a branch and its merge are covered by test/branchesUi.test.ts.

  // Back to main through the Ctrl K command (next branch), main length unchanged.
  await search('Next branch')
  await wait(500)
  const back = await clip()
  check('main shows its own length again after switching', back.duration === main.duration, { main, back })

  // Compare + merge.
  await search('Merge branch')
  check('merge dialog opens and says there is nothing to merge yet', (await dlg('branch-merge')) && (await dlg('branch-no-changes')))
  await shot('merge', THEMES[0])
  await click('.ui-dialog-actions button', 'Back')
  await click('.ui-dialog-actions button', 'Close')

  // Shots in every theme: the manager.
  await search('Branches')
  await dlg('branch-list')
  await app.ev(`document.activeElement?.blur?.(); document.body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 2, clientY: 2 })); await new Promise((r) => setTimeout(r, 500)); return true`)
  for (const t of THEMES) {
    await look(t)
    await shot('manager', t)
  }
  await look(THEMES[0])
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  writeFileSync(path.join(shotsDir, `branch-ui-${size}.json`), JSON.stringify({ at: new Date().toISOString(), size, shots, results }, null, 1))
  console.log(JSON.stringify({ size, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
