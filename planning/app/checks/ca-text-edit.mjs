// check: oneoff owner=CA-text-edit retire-after=never
// CA-text-edit: Titles & text > "Edit by transcript": words shown from the stub transcript, click seeks, cut ripples, undo restores.
// Hooks (unpackaged + isolated data only): MM_TEST_TRANSCRIPT=1 (stub speech engine).
//   node planning/app/checks/ca-text-edit.mjs   (after npm run build)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const out = []
const log = (name, pass, detail) => {
  out.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail))
}
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));`
let app
try {
  const env = { MM_TEST_TRANSCRIPT: '1' }
  const empty = path.join(tmpdir(), 'mm-h1-empty-cwd')
  mkdirSync(empty, { recursive: true })
  app = await startFresh({ port: 9392, env, cwd: empty })
  const proj = await app.makeProject({ name: 'ca-text-edit', resolution: '1280x720', fps: 30, sceneLength: 3,
    panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'videos/clip01.mp4', mediaInfo: { width: 640, height: 360, naturalDuration: 3, kind: 'video' } }] })
  await app.open(proj)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('.view-tabs button')].find((x) => x.textContent.trim().startsWith('Library')); if (b) clk(b); await sleep(900); return !!b`)
  const lib = await app.makeLibrary(['videos/clip01.mp4'])
  log('library built', lib.total >= 1, lib)
  const ids = await app.ev(`const s = await window.api.library.snapshot(); return (s.assets ?? []).map((a) => a.id)`)
  await app.ev(`await window.api.library.analyseNow(${JSON.stringify(ids)}); return 1`).catch(() => {})
  let has = false
  for (let i = 0; i < 60 && !has; i++) {
    await wait(1000)
    const r = await app.ev(`return await window.api.text.transcriptSegments(${JSON.stringify(ids[0])})`).catch((e) => String(e))
    has = !!r?.segments?.length
  }
  log('stub transcript stored on the item', has)
  // The project media must carry the Library asset id (as items added from the Library do): patch the saved project and reopen it.
  const pj = JSON.parse(readFileSync(proj, 'utf8'))
  pj.media[0].assetId = ids[0]
  writeFileSync(proj, JSON.stringify(pj))
  await app.open(proj)
  await wait(1000)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced'); if (b) clk(b); await sleep(700); return !!b`)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('nav.home-tabs button')].find((x) => x.textContent.trim() === 'Video Studio'); if (b) clk(b); await sleep(1500); return !!b`)
  await app.ev(`${clickJs} const b = [...document.querySelectorAll('button, [role=tab]')].find((x) => /^Text\\b/.test(x.textContent.trim())); if (b) clk(b); await sleep(900); return !!b`)
  await app.ev(`${clickJs} const h = [...document.querySelectorAll('button, summary, [role=button]')].find((x) => /Titles & text/.test(x.textContent)); if (h) clk(h); await sleep(800); return !!h`)
  const diag = await app.ev(`${clickJs} const d = document.querySelector('[data-testid=transcript-details] summary'); if (d) clk(d); await sleep(900); return { details: !!d, tabs: [...document.querySelectorAll('button, [role=tab]')].map((x) => x.textContent.trim()).filter((t) => /text|title/i.test(t)).slice(0, 12), media: (window.__mmPreview?.project?.media ?? []).map((m) => ({ id: m.id, kind: m.kind, assetId: m.assetId })) }`)
  console.log('diag', JSON.stringify(diag))
  const panel = await app.ev(`const p = document.querySelector('[data-testid=transcript-panel]'); return { panel: !!p, words: p ? p.querySelectorAll('.transcript-word').length : 0, error: document.querySelector('[data-testid=transcript-error]')?.textContent ?? null, text: p?.innerText?.slice(0, 200) }`)
  log('transcript words are listed', panel.panel && panel.words >= 4, panel)
  await app.shot(path.join(shotsDir, 'ca-text-edit-panel.png'))
  const dur0 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  const sel = await app.ev(`${clickJs} const w = [...document.querySelectorAll('.transcript-word')]; clk(w[1]); await sleep(300); w[2].dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true })); await sleep(300); const cut = document.querySelector('[data-testid=transcript-cut]'); return { cutEnabled: cut && !cut.disabled, label: cut?.textContent }`)
  log('two words selected', sel.cutEnabled, sel)
  await app.ev(`${clickJs} clk(document.querySelector('[data-testid=transcript-cut]')); await sleep(800); return 1`)
  const dur1 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  log('cut shortens the montage', dur1 < dur0 - 0.1, { dur0, dur1 })
  await app.shot(path.join(shotsDir, 'ca-text-edit-cut.png'))
  await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return 1`)
  const dur2 = await app.ev(`return window.__mmPreview?.project?.arrangement?.duration`)
  log('undo restores the length', Math.abs(dur2 - dur0) < 0.01, { dur0, dur2 })
} catch (e) {
  log('check ran', false, String(e?.message ?? e))
} finally {
  await app?.stop()
}
const bad = out.filter((o) => !o.pass)
console.log(bad.length ? `FAILED ${bad.length}/${out.length}` : `ALL PASS ${out.length}`)
process.exit(bad.length ? 1 : 0)
