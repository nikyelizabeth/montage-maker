// check: oneoff owner=MX5d-plugin-reported-gain-reduction retire-after=never
// MX5d in-app check: the test-only Mirage Stub GR (a pass-through "compressor" reporting -6 dB through a read-only "Gain
// Reduction" meter parameter) is scanned and inserted on Audio 1; while playing, that strip's gain-reduction meter shows the
// plugin's value (data-gr ~ -6.00, aria-label "... gain reduction = -6.0 dB"). Before the insert the strip shows the em dash.
// Shot: planning/app/shots/mx5d-plugin-gr-meter-<size>.png (MX_SIZE, default 1280x800).
// Needs: npm run build, npm run build:native. Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx5d-plugin-gr-meter.mjs
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gr_artefacts', 'Release', 'VST3', 'MirageStubGr.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 MX5d')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGr.vst3'), { recursive: true })
const dir = path.join(os.tmpdir(), 'mm-mx5d')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 8
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}
const size = process.env.MX_SIZE || '1280x800'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const app = await startFresh({ port: 9447, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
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
const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
const READ = `const m = document.querySelector('[data-testid="mixer-strip"] [data-testid="mixer-strip-meters"]'); return { dataGr: m?.dataset.gr ?? null, empty: !!m?.querySelector('[data-testid="mixer-gr-empty"]'), label: m?.querySelector('.mu-meter.k-gr[role="meter"]')?.getAttribute('aria-label') ?? null }`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"]') ?? [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add audio...'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  check('audio track strip in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30))
  const before = await app.ev(READ)
  check('before the insert: em dash, no live GR meter', before.empty && !before.label, before)

  check('Tools > Plugins... opens', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  check('GR stub found', await poll(`return [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].some((x) => /Stub ?GR/i.test(x.innerText))`, 150))
  await closeDialog()

  // strip "+" chip -> Effects dialog -> its "Plugins…" button -> the strip's Plugins dialog
  await app.ev(`document.querySelector('[data-testid="mixer-chip-add"]')?.click(); await new Promise((r) => setTimeout(r, 500)); document.querySelector('[data-testid="strip-slots-plugins"]')?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  const slotsOpen = await poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30)
  if (!slotsOpen) console.log('debug testids', JSON.stringify(await app.ev(`return [...new Set([...document.querySelectorAll('[data-testid*="plugin"],[data-plugins],[data-testid="mixer-chips"]')].map((e) => e.dataset.testid + (e.hasAttribute('data-plugins') ? '[data-plugins=' + e.getAttribute('data-plugins') + ']' : '')))]`)))
  await wait(1500) // the scanned list reaches the insert menu asynchronously
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const pick = (opts ?? []).find((o) => /Stub ?GR/i.test(o.t))
  check('GR stub offered as an insert', !!pick, opts)
  if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick.v)}); sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
  await closeDialog()
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
  const live = await poll(`const m = document.querySelector('[data-testid="mixer-strip"] [data-testid="mixer-strip-meters"]'); const v = Number(m?.dataset.gr); return m && m.dataset.gr !== '' && Number.isFinite(v) && Math.abs(v + 6) < 0.2 ? m.dataset.gr : null`, 120)
  const after = await app.ev(READ)
  check('strip GR meter shows the plugin-reported -6 dB while playing', !!live && /gain reduction/.test(after.label ?? ''), after)
  await app.shot(path.join(shotsDir, `mx5d-plugin-gr-meter-${size}.png`))
} catch (e) {
  check('no exception', false, String(e))
} finally {
  console.log(results.every((r) => r.pass) ? 'ALL PASSED' : 'FAILED')
  await app.stop()
}
