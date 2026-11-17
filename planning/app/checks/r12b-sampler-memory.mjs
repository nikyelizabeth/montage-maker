// check: oneoff owner=R12b-disk-streaming-sampler retire-after=never
// R12b cp4: Audio device setup "Sampler memory" (RAM budget of disk-streamed sampler samples). Real app, isolated data, Music Studio.
// 1. Command Search "Audio device setup" opens the dialog.
// 2. Shared Select labelled "Sampler memory": 256 MB, 512 MB (default), 1 GB, 2 GB, 4 GB; default 512.
// 3. Choosing 1 GB saves budgetMb 1024 (window.api.audio.sampleStreamGet); junk is refused.
// 4. Shots in every theme: planning/app/shots/r12b-sampler-memory-<theme>-<size>.png (READ them).
// Run: node planning/app/checks/r12b-sampler-memory.mjs [1366x768]   (after `npm run build`)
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
const SEL = 'audio-sampler-memory'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const look = (app, t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
async function poll(app, body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const setSelect = (testid, value) => `const s = document.querySelector('[data-testid="${testid}"]'); if (!s) return 'no select';
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('change', { bubbles: true })); return s.value`

const app = await startFresh({ port: 9547, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
try {
  await wait(1500)
  const made = await app.makeProject({ name: 'Sampler memory', resolution: '1920x1080', fps: 30, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = starterMusicSection({})
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-')), 'memory.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  const tab = await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((x) => x.textContent.trim() === 'Music'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  check('Music studio tab', tab === true, tab)
  const opened = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 700));
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return 'no search';
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Audio device setup'); inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 600));
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    for (let i = 0; i < 20 && !document.querySelector('[data-testid="audio-setup-dialog"]'); i++) await new Promise((r) => setTimeout(r, 200));
    return !!document.querySelector('[data-testid="audio-setup-dialog"]')`)
  check('Audio device setup opens', opened === true, opened)
  const sel = await poll(app, `const s = document.querySelector('[data-testid="${SEL}"]'); if (!s || s.options.length < 2) return null;
    return { shared: s.classList.contains('ui-input'), options: [...s.options].map((o) => o.textContent), value: s.value, label: document.querySelector('label[for="' + s.id + '"]')?.textContent.trim() ?? null,
      tip: !!s.closest('[data-setting="sampler-memory"]')?.querySelector('button') }`)
  check('shared Select "Sampler memory", default 512 MB, with an i button', sel?.shared && sel.label === 'Sampler memory' && sel.value === '512' && sel.tip, sel)
  check('options 256 MB .. 4 GB', JSON.stringify(sel?.options) === JSON.stringify(['256 MB', '512 MB (default)', '1 GB', '2 GB', '4 GB']), sel?.options)
  await app.ev(setSelect(SEL, '1024'))
  await wait(500)
  const saved = await app.ev(`return await window.api.audio.sampleStreamGet()`)
  check('choosing 1 GB saves 1024', saved?.budgetMb === 1024, saved)
  const junk = await app.ev(`return await window.api.audio.sampleStreamSet(3000)`)
  check('junk refused, value kept', junk?.ok === false && (await app.ev(`return (await window.api.audio.sampleStreamGet()).budgetMb`)) === 1024, junk)
  await app.ev(setSelect(SEL, '512'))
  await wait(400)
  for (const t of THEMES) {
    await look(app, t)
    await app.ev(`document.querySelector('[data-testid="${SEL}"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 200)); return true`)
    await app.shot(path.join(shotsDir, `r12b-sampler-memory-${t.id}-${size}.png`))
    const v = await app.ev(`const e = document.querySelector('[data-testid="${SEL}"]'); const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1, vis: cs.visibility, color: cs.color, bg: cs.backgroundColor, skin: document.documentElement.dataset.skin }`)
    check(`${t.id}: control visible`, v?.inView && v.vis === 'visible' && v.skin === t.skin && v.color !== v.bg, v)
  }
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
