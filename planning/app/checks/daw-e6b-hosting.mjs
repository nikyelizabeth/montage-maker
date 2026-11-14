// check: oneoff owner=daw-e6b-hosting retire-after=never
// DAW-E6b cp5 in-app check (isolated test instance, startFresh = temp MM_DATA): plugin hosting modes. The test-only Mirage
// Stub Gain is scanned (sandboxed), Tools > Plugins... "Run plugins" switched to Shared (persists across reopening the
// dialog), the stub inserted twice on Audio 1; while playing both slots run in ONE host process (service status `shared`);
// the first slot's host is killed through the test hook -> slot 1 "Bypassed after a crash", slot 2 restarted by itself
// (not bypassed) and slot 1 now runs alone; the Plugins dialog lists the stub as "Isolated after a crash" and offers
// Forget + the "Always run alone" switch (FIX-DAW-E6b-review: wording + "Hosting" dt alignment). Shots: daw-e6b-hosting-<theme>-1366x768.png (dialog with the stub selected) in 7 themes.
// Needs: npm run build, npm run build:native. Run: npm run harness:hosting
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 E6b')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })
const dir = path.join(os.tmpdir(), 'mm-e6b')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 8
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}
const THEMES = [
  { id: 'mirage', skin: 'mirage' }, { id: 'studio', skin: 'studio' }, { id: 'hardware', skin: 'hardware' }, { id: 'light', skin: 'light' },
  { id: 'gray', skin: 'gray' }, { id: 'pink', skin: 'pink' }, { id: 'hc', skin: 'mirage', contrast: true },
]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const size = '1366x768'
const app = await startFresh({ port: 9446, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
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
const MODE = `const b = document.querySelector('[data-testid="plugin-hosting"] [aria-checked="true"], [data-testid="plugin-hosting"] [aria-pressed="true"], [data-testid="plugin-hosting"] [aria-selected="true"]'); return b ? b.textContent.trim() : null`
const SLOTS = `return [...document.querySelectorAll('[data-testid="plugin-slot"]')].map((s) => ({ state: s.dataset.state, crashed: !!s.querySelector('[data-testid="plugin-slot-crashed"]'), id: s.getAttribute('data-slot-id'), chain: s.getAttribute('data-chain') }))`
const STATUS = `const r = await window.api.plugins.testInstrumentStatus(); return Array.isArray(r?.slots) ? r.slots.map((s) => ({ slot: s.slot, state: s.state, shared: s.shared === true, crashes: s.crashes, forcedBypass: s.forcedBypass })) : r`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`const b = document.querySelector('[data-testid="music-add-audio"]') ?? [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Add audio...'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  check('audio track strip in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30))

  // 1. Plugins dialog: scan, default "Each alone", switch to Shared, persists when reopened
  check('Tools > Plugins... opens', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  check('stub effect found', await poll(`return [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].some((x) => /Stub ?Gain/i.test(x.innerText))`, 150))
  check('Run plugins shows the default "Each alone"', (await poll(MODE, 30)) === 'Each alone', await app.ev(MODE))
  await app.ev(`document.querySelector('[data-testid="plugin-hosting-shared"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  await closeDialog()
  await menu('Tools', 'Plugins')
  check('Shared is kept after reopening the dialog (stored in the profile)', (await poll(MODE, 30)) === 'Shared', await app.ev(MODE))
  await closeDialog()

  // 2. two stub gains on Audio 1, play: one shared host
  for (let i = 0; i < 2; i++) {
    await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]')?.click();return true`)
    await poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30)
    const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
    const pick = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
    if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
    if (i === 0) await closeDialog()
  }
  check('two slots on Audio 1', (await poll(`return document.querySelectorAll('[data-testid="plugin-slot"]').length === 2`, 30)), await app.ev(SLOTS))
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click();return true`)
  const ready = await poll(`const s = [...document.querySelectorAll('[data-testid="plugin-slot"]')]; return s.length === 2 && s.every((x) => /^(ready|restarted)$/.test(x.dataset.state))`, 120)
  check('both slots ready while playing', !!ready, await app.ev(SLOTS))
  const st1 = await poll(`const r = await window.api.plugins.testInstrumentStatus(); const s = Array.isArray(r?.slots) ? r.slots.filter((x) => x.slot >= 0) : []; return s.length === 2 && s.every((x) => x.shared === true) ? s.map((x) => ({ slot: x.slot, state: x.state, shared: x.shared })) : null`, 50)
  check('service: both slots share one host process (shared)', !!st1, st1 ?? await app.ev(STATUS))
  await app.shot(path.join(shotsDir, `daw-e6b-shared-ready-${size}.png`))

  // 3. kill slot 1's host: slot 1 bypassed + alone, slot 2 restarted by itself (not bypassed)
  const ids = await app.ev(SLOTS)
  const killed = await app.ev(`return await window.api.plugins.testKillSlot(${JSON.stringify(ids?.[0]?.chain ?? '')}, ${JSON.stringify(ids?.[0]?.id ?? '')})`, 15000)
  check('test hook killed the shared host (slot 1 blamed)', killed?.ok === true, killed)
  const after = await poll(`const r = await window.api.plugins.testInstrumentStatus(); const s = Array.isArray(r?.slots) ? r.slots.filter((x) => x.slot >= 0).sort((a, b) => a.slot - b.slot) : [];
    return s.length === 2 && s[0].crashes === 1 && s[0].forcedBypass && !s[0].shared && s[1].crashes === 0 && !s[1].forcedBypass && s[1].shared && /^(ready|restarted)$/.test(s[1].state) ? s.map((x) => ({ slot: x.slot, state: x.state, shared: !!x.shared, crashes: x.crashes, forcedBypass: x.forcedBypass })) : null`, 100)
  check('slot 1 bypassed and alone; slot 2 restarted in the shared host, not bypassed, no crash counted', !!after, after ?? await app.ev(STATUS))
  const ui = await poll(`const s = [...document.querySelectorAll('[data-testid="plugin-slot"]')]; return s.length === 2 && s[0].querySelector('[data-testid="plugin-slot-crashed"]') && !s[1].querySelector('[data-testid="plugin-slot-crashed"]') ? true : null`, 50)
  check('dialog: slot 1 "Bypassed after a crash", slot 2 not', !!ui, await app.ev(SLOTS))
  await app.shot(path.join(shotsDir, `daw-e6b-crash-isolated-${size}.png`))
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await closeDialog()

  // 4. Plugins dialog: the stub now "Isolated after a crash"; select it -> "Isolated automatically after 1 crash" + Forget +
  // the "Always run alone" switch (off: the user's choice, separate from the automatic isolation); shots in 7 themes
  await menu('Tools', 'Plugins')
  const note = await poll(`const n = document.querySelector('[data-testid="plugin-alone-note"]'); return n ? n.textContent.trim() : null`, 30)
  check('list: stub marked "Isolated after a crash"', !!note && /Isolated after a crash/.test(note), note)
  await app.ev(`[...document.querySelectorAll('[data-testid="plugin-select"]')].find((b) => /Stub ?Gain/i.test(b.textContent))?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  const detail = await app.ev(`const sw = document.querySelector('[data-testid="plugin-run-alone"]'); return { history: document.querySelector('[data-testid="plugin-history"]')?.textContent ?? null, forget: !!document.querySelector('[data-testid="plugin-forget-history"]'), alone: sw ? sw.closest('.ui-field')?.querySelector('label')?.textContent ?? null : null, on: sw?.getAttribute('aria-checked') ?? null }`)
  check('selected stub: "Isolated automatically after 1 crash", Forget and an "Always run alone" switch (off) shown', detail?.history === 'Isolated automatically after 1 crash' && detail.forget && detail.alone === 'Always run alone' && detail.on === 'false', detail)
  const align = await app.ev(`const dt = document.querySelector('.mu-plugins-hosting-dt'); const lab = document.querySelector('[data-testid="plugin-run-alone"]')?.closest('.ui-field')?.querySelector('label');
    if (!dt || !lab) return null; const mid = (el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return b.top + b.height / 2 };
    return { dt: Math.round(mid(dt) * 10) / 10, label: Math.round(mid(lab) * 10) / 10, dpr: window.devicePixelRatio }`)
  check('"Hosting" text centred on the "Always run alone" label (<= 1 px)', align && Math.abs(align.dt - align.label) <= 1, align)
  await app.ev(`document.querySelector('[data-testid="plugin-selected"]')?.scrollIntoView({ block: 'nearest' }); return true`)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `daw-e6b-hosting-${t.id}-${size}.png`))
  }
  await app.ev(look(THEMES[0]))
  const fit = await app.ev(`const d = document.querySelector('[data-testid="plugin-hosting"]'); const r = d.getBoundingClientRect(); const dlg = d.closest('[role="dialog"]').getBoundingClientRect(); return { inside: r.left >= dlg.left && r.right <= dlg.right + 1, h: Math.round(r.height), w: Math.round(r.width) }`)
  check('hosting row fits inside the dialog at 1366x768', fit?.inside, fit)
  const axe = await app.ev(`if (!window.axe) return 'no axe'; const r = await window.axe.run(document.querySelector('[data-testid="plugin-browser"]')); return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)`, 20000).catch(() => 'no axe')
  check('no serious/critical a11y violations in the Plugins dialog (axe, when available)', axe === 'no axe' || (Array.isArray(axe) && axe.length === 0), axe)
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-e6b-failure.png')).catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-e6b-hosting: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
