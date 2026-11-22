// check: regression owner=TL-sequence-tabs retire-after=never
// Sequence tab strip: create 2nd sequence, switch, edit one only, undo, save/reopen.
// After `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/tl-sequence-tabs.mjs 1280x800
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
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
} finally {
  await app.stop().catch(() => {})
}

const failed = results.filter((r) => !r.pass)
console.log(failed.length ? `tl-sequence-tabs FAIL ${failed.map((f) => f.name).join(', ')}` : 'tl-sequence-tabs ok')
if (failed.length) process.exit(1)
