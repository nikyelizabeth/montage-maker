// check: oneoff owner=ux-export-versions retire-after=never
// UX-export-several-versions (3514nbb) cp3, real app, isolated data (lib/fresh.mjs; the project is a temp copy):
// a 1080p 1-panel photo project with music; the Export window shows "Also make" (Smaller 720p copy, Vertical 9:16 crop)
// for the whole montage and keeps it disabled (ticks kept, reason in its "i") for a Part (3514nbb1a); with both ticked the estimate says "Made together" for each file; the export
// writes the main file + "(720p)" + "(vertical)" next to it, each decodes completely at its own size.
// Shots: planning/app/shots/ux-export-versions-<theme>-<size>.png (group + estimate rows, every theme).
// Run (after `npm run build`): powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-export-versions.mjs [1366x768|1440x900] [themes]
import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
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
const ffprobe = path.join(process.cwd(), 'vendor', 'ffmpeg', 'ffprobe.exe')
const probe = (file) =>
  execFileSync(ffprobe, ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,nb_read_frames', '-of', 'csv=p=0:s=x', file], { encoding: 'utf8', windowsHide: true }).trim()
const decodes = (file) => {
  try {
    execFileSync(ff, ['-hide_banner', '-v', 'error', '-xerror', '-i', file, '-f', 'null', '-'], { windowsHide: true })
    return true
  } catch {
    return false
  }
}

const app = await startFresh({ port: 9524, env: { MM_TEST_WINDOW_SIZE: size } })
const look = (t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const openExport = () =>
  app.ev(`const b = document.querySelector('.studio-export-btn') ?? [...document.querySelectorAll('button')].find((x) => /^Export( video)?$/.test(x.textContent.trim())); b?.click();
    for (let i = 0; i < 20 && !document.querySelector('.ui-dialog.export-window'); i++) await new Promise((r) => setTimeout(r, 200));
    return !!document.querySelector('.ui-dialog.export-window')`)
/** The "Also make" group: its boxes, whether it is in view. */
const group = () =>
  app.ev(`const d = document.querySelector('.ui-dialog.export-window'); const g = d?.querySelector('[data-testid="export-also-make"]');
    if (!g) return { shown: false };
    g.scrollIntoView({ block: 'center' }); await new Promise((x) => setTimeout(x, 300));
    const r = g.getBoundingClientRect();
    const tip = g.querySelector('legend button.info-tip'); let why = null;
    if (tip) { tip.click(); await new Promise((x) => setTimeout(x, 300)); why = document.querySelector('.info-pop')?.textContent ?? null; tip.click(); await new Promise((x) => setTimeout(x, 200)) }
    return { shown: true, disabled: g.disabled, why, legend: g.querySelector('legend')?.textContent ?? '', boxes: [...g.querySelectorAll('.ui-field')].map((f) => ({ label: f.querySelector('label')?.textContent, on: f.querySelector('input')?.checked, disabled: f.querySelector('input')?.disabled })), visible: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight }`)
const tick = (kind) =>
  app.ev(`const i = document.querySelector('[data-testid="export-also-${kind}"]'); if (!i) return false; if (!i.checked) i.click(); await new Promise((x) => setTimeout(x, 300)); return i.checked`)
const scope = (label) =>
  app.ev(`const d = document.querySelector('.ui-dialog.export-window'); const b = [...d.querySelectorAll('button, [role="radio"]')].find((x) => x.textContent.trim() === ${JSON.stringify(label)}); b?.click(); await new Promise((x) => setTimeout(x, 400)); return !!b`)
/** Estimate details opened, waiting for a fresh estimate; the strategy row's text. */
const details = () =>
  app.ev(`const d = document.querySelector('.ui-dialog.export-window'); if (!d) return null;
    await new Promise((x) => setTimeout(x, 800));
    for (let i = 0; i < 60 && !/≈/.test(d.querySelector('[data-testid="export-foot-estimate"]')?.textContent ?? ''); i++) await new Promise((x) => setTimeout(x, 200));
    if (!d.querySelector('[data-testid="export-estimate-panel"]')) [...d.querySelectorAll('[data-testid="export-foot-estimate"] button')].find((b) => /Estimate details/.test(b.textContent))?.click();
    for (let i = 0; i < 30 && !d.querySelector('[data-testid="export-estimate-panel"]'); i++) await new Promise((x) => setTimeout(x, 200));
    for (let i = 0; i < 40 && (d.querySelector('[data-testid="export-estimate-panel"].updating') || !/720p copy/.test(d.querySelector('[data-testid="export-estimate-strategy"]')?.textContent ?? '')); i++) await new Promise((x) => setTimeout(x, 250));
    const row = d.querySelector('[data-testid="export-estimate-strategy"]');
    const reasons = [];
    for (const tip of row?.querySelectorAll('button.info-tip') ?? []) { tip.click(); await new Promise((x) => setTimeout(x, 300)); reasons.push(document.querySelector('.info-pop')?.textContent ?? null); tip.click(); await new Promise((x) => setTimeout(x, 200)) }
    const length = d.querySelector('.estimate-summary dd')?.textContent?.replace(/\\s+/g, ' ').trim() ?? null;
    return { text: row?.textContent ?? null, reasons, length, encoder: length?.split(' · ').pop()?.trim() ?? null, summary: d.querySelector('[data-testid="export-summary"] .export-summary-line')?.textContent ?? null, foot: d.querySelector('[data-testid="export-foot-estimate"]')?.textContent ?? null, button: d.querySelector('.ui-dialog-actions button.primary')?.textContent ?? null }`)
/** 3514nbb1a: the summary names the estimate's encoder; "Video length" lists each file's size; sizes say they are the total. */
const truthful = (tag, est) => {
  check(`${tag}: summary line ends with the estimate's encoder "${est?.encoder}"`, !!est?.encoder && !!est?.summary && est.summary.trim().endsWith(est.encoder), { summary: est?.summary, encoder: est?.encoder })
  check(`${tag}: "Video length" lists 1920×1080, 1280×720, 608×1080`, /3 videos · 0:03 each · 1920×1080, 1280×720, 608×1080 · 30 fps/.test(est?.length ?? ''), est?.length)
  check(`${tag}: footer and summary size say "for 3 files"`, /≈ [^·]+ for 3 files/.test(est?.foot ?? '') && /≈ [^·]+ for 3 files/.test(est?.summary ?? ''), { foot: est?.foot, summary: est?.summary })
}

try {
  await wait(1500)
  execFileSync(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=4', '-ac', '2', app.path('mix.wav')], { windowsHide: true })
  const file = await app.makeProject({ name: 'Harbour Lights', resolution: '1920x1080', sceneLength: 3, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const outDir = app.path('export')
  await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(outDir)} }); return true`)
  await app.open(file)
  check('export window opens', await openExport())

  const g0 = await group()
  check('"Also make" shown for the whole montage with both choices, unticked', g0.shown && /Also make/.test(g0.legend) && !g0.disabled && JSON.stringify(g0.boxes) === JSON.stringify([{ label: 'Smaller 720p copy', on: false, disabled: false }, { label: 'Vertical 9:16 crop', on: false, disabled: false }]), g0)
  check('720p ticked', await tick('scale'))
  check('vertical ticked', await tick('vertical'))
  await scope('Part')
  const gPart = await group()
  check(
    'Part: group stays, disabled, ticks kept, reason in its "i" (3514nbb1a)',
    gPart.shown && gPart.disabled && gPart.boxes?.length === 2 && gPart.boxes.every((b) => b.on && b.disabled) && /whole montage is exported as one file/.test(gPart.why ?? ''),
    gPart
  )
  const partButton = await app.ev(`const d = document.querySelector('.ui-dialog.export-window'); return d?.querySelector('.ui-dialog-actions button.primary')?.textContent ?? null`)
  check('Part: the kept ticks make no extra files (button is not "Export 3 files")', !/Export 3 files/.test(partButton ?? ''), partButton)
  if (await scope('Each panel')) {
    const gPanel = await group()
    check('Each panel: group stays, disabled, reason in its "i"', gPanel.shown && gPanel.disabled && /whole montage/.test(gPanel.why ?? ''), gPanel)
  }
  await scope('Whole')
  const g1 = await group()
  check('group in view at this size', g1.shown && g1.visible, g1)
  /** Exports from the open window; checks the newest job's three files (main, 720p, vertical) at their sizes. */
  const exportAndCheck = async (tag) => {
    const done = await app.ev(`const before = (await window.api.jobs.list()).length; const d = document.querySelector('.ui-dialog.export-window');
      d?.querySelector('.ui-dialog-actions button.primary')?.click();
      for (let i = 0; i < 1200; i++) {
        await new Promise((r) => setTimeout(r, 250));
        const c = document.querySelector('[role="alertdialog"] button.primary, .modal button.primary'); if (c && /Replace|Export|Continue/.test(c.textContent)) c.click();
        const jobs = await window.api.jobs.list();
        if (jobs.length > before && jobs.every((j) => ['done', 'failed', 'cancelled'].includes(j.status))) return jobs.map((j) => ({ status: j.status, title: j.title, outputs: j.outputs, error: j.error ?? null, createdAt: j.createdAt ?? 0 }));
      }
      return 'timeout'`, 330000)
    const job = Array.isArray(done) ? [...done].sort((a, b) => b.createdAt - a.createdAt)[0] : null
    check(`${tag}: export finished`, job?.status === 'done', done)
    const outs = job?.outputs ?? []
    check(`${tag}: three files: main, (720p), (vertical)`, outs.length === 3 && / \(720p\)\.mp4$/.test(outs[1]) && / \(vertical\)\.mp4$/.test(outs[2]) && outs.every((o) => existsSync(o)), outs)
    const want = ['1920x1080', '1280x720', '608x1080']
    outs.forEach((o, i) => {
      const p = existsSync(o) ? probe(o) : ''
      const [w, h, frames] = p.split('x')
      check(`${tag}: ${path.basename(o)}: ${want[i]}, 90 frames, every frame decodes`, `${w}x${h}` === want[i] && Number(frames) === 90 && decodes(o), p)
    })
  }

  // 1) This PC's default encoder. A graphics card encoder makes the versions one after another (manager decision 3514nb).
  const est = await details()
  const gpu = /graphics card/.test(est?.reasons?.[1] ?? '')
  check(
    'default encoder: a row per file with a truthful plan',
    est && /Video: /.test(est.text ?? '') && /720p copy: /.test(est.text ?? '') && /Vertical 9:16: /.test(est.text ?? '') &&
      (gpu ? /720p copy: Rendered/.test(est.text) && est.reasons.slice(1).every((r) => /one version at a time/.test(r)) : /720p copy: Made together/.test(est.text)),
    est
  )
  check('Export button counts 3 files', /Export 3 files/.test(est?.button ?? ''), est?.button)
  truthful(gpu ? 'graphics card' : 'default encoder', est)
  await exportAndCheck(gpu ? 'graphics card, one after another' : 'default encoder')

  // 2) The CPU encoder (Settings › Performance › Custom › CPU): made together in one pass.
  await app.ev(`const s = await window.api.getSettings(); await window.api.setSettings({ ...s, performance: { ...s.performance, mode: 'custom', encoder: 'cpu' } }); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.open(file)
  check('export window opens again (CPU encoder)', await openExport())
  // (Reopening the project file starts the Export window from its defaults again.)
  await tick('scale')
  await tick('vertical')
  const g2 = await group()
  check('both ticked again', g2.shown && g2.boxes?.every((b) => b.on), g2)
  const est2 = await details()
  check(
    'CPU encoder: every row "Made together", reason "3 versions are made from one pass over the panels."',
    est2 && /Video: Made together/.test(est2.text ?? '') && /720p copy: Made together/.test(est2.text ?? '') && /Vertical 9:16: Made together/.test(est2.text ?? '') &&
      est2.reasons.every((r) => r === '3 versions are made from one pass over the panels.'),
    est2
  )
  truthful('CPU encoder', est2)
  check('CPU encoder: summary names the CPU, never "graphics card"', /CPU/.test(est2?.encoder ?? '') && !/graphics card/.test(est2?.summary ?? ''), est2?.summary)
  for (const t of THEMES) {
    await look(t)
    await group()
    const f = path.join(shotsDir, `ux-export-versions-${t.id}-${size}.png`)
    await app.shot(f)
    shots.push(f)
  }
  await look(THEMES[0])
  await exportAndCheck('CPU, made together')
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  writeFileSync(path.join(shotsDir, `ux-export-versions-${size}.json`), JSON.stringify({ at: new Date().toISOString(), size, shots, results }, null, 1))
  console.log(JSON.stringify({ size, shots: shots.length, pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
