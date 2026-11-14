// check: oneoff owner=162-qa3-journeys retire-after=1.6.2
// QA3c: DAW journeys 2 and 5. node planning/app/checks/162-qa3-journeys.mjs (after npm run build)
import { readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v).slice(0, 700)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) };`
const shot = (n) => path.join(shotsDir, `162-qa3-${n}.png`)
const musicRe = `/piano roll|mixer|music studio|arrang|plugin|daw\\b|midi|synth|sampler|record(ing)? input/i`
let app
const step = async (name, fn) => { try { await fn() } catch (e) { note('FAIL ' + name, String(e.message ?? e).slice(0, 300)) } }
const view = (v) => app.ev(`${clickJs} const b = [...document.querySelectorAll('button')].find((x) => (x.closest('.view-tabs') || x.closest('[role="tablist"]') || x.closest('nav')) && x.textContent.trim().startsWith('${v}')); if (b) clk(b); await new Promise((r) => setTimeout(r, 1000)); return !!b`)
const probe = () => app.ev(`const t = document.body.innerText.replace(/\\s+/g,' '); const tabs = [...document.querySelectorAll('.view-tabs button')].map((b) => b.textContent.trim()); const m = t.match(${musicRe}); const btns = [...document.querySelectorAll('button')].map((b) => b.textContent.trim() + '|' + (b.title||'') + '|' + (b.getAttribute('aria-label')||'')).filter((s) => ${musicRe}.test(s)); return { tabs, musicText: m ? m[0] : null, musicButtons: btns.slice(0, 8), hub: t.includes('New Video / Montage Project'), head: t.slice(0, 260) }`)

try {
  const t0 = Date.now()
  app = await startFresh({ port: 9395 })
  note('startup-ms', Date.now() - t0)
  // Journey 2: video-only first launch, many items.
  const dir = path.join(process.cwd(), 'planning', 'spikes', 'tm', 'many')
  const files = readdirSync(dir).filter((f) => /\.png$/i.test(f)).slice(0, 3000).map((f) => path.join(dir, f))
  note('many-files', files.length)
  await step('j2-first-screen', async () => {
    note('j2-first-screen', await probe())
    await app.shot(shot('j2-first'))
  })
  await step('j2-import', async () => {
    const t = Date.now()
    const r = await app.ev(`await window.api.library.create(); const n = await window.api.library.import(${JSON.stringify(files)}, 'copy', null, false, 'keep'); for (let i = 0; i < 120; i++) { const s = await window.api.library.snapshot(); const c = (s.assets ?? s.items ?? []).length; if (c >= ${files.length} * 0.99) return { n, c }; await new Promise((r) => setTimeout(r, 1000)) } const s = await window.api.library.snapshot(); return { n, c: (s.assets ?? s.items ?? []).length, timeout: true }`, 200000)
    note('j2-import', { ...r, ms: Date.now() - t })
  })
  await step('j2-views', async () => {
    for (const v of ['Library', 'Montage']) {
      const t = Date.now()
      const ok = await view(v)
      note('j2-' + v, { ok, ms: Date.now() - t, ...(await probe()) })
      await app.shot(shot('j2-' + v.toLowerCase()))
    }
  })
  // Journey 5: no project; Library, Player, Browser; then create a project without restart.
  await step('j5', async () => {
    note('j5-views', await app.ev(`return [...document.querySelectorAll('.view-tabs button')].map((b) => b.textContent.trim())`))
    for (const v of ['Library', 'Browser', 'Jobs', 'Documents']) {
      const ok = await view(v)
      if (!ok) { note('j5-' + v, 'no such tab'); continue }
      note('j5-' + v, { ok, ...(await probe()) })
      await app.shot(shot('j5-' + v.toLowerCase()))
    }
    note('j5-player-api', await app.ev(`return Object.keys(window.api).filter((k) => /player/i.test(k))`))
  })
  await step('j5-create', async () => {
    const r = await app.ev(`${clickJs} const t0 = document.body.innerText; const b = [...document.querySelectorAll('button')].find((x) => /New Video \\/ Montage Project|New project/i.test(x.textContent)); if (b) clk(b); await new Promise((r) => setTimeout(r, 1500)); const p = window.__mmPreview?.project; return { clicked: !!b, hasProject: !!p, panels: p?.arrangement?.scenes?.[0]?.panels?.length ?? null }`)
    note('j5-create', r)
    await app.shot(shot('j5-created'))
    note('j5-after', await probe())
    // Library still works after creating, same session.
    await view('Library')
    note('j5-library-after', await app.ev(`const s = await window.api.library.snapshot(); return { assets: (s.assets ?? s.items ?? []).length, cards: document.querySelectorAll('.lib-card, [data-asset-id], .asset-card').length }`))
    await app.shot(shot('j5-library-after'))
  })
} catch (e) { note('FAIL', String(e.message ?? e)) } finally {
  writeFileSync(path.join(shotsDir, '162-qa3-journeys-log.json'), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
