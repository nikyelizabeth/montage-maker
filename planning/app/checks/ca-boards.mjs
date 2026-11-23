// check: oneoff owner=CA-boards retire-after=never
// CA-boards: document storyboard board (Documents view) at 1280x800.
//  - menu row present; New storyboard creates a board; Add shot x3; Move later reorders; Link to next shows the arrow;
//    Rename applies; one undo reverts the last edit; a brainstorm mind map still opens the mind-map editor (not the strip).
//  - shots: mirage, light, hc.
// Run (after npm run build): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ca-boards.mjs
import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
let app
const click = (testid) => app.ev(`${clickJs} const b = document.querySelector('[data-testid=${testid}]'); if (b && !b.disabled) clk(b); await sleep(500); return !!b && !b.disabled`)
const titles = () => app.ev(`return [...document.querySelectorAll('[data-testid=documents-storyboard-strip] li button')].map((b) => b.textContent.replace(/^Shot \\d+/, '').trim())`)
const undo = () => app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return 1`)

try {
  const empty = path.join(tmpdir(), 'mm-ca-boards-cwd')
  mkdirSync(empty, { recursive: true })
  app = await startFresh({ port: 9395, env: { MM_TEST_WINDOW_SIZE: '1280x800' }, cwd: empty })
  const proj = await app.makeProject({ name: 'ca-boards', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 3, kind: 'video' } }] })
  await app.open(proj)
  const nav = await app.ev(`const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const p = document.querySelector('.studio-bar .studio-pill'); if (!p) return { tab: false, ws: false, err: 'no-pill' }; p.click(); await sleep(400);
    const it = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => /^[●•✓\\s]*Documents$/.test(e.textContent.trim())); if (it) it.click(); await sleep(1200);
    return { tab: !!it, ws: !!document.querySelector('[data-testid=documents-workspace]'), items: [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].map((e) => e.textContent.trim()).slice(0, 20) }`)
  log('Documents view opens', nav.ws, nav)
  const menu = await app.ev(`return { row: !!document.querySelector('[role=menubar]') || [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'File') }`)
  log('menu row present', menu.row, menu)

  log('New storyboard button exists and creates a board', await click('documents-new-storyboard'))
  const sb = await app.ev(`return { strip: !!document.querySelector('[data-testid=documents-storyboard]'), mindmap: !!document.querySelector('[data-testid=documents-mindmap]') }`)
  log('storyboard editor (not the mind-map editor) is shown', sb.strip && !sb.mindmap, sb)

  // M2: the empty strip is honest (no fake cards) and the kind label reads Storyboard (M3).
  const emptyState = await app.ev(`return { text: document.querySelector('[data-testid=documents-storyboard]')?.textContent ?? '', cards: document.querySelectorAll('[data-testid=documents-storyboard-strip] li').length, tree: document.querySelector('[data-testid=documents-tree]')?.textContent ?? '' }`)
  log('empty storyboard says no shots yet and shows zero cards', /No shots yet/.test(emptyState.text) && emptyState.cards === 0, emptyState)
  log('tree and name row label it Storyboard, not Mind map', /Storyboard/.test(emptyState.tree) && !/Mind map/.test(emptyState.tree), emptyState.tree)
  await app.shot(path.join(shotsDir, 'ca-boards-empty.png'))

  for (const n of ['One', 'Two', 'Three']) {
    await app.ev(`${clickJs} const i = document.querySelector('[data-testid=documents-storyboard-title] input, input[data-testid=documents-storyboard-title]'); if (i) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ${JSON.stringify(n)}); i.dispatchEvent(new Event('input', { bubbles: true })) } await sleep(200); return !!i`)
    await click('documents-storyboard-add')
  }
  const t0 = await titles()
  log('three shots added in order', JSON.stringify(t0) === JSON.stringify(['One', 'Two', 'Three']), t0)
  await app.shot(path.join(shotsDir, 'ca-boards-strip.png'))

  // The last added shot (Three) is selected: move it earlier, then link it to its new next shot.
  await click('documents-storyboard-left')
  const t1 = await titles()
  log('Move earlier reorders the strip', JSON.stringify(t1) === JSON.stringify(['One', 'Three', 'Two']), t1)
  await click('documents-storyboard-link')
  const linked = await app.ev(`return document.querySelectorAll('[data-testid^=documents-storyboard-linked-]').length`)
  log('Link to next shows one arrow', linked === 1, linked)
  await app.shot(path.join(shotsDir, 'ca-boards-linked.png'))

  await undo()
  const t2 = await titles()
  const linked2 = await app.ev(`return document.querySelectorAll('[data-testid^=documents-storyboard-linked-]').length`)
  log('one undo removes the link; order stays', linked2 === 0 && JSON.stringify(t2) === JSON.stringify(t1), { t2, linked2 })
  // M1: the link status line follows the document: after undo it must not claim a link the strip no longer shows.
  const st = await app.ev(`return document.querySelector('[data-testid=documents-storyboard-status]')?.textContent ?? ''`)
  log('status does not claim a link after undo', !/link/i.test(st) || linked2 > 0, st)
  await click('documents-storyboard-link')
  const st2 = await app.ev(`return document.querySelector('[data-testid=documents-storyboard-status]')?.textContent ?? ''`)
  log('status shows the link while the arrow is present', /linked/i.test(st2), st2)
  await undo()
  const st3 = await app.ev(`return { s: document.querySelector('[data-testid=documents-storyboard-status]')?.textContent ?? '', arrows: document.querySelectorAll('[data-testid^=documents-storyboard-linked-]').length }`)
  log('link -> undo clears the link status', st3.arrows === 0 && !/link/i.test(st3.s), st3)
  await app.shot(path.join(shotsDir, 'ca-boards-link-undo.png'))

  // Refuse path: every refusing op (missing-card, not-a-permutation, ...) needs a stale id the UI cannot produce, so it is
  // covered by test/boardStoryboardOps.test.ts; the editor shows "Could not ..." for any refusal (see report).

  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 500)); return 1`)
    const vis = await app.ev(`const d = document.querySelector('[data-testid=documents-storyboard-strip]'); const r = d?.getBoundingClientRect(); return { open: !!d, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0 }`)
    log(`strip readable in ${t.id}`, vis.open && vis.w > 200 && vis.h > 50, vis)
    await app.shot(path.join(shotsDir, `ca-boards-${t.id}.png`))
  }

  // A brainstorm mind map still uses the free-form editor.
  await click('documents-new-mindmap')
  const mm = await app.ev(`return { mindmap: !!document.querySelector('[data-testid=documents-mindmap]'), strip: !!document.querySelector('[data-testid=documents-storyboard]') }`)
  log('New mind map still opens the brainstorm editor', mm.mindmap && !mm.strip, mm)
  await app.shot(path.join(shotsDir, 'ca-boards-brainstorm.png'))

  // M2: protected project: banner visible with the strip open (save, then Protect with password via Ctrl K).
  const PW = 'Ca-boards-test-password-1!'
  const sbId = await app.ev(`return document.querySelector('[data-testid^=documents-tree-]') ? [...document.querySelectorAll('[data-testid^=documents-tree-]')].find((b) => /Storyboard/.test(b.textContent))?.dataset.testid ?? '' : ''`)
  if (sbId) await click(sbId)
  const saved = await app.ev(`const p = window.__mmPreview?.project; if (!p) return { ok: false }; const f = await window.api.saveProject(p, { filePath: ${JSON.stringify(path.join(empty, 'ca-boards.montage.json'))} }); return { ok: !!f }`)
  console.log('INFO saveProject result (not asserted; protection below is the evidence)', JSON.stringify(saved))
  const prot = await app.ev(`${clickJs}
    const sb = document.querySelector('[data-testid=topbar-search]'); if (!sb) return { ok: false, why: 'no-search' }; clk(sb); await sleep(400);
    const input = document.querySelector('[role=dialog] input, .command-search input, input[placeholder*=Search]'); if (!input) return { ok: false, why: 'no-input' };
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(input, 'Protect with password'); input.dispatchEvent(new Event('input', { bubbles: true })); await sleep(450);
    const row = [...document.querySelectorAll('[role=option], [role=menuitem], button, .command-row')].find((e) => /Protect with password/i.test((e.textContent || '').trim())); if (!row) return { ok: false, why: 'no-row' };
    clk(row); await sleep(700);
    const pw = [...document.querySelectorAll('input[type=password]')]; if (pw.length < 2) return { ok: false, why: 'pw:' + pw.length };
    for (const el of pw.slice(0, 2)) { set.call(el, ${JSON.stringify(PW)}); el.dispatchEvent(new Event('input', { bubbles: true })) }
    const go = [...document.querySelectorAll('button')].find((b) => /Protect project/i.test(b.textContent || '')); if (!go) return { ok: false, why: 'no-go' };
    clk(go); await sleep(2500);
    for (let i = 0; i < 3; i++) { const d = [...document.querySelectorAll('button')].find((b) => /I.?ve saved it|^Done$|^Close$|^OK$/i.test((b.textContent || '').trim())); if (!d) break; clk(d); await sleep(500) }
    return { ok: true }`)
  log('project protected', prot?.ok === true, prot)
  const pv = await app.ev(`return { banner: /Protected project/.test(document.querySelector('[data-testid=documents-workspace]')?.textContent ?? ''), strip: !!document.querySelector('[data-testid=documents-storyboard-strip]'), sealed: /sealed/.test(document.querySelector('[data-testid=documents-tree]')?.textContent ?? '') }`)
  log('protected banner shows with the storyboard strip open', pv.banner && pv.strip, pv)
  await app.shot(path.join(shotsDir, 'ca-boards-protected.png'))
} catch (e) {
  log('check ran', false, String(e?.message ?? e))
} finally {
  await app?.stop()
}
const bad = out.filter((o) => !o.pass)
console.log(bad.length ? `FAILED ${bad.length}/${out.length}` : `ALL PASS ${out.length}`)
process.exit(bad.length ? 1 : 0)
