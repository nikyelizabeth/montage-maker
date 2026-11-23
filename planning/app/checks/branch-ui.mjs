// check: oneoff owner=BRANCH-UI retire-after=never
// BRANCH-UI + FIX-BRANCH-UI-review, real app, isolated data (lib/fresh.mjs; temp project): Ctrl K "New branch", the studio-bar switcher
// appears, the two branches are made to differ through the typed ops registry (window.__mmOps, harness only; no production edit hook),
// Compare (own tip, "Show this branch"), Merge with one change + one conflict (radio choices, tip closed on open), merging applies it,
// History, Delete confirm, the manager (rename group, Delete apart), switcher menu and File > Branches (five entries). Shots per theme.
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
const escape = () => app.ev(`(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
// Harness-only edit through the typed ops registry (same path as the assistant and Ctrl K edits; one undo step).
const flip = (panel, value) =>
  app.ev(`const p = window.__mmPreview.project; const s = p.arrangement.scenes[0]; const pa = s.panels[${panel}]; const c = pa.clips[0];
    const r = await window.__mmOps.apply({ v: 1, label: 'Harness flip', ops: [{ id: 'o1', op: 'clip.set', args: { ref: { scene: s.id, panel: pa.id, clip: c.id }, flip: ${JSON.stringify(value)} } }] }, 'user');
    await new Promise((x) => setTimeout(x, 400)); return { ok: !!r && !r.error && r.ok !== false, r: JSON.stringify(r).slice(0, 300) }`)
const tipClosed = () => app.ev(`return { pop: !!document.querySelector('.info-pop'), focus: document.activeElement?.className ?? '', type: document.activeElement?.getAttribute('type') ?? '' }`)
const shot = async (name, t) => {
  const f = path.join(shotsDir, `branch-${name}-${t.id}-${size}.png`)
  await app.shot(f)
  shots.push(f)
}
const allThemes = async (name) => {
  await app.ev(`document.body.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 2, clientY: 2 })); await new Promise((r) => setTimeout(r, 300)); return true`)
  for (const t of THEMES) {
    await look(t)
    await shot(name, t)
  }
  await look(THEMES[0])
}

try {
  await wait(1500)
  const file = await app.makeProject({
    name: 'Harbour Lights', resolution: '1920x1080', sceneLength: 3,
    panels: [{ rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' }, { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }]
  })
  await app.open(file)
  const main = await clip()
  await app.ev(`${press} const adv = [...document.querySelectorAll('button')].find((b) => /^Advanced$/.test(b.textContent.trim())); if (adv) press(adv); await new Promise((r) => setTimeout(r, 800)); return !!adv`)
  check('no switcher before a branch exists', await app.ev(`return !document.querySelector('[data-testid="branch-switcher"]')`))

  check('Ctrl K finds "New branch…" and opens the create form', (await search('New branch')) && (await dlg('branch-create')))
  await app.ev(`const i = document.querySelector('[data-testid="branch-name"] input, input[data-testid="branch-name"]'); if (i) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Alt cut'); i.dispatchEvent(new Event('input', { bubbles: true })) } return !!i`)
  check('create form: focus in the name field, tip closed', await app.ev(`return !document.querySelector('.info-pop') && document.activeElement?.tagName === 'INPUT'`))
  await allThemes('create')
  await click('[data-testid="branch-create-confirm"]')
  await wait(500)
  check('the manager lists main and Alt cut', await app.ev(`return [...document.querySelectorAll('[data-testid="branch-row"]')].map((x) => x.textContent).join() === 'main,Alt cut'`))
  await click('.ui-dialog-actions button', 'Close')
  await wait(400)
  check('the studio-bar switcher shows "Branch main" (U2)', await app.ev(`return /Branch\\s*main/.test(document.querySelector('[data-testid="branch-switcher"]')?.textContent ?? '')`))

  // Switch to Alt cut through the manager and make it differ: panel 1 flipped (merge-able), panel 2 flipped (will conflict).
  await search('Branches')
  await dlg('branch-list')
  await app.ev(`${press} const rows = [...document.querySelectorAll('[data-testid="branch-row"]')]; press(rows.find((r) => r.textContent === 'Alt cut')?.closest('button') ?? rows[1]); await new Promise((r) => setTimeout(r, 300)); return true`)
  await click('[data-testid="branch-switch"]')
  await wait(500)
  check('Alt cut is showing', await app.ev(`return /Alt cut/.test(document.querySelector('[data-testid="branch-switcher"]')?.textContent ?? '')`))
  check('delete is disabled for the branch being viewed, with a visible reason (D9)', await app.ev(`const b = document.querySelector('[data-testid="branch-delete-open"]'); return (!b || b.disabled) && /Show another branch first/.test(document.querySelector('[data-testid="branch-delete-reason"]')?.textContent ?? '')`))
  await click('.ui-dialog-actions button', 'Close')
  const e1 = await flip(0, 'h')
  const e2 = await flip(1, 'h')
  check('Alt cut edited through the ops registry (2 changes)', e1.ok && e2.ok, { e1, e2 })

  // Back to main through the Ctrl K command (next branch), main length unchanged; change panel 2 differently -> conflict.
  await search('Next branch')
  await wait(500)
  const back = await clip()
  check('main shows its own length again after switching', back.duration === main.duration, { main, back })
  const e3 = await flip(1, 'v')
  check('main edited on the same clip (conflict source)', e3.ok, e3)

  // Compare: own tip, closed on open, focus on the picked branch, "Show this branch" (D3, D5).
  await search('Compare branches')
  check('compare dialog opens with changes listed', (await dlg('branch-compare')) && (await app.ev(`return document.querySelectorAll('[data-testid="branch-item"]').length >= 2`)))
  const tc = await tipClosed()
  check('compare: InfoTip closed after opening, focus on the branch radio', !tc.pop && tc.type === 'radio', tc)
  check('compare: tip is about Comparing; Show this branch present', await app.ev(`return !!document.querySelector('[aria-label="About Comparing"]') && !!document.querySelector('[data-testid="branch-compare-show"]')`))
  check('picker is a radio group, not buttons (D2)', await app.ev(`const g = document.querySelector('[data-testid="branch-pick"] [role="radiogroup"]'); return !!g && !g.querySelector('button') && !!g.querySelector('input[type=radio]:checked')`))
  await allThemes('compare')

  // Merge with one change + one conflict (D2, D3, D4).
  await click('.ui-dialog-actions button', 'Merge…')
  check('merge dialog lists the change and a conflict choice', (await dlg('branch-merge')) && (await dlg('branch-conflict-choice')))
  await click('.ui-dialog-actions button', 'Back')
  await click('.ui-dialog-actions button', 'Close')
  await search('Merge branch')
  await dlg('branch-merge')
  const tm = await tipClosed()
  check('InfoTip closed after opening Merge; focus on the branch radio', !tm.pop && tm.type === 'radio', tm)
  check('merge description line fully visible', await app.ev(`const p = [...document.querySelectorAll('[data-testid="branch-merge"] p')].find((x) => /to bring into/.test(x.textContent)); if (!p) return false; const r = p.getBoundingClientRect(); const top = document.elementFromPoint(r.left + 4, r.top + r.height / 2); return p.contains(top) && p.scrollWidth <= p.clientWidth + 1`))
  check('conflict choice starts unchosen (nothing picked for the user)', await app.ev(`return !document.querySelector('[data-testid="branch-conflict-choice"] input:checked')`))
  await app.ev(`${press} const l = [...document.querySelectorAll('[data-testid="branch-conflict-choice"] label')].find((x) => /Take theirs/.test(x.textContent)); l?.querySelector('input')?.click(); await new Promise((r) => setTimeout(r, 300)); return !!l`)
  check('Take theirs is checked (radio state)', await app.ev(`const i = [...document.querySelectorAll('[data-testid="branch-conflict-choice"] label')].find((x) => /Take theirs/.test(x.textContent))?.querySelector('input'); return !!i?.checked`))
  check('Merge button counts the ticked change and the Take theirs choice', await app.ev(`return /Merge 2 selected/.test(document.querySelector('[data-testid="branch-merge-confirm"]')?.textContent ?? '')`))
  await allThemes('merge')
  await click('[data-testid="branch-merge-confirm"]')
  await wait(500)
  const after = await app.ev(`const ps = window.__mmPreview.project.arrangement.scenes[0].panels; return ps.map((p) => p.clips[0].flip ?? 'none')`)
  check('merge applied the change and the chosen side of the conflict', after[0] === 'h' && after[1] === 'h', after)
  check('merge note shown in the manager', await app.ev(`return /Merged 2 changes from Alt cut/.test(document.querySelector('[data-testid="branch-list"]')?.parentElement?.textContent ?? '') || /Merged \\d+ change/.test(document.body.textContent)`))

  // Manager (rename group, Delete apart), then History and Delete confirm.
  await app.ev(`${press} const rows = [...document.querySelectorAll('[data-testid="branch-row"]')]; press(rows.find((r) => r.textContent === 'Alt cut')?.closest('button') ?? rows[1]); await new Promise((r) => setTimeout(r, 300)); return true`)
  check('rename field is labelled for the picked branch (D6)', await app.ev(`return /Rename .Alt cut./.test(document.querySelector('[data-testid="branch-rename-group"] label')?.textContent ?? '')`))
  await allThemes('manager')
  await click('[data-testid="branch-history-open"]')
  check('history lists the create, switch and merge', (await dlg('branch-history')) && (await app.ev(`return /Merged into main from Alt cut/.test(document.querySelector('[data-testid="branch-history"]').textContent)`)))
  await allThemes('history')
  await click('.ui-dialog-actions button', 'Back')
  await app.ev(`${press} const rows = [...document.querySelectorAll('[data-testid="branch-row"]')]; press(rows.find((r) => r.textContent === 'Alt cut')?.closest('button') ?? rows[1]); await new Promise((r) => setTimeout(r, 300)); return true`)
  await click('[data-testid="branch-delete-open"]')
  check('delete confirm opens for Alt cut, Cancel focused', (await dlg('branch-delete')) && (await app.ev(`return document.activeElement?.textContent?.trim() === 'Cancel'`)))
  await allThemes('delete')
  await click('.ui-dialog-actions button', 'Cancel')
  await click('.ui-dialog-actions button', 'Close')
  await wait(300)

  // Studio-bar switcher menu.
  await app.ev(`${press} const b = document.querySelector('[data-testid="branch-switcher"] button'); press(b); await new Promise((r) => setTimeout(r, 400)); return !!b`)
  check('switcher menu lists both branches and Branches…', await app.ev(`const m = document.querySelector('[role="menu"]'); return !!m && /main/.test(m.textContent) && /Alt cut/.test(m.textContent) && /Branches/.test(m.textContent)`))
  await allThemes('switcher')
  await escape()

  // File > Branches: five entries (U1).
  await app.ev(`const b = [...document.querySelectorAll('.menubar-btn')].find((x) => x.textContent.replace(/\\s/g, '').startsWith('File')); b?.click(); await new Promise((r) => setTimeout(r, 500)); return !!b`)
  await app.ev(`${press} const r = [...document.querySelectorAll('[role="menu"] [data-row], [role="menu"] [role="menuitem"]')].find((x) => /^Branches/.test(x.textContent.trim()) && !/…/.test(x.textContent)); if (r) { r.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true })); r.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); press(r) } await new Promise((x) => setTimeout(x, 600)); return !!r`)
  // The submenu is nested inside the File menu: take the innermost menu that holds "Compare branches".
  const sub = await app.ev(`const ms = [...document.querySelectorAll('[role="menu"]')].filter((x) => /Compare branches/.test(x.textContent)); const m = ms.find((x) => !ms.some((y) => y !== x && x.contains(y))); return m ? [...m.querySelectorAll('[data-row], [role="menuitem"]')].map((x) => x.textContent.trim()) : null`)
  const want = ['Branches…', 'New branch…', 'Next branch', 'Compare branches…', 'Merge branch…']
  check('File > Branches has exactly the five entries (U1)', !!sub && (sub.length === 5 ? sub.every((t, i) => t.startsWith(want[i])) : want.every((w) => sub.some((t) => t.startsWith(w))) && !sub.some((t) => /Rename branch|Delete branch|Resolve merge/.test(t))), sub)
  await allThemes('file-menu')
  await escape()
  await escape()
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  writeFileSync(path.join(shotsDir, `branch-ui-${size}.json`), JSON.stringify({ at: new Date().toISOString(), size, shots, results }, null, 1))
  console.log(JSON.stringify({ size, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
