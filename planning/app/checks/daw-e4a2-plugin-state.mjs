// check: oneoff owner=daw-e4a2-plugin-state retire-after=never
// DAW-E4a2 cp3 in-app check (isolated test instance, startFresh = temp MM_DATA; project files only in the run's temp work folder).
// The test-only Mirage Stub Gain VST3 (state "MMGAIN=x.xxxx", default 0.5) is scanned from a user folder and inserted on an
// audio track. 1) Save: the save refresh writes the running plugin's state into the slot (MMGAIN=0.5000). 2) The saved blob is
// patched to gain 0.25 on disk and the project reopened: playing, the master meter is about half the 0.5 level (state restored
// before the audio client attaches). 3) The stub is removed from the scanned folder and the folder rescanned: on reopen the
// slot shows "Missing plugin" with Relink, audio passes through (about twice the 0.5 level), and a save keeps the slot byte for
// byte. Screens of the slot notice + relink panel in all 7 themes.
// Needs: npm run build, npm run build:native. Run: npm run harness:pluginstate
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { crc32, decodeBase64, encodeBase64 } = await import('../../../src/shared/plugins/pluginState.ts')

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 E4a2')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })

const dir = path.join(os.tmpdir(), 'mm-e4a2')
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

// JUCE MemoryBlock base64 (same helpers as test/native/pluginStateService.test.ts): the host's VST3 state XML carries the
// plugin's own bytes ("MMGAIN=x.xxxx") inside <IComponent>; test-only reading/patching of the gain in place.
const J64 = '.ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+'
function j64Decode(s) {
  const dot = s.indexOf('.'), n = Number(s.slice(0, dot)), out = new Uint8Array(n)
  let bit = 0
  for (let i = dot + 1; i < s.length && bit < n * 8; i++, bit += 6) { const v = J64.indexOf(s[i]); for (let b = 0; b < 6 && bit + b < n * 8; b++) if (v & (1 << b)) out[(bit + b) >> 3] |= 1 << ((bit + b) & 7) }
  return out
}
function j64Encode(d) {
  let s = `${d.length}.`
  const chars = Math.ceil((d.length * 8) / 6)
  for (let i = 0; i < chars; i++) { let v = 0; for (let b = 0; b < 6; b++) { const bit = i * 6 + b; if (bit < d.length * 8 && (d[bit >> 3] >> (bit & 7)) & 1) v |= 1 << b } s += J64[v] }
  return s
}
const comp = (a) => { const t = Buffer.from(a).toString('latin1'); const from = t.indexOf('<IComponent>') + 12, to = t.indexOf('</IComponent>'); return from > 12 && to > from ? { from, to, c: j64Decode(t.slice(from, to)) } : null }
const gainOf = (a) => { const x = comp(a); if (!x) return null; const t = Buffer.from(x.c).toString('latin1'); const at = t.indexOf('MMGAIN='); return at < 0 ? null : t.slice(at + 7, at + 13) }
function patchGain(a, gain6) {
  const x = comp(a)
  const at = Buffer.from(x.c).toString('latin1').indexOf('MMGAIN=')
  x.c.set(Buffer.from(gain6, 'latin1'), at + 7)
  const b = Uint8Array.from(a)
  b.set(Buffer.from(j64Encode(x.c), 'latin1'), x.from)
  return b
}

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const size = '1366x768'
const app = await startFresh({ port: 9437, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
const file = app.path('e4a2-song.montage.json')
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body).catch(() => null); if (v) return v; await wait(200) } return null }
const menu = (top, re) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
  if (!t) return 'no top menu'
  t.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => new RegExp(${JSON.stringify(re)}).test(e.textContent.trim()))
  if (!it) { const seen = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim()); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item: ' + seen.join(' | ') }
  it.click(); await wait(500)
  return 'clicked'`, 15000)
const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
const openSlots = async () => { await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]')?.click(); return true`); return poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30) }
const SLOT = `const s = document.querySelector('[data-testid="plugin-slot"]'); if (!s) return null;
  return { state: s.dataset.state, status: s.dataset.status, text: s.innerText.replace(/\\s+/g, ' ').trim() }`
