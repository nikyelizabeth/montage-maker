// check: oneoff owner=UIREVIEW-VAR-UI-manager retire-after=never
// UIREVIEW-VAR-UI-manager (copy of var-ui-manager.mjs, conflict path only), real app, isolated data (lib/fresh.mjs; temp project copy):
// create a variation, override the clip's length there, show the master and Lift that clip (master edit), show the variation again,
// open the manager and press "Check against master": the conflict list (master vs mine) must appear. Shots in every theme.
// Run (after `npm run build`): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/var-ui-conflict.mjs [1366x768] [themes]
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
const clipInfo = () => app.ev(`const cs = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips; return { id: cs[0]?.id ?? null, duration: cs[0]?.duration ?? null, clips: cs.length }`)
const selectFirst = () =>
  app.ev(`${press} const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels[0]; window.__mmSel.set([sc.id + '/' + p.id + '/' + p.clips[0].id]); await new Promise((r) => setTimeout(r, 500));
    const t = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Selection$/.test((b.textContent || '').trim())); if (t) press(t); await new Promise((r) => setTimeout(r, 500)); return true`)

try {
  await wait(1500)
  const file = await app.makeProject({ name: 'Harbour Lights', resolution: '1920x1080', sceneLength: 3, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const master = await clipInfo()
  await app.ev(`${press} const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim())); if (adv) press(adv); await new Promise((r) => setTimeout(r, 800)); return !!adv`)
  check('create form opens from Ctrl K', (await search('New variation')) && (await dlg('variation-create')))
  await click('[data-testid="variation-create-confirm"]')
  await wait(500)
  await click('.ui-dialog-actions button', 'Close')
  await wait(400)
  await selectFirst()
  check('inspector Variation section visible', await dlg('variation-inspector'))
  await app.ev(`const i = document.querySelector('[data-testid="variation-clip-length"] input, input[data-testid="variation-clip-length"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '1.5'); i.dispatchEvent(new Event('input', { bubbles: true })); return true`)
  await click('[data-testid="variation-inspector"] button', 'Set')
  await wait(600)
  const v = await clipInfo()
  check('variation overrides the clip length to 1.5 s', v.duration === 1.5, { master, v })

  // Master edit: show the master, select the clip, Lift it.
  await search('Next variation')
  await wait(500)
  const m = await clipInfo()
  check('master shown (original length)', m.duration === master.duration, m)
  await selectFirst()
  const lifted = await click('button', 'Lift')
  await wait(600)
  const m2 = await clipInfo()
  check('master edit applied (Lift changed the master clip)', lifted && (m2.clips !== m.clips || m2.id !== m.id || m2.duration !== m.duration), { lifted, m, m2 })
  await search('Next variation')
  await wait(500)

  await search('Variations')
  check('manager opens', await dlg('variation-list'))
  await click('[data-testid="variation-check"]')
  await wait(500)
  const txt = await app.ev(`return document.querySelector('[data-testid="variation-conflicts"]')?.textContent ?? null`)
  check('Check against master lists a conflict', !!txt && !/No conflicts/.test(txt), txt)
  const box = await app.ev(`const d = document.querySelector('[role=dialog]')?.getBoundingClientRect(); return d ? { top: d.top, bottom: d.bottom, left: d.left, right: d.right, vw: innerWidth, vh: innerHeight } : null`)
  check('dialog fits the window', !!box && box.top >= 0 && box.left >= 0 && box.bottom <= box.vh && box.right <= box.vw, box)
  await app.ev(`document.activeElement?.blur?.(); await new Promise((r) => setTimeout(r, 300)); return true`)
  for (const t of THEMES) {
    await look(t)
    const f = path.join(shotsDir, `var-conflict-${t.id}-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await look(THEMES[0])
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  writeFileSync(path.join(shotsDir, `var-ui-conflict-${size}.json`), JSON.stringify({ at: new Date().toISOString(), size, shots, results }, null, 1))
  console.log(JSON.stringify({ size, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
