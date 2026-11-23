// check: oneoff owner=UIREVIEW-VAR-UI-manager retire-after=never
// UIREVIEW-VAR-UI-manager (copy of var-ui-manager.mjs, conflict path only), real app, isolated data (lib/fresh.mjs; temp project copy):
// create a variation, override the clip's length there, show the master and Lift that clip (master edit), show the variation again,
// open the manager and press "Check against master": the conflict list (master vs mine) must appear. Shots in every theme.
// FIX-VAR-UI-manager-review: asserts the human clip label + both sides (H1/M2), the labelled studio-bar badge opening the list (M3),
// the honest frame label (M1), then resolves in the real app: Take master, Undo (conflict back), Keep mine.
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
  const box0 = await app.ev(`const d = document.querySelector('[role=dialog]')?.getBoundingClientRect(); return d ? { width: d.width } : null`)
  await click('[data-testid="variation-check"]')
  await wait(500)
  const txt = await app.ev(`return document.querySelector('[data-testid="variation-conflicts"]')?.textContent ?? null`)
  check('Check against master lists a conflict', !!txt && !/No conflicts/.test(txt), txt)
  // FIX H1/M2: human label (media · panel · time), never the internal id; both sides shown.
  const row = await app.ev(`const q = (s) => document.querySelector('[data-testid="' + s + '"]')?.textContent ?? null; return { item: q('variation-conflict-item'), master: q('variation-conflict-master'), mine: q('variation-conflict-mine') }`)
  check('H1 conflict row names the clip by media, panel and time (no internal id)', !!row.item && /photo01/.test(row.item) && /Panel 1/.test(row.item) && !row.item.includes(String(master.id)), row)
  check('M2 conflict row shows Master: removed and Mine: length 1.5 s', row.master === 'removed' && row.mine === 'length 1.5 s', row)
  const box = await app.ev(`const d = document.querySelector('[role=dialog]')?.getBoundingClientRect(); return d ? { top: d.top, bottom: d.bottom, left: d.left, right: d.right, width: d.width, vw: innerWidth, vh: innerHeight } : null`)
  check('dialog fits the window', !!box && box.top >= 0 && box.left >= 0 && box.bottom <= box.vh && box.right <= box.vw, box)
  await click('.ui-dialog-actions button', 'Close')
  await wait(400)
  // FIX M3: labelled studio-bar count that opens the conflict list through variation.resolveConflict.
  const badge = await app.ev(`const b = document.querySelector('[data-testid="variation-conflict-badge"]'); return b ? { text: b.textContent.trim(), aria: b.getAttribute('aria-label'), title: b.getAttribute('title'), tag: b.tagName } : null`)
  check('M3 studio-bar badge reads "1 conflict" with an accessible name', !!badge && badge.text === '1 conflict' && /1 conflict/.test(badge.aria ?? '') && badge.tag === 'BUTTON', badge)
  await click('[data-testid="variation-conflict-badge"]')
  check('M3 badge opens the conflict list', (await dlg('variation-conflict')))
  // FIX M1: the inspector's frame line says the variation frame and that the preview shows the master frame.
  const frame = await app.ev(`return { row: document.querySelector('[data-testid="variation-row-frame"]')?.textContent ?? null, switcher: document.querySelector('[data-testid="variation-switcher"] [title]')?.getAttribute('title') ?? null, header: (document.body.innerText.match(/\\d{3,4}×\\d{3,4} · \\d+ fps/) ?? [null])[0] }`)
  check('M1 honest frame label matches the variation canvas (1080×1920, preview shows master) in the manager row and the switcher tip',
    frame.row === '1080×1920 · preview shows master' && /Frame 1080×1920: the preview still shows the master frame/.test(frame.switcher ?? ''), frame)
  const box2 = await app.ev(`const d = document.querySelector('[role=dialog]')?.getBoundingClientRect(); return d ? { width: d.width } : null`)
  check('L3 manager keeps its width with and without the conflict list', !!box0 && !!box2 && Math.abs(box2.width - box.width) < 1 && Math.abs(box0.width - box.width) < 1, { box0, box, box2 })
  await app.ev(`document.activeElement?.blur?.(); await new Promise((r) => setTimeout(r, 300)); return true`)
  for (const t of THEMES) {
    await look(t)
    const f = path.join(shotsDir, `var-conflict-${t.id}-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await look(THEMES[0])

  // Resolve in the real app: Take master, then Undo raises the same conflict again, then Keep mine.
  await click('[data-testid="variation-take-master"]')
  await wait(500)
  const afterTake = { conflicts: await app.ev(`return document.querySelectorAll('[data-testid="variation-conflict"]').length`), clip: await clipInfo() }
  check('Take master: conflict gone and the variation follows the master (clip removed)', afterTake.conflicts === 0 && afterTake.clip.clips === m2.clips, afterTake)
  await click('.ui-dialog-actions button', 'Close')
  await wait(300)
  await app.ev(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
  let again = await app.ev(`return document.querySelector('[data-testid="variation-conflict-badge"]')?.textContent?.trim() ?? null`)
  if (!again) {
    await search('Undo')
    await wait(500)
    again = await app.ev(`return document.querySelector('[data-testid="variation-conflict-badge"]')?.textContent?.trim() ?? null`)
  }
  check('Undo raises the conflict again (badge back)', again === '1 conflict', { again })
  await click('[data-testid="variation-conflict-badge"]')
  await dlg('variation-conflict')
  await click('[data-testid="variation-keep-mine"]')
  await wait(500)
  const afterKeep = { conflicts: await app.ev(`return document.querySelectorAll('[data-testid="variation-conflict"]').length`), clip: await clipInfo(), badge: await app.ev(`return !!document.querySelector('[data-testid="variation-conflict-badge"]')`) }
  check('Keep mine: conflict gone, variation keeps its own 1.5 s clip, badge gone', afterKeep.conflicts === 0 && afterKeep.clip.duration === 1.5 && !afterKeep.badge, afterKeep)
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  writeFileSync(path.join(shotsDir, `var-ui-conflict-${size}.json`), JSON.stringify({ at: new Date().toISOString(), size, shots, results }, null, 1))
  console.log(JSON.stringify({ size, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
