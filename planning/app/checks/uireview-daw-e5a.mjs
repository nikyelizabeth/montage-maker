// check: oneoff owner=uireview-daw-e5a retire-after=never
// UIREVIEW-DAW-E5a (review tooling only, no product code): shots of the plugin editor UI added by DAW-E5a (slot Editor
// button, refusal note, slot menu entries, "Plugin editors" dock list detached/parked, Mix view, Ctrl K) in all 7 themes at
// 1366x768, 1440x900 and 1366x768 @150 %. Isolated test instance (startFresh = temp MM_DATA), project only in the run's temp
// work folder, test-only Mirage Stub Gain VST3 (minimal editor) copied to a test folder.
// Needs: npm run build, npm run build:native. Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e5a.mjs
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 UIR-E5a')
const dir = path.join(os.tmpdir(), 'mm-uir-e5a')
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
const THEMES = [
  { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
  { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
]
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'NOTE', name, JSON.stringify(detail ?? '')) }

async function run(size, dpr, port) {
  const tag = dpr ? `${size}@${dpr * 100}` : size
  rmSync(folder, { recursive: true, force: true })
  mkdirSync(folder, { recursive: true })
  cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })
  const env = { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav }
  if (dpr) env.MM_TEST_DPR = String(dpr)
  const app = await startFresh({ port, env })
  const file = app.path('uir-e5a-song.montage.json')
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
  const slotMenu = (open) => app.ev(`const b = document.querySelector('[data-testid="plugin-slot-menu"] button'); if (!b) return null; if ((b.getAttribute('aria-expanded') === 'true') !== ${open}) b.click(); await new Promise((r) => setTimeout(r, 400)); return b.getAttribute('aria-expanded')`)
  const shot = (name) => app.shot(path.join(shotsDir, `uireview-daw-e5a-${name}-${tag.replace('@', '-')}.png`))
  const PLAYING = `return document.querySelector('[data-testid="transport-play"]')?.getAttribute('aria-pressed') === 'true'`
  const playBriefly = async () => {
    for (let i = 0; i < 4 && !(await app.ev(PLAYING)); i++) { await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`); if (await poll(PLAYING, 20)) break }
    await wait(2000)
    if (await app.ev(PLAYING)) await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); return true`)
    await wait(500)
  }
  const slotReady = () => poll(`const s = document.querySelector('[data-testid="plugin-slot"]'); return s?.dataset.state === 'ready' || s?.dataset.state === 'restarted' ? s.dataset.state : null`, 60)
  const editorList = () => app.ev(`return await window.api.plugins.editorList()`)
  const rect = (sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), vw: innerWidth, vh: innerHeight }`)
  const listRow = () => app.ev(`const r = document.querySelector('[data-testid="plugin-editor-row"]'); if (!r) return null; return { state: r.dataset.state, text: r.innerText.replace(/\\s+/g, ' ').trim(), buttons: [...r.querySelectorAll('button')].map((b) => ({ t: b.textContent.trim(), label: b.getAttribute('aria-label'), title: b.title })) }`)
  let firstBounds = null // FIX-DAW-E5a: first editor place (cascade check)
  try {
    await wait(1500)
    await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
    await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
    await app.ev(`const b = document.querySelector('[data-testid="music-empty-add-audio"]'); b?.click(); await new Promise((r) => setTimeout(r, 3500)); return !!b`)
    await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 30)
    const m1 = await menu('Tools', '^Plugins')
    await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`)
    await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
    await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText).find((x) => /Stub ?Gain/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)
    await closeDialog()
    await openSlots()
    const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
    const pick = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
    if (pick) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(pick?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
    check(`${tag} setup: Tools menu + stub inserted`, m1 === 'clicked' && await poll(`return document.querySelector('[data-testid="plugin-slot"]')?.dataset.status === 'ok'`, 30), m1)
    await closeDialog()
    await poll(`const s = await window.api.getSession(); return !!s?.project?.music?.tracks?.some((t) => t.pluginSlots?.length)`, 450)
    await app.ev(`return await window.api.saveProject((await window.api.getSession()).project, { filePath: ${JSON.stringify(file)} })`, 20000)
    await app.open(file, { music: true })
    await poll(`return !!document.querySelector('[data-testid="mixer-strip"]')`, 40)

    // (1) before the slot runs: Editor button state + refusal text (truthful)
    await openSlots()
    await wait(800)
    const before = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot"]'); const b = document.querySelector('[data-testid="plugin-slot-editor"]'); return { state: s?.dataset.state, btn: b ? { disabled: b.disabled, title: b.title, label: b.getAttribute('aria-label') } : null }`)
    check(`${tag} before play: slot state + Editor button`, true, before)
    if (before?.btn && !before.btn.disabled) {
      await app.ev(`document.querySelector('[data-testid="plugin-slot-editor"]').click(); return true`)
      const note = await poll(`return document.querySelector('[data-testid="plugin-slot-editor-note"]')?.textContent ?? null`, 20)
      check(`${tag} before play: Editor click gives a truthful note`, !!note, note)
      for (const t of THEMES.filter((x) => ['mirage', 'light', 'hc'].includes(x.id))) { await setTheme(t); await shot(`refused-${t.id}`) }
      await setTheme(THEMES[0])
    }
    await closeDialog()

    // (2) play: slot runs; open the editor from the dialog
    await playBriefly()
    await openSlots()
    check(`${tag} slot running`, await slotReady())
    // FIX-DAW-E5a: the button is a toggle now; when step (1) already opened the editor (slot was running), do not click it shut
    if ((await editorList())?.[0]?.state !== 'detached') await app.ev(`document.querySelector('[data-testid="plugin-slot-editor"]').click(); return true`)
    const shown = await poll(`const l = await window.api.plugins.editorList(); return Array.isArray(l) && l[0]?.state === 'detached' ? l[0] : null`, 40)
    await wait(1000)
    const placed = (await editorList())?.[0]
    const scr = await app.ev(`return { availLeft: screen.availLeft, availTop: screen.availTop, availWidth: screen.availWidth, availHeight: screen.availHeight, width: screen.width, height: screen.height, dpr: devicePixelRatio, winX: screenX, winY: screenY, outerW: outerWidth, outerH: outerHeight }`)
    const b = placed?.bounds
    const inside = !!b && !!scr && b.x >= scr.availLeft && b.y >= scr.availTop && b.x + b.width <= scr.availLeft + scr.availWidth && b.y + b.height <= scr.availTop + scr.availHeight
    check(`${tag} native editor placed inside the work area`, !!shown && inside, { bounds: b, screen: scr })
    // FIX-DAW-E5a M1: near the app window (content top-left + 80,80; frameless window, so content ~ window)
    const near = !!b && !!scr && Math.abs(b.x - (scr.winX + 80)) <= 48 && Math.abs(b.y - (scr.winY + 80)) <= 64
    check(`${tag} FIX M1 first editor opens near the app window (screenX/Y + 80)`, near, { bounds: b, winX: scr?.winX, winY: scr?.winY })
    firstBounds = b ?? null
    const btnState = () => app.ev(`const b = document.querySelector('[data-testid="plugin-slot-editor"]'); return b ? { pressed: b.getAttribute('aria-pressed'), title: b.title, label: b.getAttribute('aria-label') } : null`)
    const edBtn = await btnState()
    check(`${tag} Editor button shows the open state`, edBtn?.pressed === 'true' && /^Dock the plugin editor window/.test(edBtn?.title ?? ''), edBtn)
    for (const t of THEMES) { await setTheme(t); await shot(`dialog-open-${t.id}`) }
    await setTheme(THEMES[0])
    // FIX-DAW-E5a M2: the Editor button toggles: click while shown -> docked (parked), click again -> shown
    await app.ev(`document.querySelector('[data-testid="plugin-slot-editor"]').click(); return true`)
    const toggledOff = await poll(`const l = await window.api.plugins.editorList(); return Array.isArray(l) && l[0]?.state === 'parked'`, 20)
    await wait(400)
    const offBtn = await btnState()
    check(`${tag} FIX M2 Editor click while shown docks it (button released, Show title)`, !!toggledOff && offBtn?.pressed === 'false' && offBtn?.title === 'Show the plugin editor window' && /^Show /.test(offBtn?.label ?? ''), offBtn)
    for (const t of THEMES.filter((x) => ['mirage', 'light', 'hc'].includes(x.id))) { await setTheme(t); await shot(`fix-toggle-off-${t.id}`) }
    await setTheme(THEMES[0])
    await app.ev(`document.querySelector('[data-testid="plugin-slot-editor"]').click(); return true`)
    const toggledOn = await poll(`const l = await window.api.plugins.editorList(); return Array.isArray(l) && l[0]?.state === 'detached' ? l[0] : null`, 20)
    await wait(400)
    const onBtn = await btnState()
    check(`${tag} FIX M2 second click shows it again at the same place (button pressed)`, !!toggledOn && onBtn?.pressed === 'true' && toggledOn.bounds?.x === b?.x && toggledOn.bounds?.y === b?.y, { onBtn, bounds: toggledOn?.bounds })
    await slotMenu(true)
    const items = await app.ev(`return [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim())`)
    check(`${tag} slot menu has the editor entries`, (items ?? []).some((x) => /Show plugin editor/.test(x)) && (items ?? []).some((x) => /Dock plugin editor/.test(x)) && (items ?? []).some((x) => /Close plugin editor/.test(x)), items)
    for (const t of THEMES.filter((x) => ['mirage', 'light', 'hc'].includes(x.id))) { await setTheme(t); await shot(`slot-menu-${t.id}`) }
    await setTheme(THEMES[0])
    await slotMenu(false)
    await closeDialog()

    // (3) dock list (detached), all themes; layout facts
    const row = await listRow()
    check(`${tag} dock list row (detached)`, row?.state === 'detached', row)
    const list = await rect('[data-testid="plugin-editors"]')
    const tools = await app.ev(`const h = [...document.querySelectorAll('button, summary, [role="button"]')].find((e) => /^Tools: recorder/.test(e.textContent.trim())); if (!h) return null; const r = h.getBoundingClientRect(); let p = h.parentElement; while (p && !(p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; const pr = p?.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), scrollerBottom: pr ? Math.round(pr.bottom) : null, clipped: pr ? r.bottom > pr.bottom : null }`)
    check(`${tag} dock list on screen`, !!list && list.bottom <= list.vh && list.right <= list.vw, { list, tools })
    const tips = await app.ev(`const q = (id) => document.querySelector('[data-testid="' + id + '"]')?.title ?? null; return { dock: q('plugin-editor-dock'), close: q('plugin-editor-close') }`)
    check(`${tag} FIX L2 list tooltips (Dock explained, Close)`, tips?.dock === 'Hide the window and keep it in this list; the plugin keeps running' && tips?.close === 'Close the window; the plugin keeps running', tips)
    for (const t of THEMES) { await setTheme(t); await shot(`dock-detached-${t.id}`) }
    await setTheme(THEMES[0])

    // (4) Ctrl K lists the three editor commands
    await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
    const typed = await app.ev(`const i = document.querySelector('[role="dialog"] input, [role="combobox"]'); if (!i) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'plugin editor'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
    const found = await app.ev(`return [...document.querySelectorAll('[role="option"], [role="listbox"] li')].map((e) => e.textContent.replace(/\\s+/g, ' ').trim()).slice(0, 12)`)
    check(`${tag} Ctrl K lists Show / Dock / Close plugin editor`, typed && ['Show plugin editor', 'Dock plugin editor', 'Close plugin editor'].every((n) => (found ?? []).some((x) => x.includes(n))), found)
    await shot('ctrlk-mirage')
    await esc()

    // (5) Dock -> parked, all themes
    await app.ev(`document.querySelector('[data-testid="plugin-editor-dock"]').click(); return true`)
    const parked = await poll(`const r = document.querySelector('[data-testid="plugin-editor-row"]'); return r?.dataset.state === 'parked'`, 20)
    await wait(500)
    check(`${tag} Dock parks (row Docked + Show)`, !!parked, await listRow())
    for (const t of THEMES) { await setTheme(t); await shot(`dock-parked-${t.id}`) }
    await setTheme(THEMES[0])

    // (6) Mix view (full-width mixer) with the list
    const mix = await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((e) => e.textContent.trim() === 'Mix'); b?.click(); await new Promise((r) => setTimeout(r, 1200)); return !!b`)
    const inMix = await rect('[data-testid="plugin-editors"]')
    check(`${tag} Mix view shows the Plugin editors list`, mix && !!inMix && inMix.bottom <= inMix.vh, inMix)
    // FIX-DAW-E5a M3: under the mixer at full width, one compact row (never a full-height side column)
    const mixLay = await app.ev(`const l = document.querySelector('[data-testid="plugin-editors"]'); const m = l?.parentElement?.querySelector(':scope > .mixer'); if (!l || !m) return null; const a = l.getBoundingClientRect(), b = m.getBoundingClientRect(); const n = l.querySelector('.mu-editors-name')?.getBoundingClientRect(), t = l.querySelector('.mu-editors-track')?.getBoundingClientRect(); return { listTop: Math.round(a.top), listH: Math.round(a.height), listW: Math.round(a.width), mixerBottom: Math.round(b.bottom), mixerW: Math.round(b.width), vh: innerHeight, nameTrackGap: n && t ? Math.round(t.left - n.right) : null, showTip: document.querySelector('[data-testid="plugin-editor-show"]')?.title ?? null }`)
    check(`${tag} FIX M3 Mix view list is under the mixer, full width, compact`, !!mixLay && mixLay.listTop >= mixLay.mixerBottom - 1 && Math.abs(mixLay.listW - mixLay.mixerW) <= 2 && mixLay.listH < mixLay.vh / 4, mixLay)
    check(`${tag} FIX L5/L2 name-track gap is the row gap token; Show tooltip`, !!mixLay && mixLay.nameTrackGap !== null && mixLay.nameTrackGap >= 4 && mixLay.nameTrackGap <= 16 && mixLay.showTip === 'Show the plugin editor window', mixLay)
    for (const t of THEMES.filter((x) => ['mirage', 'light', 'hc'].includes(x.id))) { await setTheme(t); await shot(`mix-view-${t.id}`) }
    await setTheme(THEMES[0])
    await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((e) => e.textContent.trim() === 'Arrange'); b?.click(); await new Promise((r) => setTimeout(r, 800)); return !!b`)

    // (7) Close from the list: list disappears, plugin keeps running
    await app.ev(`document.querySelector('[data-testid="plugin-editor-close"]').click(); return true`)
    const gone = await poll(`return !document.querySelector('[data-testid="plugin-editors"]')`, 20)
    check(`${tag} Close removes the list (no editors left)`, gone)
    // (8) Ctrl K "Show plugin editor" with no editor open and no slot focused: what happens?
    await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
    await app.ev(`const i = document.querySelector('[role="dialog"] input, [role="combobox"]'); if (!i) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'Show plugin editor'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 600)); return true`)
    const optState = await app.ev(`const o = [...document.querySelectorAll('[role="option"]')].find((e) => /Show plugin editor/.test(e.textContent)); return o ? { disabled: o.getAttribute('aria-disabled'), text: o.textContent.replace(/\\s+/g, ' ').trim() } : null`)
    await app.ev(`const o = [...document.querySelectorAll('[role="option"]')].find((e) => /Show plugin editor/.test(e.textContent)); o?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!o`)
    const afterCmd = await editorList()
    check(`${tag} Ctrl K Show plugin editor after closing (focused slot from the dialog)`, true, { option: optState, editors: afterCmd })
    // FIX-DAW-E5a M1 cascade: the editor opened again without a saved place cascades +32,+32 from the last new one
    const cb = afterCmd?.[0]?.bounds
    check(`${tag} FIX M1 next new editor cascades +32,+32 inside the work area`, !!cb && !!firstBounds && cb.x === firstBounds.x + 32 && cb.y === firstBounds.y + 32 && cb.x + cb.width <= scr.availLeft + scr.availWidth && cb.y + cb.height <= scr.availTop + scr.availHeight, { first: firstBounds, next: cb })
    await shot('after-ctrlk-show-mirage')
    check(`${tag} app responsive`, (await app.ev('return 1 + 1')) === 2)
  } catch (error) {
    check(`${tag} harness completed`, false, { error: String(error) })
    await app.shot(path.join(shotsDir, `uireview-daw-e5a-failure-${tag.replace('@', '-')}.png`)).catch(() => {})
  } finally {
    await app.stop()
    await wait(1500)
    try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
  }
}

await run('1366x768', 0, 9441)
await run('1440x900', 0, 9442)
await run('1366x768', 1.5, 9443)
const notes = results.filter((r) => !r.pass)
console.log(`uireview-daw-e5a: ${results.length - notes.length}/${results.length} as expected`)
process.exit(0)
