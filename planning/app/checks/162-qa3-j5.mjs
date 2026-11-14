// check: oneoff owner=162-qa3-j5 retire-after=1.6.2
// QA3c journey 5: Library/Browser without a project, then create a project (hub button and File > New) without restart.
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 600)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const shot = (n) => path.join(shotsDir, `162-qa3-${n}.png`)
let app
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('${v}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 1000)); return !!b`)
const state = () => app.ev(`const t = document.body.innerText.replace(/\\s+/g,' '); const p = window.__mmPreview?.project; return { hub: t.includes('New Video / Montage Project'), media: p?.media?.length ?? null, scenes: p?.arrangement?.scenes?.length ?? null, active: [...document.querySelectorAll('.view-tabs button')].filter((b) => b.className.includes('active') || b.getAttribute('aria-selected') === 'true').map((b) => b.textContent.trim()) }`)
try {
  app = await startFresh({ port: 9396 })
  await app.makeLibrary(['images/photo01.png', 'images/photo02.png', 'videos/clip01.mp4'])
  await app.restart({ graceful: true })
  await new Promise((r) => setTimeout(r, 2500))
  note('start', await state())
  await view('Library'); note('library', await state()); await app.shot(shot('j5b-library'))
  await view('Browser'); note('browser', await state()); await app.shot(shot('j5b-browser'))
  // File > New project
  const r = await app.ev(`${clickJs} const f = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => x.textContent.trim() === 'File'); if (f) clk(f); await new Promise((r) => setTimeout(r, 600)); const n = [...document.querySelectorAll('button, [role="menuitem"]')].find((x) => /^New project/i.test(x.textContent.trim())); if (n) clk(n); await new Promise((r) => setTimeout(r, 1500)); return { file: !!f, newItem: !!n }`)
  note('file-new', r)
  note('after-new', await state()); await app.shot(shot('j5b-after-new'))
  const imp = await app.ev(`const p = window.__mmPreview?.project; return { hasProject: !!p, scenes: p?.arrangement?.scenes?.length ?? null }`)
  note('project', imp)
  await view('Library'); note('library-after', await app.ev(`const s = await window.api.library.snapshot(); return { assets: (s.assets ?? s.items ?? []).length, cards: document.querySelectorAll('.lib-card, [data-asset-id], .asset-card').length }`)); await app.shot(shot('j5b-library-after'))
  await view('Montage'); note('montage-after', await state()); await app.shot(shot('j5b-montage-after'))
} catch (e) { note('FAIL', String(e.message ?? e)) } finally {
  writeFileSync(path.join(shotsDir, '162-qa3-j5-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
