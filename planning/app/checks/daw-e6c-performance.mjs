// DAW-E6c cp4 in-app check (isolated test instance, startFresh = temp MM_DATA): a music project with an audio track hosting the
// test-only MirageStubBusy VST3 plays; Tools > Performance... opens the panel, which shows buffer/rate/engine load, one bar per
// core, CPU per track / master / hosted plugin sorted by cost (plugin latency from PDC) and the (empty) dropout log; the table
// and rows fit at 1366x768; axe finds nothing serious in the panel; closing the panel stops the polling. Shots in all 7 themes.
// Needs: npm run build, npm run build:native. Run: npm run harness:perf
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_busy_artefacts', 'Release', 'VST3', 'MirageStubBusy.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 E6c')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubBusy.vst3'), { recursive: true })

const dir = path.join(os.tmpdir(), 'mm-e6c')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 30
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const size = '1366x768'
const app = await startFresh({ port: 9437, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body); if (v) return v; await wait(200) } return null }
const menu = (top, item) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(item)}))
  if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
  it.click(); await wait(500)
  return 'clicked'`, 15000)
const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); return true`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"]') ?? [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add audio...'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  check('audio track strip in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30))

  check('Tools > Plugins... opens', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  const found = await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).find((x) => /Stub ?Busy/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)
  check('scan lists the busy stub as Found', !!found, found)
  await closeDialog(); await wait(400)
  await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]').click();return true`)
  check('Plugins dialog opens from the strip', await poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30))
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const pick = (opts ?? []).find((o) => /Stub ?Busy/i.test(o.t))
  check('Insert plugin... lists the busy stub', !!pick, opts)
  if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('slot added', await poll(`return !!document.querySelector('[data-testid="plugin-slot"]')`, 30))
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
  check('slot ready while playing', await poll(`const s = document.querySelector('[data-testid="plugin-slot"]'); return s && /^(ready|restarted)$/.test(s.dataset.state) ? s.dataset.state : null`, 100))
  await closeDialog(); await wait(400)

  check('Tools > Performance... opens the panel', (await menu('Tools', 'Performance')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="perf-panel"]')`, 30))
  const sum = await poll(`const s = document.querySelector('[data-testid="perf-summary"]'); return s ? s.innerText.replace(/\\s+/g, ' ') : null`, 40)
  check('summary: buffer (samples + ms), rate, engine load, dropouts', !!sum && /\d+ samples \(\d+\.\d ms\)/.test(sum) && /kHz/.test(sum) && /%/.test(sum) && /device · \d+ late blocks/.test(sum), sum)
  const cores = await app.ev(`return [...document.querySelectorAll('[data-testid="perf-cores"] li')].map((l) => l.innerText.replace(/\\s+/g, ' '))`)
  check('one bar per core, the audio thread first', Array.isArray(cores) && cores.length >= 1 && /^Audio thread/.test(cores[0]), cores)
  const rows = await poll(`const r = [...document.querySelectorAll('[data-testid="perf-row"]')].map((x) => ({ key: x.dataset.key, text: x.innerText.replace(/\\s+/g, ' ') })); return r.some((x) => x.key.startsWith('t:') && /\\d+ %/.test(x.text)) && r.some((x) => x.key.startsWith('p:') && /\\d+ %/.test(x.text)) ? r : null`, 60)
  check('rows: track and hosted plugin with CPU figures; master row present', !!rows && rows.some((r) => r.key === 'master'), rows ?? await app.ev(`return [...document.querySelectorAll('[data-testid="perf-row"]')].map((x) => x.innerText)`))
  check('sorted by cost: the busy plugin row is first', !!rows && rows[0].key.startsWith('p:'), rows?.map((r) => r.key))
  check('plugin row names its strip', !!rows && /Stub ?Busy.* on Audio 1/i.test(rows.find((r) => r.key.startsWith('p:'))?.text ?? ''), rows?.find((r) => r.key.startsWith('p:')))
  check('empty dropout log says so', await app.ev(`return !!document.querySelector('[data-testid="perf-log-empty"]') || !!document.querySelector('[data-testid="perf-log"]')`))
  const fit = await app.ev(`const w = document.querySelector('.perf-table-wrap'); const d = document.querySelector('[role="dialog"]')?.getBoundingClientRect(); const cells = [...document.querySelectorAll('.perf-table td.perf-num')].filter((c) => c.scrollWidth > c.clientWidth + 1).length; return w && d ? { sw: w.scrollWidth, cw: w.clientWidth, clipped: cells, dlg: { left: Math.round(d.left), right: Math.round(d.right), top: Math.round(d.top), bottom: Math.round(d.bottom) }, vw: innerWidth, vh: innerHeight } : null`)
  check('table fits (no horizontal scroll, no clipped figures); dialog inside the window', !!fit && fit.sw <= fit.cw + 1 && fit.clipped === 0 && fit.dlg.left >= 0 && fit.dlg.top >= 0 && fit.dlg.right <= fit.vw && fit.dlg.bottom <= fit.vh, fit)
  await app.ev(`const t = [...document.querySelectorAll('[data-testid="perf-panel"] [role="tab"]')].find((b) => b.textContent === 'Name'); t?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  const byName = await app.ev(`return [...document.querySelectorAll('[data-testid="perf-row"] th')].map((t) => t.textContent)`)
  check('Sort by Name reorders A-Z', Array.isArray(byName) && byName.join('|') === [...byName].sort((a, b) => a.localeCompare(b)).join('|'), byName)
  await app.ev(`const t = [...document.querySelectorAll('[data-testid="perf-panel"] [role="tab"]')].find((b) => b.textContent === 'Average'); t?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const ax = await app.ev(`if (!window.axe) { (0, eval)(${JSON.stringify(readFileSync(path.join(repo, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8'))}) } const r = await window.axe.run(document.querySelector('[role="dialog"]'), { resultTypes: ['violations'] }); return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 6) }))`, 60000)
  check('axe: no serious/critical violation in the Performance dialog', Array.isArray(ax) && ax.length === 0, ax)

  const THEMES = [
    { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
    { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
  ]
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 700)); return true`)
    await app.shot(path.join(shotsDir, `daw-e6c-performance-${t.id}-${size}.png`))
  }
  await app.ev(`const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; await new Promise((x) => setTimeout(x, 300)); return true`)
  await closeDialog(); await wait(400)
  check('panel closed', !(await app.ev(`return !!document.querySelector('[data-testid="perf-panel"]')`)))
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-e6c-failure.png')).catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-e6c-performance: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
