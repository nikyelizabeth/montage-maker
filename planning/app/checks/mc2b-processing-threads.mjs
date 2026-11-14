// check: oneoff owner=mc2b-processing-threads retire-after=never
// DAW-MC2b cp2: Settings > Audio "Processing threads". Real app, isolated data, Music Studio, the system WASAPI device.
// 1. Command Search finds "Processing threads" (settings catalog) and opens Audio device setup.
// 2. The control is a shared Select: Auto (recommended), 1 (single), 2..(logical cores - 1).
// 3. Choosing 4 threads (= 3 graph workers) saves 3, shows "Applies the next time the audio device opens."
// 4. Re-opening the device (buffer size change and back) makes the running service report workers === 3.
// 5. Shots in every theme: planning/app/shots/mc2b-threads-<theme>-<size>.png (READ them).
// Run: node planning/app/checks/mc2b-processing-threads.mjs [1366x768]   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const size = process.argv[2] ?? '1366x768'
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' },
  { id: 'studio', skin: 'studio', theme: 'dark' },
  { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' },
  { id: 'gray', skin: 'gray', theme: 'dark' },
  { id: 'pink', skin: 'pink', theme: 'dark' },
  { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' }
]
const ST = '[data-testid="audio-setup-dialog"] [data-testid="audio-status"]'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const look = (app, t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
async function poll(app, body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const setSelect = (testid, value) => `const s = document.querySelector('[data-testid="${testid}"]'); if (!s) return 'no select';
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('change', { bubbles: true })); return s.value`

const app = await startFresh({ port: 9541, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'Threads', resolution: '1920x1080', fps: 30, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = starterMusicSection({})
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-mc2b-')), 'threads.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  const tab = await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((x) => x.textContent.trim() === 'Music'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  check('Music studio tab', tab === true, tab)
  // Command Search: typing "Processing threads" finds "Audio device setup…" (its description names the setting); Enter opens it.
  const opened = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 700));
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return 'no search';
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Processing threads'); inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 600));
    const listed = dlg.innerText;
    const first = [...dlg.querySelectorAll('[role="option"]')].map((o) => o.textContent.trim())[0] ?? null;
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    for (let i = 0; i < 20 && !document.querySelector('[data-testid="audio-setup-dialog"]'); i++) await new Promise((r) => setTimeout(r, 200));
    return { listed: /Audio device setup/.test(listed), first, open: !!document.querySelector('[data-testid="audio-setup-dialog"]') }`)
  check('Command Search "Processing threads" -> Audio device setup… opens', opened?.listed && opened.open, opened)
  const status = await poll(app, `const s = document.querySelector(${JSON.stringify(ST)})?.textContent ?? ''; return /^Open:/.test(s) ? s : null`, 30000)
  check('device status settles', !!status, status)
  console.log('STATUS', JSON.stringify(status))
  const sel = await poll(app, `const s = document.querySelector('[data-testid="audio-engine-workers"]'); if (!s || s.options.length < 2) return null;
    return { shared: s.classList.contains('ui-input'), options: [...s.options].map((o) => o.textContent), value: s.value, label: document.querySelector('label[for="' + s.id + '"]')?.textContent.trim() ?? null }`)
  const cores = await app.ev(`const r = await window.api.audio.engineWorkersGet(); return r`)
  console.log('GET', JSON.stringify(cores))
  check('shared Select labelled "Processing threads", default Auto', sel?.shared && sel.label === 'Processing threads' && sel.value === 'auto', sel)
  const want = ['Auto (recommended)', '1 (single)', ...Array.from({ length: Math.max(0, Math.min(15, cores.logicalCores - 2)) }, (_, i) => String(i + 2))]
  check('options: Auto, 1 (single), 2..(logical cores - 1)', JSON.stringify(sel?.options) === JSON.stringify(want), { got: sel?.options, want })
  check('no note before a change', (await app.ev(`return !document.querySelector('[data-testid="audio-engine-workers-note"]')`)) === true)
  // Auto (enabled after the QUIET benchmark): DAW-MC1 rule with physical = logical / 2, buffer 480 frames -> min(physical - 1, 8).
  const autoWant = cores.logicalCores >= 4 ? Math.max(0, Math.min(Math.floor(cores.logicalCores / 2) - 1, 8, 15)) : 0
  check('service runs the Auto worker count before the change', cores.active === autoWant, { active: cores.active, autoWant })
  const set = await app.ev(setSelect('audio-engine-workers', '3'))
  await wait(600)
  const saved = await app.ev(`return await window.api.audio.engineWorkersGet()`)
  check('choosing 4 threads saves 3 workers', set === '3' && saved?.value === 3, { set, saved })
  const note = await app.ev(`return document.querySelector('[data-testid="audio-engine-workers-note"]')?.textContent.trim() ?? null`)
  check('note: applies at the next device open', /Applies the next time the audio device opens\./.test(note ?? ''), note)
  check('not applied to the running device yet', saved?.active === autoWant, saved?.active)
  // Re-open the device: another buffer size, then back (each open sends the resolved count first).
  const buf0 = await app.ev(`return document.querySelector('[data-testid="audio-buffer-size"]').value`)
  const other = await app.ev(`const s = document.querySelector('[data-testid="audio-buffer-size"]'); return [...s.options].map((o) => o.value).find((v) => v !== s.value) ?? null`)
  await app.ev(setSelect('audio-buffer-size', other))
  await wait(2500)
  console.log('STATUS other', other, JSON.stringify(await app.ev(`return document.querySelector(${JSON.stringify(ST)})?.textContent ?? null`)))
  await app.ev(setSelect('audio-buffer-size', buf0))
  await wait(2500)
  console.log('STATUS back', buf0, JSON.stringify(await app.ev(`return document.querySelector(${JSON.stringify(ST)})?.textContent ?? null`)))
  const after = await poll(app, `const r = await window.api.audio.engineWorkersGet(); return r?.active === 3 ? r : null`, 15000)
  check('after the device re-opens, the engine runs 3 workers (getEngineState.workers === 3)', after?.active === 3, after ?? (await app.ev(`return await window.api.audio.engineWorkersGet()`)))
  check('note gone once the device opened again', (await poll(app, `return !document.querySelector('[data-testid="audio-engine-workers-note"]')`, 5000)) === true)
  // Shots in every theme with the control in view.
  for (const t of THEMES) {
    await look(app, t)
    await app.ev(`document.querySelector('[data-testid="audio-engine-workers"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 200)); return true`)
    await app.shot(path.join(shotsDir, `mc2b-threads-${t.id}-${size}.png`))
    const v = await app.ev(`const e = document.querySelector('[data-testid="audio-engine-workers"]'); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1, vis: cs.visibility, color: cs.color, bg: cs.backgroundColor, skin: document.documentElement.dataset.skin }`)
    check(`${t.id}: control visible`, v?.inView && v.vis === 'visible' && v.skin === t.skin && v.color !== v.bg, v)
  }
  // Back to Auto (isolated data anyway).
  await app.ev(setSelect('audio-engine-workers', 'auto'))
  await wait(400)
  check('back to Auto saved', (await app.ev(`return (await window.api.audio.engineWorkersGet()).value`)) === 'auto')
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
