// check: oneoff owner=g1b-run retire-after=never
// G1b: duplicate a panel that has media, filter, opacity, a text and an overlay. Run: node planning/app/checks/g1b-run.mjs (after npm run build)
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 700)}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let app
const state = `
const p = window.__mmPreview.project; const sc = p.arrangement.scenes[0];
return { panels: sc.panels.map((q) => q.index), texts: (p.arrangement.texts ?? []).map((t) => [t.id, t.panel, t.target]), layers: (p.arrangement.layers ?? []).map((l) => [l.id, l.panel, l.target]), layout: p.render.layout };`
try {
  app = await startFresh({ port: 9372 })
  rec('fresh instance + first-run steps', true, app.setupLog)
  const file = await app.makeProject({ name: 'g1b', background: '#203040', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 0.5 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 0.5 }, media: 'images/photo02.png' },
    { rect: { x: 0, y: 0.5, w: 0.5, h: 0.5 }, media: 'images/photo03.png' },
    { rect: { x: 0.5, y: 0.5, w: 0.4, h: 0.4 }, media: 'images/photo04.png', filter: 'sepia', opacity: 0.7 }
  ] })
  // add a text and an overlay on panel 4 (index 3) straight into the file
  const j = JSON.parse(readFileSync(file, 'utf8'))
  const sid = j.arrangement.scenes[0].id
  j.arrangement.texts = [{ id: 'T1', name: 'Title', kind: 'title', target: 'panel', scene: sid, panel: 3, start: 0, span: 2, x: 0.1, y: 0.1, w: 0.8, h: 0.3, blocks: [{ id: 'b1', text: 'HELLO' }], perBlock: 2, gap: 0, style: { font: 'Arial', size: 0.2, color: '#ffffff', weight: 700 } }]
  j.arrangement.layers = [{ id: 'L1', name: 'Box', target: 'panel', scene: sid, panel: 3, start: 0, duration: 2, shape: { kind: 'rect', fill: '#ff0000' }, x: 0.6, y: 0.6, w: 0.3, h: 0.3 }]
  writeFileSync(file, JSON.stringify(j))
  await app.open(file)
  const s0 = await app.ev(state)
  rec('project has the text and the overlay on panel 4', s0.texts.length === 1 && s0.layers.length === 1 && s0.panels.length === 4, s0)
  const c0 = await app.compare({ t: 1, tag: 'g1b-before' })
  rec('before: Preview vs export', c0.meanAbsDiff < 3, { mean: c0.meanAbsDiff, max: c0.maxDiff })
  const d = await app.ev(`
const r = await window.__mmOps.apply({ v: 1, label: 'g1b dup', ops: [{ id: 'd', op: 'panel.duplicate', args: { panel: 3 } }] }, 'user');
await new Promise((r) => setTimeout(r, 1200)); return { ok: r?.ok ?? r };`)
  const s1 = await app.ev(state)
  rec('duplicate: panel 5, text and overlay copied to panel index 4', s1.panels.length === 5 && s1.texts.length === 2 && s1.layers.length === 2 && s1.texts[1][1] === 4 && s1.layers[1][1] === 4, { d, s1 })
  await app.shot(path.join(shotsDir, 'g1b-after-duplicate.png'))
  const c1 = await app.compare({ t: 1, tag: 'g1b-after' })
  rec('after duplicate: Preview vs export (pixel difference)', c1.meanAbsDiff < 3, { mean: c1.meanAbsDiff, max: c1.maxDiff, over8: c1.pixelsOver8 })
  const ui = await app.ev(`return { body: document.body.innerText.includes('Panel 4 copy'), chips: [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^P5$/.test(e.textContent.trim())).length }`)
  rec('UI shows the copy (name / P5 chip)', ui.body || ui.chips > 0, ui)
  // undo
  const u = await app.ev(`
const b = [...document.querySelectorAll('button')].find((x) => /^undo/i.test((x.getAttribute('aria-label') || x.title || x.textContent || '').trim()));
if (b) b.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
await new Promise((r) => setTimeout(r, 900)); return { viaButton: !!b };`)
  const s2 = await app.ev(state)
  rec('one undo removes the copy, its text and overlay', s2.panels.length === 4 && s2.texts.length === 1 && s2.layers.length === 1, { u, s2 })
  // redo by re-applying, save, reopen
  await app.ev(`await window.__mmOps.apply({ v: 1, label: 'g1b dup', ops: [{ id: 'd', op: 'panel.duplicate', args: { panel: 3 } }] }, 'user'); await new Promise((r) => setTimeout(r, 1000)); return 1`)
  const saved = await app.ev(`const p = JSON.parse(JSON.stringify(window.__mmPreview.project)); return await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} })`)
  await app.open(file)
  const s3 = await app.ev(state)
  rec('save + reopen keeps panel 5, text and overlay', s3.panels.length === 5 && s3.texts.length === 2 && s3.layers.length === 2, { saved: !!saved, s3 })
  rec('reopened: layout count equals panel count (5)', s3.layout === 5, s3)
  await app.shot(path.join(shotsDir, 'g1b-reopened.png'))
  const ui2 = await app.ev(`return { name: document.body.innerText.includes('Panel 4 copy'), p5: [...document.querySelectorAll('*')].filter((e) => e.children.length === 0 && /^P5$/.test(e.textContent.trim())).length, tab: [...document.querySelectorAll('[role="tab"], .tab')].map((e) => e.textContent.trim()).slice(0, 12) }`)
  rec('reopened UI: copy name / P5 chip', ui2.name || ui2.p5 > 0, ui2)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'g1b-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