const playPeak = async (ms = 2500) => {
  const PLAYING = `return document.querySelector('[data-testid="transport-play"]')?.getAttribute('aria-pressed') === 'true'`
  for (let i = 0; i < 4 && !(await app.ev(PLAYING)); i++) {
    await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`)
    if (await poll(PLAYING, 20)) break
  }
  await wait(1500)
  let max = 0
  const seen = []
  for (let t = 0; t < ms; t += 100) {
    const r = await app.ev(`const m = document.querySelector('[data-testid="mixer-master-meter"]'); const o = document.querySelector('[data-testid="output-meter"]'); return { m: m ? Number(m.dataset.peak) : null, o: o ? Number(o.getAttribute('data-peak')) : null, play: document.querySelector('[data-testid="transport-play"]')?.getAttribute('aria-pressed') }`)
    if (seen.length < 3) seen.push(r)
    max = Math.max(max, Number(r?.m) || 0, Number(r?.o) || 0); await wait(100)
  }
  if (await app.ev(PLAYING)) await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`)
  await wait(500)
  if (!max) console.log('meter samples', JSON.stringify(seen))
  return max
}
const savedSlots = () => {
  const j = JSON.parse(readFileSync(file, 'utf8'))
  const m = j.music ?? j.project?.music
  return m?.tracks?.find((t) => Array.isArray(t.pluginSlots) && t.pluginSlots.length)?.pluginSlots ?? null
}
const saveByMenu = async () => { const r = await menu('File', '^Save(\\s|Ctrl|$)'); await wait(2500); return r }
try {
  await wait(1500)
  // a new song with an audio clip (Tools > Plugins... is a Music Studio item)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  check('Add audio... (test pick) clicked', await app.ev(`const b = document.querySelector('[data-testid="music-empty-add-audio"]'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return !!b`))
  check('clip placed', await poll(`return document.querySelector('[data-testid="music-empty"]')?.dataset.state === 'content'`, 40))
  check('audio track strip in the mixer', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30))
  // scan the stub (cache persists in the isolated data across restarts)
  const m1 = await menu('Tools', '^Plugins')
  check('Tools > Plugins... opens', m1 === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`), m1)
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  check('scan lists the stub as Found', !!(await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText).find((x) => /Stub ?Gain/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)))
  await closeDialog()
  // the stub inserted from the strip's Plugins dialog, then the song saved to the work folder
  check('Plugins dialog opens', await openSlots())
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const pick = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
  if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('stub inserted, status ok', await poll(`const s = document.querySelector('[data-testid="plugin-slot"]'); return s?.dataset.status === 'ok'`, 30), await app.ev(SLOT))
  await closeDialog()
  // the recovery session carries the live project (written up to the autosave interval after the edit)
  const hasSlot = `const s = await window.api.getSession(); return !!s?.project?.music?.tracks?.some((t) => t.pluginSlots?.length)`
  check('recovery session holds the slot', await poll(hasSlot, 450))
  const first = await app.ev(`return await window.api.saveProject((await window.api.getSession()).project, { filePath: ${JSON.stringify(file)} })`, 20000)
  check('project written to the work folder', first === file, first)
  check('no state saved before the plugin ran', savedSlots()?.[0]?.state === undefined, savedSlots()?.[0])
  { const j = JSON.parse(readFileSync(file, 'utf8')); const m = j.music ?? j.project?.music; console.log('tracks', JSON.stringify((m?.tracks ?? []).map((t) => ({ id: t.id, type: t.type, clips: t.clips?.length ?? 0, slots: t.pluginSlots?.length ?? 0 })))) }

  // 1. reopen, play (default gain 0.5), File > Save -> the save refresh stores MMGAIN=0.5000
  await app.open(file, { music: true })
  check('reopened: mixer strip', await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 40))
  const p50 = await playPeak()
  check('plays through the stub (gain 0.5): master meter moves', p50 > 0.05, p50)
  check('File > Save', (await saveByMenu()) === 'clicked')
  const s1 = savedSlots()?.[0]
  const bytes1 = s1?.state ? Buffer.from(decodeBase64(s1.state.data)) : null
  check('save refresh wrote the running state (gain 0.5000), CRC ok', !!bytes1 && gainOf(bytes1) === '0.5000' && s1.state.crc32 === crc32(new Uint8Array(bytes1)), s1?.state && { bytes: s1.state.bytes, crc: s1.state.crc32, version: s1.state.pluginVersion, gain: bytes1 && gainOf(bytes1) })

  // 2. patch the saved state to gain 0.25 on disk, reopen, play: about half the level
  if (bytes1 && gainOf(bytes1)) {
    const patched = patchGain(new Uint8Array(bytes1), '0.2500')
    const j = JSON.parse(readFileSync(file, 'utf8'))
    const m = j.music ?? j.project?.music
    const slot = m.tracks.find((t) => Array.isArray(t.pluginSlots) && t.pluginSlots.length).pluginSlots[0]
    slot.state = { ...slot.state, data: encodeBase64(patched), crc32: crc32(patched), bytes: patched.length }
    writeFileSync(file, JSON.stringify(j))
  }
  await app.open(file, { music: true })
  await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 40)
  const p25 = await playPeak()
  check('saved gain 0.25 restored: master peak about half of the 0.5 run', p25 > 0 && Math.abs(p25 / p50 - 0.5) < 0.08, { p50, p25, ratio: p25 / p50 })
  await openSlots()
  check('slot with a restored state shows no settings notice', !(await app.ev(`return !!document.querySelector('[data-testid="plugin-slot-settings"]')`)), await app.ev(SLOT))
  await app.shot(path.join(shotsDir, `daw-e4a2-slot-restored-${size}.png`))
  await closeDialog()

  // 3. stub gone from the scanned folder, rescan, reopen: Missing plugin, pass-through, save byte-identical
  rmSync(path.join(folder, 'MirageStubGain.vst3'), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
  await menu('Tools', '^Plugins')
  await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`)
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText).find((x) => /Stub ?Gain/i.test(x)); return !r || /missing|not found/i.test(r)`, 150)
  await closeDialog()
  const before = JSON.stringify(savedSlots())
  await app.open(file, { music: true })
  await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 40)
  await openSlots()
  const miss = await poll(`const s = document.querySelector('[data-testid="plugin-slot"]'); return s?.dataset.status === 'missing' ? s.innerText.replace(/\\s+/g, ' ').trim() : null`, 40)
  check('slot shows "Missing plugin" with Relink plugin...', !!miss && /Missing plugin: Mirage ?Stub ?Gain/.test(miss) && /Relink plugin/.test(miss), miss)
  const tog = await app.ev(`const b = document.querySelector('[data-testid="plugin-slot-bypass"]'); return b ? { label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), disabled: b.disabled } : null`)
  check('missing slot: power toggle shows not processing', tog?.pressed === 'false' && tog.disabled === true && /Not running/.test(tog.label ?? ''), tog)
  await app.shot(path.join(shotsDir, `daw-e4a2-missing-${size}.png`))
  await closeDialog()
  const pMiss = await playPeak()
  check('missing plugin: audio passes through (about twice the 0.5 level)', pMiss > 0 && Math.abs(pMiss / p50 - 2) < 0.3, { p50, pMiss, ratio: pMiss / p50 })
  check('File > Save (missing plugin)', (await saveByMenu()) === 'clicked')
  check('saved slot byte-identical (state kept, nothing refreshed)', JSON.stringify(savedSlots()) === before, { before: before.slice(0, 120), after: JSON.stringify(savedSlots()).slice(0, 120) })

  // 4. the Relink panel through the slot notice button (registry command), then all 7 themes of notice + panel
  await openSlots()
  await app.ev(`document.querySelector('[data-testid="plugin-slot-relink"]')?.click(); return true`)
  const panel = await poll(`const p = document.querySelector('[data-testid="plugin-panel-relink"]'); return p ? p.innerText.replace(/\\s+/g, ' ').trim() : null`, 30)
  check('Relink plugin... opens the relink panel (no installed match -> says so)', !!panel && /Relink Mirage ?Stub ?Gain/.test(panel) && /No installed effect matches/.test(panel), panel)
  const THEMES = [
    { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
    { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
  ]
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
    await app.shot(path.join(shotsDir, `daw-e4a2-missing-relink-${t.id}-${size}.png`))
  }
  await app.ev(`const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; return true`)
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, 'daw-e4a2-failure.png')).catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`daw-e4a2-plugin-state: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
