// check: regression owner=TL-sequence-tabs retire-after=never
// Sequence tab strip: create 2nd sequence, switch, edit one only, undo, save/reopen.
// After `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/tl-sequence-tabs.mjs 1280x800
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const size = /^\d+x\d+$/.test(process.argv[2] ?? '') ? process.argv[2] : '1280x800'
const results = []
const check = (name, pass, detail) => {
  results.push({ name, pass: !!pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500))
}
mkdirSync(shotsDir, { recursive: true })

const tabs = `[...document.querySelectorAll('[role="tablist"][aria-label="Sequences"] [role="tab"]')]`
const markers = `await window.api?.project?.get?.()`

const app = await startFresh({ port: 9541, env: { MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1200)
  const file = app.path('tl-seq.montage.json')
  const plain = existsSync('planning/spikes/tm/f1.montage.json')
    ? 'planning/spikes/tm/f1.montage.json'
    : 'planning/spikes/tm/f1-project.json'
  copyFileSync(plain, file)
  try {
    await app.open(file)
  } catch (e) {
    console.log('WARN open', String(e).slice(0, 200))
  }
  await wait(2000)
  await app.ev(`
    const pill = document.querySelector('[data-studio="video"]') || [...document.querySelectorAll('button')].find((b) => /Video Studio|^Video\\s*▾?$/.test(b.textContent.trim()));
    pill?.click();
    await new Promise((r) => setTimeout(r, 600));
    return true;
  `)

  const none = await app.ev(`return { n: ${tabs}.length }`)
  check('single-sequence-no-strip', none.n === 0, none)
  await app.shot(path.join(shotsDir, `tl-sequence-tabs-single-${size}.png`))

  const made = await app.ev(`
    const r = await window.__mmOps.apply({ v: 1, label: 'Add sequence', ops: [{ id: 's', op: 'sequence.create', args: { name: 'Sequence 2' } }] }, 'user');
    await new Promise((x) => setTimeout(x, 500));
    return { ok: r?.ok !== false, n: ${tabs}.length };
  `)
  check('strip-appears-with-two', made.ok && made.n === 2, made)

  const sw = await app.ev(`
    const t = ${tabs};
    t[1].click();
    await new Promise((x) => setTimeout(x, 500));
    const t2 = ${tabs};
    return { sel: t2.map((x) => x.getAttribute('aria-selected')) };
  `)
  check('switch-selects-second', sw.sel?.[1] === 'true' && sw.sel?.[0] === 'false', sw)

  await app.shot(path.join(shotsDir, `tl-sequence-tabs-${size}.png`))
  // FIX-TL-sequence-tabs-review M1: Light and High contrast frames (same state: Sequence 2 active).
  for (const [name, skin, contrast] of [['light', 'light', false], ['hc', 'mirage', true]]) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(skin)}; r.dataset.theme = ${JSON.stringify(skin === 'light' ? 'light' : 'dark')}; ${contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 600)); return true`)
    await app.shot(path.join(shotsDir, `tl-sequence-tabs-${name}-${size}.png`))
  }
  await app.ev(`const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`)

  const edit = await app.ev(`
    const r = await window.__mmOps.apply({ v: 1, label: 'Marker in seq 2', ops: [{ id: 'm', op: 'marker.add', args: { t: 0.5, name: 'S2', color: '#3b82f6' } }] }, 'user');
    await new Promise((x) => setTimeout(x, 400));
    ${tabs}[0].click();
    await new Promise((x) => setTimeout(x, 500));
    return { ok: r?.ok !== false, sel: ${tabs}.map((x) => x.getAttribute('aria-selected')) };
  `)
  check('edit-then-back-to-main', edit.ok && edit.sel?.[0] === 'true', edit)

  const undo = await app.ev(`
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
    await new Promise((x) => setTimeout(x, 500));
    return { sel: ${tabs}.map((x) => x.getAttribute('aria-selected')) };
  `)
  check('undo-returns-to-edited-sequence', undo.sel?.[1] === 'true', undo)

  const keys = await app.ev(`
    const el = ${tabs}.find((x) => x.getAttribute('aria-selected') === 'true');
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    await new Promise((x) => setTimeout(x, 400));
    return { sel: ${tabs}.map((x) => x.getAttribute('aria-selected')) };
  `)
  check('arrow-key-moves', keys.sel?.[0] === 'true', keys)

  await app.shot(path.join(shotsDir, `tl-sequence-tabs-main-${size}.png`))

  // TL-sequence-tabs-b: per-sequence zoom restored on switch (zoom is saved to local storage ~300 ms after a change).
  const zoomNow = () => app.ev(`
    await new Promise((x) => setTimeout(x, 300));
    const v = window.__mmTimelineView?.get?.();
    return { z: [v ? v.zoom : 'nohook'] };
  `)
  const clickZoom = (label, n) => app.ev(`
    for (let i = 0; i < ${n}; i++) { document.querySelector('.tl-toolbar button[aria-label="${label}"]')?.click(); await new Promise((x) => setTimeout(x, 150)); }
    return true;
  `)
  const pick = (i) => app.ev(`${tabs}[${i}].click(); await new Promise((x) => setTimeout(x, 700)); return true`)
  await clickZoom('Zoom in', 3)
  const zMain = (await zoomNow()).z[0]
  await pick(1)
  const zSeq2Start = (await zoomNow()).z[0] ?? null
  await clickZoom('Zoom in', 1)
  const zSeq2 = (await zoomNow()).z[0]
  await pick(0)
  const zMainBack = (await zoomNow()).z[0]
  await pick(1)
  const zSeq2Back = (await zoomNow()).z[0]
  // Sequence 2 is empty (fit == max zoom), so only the main sequence's zoom can differ; seq 2's own round trip is in test/timelineViewSequence.test.ts.
  check('view-restored-on-switch', typeof zMain === 'number' && zSeq2Start === null && zMainBack === zMain && zSeq2Back === zSeq2, { zMain, zSeq2Start, zSeq2, zMainBack, zSeq2Back })

  // Edit only in sequence 2, save, and check the file.
  const mk = await app.ev(`
    const r = await window.__mmOps.apply({ v: 1, label: 'Marker in seq 2', ops: [{ id: 'm', op: 'marker.add', args: { t: 0.5, name: 'S2', color: '#3b82f6' } }] }, 'user');
    await new Promise((x) => setTimeout(x, 400));
    return { ok: r?.ok !== false, sel: ${tabs}.map((x) => x.getAttribute('aria-selected')) };
  `)
  const exportMarkers = () => app.ev(`
    // The export dialog is given state.project (the active sequence's view), the object the preview plays; window.api is frozen, so the arrangement is read from the preview's project.
    (document.querySelector('.render-btn') ?? document.querySelector('.export-btn'))?.click();
    let d = null;
    for (let i = 0; i < 30 && !d; i++) { await new Promise((x) => setTimeout(x, 250)); d = document.querySelector('.export-window, [role="dialog"]'); }
    const markers = (window.__mmPreview?.project?.arrangement?.markers ?? []).map((m) => m.name);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await new Promise((x) => setTimeout(x, 500));
    return { got: !!d, markers };
  `)
  const exp2 = await exportMarkers()
  await pick(0)
  const exp1 = await exportMarkers()
  check('export-target-active', mk.ok && exp2.got && exp2.markers.includes('S2') && exp1.got && !exp1.markers.includes('S2'), { exp2, exp1 })
  await pick(1)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); await new Promise((x) => setTimeout(x, 2500)); return true`)
  const onDisk = JSON.parse(readFileSync(file, 'utf8'))
  const mainNames = (onDisk.arrangement?.markers ?? []).map((m) => m.name)
  const seqNames = (onDisk.sequences?.[0]?.arrangement?.markers ?? []).map((m) => m.name)
  check('edit-only-in-seq2', (onDisk.sequences?.length ?? 0) === 1 && seqNames.includes('S2') && !mainNames.includes('S2'), { seqs: onDisk.sequences?.length, mainNames, seqNames })

  await app.open(file)
  await wait(2000)
  await app.ev(`
    const pill = document.querySelector('[data-studio="video"]') || [...document.querySelectorAll('button')].find((b) => /Video Studio|^Video\\s*▾?$/.test(b.textContent.trim()));
    pill?.click();
    await new Promise((r) => setTimeout(r, 600));
    return true;
  `)
  const re = await app.ev(`
    const n = ${tabs}.length;
    ${tabs}[1]?.click();
    await new Promise((x) => setTimeout(x, 700));
    return { n, markers: (window.__mmPreview?.project?.arrangement?.markers ?? []).map((m) => m.name) };
  `)
  await pick(0)
  const reMain = await app.ev(`return { markers: (window.__mmPreview?.project?.arrangement?.markers ?? []).map((m) => m.name) }`)
  check('reopen-keeps-both', re.n === 2 && re.markers.includes('S2') && !reMain.markers.includes('S2'), { re, reMain })
  await app.shot(path.join(shotsDir, `tl-sequence-tabs-reopen-${size}.png`))
} finally {
  await app.stop().catch(() => {})
}

const failed = results.filter((r) => !r.pass)
console.log(failed.length ? `tl-sequence-tabs FAIL ${failed.map((f) => f.name).join(', ')}` : 'tl-sequence-tabs ok')
if (failed.length) process.exit(1)
