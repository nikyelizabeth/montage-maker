// check: oneoff owner=ux-export-estimate-strategy retire-after=never
// UX-export-estimate-why-this-strategy (3514nab) cp2/cp3, real app, isolated data (lib/fresh.mjs):
// a 1-panel photo project with music (mix A) is exported once through the Export window (estimate "Rendered");
// then only the music is changed (mix B), the project reopened and the Export window shows "How it's made: Reused picture"
// with the planner's reason behind its "i". Shots of the estimate details in every theme:
//   planning/app/shots/ux-export-strategy-<theme>-<size>.png (+ ux-export-strategy-full-mirage-<size>.png, the first export).
// Run (after `npm run build`): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-export-estimate-strategy.mjs [1366x768|1440x900] [themes]
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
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
const ff = path.join(process.cwd(), 'vendor', 'ffmpeg', 'ffmpeg.exe')

const app = await startFresh({ port: 9523, env: { MM_TEST_WINDOW_SIZE: size } })
const look = (t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const openExport = () =>
  app.ev(`const b = document.querySelector('.studio-export-btn') ?? [...document.querySelectorAll('button')].find((x) => /^Export( video)?$/.test(x.textContent.trim())); b?.click();
    for (let i = 0; i < 20 && !document.querySelector('.ui-dialog.export-window'); i++) await new Promise((r) => setTimeout(r, 200));
    return !!document.querySelector('.ui-dialog.export-window')`)
/** Opens "Estimate details", waits for the estimate, scrolls the strategy row into view; returns what the row says. */
const details = (keepOpen = false) =>
  app.ev(`const keepOpen = ${keepOpen}; const d = document.querySelector('.ui-dialog.export-window'); if (!d) return null;
    for (let i = 0; i < 50 && !/≈/.test(d.querySelector('[data-testid="export-foot-estimate"]')?.textContent ?? ''); i++) await new Promise((x) => setTimeout(x, 200));
    if (!d.querySelector('[data-testid="export-estimate-panel"]')) [...d.querySelectorAll('[data-testid="export-foot-estimate"] button')].find((b) => /Estimate details/.test(b.textContent))?.click();
    for (let i = 0; i < 30 && !d.querySelector('[data-testid="export-estimate-panel"]'); i++) await new Promise((x) => setTimeout(x, 200));
    for (let i = 0; i < 30 && d.querySelector('[data-testid="export-estimate-panel"].updating'); i++) await new Promise((x) => setTimeout(x, 200));
    const row = d.querySelector('[data-testid="export-estimate-strategy"]');
    (row ?? d.querySelector('[data-testid="export-estimate-panel"]'))?.scrollIntoView({ block: 'center' });
    await new Promise((x) => setTimeout(x, 300));
    const tip = row?.querySelector('button.info-tip');
    let reason = null;
    if (tip) { tip.click(); await new Promise((x) => setTimeout(x, 400)); reason = document.querySelector('.info-pop')?.textContent ?? null; if (!keepOpen) { tip.click(); await new Promise((x) => setTimeout(x, 300)) } }
    const dt = row?.closest('dd')?.previousElementSibling?.textContent ?? null;
    const r = row?.getBoundingClientRect();
    const cs = row ? getComputedStyle(row) : null;
    return { text: row?.textContent ?? null, dt, reason, tipLabel: tip?.getAttribute('aria-label') ?? null, visible: !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight, color: cs?.color ?? null }`)
const closeExport = () =>
  app.ev(`const b = [...document.querySelectorAll('.ui-dialog-actions button')].find((e) => e.textContent.trim() === 'Cancel'); b?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)

try {
  await wait(1500)
  for (const [k, hz] of [['A', 440], ['B', 660]])
    execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=${hz}:sample_rate=48000:duration=4`, '-ac', '2', app.path(`mix${k}.wav`)], { windowsHide: true })
  const file = await app.makeProject({ name: 'Sunset Session', sceneLength: 3, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const withMix = (k) => {
    const p = JSON.parse(readFileSync(file, 'utf8'))
    p.audio = [{ id: 'mix', path: app.path(`mix${k}.wav`), name: `mix${k}.wav`, duration: 4 }]
    writeFileSync(file, JSON.stringify(p))
  }
  const outDir = app.path('export')
  await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(outDir)} }); return true`)

  // 1) First export with mix A, through the Export window.
  withMix('A')
  await app.open(file)
  check('export window opens (mix A)', await openExport())
  const first = await details()
  check('first export: "How it\'s made: Rendered"', first && first.dt === 'How it’s made' && /^Rendered/.test(first.text ?? '') && /new or changed/.test(first.reason ?? ''), first)
  await look(THEMES[0])
  const f0 = path.join(shotsDir, `ux-export-strategy-full-mirage-${size}.png`)
  await app.shot(f0)
  shots.push(f0)
  const started = await app.ev(`const d = document.querySelector('.ui-dialog.export-window');
    const b = d?.querySelector('[data-testid="render-start"]') ?? d?.querySelector('.ui-dialog-actions button.primary'); b?.click();
    for (let i = 0; i < 1200; i++) {
      await new Promise((r) => setTimeout(r, 250));
      const c = document.querySelector('[role="alertdialog"] button.primary, .modal button.primary'); if (c && /Replace|Export|Continue/.test(c.textContent)) c.click();
      const jobs = await window.api.jobs.list();
      if (jobs.length && jobs.every((j) => ['done', 'failed', 'cancelled'].includes(j.status))) return jobs.map((j) => j.status);
    }
    return 'timeout'`, 330000)
  check('first export finished through the Export window', Array.isArray(started) && started.includes('done'), started)

  // 2) Only the music changes: reopen, Export window says "Reused picture".
  withMix('B')
  await app.open(file)
  check('export window opens (mix B)', await openExport())
  const second = await details()
  check('only the sound changed: "How it\'s made: Reused picture" with the planner reason', second && /^Reused picture/.test(second.text ?? '') && /only the sound is added, nothing is re-encoded/.test(second.reason ?? ''), second)
  check('the row is in view and the "i" names it', second && second.visible && second.tipLabel === 'About how this export is made', second)
  for (const t of THEMES) {
    await look(t)
    const f = path.join(shotsDir, `ux-export-strategy-${t.id}-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await look(THEMES[0])
  // The reason in its "i" popover (pinned open), Mirage.
  const pinned = await details(true)
  check('popover shows the reason when pinned', /nothing is re-encoded/.test(pinned?.reason ?? ''), pinned?.reason)
  const fp = path.join(shotsDir, `ux-export-strategy-popover-mirage-${size}.png`)
  await app.shot(fp)
  shots.push(fp)
  await closeExport()
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  writeFileSync(path.join(shotsDir, `ux-export-strategy-${size}.json`), JSON.stringify({ at: new Date().toISOString(), size, shots, results }, null, 1))
  console.log(JSON.stringify({ size, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
