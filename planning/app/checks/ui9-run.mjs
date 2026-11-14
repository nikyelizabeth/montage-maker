// check: oneoff owner=ui9-run retire-after=never
// UI-9 Quick mode: novice walkthrough using only Quick steps, mode-switch identity, overwrite warning.
// Run (after npm run build): node planning/app/checks/ui9-run.mjs [1280|1920]
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const W = Number(process.argv[2] ?? 1920)
const H = W === 1280 ? 720 : 1080
const tag = `162-ui9-quick-${W}`
const out = (n) => path.join(shotsDir, `${tag}-${n}.png`)
const log = []
const note = (k, v) => { log.push([k, v]); console.log(k, typeof v === 'string' ? v : JSON.stringify(v)) }
const clickJs = `const clk = (el) => { for (const t of ['pointerdown','mousedown','pointerup','mouseup','click']) el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })) }; const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test((b.textContent || '').trim()));`

let app
const step = async (name, fn) => { try { await fn() } catch (e) { note('FAIL ' + name, String(e.message ?? e).slice(0, 300)) } }
const size = async () => { await app.ev(`window.resizeTo(${W}, ${H}); return 1`); await wait(900) }
const mode = (m) => app.ev(`${clickJs} const b = document.querySelector('[data-mode="${m}"]'); if (b) clk(b); await sleep(900); return !!b`)
const cur = () => app.ev(`const c = document.querySelector('nav.steps button.current'); return { current: c?.textContent.trim(), states: [...document.querySelectorAll('nav.steps button')].map((b) => b.className.replace('current','').trim() + ':' + b.textContent.trim()), visiblePanes: [...document.querySelectorAll('.quick-pane')].filter((p) => p.getBoundingClientRect().width > 0).map((p) => p.dataset.n) }`)
const clickBtn = (re) => app.ev(`${clickJs} const b = btn(${re}); if (b) clk(b); await sleep(700); return !!b`)

try {
  app = await startFresh({ port: W === 1280 ? 9378 : 9377 })
  await size()
  await mode('quick')
  await step('empty', async () => { note('empty', await cur()); await app.shot(out('0-empty')) })

  const panels = []
  for (let i = 0; i < 4; i++) panels.push({ rect: { x: (i % 2) / 2, y: Math.floor(i / 2) / 2, w: 0.5, h: 0.5 }, media: `images/photo${String(i + 1).padStart(2, '0')}.png` })
  const file = await app.makeProject({ name: 'ui9-novice', sceneLength: 2, panels })
  await app.open(file)
  await size()
  await mode('quick')
  await wait(1500)

  await step('step1', async () => { note('step1', await cur()); await app.shot(out('1-add-media')) })
  await step('mode-identity', async () => {
    const snap = `return JSON.stringify(window.__mmPreview?.project ?? null)`
    const a = await app.ev(snap)
    await mode('advanced'); await mode('quick'); await mode('advanced'); await mode('quick')
    const b = await app.ev(snap)
    note('mode-switch-project-identical', { identical: a === b && a !== 'null', bytes: a.length })
  })
  await step('next-to-2', async () => { await clickBtn('/^Next/'); note('step2', await cur()); await app.shot(out('2-layout')) })
  await step('look', async () => {
    const r = await app.ev(`${clickJs}
const before = JSON.stringify(window.__mmPreview?.project?.render);
const b = [...document.querySelectorAll('.quick-looks .layout-choice')].find((x) => /Side by side/.test(x.textContent)); if (b) clk(b); await sleep(700);
const confirm = document.querySelector('.quick-confirm')?.innerText ?? null;
return { before: before?.length, confirm }`)
    note('look-click', r)
    await app.shot(out('2b-confirm'))
    await clickBtn('/^Keep my settings/')
    const kept = await app.ev(`return { still: !document.querySelector('.quick-confirm'), render: JSON.stringify(window.__mmPreview?.project?.render).length }`)
    note('kept', kept)
    await clickBtn('/Side by side/')
    await clickBtn('/^Apply this look/')
    note('applied', await app.ev(`return { status: document.querySelector('.quick-applied')?.innerText ?? null, template: JSON.stringify(window.__mmPreview?.project?.render?.template) }`))
    await clickBtn('/^Undo$/')
    note('undone', await app.ev(`return { template: JSON.stringify(window.__mmPreview?.project?.render?.template) }`))
    await app.shot(out('2c-undone'))
  })
  await step('step3', async () => { await clickBtn('/^Next/'); note('step3', await cur()); await app.shot(out('3-music')) })
  await step('step4', async () => { await clickBtn('/^Next/'); await wait(1500); note('step4', await cur()); await app.shot(out('4-preview')) })
  await step('step5', async () => { await clickBtn('/^Next/'); note('step5', await cur()); await app.shot(out('5-export')) })
  await step('export', async () => {
    const r = await app.ev(`${clickJs}
const before = (await window.api.jobs.list()).length;
btn(/^Export video/)?.click(); await sleep(1500);
const dlg = document.querySelector('.modal.export-dialog') ?? document.querySelector('.modal');
const go = dlg && [...dlg.querySelectorAll('button.primary')].find((b) => /^Export/.test(b.textContent.trim()));
if (!go || go.disabled) return { started: false, text: dlg?.innerText?.slice(0, 300) };
go.click();
for (let i = 0; i < 60; i++) {
  await sleep(1000);
  const m = document.querySelector('.modal'); const alt = m && btn(/keep both|new name|rename/i, m); if (alt) alt.click();
  const jobs = await window.api.jobs.list();
  if (jobs.length > before && ['done', 'failed', 'error'].includes(jobs[jobs.length - 1].status)) return { started: true, status: jobs[jobs.length - 1].status };
  if (/Done!/.test(document.querySelector('.modal')?.innerText ?? '')) return { started: true, status: 'done' };
}
return { started: true, status: 'timeout' };`, 120000)
    note('export', r)
    await app.shot(out('6-exported'))
  })
} finally {
  writeFileSync(path.join(shotsDir, `${tag}-log.json`), JSON.stringify(log, null, 1))
  if (app) await app.stop()
}
