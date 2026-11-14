// check: oneoff owner=daw-e6-latency retire-after=never
// DAW-E6-3 cp4 in-app check (isolated test instance, startFresh = temp MM_DATA): the test-only MirageStubLatency VST3
// (512-sample delay, reports 512) is scanned from a user folder, inserted on an audio track from the mixer strip's Plugins
// dialog and played -> the strip shows the plugin latency (ms, samples in the tooltip) and the track CPU figure, the master
// shows the PDC total, the Plugins dialog shows the slot's latency and load line. Shots in all 7 themes at 1366x768.
// Needs: npm run build, npm run build:native. Run: npm run harness:pdc
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_latency_artefacts', 'Release', 'VST3', 'MirageStubLatency.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 E6')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubLatency.vst3'), { recursive: true })

const dir = path.join(os.tmpdir(), 'mm-e6-3')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 20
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
const app = await startFresh({ port: 9436, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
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
const PERF = `const p = document.querySelectorAll('[data-testid="mixer-strip"]')[0]?.querySelector('[data-testid="mixer-perf"]'); const m = document.querySelector('[data-testid="mixer-pdc-total"]');
  return { strip: p ? { text: p.textContent, latency: p.dataset.latency, cpu: p.dataset.cpu, empty: p.dataset.empty ?? null, title: p.title } : null, master: m ? { text: m.textContent, total: m.dataset.total ?? null } : null }`
const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); return true`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"]') ?? [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add audio...'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  check('audio track strip in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30))
  check('no plugin slots yet: no latency row (other mixes unchanged)', !(await app.ev(`return !!document.querySelector('[data-testid="mixer-perf"]')`)))

  check('Tools > Plugins... opens', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  const found = await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).find((x) => /Stub ?Latency/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)
  check('scan lists the latency stub as Found', !!found, found)
  await closeDialog(); await wait(400)

  await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]').click();return true`)
  check('Plugins dialog opens from the strip', await poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30))
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const pick = (opts ?? []).find((o) => /Stub ?Latency/i.test(o.t))
  check('Insert plugin... lists the latency stub', !!pick, opts)
  if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('slot added', await poll(`return !!document.querySelector('[data-testid="plugin-slot"]')`, 30))

  await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
  const ready = await poll(`const s = document.querySelector('[data-testid="plugin-slot"]'); return s && /^(ready|restarted)$/.test(s.dataset.state) ? s.dataset.state : null`, 100)
  check('slot ready while playing', !!ready)
  const lat = await poll(`return document.querySelector('[data-testid="plugin-slot-latency"]')?.textContent ?? null`, 50)
  check('Plugins dialog: slot latency in ms and samples', !!lat && /\d+\.\d ms · \d+ samples/.test(lat), lat)
  const latFit = await app.ev(`const e = document.querySelector('[data-testid="plugin-slot-latency"]'); const row = e?.closest('[data-testid="plugin-slot"]'); return e && row ? { sw: row.scrollWidth, cw: row.clientWidth, right: Math.round(e.getBoundingClientRect().right), rowRight: Math.round(row.getBoundingClientRect().right) } : null`)
  check('Plugins dialog: "samples" fits the slot row at 1366x768', !!latFit && latFit.sw <= latFit.cw + 1 && latFit.right <= latFit.rowRight + 1, latFit)
  const load = await poll(`const l = document.querySelector('[data-testid="plugin-slot-load"]'); return l ? l.textContent : null`, 50)
  check('Plugins dialog: load line (CPU, peak, memory, underruns)', !!load && /CPU \d+ %/.test(load) && /MB/.test(load) && /underruns/.test(load), load)
  await app.shot(path.join(shotsDir, `daw-e6-slot-details-${size}.png`))
  await closeDialog(); await wait(400)

  const figs = await poll(`${PERF.replace('return {', 'const v = {')}; return v.strip && v.strip.latency && v.strip.cpu && v.master && v.master.total ? v : null`, 60)
  check('strip shows latency (ms) and track CPU figure', !!figs && /\d+\.\d ms/.test(figs.strip.text) && /\d+ %/.test(figs.strip.text), figs ?? await app.ev(PERF))
  check('strip tooltip has the samples', !!figs && /\(\d+ samples\)/.test(figs.strip.title), figs?.strip?.title)
  check('stub latency 512 is part of the strip latency (>= 512 samples)', !!figs && Number(figs.strip.latency) >= 512, figs?.strip?.latency)
  check('master shows PDC total', !!figs && /PDC\s*\d+\.\d ms$/.test(figs.master.text), figs?.master)
  // FIX-DAW-E6-3 cp2: docked master: the "PDC" caption under the figure is visible and fits the ~58 px card
  const cap = await app.ev(`const c = document.querySelector('[data-testid="mixer-master"] [data-testid="mixer-pdc-cap"]'); const v = document.querySelector('[data-testid="mixer-pdc-total"]'); if (!c || !v) return null; const s = getComputedStyle(c); const cr = c.getBoundingClientRect(), vr = v.getBoundingClientRect(); return { text: c.textContent, visible: s.visibility === 'visible' && s.display !== 'none', sw: c.scrollWidth, cw: c.clientWidth, below: Math.round(cr.top - vr.bottom), docked: !!c.closest('.mixer.docked') }`)
  check('docked master: "PDC" caption visible under the figure and fits', !!cap && cap.docked && cap.text === 'PDC' && cap.visible && cap.sw <= cap.cw + 1 && cap.below >= -1, cap)
  // FIX-DAW-E6-3 cp4: accessible names (visually hidden text; no aria-label on the <p>)
  const names = await app.ev(`const p = document.querySelectorAll('[data-testid="mixer-strip"]')[0]?.querySelector('[data-testid="mixer-perf"]'); const m = document.querySelector('[data-testid="mixer-pdc-total"]'); return { strip: p?.querySelector('.sr-only')?.textContent ?? null, stripAria: p?.hasAttribute('aria-label') ?? null, master: m?.querySelector('.sr-only')?.textContent ?? null }`)
  check('readouts have accessible names', !!names && /^Audio 1 plugin latency \d+\.\d ms, CPU (under )?\d+ %/.test(names.strip ?? '') && names.stripAria === false && /^Plugin delay compensation total \d+\.\d ms/.test(names.master ?? ''), names)
  // the strips of tracks without plugins stay blank (no "0.0 ms" noise)
  check('tracks without plugins show no figure', (await app.ev(`return [...document.querySelectorAll('[data-testid="mixer-strip"]')].slice(1).every((s) => s.querySelector('[data-testid="mixer-perf"]')?.dataset.empty === 'true')`)) === true)
  // the latency row is not clipped in the (narrow, docked) mixer
  const clip = await app.ev(`return [...document.querySelectorAll('[data-testid="mixer-perf"]:not([data-empty]), [data-testid="mixer-pdc-total"]')].map((p) => ({ t: p.textContent, sw: p.scrollWidth, cw: p.clientWidth }))`)
  check('latency rows fit their strip (no clipping)', Array.isArray(clip) && clip.length >= 2 && clip.every((c) => c.sw <= c.cw + 1), clip)

  const THEMES = [
    { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
    { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
  ]
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 600)); return true`)
    await app.shot(path.join(shotsDir, `daw-e6-mixer-${t.id}-${size}.png`))
  }
  await app.ev(`const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; await new Promise((x) => setTimeout(x, 300)); return true`)
  // bottom rows line up: the master PDC row and the strip latency row sit at the same height
  const align = await app.ev(`const a = document.querySelectorAll('[data-testid="mixer-strip"]')[0]?.querySelector('[data-testid="mixer-perf"]')?.getBoundingClientRect(); const b = document.querySelector('[data-testid="mixer-pdc-total"]')?.getBoundingClientRect(); return a && b ? { strip: Math.round(a.top), master: Math.round(b.top), sh: Math.round(a.height), mh: Math.round(b.height) } : null`)
  check('strip latency row and master PDC row line up', !!align && Math.abs(align.strip - align.master) <= 2 && Math.abs(align.sh - align.mh) <= 1, align)
  // the full Mix page (wide strips): latency and CPU side by side; the master menu's "?" explains the figures
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Mix')?.click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
  const wide = await poll(`const p = document.querySelectorAll('[data-testid="mixer-strip"]')[0]?.querySelector('[data-testid="mixer-perf"]'); return p && !p.dataset.empty ? p.innerText : null`, 30)
  check('Mix page strip shows latency and CPU', !!wide && /ms/.test(wide) && /%/.test(wide), wide)
  // FIX-DAW-E6-3 cp3: the CPU figure says "CPU"; the row fits; strip and master rows on the same y; the caption stays hidden here
  const wideFit = await app.ev(`const p = document.querySelectorAll('[data-testid="mixer-strip"]')[0]?.querySelector('[data-testid="mixer-perf"]'); const m = document.querySelector('[data-testid="mixer-pdc-total"]'); const c = document.querySelector('[data-testid="mixer-pdc-cap"]'); if (!p || !m) return null; const seen = (e) => [...e.children].filter((x) => !x.classList.contains('sr-only')).map((x) => x.textContent).join(' '); return { text: seen(p), sw: p.scrollWidth, cw: p.clientWidth, ms: seen(m), msw: m.scrollWidth, mcw: m.clientWidth, dy: Math.round(p.getBoundingClientRect().top - m.getBoundingClientRect().top), cap: c ? getComputedStyle(c).visibility : null }`)
  check('Mix page: "· CPU" word, rows fit and line up, inline PDC label (no caption)', !!wideFit && /ms · CPU (<)?\d+ %/.test(wideFit.text) && wideFit.sw <= wideFit.cw + 1 && wideFit.msw <= wideFit.mcw + 1 && Math.abs(wideFit.dy) <= 2 && /^PDC\s*\d+\.\d ms$/.test(wideFit.ms) && wideFit.cap === 'hidden', wideFit)
  // FIX-DAW-E6-3 cp5: keyboard: the strip ⋯ menu holds the figures
  check('strip ⋯ menu holds the figures', /Plugin latency \d+\.\d ms \(\d+ samples\)/.test(await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]')[0]?.querySelector('[data-testid="mixer-perf-detail"]')?.textContent ?? ''`) ?? ''))
  // FIX-DAW-E6-3 cp4: axe on the mixer (serious/critical); none may involve the readouts
  const ax = await app.ev(`if (!window.axe) { (0, eval)(${JSON.stringify(readFileSync(path.join(repo, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8'))}) } const r = await window.axe.run(document.querySelector('.mixer'), { resultTypes: ['violations'] }); return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 6) }))`, 60000)
  console.log('NOTE axe serious/critical on the Mix page mixer:', JSON.stringify(ax))
  check('axe: no serious/critical violation on the latency / PDC readouts', Array.isArray(ax) && !ax.some((v) => v.targets.some((t) => /mixer-perf|mixer-pdc|mx-perf|mx-pdc|mx-master-pop/.test(t))), ax)
  await app.shot(path.join(shotsDir, `daw-e6-mix-page-mirage-${size}.png`))
  const closedDb = await app.ev(`return document.querySelector('[data-testid="mixer-master-db"]')?.getBoundingClientRect().top ?? null`)
  await app.ev(`document.querySelector('[data-testid="mixer-master-menu"] summary')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  check('Master options holds the "?" for the figures', await poll(`return !!document.querySelector('[data-testid="mixer-pdc-help"] .info-tip')`, 20))
  // FIX-DAW-E6-3 cp1: with Master options open, "0.0 dB", the full Pan law value and "PDC 30.7 ms" stay visible and unclipped
  const open = await app.ev(`const vis = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const top = document.elementFromPoint(x, y); return { text: (e.children.length ? [...e.children].filter((c) => !c.classList.contains('sr-only')).map((c) => c.textContent).join(' ') : e.textContent ?? '').trim(), covered: !!top && !e.contains(top) && !top.contains(e), sw: e.scrollWidth, cw: e.clientWidth, top: Math.round(r.top), right: Math.round(r.right), left: Math.round(r.left), bottom: Math.round(r.bottom) } }
    const pop = document.querySelector('[data-testid="mixer-master-pop"]'); const sel = pop?.querySelector('select'); const pr = pop?.getBoundingClientRect()
    return { db: vis(document.querySelector('[data-testid="mixer-master-db"]')), pdc: vis(document.querySelector('[data-testid="mixer-pdc-total"]')), sel: sel ? { value: sel.selectedOptions[0]?.textContent, sw: sel.scrollWidth, cw: sel.clientWidth, w: Math.round(sel.getBoundingClientRect().width) } : null, pop: pr ? { left: Math.round(pr.left), right: Math.round(pr.right), top: Math.round(pr.top), bottom: Math.round(pr.bottom) } : null, vw: innerWidth, vh: innerHeight }`)
  check('Master options open: "0.0 dB" visible, not covered, not moved', !!open?.db && /dB$/.test(open.db.text) && !open.db.covered && open.db.top === Math.round(closedDb ?? -1), open?.db)
  check('Master options open: "PDC <ms>" visible, not covered, unclipped', !!open?.pdc && /^PDC\s*\d+\.\d ms$/.test(open.pdc.text) && !open.pdc.covered && open.pdc.sw <= open.pdc.cw + 1, open?.pdc)
  check('Master options open: full Pan law value shown (select not clipped)', !!open?.sel && open.sel.w >= 120, open?.sel)
  check('Master options popover inside the window', !!open?.pop && open.pop.left >= 0 && open.pop.top >= 0 && open.pop.right <= open.vw && open.pop.bottom <= open.vh, open?.pop)
  await app.shot(path.join(shotsDir, `daw-e6-master-menu-mirage-${size}.png`))
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true`)
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-e6-failure.png')).catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-e6-latency: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
