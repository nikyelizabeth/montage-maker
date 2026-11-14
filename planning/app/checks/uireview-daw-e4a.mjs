// check: oneoff owner=uireview-daw-e4a retire-after=never
// UIREVIEW-DAW-E4a (review tooling only, no product code): shots of every plugin slot settings state added by DAW-E4a/E4a2,
// in all 7 themes at 1366x768 and 1920x1080. Isolated test instance (startFresh = temp MM_DATA), project only in the run's
// temp work folder, test-only Mirage Stub Gain VST3 copied to a test folder. One audio track gets a chain of five slots
// patched into the saved file: other plugin version (Apply saved settings), missing plugin (Relink), old settings kept
// (Discard old settings), unreadable saved settings (could not be restored), and a damaged slot entry.
// Needs: npm run build, npm run build:native. Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e4a.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { crc32, encodeBase64 } = await import('../../../src/shared/plugins/pluginState.ts')

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 UIR-E4a')
const dir = path.join(os.tmpdir(), 'mm-uir-e4a')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 10
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
]
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'NOTE', name, JSON.stringify(detail ?? '')) }

async function run(size, port) {
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })
  const app = await startFresh({ port, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav } })
  const file = app.path('uir-e4a-song.montage.json')
  const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body).catch(() => null); if (v) return v; await wait(200) } return null }
  const menu = (top, re) => app.ev(`
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    const t = [...document.querySelectorAll('[role="menubar"] [role="menuitem"]')].find((e) => e.textContent.trim() === ${JSON.stringify(top)})
    if (!t) return 'no top menu'
    t.click(); await wait(300)
    const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => new RegExp(${JSON.stringify(re)}).test(e.textContent.trim()))
    if (!it) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item' }
    it.click(); await wait(500)
    return 'clicked'`, 15000)
  const closeDialog = () => app.ev(`[...document.querySelectorAll('[role="dialog"] .ui-dialog-actions button')].find((b) => b.textContent.trim() === 'Close')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  const openSlots = async () => { await app.ev(`document.querySelector('[data-testid="mixer-chips"][data-plugins]')?.click(); return true`); return poll(`return !!document.querySelector('[data-testid="plugin-slots"]')`, 30) }
  const esc = () => app.ev(`document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return true`)
  const setTheme = (t) => app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
  const scrollSlots = (to) => app.ev(`let e = document.querySelector('[data-testid="plugin-slots"]'); while (e && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; if (!e) return 'no scroller'; e.scrollTop = ${to === 'end' ? 'e.scrollHeight' : '0'}; await new Promise((r) => setTimeout(r, 300)); return { sh: e.scrollHeight, ch: e.clientHeight }`)
  // the slot menu toggles on its trigger; a synthetic click never sends the pointerdown that dismisses it, so set it explicitly
  const slotMenu = (open) => app.ev(`const b = document.querySelector('[data-testid="plugin-slot-menu"] button'); if (!b) return null; if ((b.getAttribute('aria-expanded') === 'true') !== ${open}) b.click(); await new Promise((r) => setTimeout(r, 400)); return b.getAttribute('aria-expanded')`)
  const menuPick = (re) => app.ev(`const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => ${re}.test(e.textContent)); it?.click(); await new Promise((r) => setTimeout(r, 400)); return !!it`)
  const shot = (name) => app.shot(path.join(shotsDir, `uireview-daw-e4a-${name}-${size}.png`))
  // FIX-DAW-E4a-review M1: where the panel opened (which slot row), whether it is fully on screen without a manual scroll,
  // its title and where focus is
  const panelAt = (id) => app.ev(`const p = document.querySelector('[data-testid="plugin-panel-${id}"]'); if (!p) return null; const r = p.getBoundingClientRect(); const a = document.activeElement
    return { inRow: p.closest('[data-testid="plugin-slot"]')?.dataset.slotId ?? null, top: Math.round(r.top), bottom: Math.round(r.bottom), vh: innerHeight, visible: r.top >= 0 && r.bottom <= innerHeight,
      focusIn: p.contains(a), focus: a?.dataset?.testid ?? a?.textContent?.trim() ?? a?.tagName, title: p.querySelector('.ui-section-toggle')?.textContent?.replace(/^\\W+/, '').trim() }`)
  const panelOk = (v, slotId) => !!v && v.inRow === slotId && v.visible && v.focusIn
  const play = async (ms) => {
    await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
    await wait(ms)
    if (await app.ev(`return document.querySelector('[data-testid="transport-play"]')?.getAttribute('aria-pressed') === 'true'`)) await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`)
    await wait(500)
  }
  try {
    await wait(1500)
    await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
    await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
    await app.ev(`document.querySelector('[data-testid="music-empty-add-audio"]')?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
    check(`${size} clip placed`, await poll(`return document.querySelector('[data-testid="music-empty"]')?.dataset.state === 'content'`, 40))
    await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30)
    await menu('Tools', '^Plugins')
    await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`)
    await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
    check(`${size} stub scanned`, !!(await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText).find((x) => /Stub ?Gain/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)))
    await closeDialog()
    await openSlots()
    const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
    const pick = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
    await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
    check(`${size} stub inserted`, await poll(`return document.querySelector('[data-testid="plugin-slot"]')?.dataset.status === 'ok'`, 30))
    await closeDialog()
    await poll(`const s = await window.api.getSession(); return !!s?.project?.music?.tracks?.some((t) => t.pluginSlots?.length)`, 450)
    await app.ev(`return await window.api.saveProject((await window.api.getSession()).project, { filePath: ${JSON.stringify(file)} })`, 20000)
    // reopen, play, save: the slot gets the stub's real state blob
    await app.open(file, { music: true })
    await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 40)
    await play(2500)
    await menu('File', '^Save(\\s|Ctrl|$)')
    await wait(2500)
    // the five-state chain, patched into the saved file
    const j = JSON.parse(readFileSync(file, 'utf8'))
    const m = j.music ?? j.project?.music
    const track = m.tracks.find((t) => Array.isArray(t.pluginSlots) && t.pluginSlots.length)
    const base = track.pluginSlots[0]
    check(`${size} base slot has a saved state`, !!base.state, base.state && { v: base.state.pluginVersion })
    const junk = new Uint8Array(96).map((_, i) => (i * 37 + 11) & 255)
    const clone = (o) => JSON.parse(JSON.stringify(o))
    const other = { ...clone(base), id: 'uir-other', state: { ...clone(base.state), pluginVersion: '0.0.9' } }
    const missing = { ...clone(base), id: 'uir-missing', plugin: { ...clone(base.plugin), uid: 'uir-not-installed-0001', name: 'Studio Plate Reverb', vendor: 'Example Audio' } }
    const kept = { ...clone(base), id: 'uir-kept', previous: { plugin: { ...clone(base.plugin), uid: 'uir-old-0002', name: 'Vintage Echo', vendor: 'Example Audio' } } }
    const bad = { ...clone(base), id: 'uir-bad', state: { ...clone(base.state), data: encodeBase64(junk), bytes: junk.length, crc32: crc32(junk) } }
    const broken = { v: 1, id: 'uir-broken' }
    track.pluginSlots = [other, missing, kept, bad, broken]
    writeFileSync(file, JSON.stringify(j))
    await app.open(file, { music: true })
    await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 40)
    await play(3000)
    // FIX-DAW-E4a-review M3: the strip's insert chips show the missing plugin (problem marker + tooltip)
    const chips = await poll(`const c = [...document.querySelectorAll('[data-testid="mixer-chip"]')].map((e) => ({ t: e.textContent, cls: e.className, st: e.dataset.status ?? null, title: e.title })); return c.some((x) => /problem/.test(x.cls)) ? c : null`, 40)
    check(`${size} mixer chip shows the missing plugin`, (chips ?? []).some((c) => /problem/.test(c.cls) && /Missing plugin: Studio Plate Reverb|missing/.test(c.title)), chips)
    check(`${size} mixer chip marks other-version settings`, (chips ?? []).some((c) => /differs/.test(c.cls)), chips?.map((c) => [c.t, c.cls, c.st]))
    await shot('mixer-strip')
    for (const t of THEMES.filter((x) => ['mirage', 'light', 'hc', 'pink'].includes(x.id))) { await setTheme(t); await shot(`mixer-chips-${t.id}`) }
    await setTheme(THEMES[0])
    await openSlots()
    await poll(`return document.querySelectorAll('[data-testid="plugin-slot"]').length >= 5`, 40)
    await wait(1500)
    const rows = await app.ev(`return [...document.querySelectorAll('[data-testid="plugin-slot"]')].map((s) => ({ status: s.dataset.status, state: s.dataset.state, text: s.innerText.replace(/\\s+/g, ' ').trim().slice(0, 220) }))`)
    check(`${size} slot rows`, rows?.length === 5, rows)
    check(`${size} could-not-restore notice shown`, rows?.some((r) => /could not be restored/.test(r.text)), rows?.find((r) => r.state && /uir|Stub/.test(r.text) && r.status === 'ok'))
    const kbd = await app.ev(`const b = document.querySelector('[data-testid="plugin-slot-menu"] button'); return b ? { label: b.getAttribute('aria-label'), title: b.title, haspopup: b.getAttribute('aria-haspopup') } : null`)
    check(`${size} slot menu button labelled`, !!kbd?.label, kbd)
    for (const t of THEMES) {
      await setTheme(t)
      await scrollSlots('top')
      await shot(`states-top-${t.id}`)
      await scrollSlots('end')
      await shot(`states-end-${t.id}`)
      await scrollSlots('top')
      // slot menu (first slot: other version)
      await slotMenu(true)
      const items = await app.ev(`return [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim())`)
      if (t.id === 'mirage') check(`${size} slot menu items`, items?.length > 0, items)
      await shot(`menu-${t.id}`)
      await slotMenu(false)
      // relink panel (missing slot)
      await app.ev(`document.querySelector('[data-testid="plugin-slot-relink"]')?.click(); return true`)
      await poll(`return !!document.querySelector('[data-testid="plugin-panel-relink"]')`, 20)
      await wait(400) // no harness scroll: the panel must bring itself into view (M1)
      if (t.id === 'mirage') { const v = await panelAt('relink'); check(`${size} relink panel in the missing slot's row, on screen, focused`, panelOk(v, 'uir-missing'), v) }
      await shot(`relink-${t.id}`)
      await app.ev(`[...document.querySelectorAll('[data-testid="plugin-panel-relink"] button')].find((b) => b.textContent.trim() === 'Cancel')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
      if (t.id === 'mirage') check(`${size} Cancel returns focus to the slot menu`, await app.ev(`return document.activeElement?.closest('[data-testid="plugin-slot-menu"]')?.closest('[data-testid="plugin-slot"]')?.dataset.slotId ?? null`) === 'uir-missing')
    }
    await setTheme(THEMES[0])
    // save a preset from the first slot (menu), then the load panel lists it
    await scrollSlots('top')
    await slotMenu(true)
    await menuPick('/Save plugin preset/')
    const savePanel = await poll(`return !!document.querySelector('[data-testid="plugin-panel-savePreset"]')`, 20)
    check(`${size} save preset panel opens from the slot menu`, savePanel)
    await wait(400)
    { const v = await panelAt('savePreset'); check(`${size} save preset panel in the first slot's row, on screen, focused`, panelOk(v, 'uir-other'), v) }
    await app.ev(`const i = document.querySelector('[data-testid="plugin-preset-name"] input, input[data-testid="plugin-preset-name"]'); if (!i) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'Warm half gain'); i.dispatchEvent(new Event('input', { bubbles: true })); return true`)
    for (const t of THEMES) { await setTheme(t); await shot(`savepreset-${t.id}`) }
    await setTheme(THEMES[0])
    await app.ev(`document.querySelector('[data-testid="plugin-preset-save"]')?.click(); return true`)
    const saved = await poll(`return !document.querySelector('[data-testid="plugin-panel-savePreset"]') || document.querySelector('[data-testid="plugin-panel-why"]')?.textContent || null`, 80)
    check(`${size} preset saved`, !!savePanel && saved === true, saved)
    await slotMenu(true)
    await menuPick('/Load plugin preset/')
    const loadList = await poll(`const p = document.querySelector('[data-testid="plugin-panel-loadPreset"]'); return p && !/Loading presets/.test(p.innerText) ? p.innerText.replace(/\\s+/g, ' ').trim() : null`, 40)
    check(`${size} load preset panel lists the preset`, /Choose a preset|Warm half gain/.test(loadList ?? ''), loadList)
    await wait(400)
    { const v = await panelAt('loadPreset'); check(`${size} load preset panel in the first slot's row, on screen, list focused`, panelOk(v, 'uir-other') && v.focus === 'plugin-preset-pick', v) }
    for (const t of THEMES) { await setTheme(t); await shot(`loadpreset-${t.id}`) }
    await setTheme(THEMES[0])
    await app.ev(`[...document.querySelectorAll('[data-testid="plugin-panel-loadPreset"] button')].find((b) => b.textContent.trim() === 'Cancel')?.click(); return true`)
    // Ctrl K: the five slot commands are searchable
    await closeDialog()
    await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
    const typed = await app.ev(`const i = document.querySelector('[role="dialog"] input, [role="combobox"]'); if (!i) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'plugin'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
    const found = await app.ev(`return [...document.querySelectorAll('[role="option"], [role="listbox"] li')].map((e) => e.textContent.replace(/\\s+/g, ' ').trim()).slice(0, 20)`)
    check(`${size} Ctrl K lists plugin slot commands`, typed && (found ?? []).some((x) => /Relink plugin|plugin preset|saved settings|old settings/.test(x)), found)
    await shot('ctrlk-mirage')
    await esc()
    // after "Apply saved settings" and "Discard old settings" (mirage)
    await openSlots()
    await app.ev(`document.querySelector('[data-testid="plugin-slot-applySaved"]')?.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
    await app.ev(`document.querySelector('[data-testid="plugin-slot-discardOld"]')?.click(); await new Promise((r) => setTimeout(r, 1500)); return true`)
    const after = await app.ev(`return [...document.querySelectorAll('[data-testid="plugin-slot"]')].map((s) => ({ status: s.dataset.status, text: s.innerText.replace(/\\s+/g, ' ').trim().slice(0, 160) }))`)
    check(`${size} after apply + discard`, !(after ?? []).some((r) => /Apply saved settings|Discard old settings/.test(r.text)), after)
    await scrollSlots('top')
    await shot('after-apply-discard-mirage')
    check(`${size} app responsive`, (await app.ev('return 1 + 1')) === 2)
  } catch (error) {
    check(`${size} harness completed`, false, { error: String(error) })
    await app.shot(path.join(shotsDir, `uireview-daw-e4a-failure-${size}.png`)).catch(() => {})
  } finally {
    await app.stop()
    await wait(1500)
    try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
  }
}

await run('1366x768', 9441)
await run('1920x1080', 9442)
const notes = results.filter((r) => !r.pass)
console.log(`uireview-daw-e4a: ${results.length - notes.length}/${results.length} as expected`)
process.exit(0)
