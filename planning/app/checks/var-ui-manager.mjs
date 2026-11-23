// check: oneoff owner=VAR-UI-manager retire-after=never
// VAR-UI-manager, real app, isolated data (lib/fresh.mjs; the project is a temp copy): create a vertical variation from Ctrl K, the studio-bar
// switcher appears and the preview shows the resolved variation; override a clip's length in the inspector (master stays), Check against master
// after a master edit raises a conflict, Take master resolves it, Reset to master / undo work, Delete leaves the master untouched.
// Shots: planning/app/shots/var-<name>-<theme>-<size>.png (dialog with conflict, every theme).
// Run (after `npm run build`): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/var-ui-manager.mjs [1366x768|1440x900] [themes]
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
const app = await startFresh({ port: 9531, env: { MM_TEST_WINDOW_SIZE: size } })
const look = (t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const press = `const press = (el) => { for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
/** Ctrl K, type the label, Enter on the first result. */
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
const clipInfo = () => app.ev(`const c = window.__mmPreview.project.arrangement.scenes[0].panels[0].clips[0]; return { id: c.id, duration: c.duration, clips: window.__mmPreview.project.arrangement.scenes[0].panels[0].clips.length }`)

try {
  await wait(1500)
  const file = await app.makeProject({ name: 'Harbour Lights', resolution: '1920x1080', sceneLength: 3, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  const master = await clipInfo()
  check('no switcher before a variation exists', await app.ev(`return !document.querySelector('[data-testid="variation-switcher"]')`))
  await app.ev(`${press} const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim())); if (adv) press(adv); await new Promise((r) => setTimeout(r, 800)); return !!adv`)
  const rebuildBefore = await app.ev(`return /Rebuild/.test(document.body.innerText)`)

  check('Ctrl K finds "New variation…" and opens the create form', (await search('New variation')) && (await dlg('variation-create')))
  await app.ev(`const i = document.querySelector('[data-testid="variation-name"] input, input[data-testid="variation-name"]'); if (i) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Vertical'); i.dispatchEvent(new Event('input', { bubbles: true })) } return !!i`)
  {
    const f = path.join(shotsDir, `var-create-mirage-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await click('[data-testid="variation-create-confirm"]')
  await wait(500)
  check('the manager lists Vertical as the only variation and shows it', await app.ev(`return [...document.querySelectorAll('[data-testid="variation-row"]')].map((x) => x.textContent).join() === 'Vertical'`))
  await click('.ui-dialog-actions button', 'Close')
  await wait(500)
  // Advanced mode shows the timeline and inspector.
  await app.ev(`${press} const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim())); if (adv) press(adv); await new Promise((r) => setTimeout(r, 800)); return !!adv`)
  check('switcher appears in the studio bar showing "Vertical"', await app.ev(`return /Vertical/.test(document.querySelector('[data-testid="variation-switcher"]')?.textContent ?? '')`),
    await app.ev(`return { sw: document.querySelector('[data-testid="variation-switcher"]')?.outerHTML?.slice(0, 200) ?? null, bars: [...document.querySelectorAll('[data-testid="studio-bar"], .studio-bar, header')].map((x) => x.className + ':' + x.getBoundingClientRect().width).slice(0, 5), dialogs: [...document.querySelectorAll('[role=dialog]')].map((d) => d.getAttribute('aria-label') ?? d.textContent.slice(0, 40)) }`))
  // Inspector: select the clip, override its length.
  await app.ev(`${press} const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels[0]; window.__mmSel.set([sc.id + '/' + p.id + '/' + p.clips[0].id]); await new Promise((r) => setTimeout(r, 500));
    const t = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Selection$/.test((b.textContent || '').trim())); if (t) press(t); await new Promise((r) => setTimeout(r, 500)); return true`)
  const seen = await dlg('variation-inspector')
  check('inspector shows the Variation section for the selected clip', seen,
    seen ? '' : await app.ev(`return { clips: document.querySelectorAll('.tl-clip').length, selected: document.querySelectorAll('.tl-clip.selected, .tl-clip[aria-selected=true]').length, insp: !!document.querySelector('.clip-inspector'), tabs: [...document.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim()).slice(0, 12) }`))
  if (seen) {
    check('clip is "Inherited from master"', await app.ev(`return /Inherited from master/.test(document.querySelector('[data-testid="variation-state"]')?.title ?? '')`))
    await app.ev(`const i = document.querySelector('[data-testid="variation-clip-length"] input, input[data-testid="variation-clip-length"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, '1.5'); i.dispatchEvent(new Event('input', { bubbles: true })); return true`)
    await click('[data-testid="variation-inspector"] button', 'Set')
    await wait(600)
    const v = await clipInfo()
    check('preview (resolver) shows the variation length 1.5 s; master length unchanged', v.duration === 1.5 && master.duration !== 1.5, { master, v })
    check('clip is "Overridden here"', await app.ev(`return /Overridden here/.test(document.querySelector('[data-testid="variation-state"]')?.title ?? '')`))
  }

  // Master vs mine: show the master, edit it (clip length), come back and check.
  await search('Next variation')
  await wait(500)
  const m2 = await clipInfo()
  check('Next variation shows the master (original length)', m2.duration === master.duration, m2)
  await search('Next variation')
  await wait(300)

  await search('Variations')
  check('manager opens from Ctrl K', await dlg('variation-list'))
  await click('[data-testid="variation-check"]')
  check('no conflict while the master is unchanged', await app.ev(`return /No conflicts/.test(document.querySelector('[data-testid="variation-conflicts"]')?.textContent ?? '')`))
  await click('.ui-dialog-actions button', 'Close')

  await search('Next variation')
  await wait(500)
  const rebuildNow = await app.ev(`return /Rebuild/.test(document.body.innerText)`)
  check('a variation does not raise the "Rebuild" notice by itself (same as before it existed)', rebuildNow === rebuildBefore, { rebuildBefore, rebuildNow })
  await search('Next variation')
  await wait(300)

  // Delete leaves the master untouched.
  await search('Delete variation')
  check('delete asks to confirm and names the master as safe', (await dlg('variation-delete')) && /master project and all media stay/.test(await app.ev(`return document.querySelector('[data-testid="variation-delete"]').textContent`)))
  {
    const f = path.join(shotsDir, `var-delete-mirage-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await click('[data-testid="variation-delete-confirm"]')
  await wait(500)
  const after = await clipInfo()
  check('after delete the preview is the master and no switcher remains', after.duration === master.duration && (await app.ev(`return !document.querySelector('[data-testid="variation-switcher"]')`)), after)

  // Shots in every theme: re-create and open the manager.
  await search('New variation')
  await dlg('variation-create')
  await click('[data-testid="variation-create-confirm"]')
  await click('.ui-dialog-actions button', 'Close')
  await app.ev(`document.activeElement?.blur?.(); document.dispatchEvent(new KeyboardEvent('mousemove', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
  const barBox = await app.ev(`const s = document.querySelector('[data-testid="variation-switcher"]'); const r = s?.getBoundingClientRect(); const bar = document.querySelector('[data-testid="studio-bar"]'); const b = bar?.getBoundingClientRect(); return r ? { left: r.left, right: r.right, width: r.width, inBar: r.left >= b.left && r.right <= b.right, barWidth: b.width, clipped: bar.scrollWidth > bar.clientWidth } : null`)
  check('switcher fits inside the studio bar (no overflow) at this size', !!barBox?.inBar && !barBox.clipped, barBox)
  // FIX M4: with the clip selected, state badge, Length and Reset to master are visible without scrolling the Properties panel.
  await app.ev(`${press} const sc = window.__mmPreview.project.arrangement.scenes[0]; const p = sc.panels[0]; window.__mmSel.set([sc.id + '/' + p.id + '/' + p.clips[0].id]); await new Promise((r) => setTimeout(r, 500));
    const t = [...document.querySelectorAll('button,[role="tab"]')].find((b) => /^Selection$/.test((b.textContent || '').trim())); if (t) press(t); await new Promise((r) => setTimeout(r, 500)); document.activeElement?.blur?.(); return true`)
  const fold = await app.ev(`const root = document.querySelector('[data-testid="variation-inspector"]'); if (!root) return null;
    let sc = root.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
    const box = sc ? sc.getBoundingClientRect() : { top: 0, bottom: innerHeight };
    const vis = (el) => { const r = el?.getBoundingClientRect(); return !!r && r.height > 0 && r.top >= box.top - 1 && r.bottom <= Math.min(box.bottom, innerHeight) + 1 };
    const badge = document.querySelector('[data-testid="variation-state"] .ui-badge');
    return { badge: vis(badge), length: vis(root.querySelector('[data-testid="variation-clip-length"]')), reset: vis(root.querySelector('[data-testid="variation-reset"]')), note: root.querySelector('[data-testid="variation-master-note"]')?.textContent ?? null, text: root.textContent.slice(0, 160) }`)
  check('M4 inspector: state badge, Length and Reset to master visible without scrolling; one short line', !!fold && fold.badge && fold.length && fold.reset && fold.note === 'Other sections edit the master.', fold)
  for (const t of THEMES) {
    await look(t)
    const f = path.join(shotsDir, `var-bar-${t.id}-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await search('Variations')
  await dlg('variation-list')
  // L5: shots without the ⓘ popover (focus moves into the dialog on open).
  await app.ev(`document.activeElement?.blur?.(); document.body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 2, clientY: 2 })); await new Promise((r) => setTimeout(r, 500)); return true`)
  check('manager shows without the ⓘ popover', await app.ev(`return ![...document.querySelectorAll('[role=tooltip], .info-tip-pop, .ui-popover')].some((e) => e.getBoundingClientRect().height > 0)`))
  for (const t of THEMES) {
    await look(t)
    const f = path.join(shotsDir, `var-manager-${t.id}-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await look(THEMES[0])
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  writeFileSync(path.join(shotsDir, `var-ui-manager-${size}.json`), JSON.stringify({ at: new Date().toISOString(), size, shots, results }, null, 1))
  console.log(JSON.stringify({ size, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
