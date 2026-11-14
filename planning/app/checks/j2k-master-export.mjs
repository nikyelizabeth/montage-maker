// check: oneoff owner=j2k-master-export retire-after=never
// FEATURE-jpeg2000-master-export (3514mb) cp2: Export video › Advanced › Format "JPEG 2000 master" with its options, in every
// theme, the X′Y′Z′ reason line, then one real sequence export and one MXF export (files checked with ffprobe).
// Shots: planning/app/shots/j2k-master-<theme>-<size>.png, j2k-master-xyz-<size>.png (READ them).
// Run: node planning/app/checks/j2k-master-export.mjs [1366x768|1440x900] [--export]   (after `npm run build`)
import path from 'node:path'
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const size = process.argv.find((a) => /^\d+x\d+$/.test(a)) ?? '1366x768'
const doExport = process.argv.includes('--export')
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
const ffprobe = path.join(process.cwd(), 'vendor', 'ffmpeg', 'ffprobe.exe')
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const look = (app, t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
const probe = (file, what) => spawnSync(ffprobe, ['-v', 'error', '-count_packets', '-show_entries', what, '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout.trim().replace(/\r\n/g, '\n')

// --measure=seq-lossless,mxf-vl,…: cp3 — real exports of a 60 s 1920x1080 25 fps timeline (2x2 test photos), whole job timed.
const measure = process.argv.find((a) => a.startsWith('--measure='))?.slice(10).split(',')
if (measure) {
  const app = await startFresh({ port: 9494, env: { MM_TEST_WINDOW_SIZE: size } })
  try {
    const q = (x, y, m) => ({ rect: { x, y, w: 0.5, h: 0.5 }, media: `images/${m}.png` })
    const file = await app.makeProject({ name: 'j2k-measure', resolution: '1920x1080', fps: 25, sceneLength: 60, panels: [q(0, 0, 'photo01'), q(0.5, 0, 'photo02'), q(0, 0.5, 'photo03'), q(0.5, 0.5, 'photo04')] })
    await app.open(file)
    await wait(1500)
    await app.ev(`const p = JSON.parse(JSON.stringify(window.__mmPreview.project)); p.render.format = 'j2k-master'; await window.api.saveProject(p, { filePath: ${JSON.stringify(file)} }); return true`)
    await app.open(file)
    const outDir = app.path('measure')
    for (const v of measure) {
      const j2k = { mode: v.endsWith('-vl') ? 'visually-lossless' : 'lossless', depth: 12, colour: 'rgb', wrapper: v.startsWith('mxf') ? 'mxf' : 'sequence', fileType: 'jp2' }
      const t0 = Date.now()
      const res = await app.ev(`
        const s = await window.api.getSettings(); await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(outDir)} });
        const project = JSON.parse(JSON.stringify(window.__mmPreview.project));
        if (project.render.format !== 'j2k-master') return { status: 'wrong format ' + project.render.format };
        const id = await window.api.addRenderJob(project, [], { scope: 'full', name: ${JSON.stringify(`M ${v}`)}, collision: 'replace', j2k: ${JSON.stringify(j2k)} });
        let job = null;
        for (let i = 0; i < 1100; i++) { await new Promise((r) => setTimeout(r, 500)); job = (await window.api.jobs.list()).find((j) => j.id === id); if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break; }
        return { status: job?.status ?? null, error: job?.error ?? null, out: job?.outputs?.[0] ?? null }`, 590000)
      const ms = Date.now() - t0
      const out = res.out
      const bytes = !out || !existsSync(out) ? 0 : j2k.wrapper === 'mxf' ? statSync(out).size : readdirSync(out).reduce((n, f) => n + statSync(path.join(out, f)).size, 0)
      const n = out && j2k.wrapper === 'sequence' && existsSync(out) ? readdirSync(out).length : null
      check(`measure ${v}`, res.status === 'done', { ...res, files: n, seconds: +(ms / 1000).toFixed(1), fps: +(1500 / (ms / 1000)).toFixed(1), MB: +(bytes / 1e6).toFixed(1), MBperFrame: +(bytes / 1e6 / 1500).toFixed(3) })
      if (out && existsSync(out)) rmSync(out, { recursive: true, force: true })
    }
  } catch (e) {
    check('script error', false, String(e?.stack ?? e))
  } finally {
    await app.stop()
    console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
    process.exit(results.every((r) => r.pass) ? 0 : 1)
  }
}

const app = await startFresh({ port: 9493, env: { MM_TEST_WINDOW_SIZE: size } })
try {
  const file = await app.makeProject({ name: 'j2k-master', resolution: '1280x720', fps: 25, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  await app.open(file)
  await wait(1500)
  await app.ev(`const b = [...document.querySelectorAll('button')].find((x) => /Export video/.test(x.textContent)); if (b) b.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
  await app.ev(`document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  const pick = await app.ev(`
    const row = [...document.querySelectorAll('.format-list label.format-row')].find((l) => /JPEG 2000 master/.test(l.textContent));
    if (!row) return { found: false, rows: [...document.querySelectorAll('.format-list label')].map((l) => l.textContent.slice(0, 40)) };
    const input = row.querySelector('input'); input.click(); await new Promise((r) => setTimeout(r, 600));
    const opts = document.querySelector('[data-testid="j2k-options"]');
    return { found: true, disabled: input.disabled, checked: input.checked, options: !!opts, text: opts?.innerText ?? '', format: window.__mmPreview.project.render.format,
      quality: [...(opts?.closest('section')?.querySelectorAll('label.field > span') ?? [])].some((s) => s.textContent === 'Quality') }`)
  check('Advanced format list has JPEG 2000 master (enabled) and selecting it shows its options instead of Quality', pick.found && !pick.disabled && pick.checked && pick.options && !pick.quality && pick.format === 'j2k-master', pick)
  const normal = await app.ev(`document.querySelector('[data-testid="export-view-normal"]')?.click(); await new Promise((r) => setTimeout(r, 400));
    const t = (document.querySelector('.modal.export-dialog') ?? document.body).innerText; document.querySelector('[data-testid="export-view-advanced"]')?.click(); await new Promise((r) => setTimeout(r, 400));
    return { mentionsJ2kOption: /Visually lossless|Image sequence/.test(t) }`)
  check('Normal view shows no JPEG 2000 options', !normal.mentionsJ2kOption, normal)
  // 3514mb1a: labelled rows ("Quality", "Save as", Bit depth, Colour, Picture files), labels on one line, controls start at one x.
  const grid = await app.ev(`const rows = [...document.querySelectorAll('[data-testid="j2k-options"] > .field')];
    return rows.map((f) => { const s = f.querySelector(':scope > span'); const c = f.querySelector(':scope > select, :scope > [role="tablist"]'); const sr = s.getBoundingClientRect();
      return { label: s.textContent, labelLines: Math.round(sr.height / parseFloat(getComputedStyle(s).lineHeight || '16')), x: Math.round(c.getBoundingClientRect().left), aria: c.getAttribute('aria-label') } })`)
  const labels = grid.map((r) => r.label).join('|')
  check('J2K rows labelled Quality | Save as | Bit depth | Colour | Picture files, matching aria-labels', labels === 'Quality|Save as|Bit depth|Colour|Picture files' && grid.every((r) => r.aria === r.label), grid)
  check('labels on one line and every control starts at the same x', grid.every((r) => r.labelLines <= 1) && new Set(grid.map((r) => r.x)).size === 1, grid)
  // 3514mb1a #4: the estimate chip follows Quality (visually lossless ≈ 0.58×) and bit depth.
  const chip = `const t = [...document.querySelectorAll('.export-window *')].find((e) => e.children.length === 0 && /^≈ [\\d.]+ (KB|MB|GB)/.test(e.textContent.trim())); return t ? t.textContent.trim() : null`
  const mb = (s) => { const m = /≈ ([\d.]+) (KB|MB|GB)/.exec(s ?? ''); return m ? +m[1] * ({ KB: 1e-3, MB: 1, GB: 1e3 })[m[2]] : NaN }
  const settle = `await new Promise((r) => setTimeout(r, 2500));`
  const est0 = await app.ev(`${settle} ${chip}`)
  const estVl = await app.ev(`[...document.querySelectorAll('[role="tablist"][aria-label="Quality"] button')].find((b) => b.textContent === 'Visually lossless').click(); ${settle} ${chip}`)
  await app.shot(path.join(shotsDir, `j2k-master-estimate-vl-${size}.png`))
  const estBack = await app.ev(`[...document.querySelectorAll('[role="tablist"][aria-label="Quality"] button')].find((b) => b.textContent === 'Lossless').click(); ${settle} ${chip}`)
  check('estimate chip returns to the lossless size (the free-space part may move)', mb(estBack) === mb(est0), { est0, estBack })
  const est8 = await app.ev(`const s =document.querySelector('select[aria-label="Bit depth"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '8'); s.dispatchEvent(new Event('change', { bubbles: true })); ${settle} ${chip}`)
  await app.ev(`const s = document.querySelector('select[aria-label="Bit depth"]'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, '12'); s.dispatchEvent(new Event('change', { bubbles: true })); ${settle} return true`)
  check('estimate chip: visually lossless and 8-bit are smaller than 12-bit lossless', mb(estVl) < mb(est0) && mb(est8) < mb(est0), { est0, estVl, est8 })
  for (const t of THEMES) {
    await look(app, t)
    const vis = await app.ev(`const o = document.querySelector('[data-testid="j2k-options"]'); const r = o?.getBoundingClientRect(); const cs = o && getComputedStyle(o.querySelector('select'));
      return o ? { inView: r.bottom <= innerHeight && r.right <= innerWidth && r.width > 0, color: cs.color, bg: cs.backgroundColor } : null`)
    check(`options visible (${t.id})`, vis?.inView, vis)
    await app.shot(path.join(shotsDir, `j2k-master-${t.id}-${size}.png`))
  }
  await look(app, THEMES[0])
  const xyz = await app.ev(`const s = document.querySelector('select[aria-label="Colour"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    set.call(s, 'xyz'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 400));
    return { reason: document.querySelector('[data-testid="j2k-reason"]')?.textContent ?? null, depthDisabled: document.querySelector('select[aria-label="Bit depth"]').disabled, typeDisabled: document.querySelector('select[aria-label="Picture files"]')?.disabled ?? null,
      depth: document.querySelector('select[aria-label="Bit depth"]').value, type: document.querySelector('select[aria-label="Picture files"]')?.value,
      looks: ['Bit depth', 'Picture files', 'Colour'].map((n) => { const cs = getComputedStyle(document.querySelector('select[aria-label="' + n + '"]')); return { n, opacity: cs.opacity, cursor: cs.cursor } }) }`)
  check('X′Y′Z′ forces 12-bit + .j2c with a one-sentence reason line', xyz.reason && /12-bit .*\.j2c/.test(xyz.reason) && xyz.reason.trim().split('. ').length === 1 && xyz.depthDisabled && xyz.typeDisabled && xyz.depth === '12' && xyz.type === 'j2c', xyz)
  check('locked selects look disabled (dimmed, not-allowed), Colour stays enabled', xyz.looks[0].opacity < 1 && xyz.looks[1].opacity < 1 && xyz.looks[0].cursor === 'not-allowed' && xyz.looks[2].opacity === '1', xyz.looks)
  for (const t of [THEMES[0], THEMES[3], THEMES[6]]) {
    await look(app, t)
    await app.shot(path.join(shotsDir, t.id === 'mirage' ? `j2k-master-xyz-${size}.png` : `j2k-master-xyz-${t.id}-${size}.png`))
  }
  await look(app, THEMES[0])
  await app.ev(`const s = document.querySelector('select[aria-label="Colour"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'rgb'); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return true`)

  if (doExport) {
    const outDir = app.path('export')
    for (const [name, j2k] of [['Seq master', { mode: 'lossless', depth: 12, colour: 'rgb', wrapper: 'sequence', fileType: 'jp2' }], ['Mxf master', { mode: 'lossless', depth: 10, colour: 'rgb', wrapper: 'mxf', fileType: 'jp2' }]]) {
      const t0 = Date.now()
      const res = await app.ev(`
        const s = await window.api.getSettings(); await window.api.setSettings({ ...s, outputDir: ${JSON.stringify(outDir)} });
        const project = JSON.parse(JSON.stringify(window.__mmPreview.project));
        const id = await window.api.addRenderJob(project, [], { scope: 'full', name: ${JSON.stringify(name)}, collision: 'replace', j2k: ${JSON.stringify(j2k)} });
        let job = null;
        for (let i = 0; i < 360; i++) { await new Promise((r) => setTimeout(r, 500)); job = (await window.api.jobs.list()).find((j) => j.id === id); if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break; }
        return { status: job?.status ?? null, error: job?.error ?? null, out: job?.outputs?.[0] ?? null }`, 200000)
      const ms = Date.now() - t0
      const out = res.out
      if (j2k.wrapper === 'sequence') {
        const files = out && existsSync(out) ? readdirSync(out) : []
        const frames = files.filter((f) => /^Seq master_\d{6}\.jp2$/.test(f)).length
        // The test project has no sound (makeProject sets audio = []), so no WAV is written; the WAV path is covered by test/jpeg2000Export.test.ts.
        check('sequence export: Seq master_j2k/ with exactly 50 .jp2 frames (silent project: no WAV)', res.status === 'done' && /Seq master_j2k$/.test(out) && frames === 50 && files.length === 50, { ...res, frames, n: files.length, ms })
        const f1 = probe(path.join(out, 'Seq master_000001.jp2'), 'stream=codec_name,width,height,bits_per_raw_sample')
        check('sequence frame is 12-bit JPEG 2000 1280x720', f1 === 'jpeg2000,1280,720,12', f1)
      } else {
        const p = out && existsSync(out) ? probe(out, 'stream=codec_name,nb_read_packets,bits_per_raw_sample') : ''
        check('MXF export: one Mxf master.mxf with 50 10-bit JPEG 2000 frames (silent project: no audio track)', res.status === 'done' && /Mxf master\.mxf$/.test(out) && p === 'jpeg2000,10,50', { ...res, probe: p, bytes: out && existsSync(out) ? statSync(out).size : 0, ms })
      }
    }
    const left = readdirSync(outDir).filter((f) => /\.part/.test(f))
    check('no .part files left in the output folder', left.length === 0, left)
  }
} catch (e) {
  check('script error', false, String(e?.stack ?? e))
} finally {
  await app.stop()
  console.log(JSON.stringify({ pass: results.every((r) => r.pass) }))
  process.exit(results.every((r) => r.pass) ? 0 : 1)
}
