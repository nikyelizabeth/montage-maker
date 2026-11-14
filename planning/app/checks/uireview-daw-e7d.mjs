// check: oneoff owner=uireview-daw-e7d retire-after=never
// UIREVIEW-DAW-E7d extra evidence (review only; isolated temp MM_DATA via startFresh). Setup copied from daw-e7d-automation.mjs:
// scan the test-only Mirage Stub Gain, insert it on an audio track, then: slot menu open (shot), Automate dry/wet, mode Off and
// Write states (shots), compact track height, keyboard Tab to the strip mode button + Enter (where focus lands in the menu),
// axe on the mixer + arrangement, layout facts (overflow, menu inside the window), then remove the slot -> lane notice (shot).
// Args: --size=1366x768 (default), --dpr=1.5 (optional).
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/uireview-daw-e7d.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 UIR7d')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })
const size = process.argv.find((a) => a.startsWith('--size='))?.slice(7) ?? '1366x768'
const dpr = Number(process.argv.find((a) => a.startsWith('--dpr='))?.slice(6) ?? '') || null
const tag = `${size}${dpr ? `-${Math.round(dpr * 100)}` : ''}`
// FIX-DAW-E7d-review: --prefix=fix-daw-e7d keeps the review's own shots; the checks below are now strict (notice in view,
// check glyph + initial focus on the current mode, slot entry checked once the lane exists, track-colour / muted lane lines).
const prefix = process.argv.find((a) => a.startsWith('--prefix='))?.slice(9) ?? 'uireview-daw-e7d'

const dir = path.join(os.tmpdir(), 'mm-uir7d')
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000, frames = sr * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 3000)) }
const app = await startFresh({ port: 9449, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, MM_TEST_PICK_AUDIO: wav, ...(dpr ? { MM_TEST_DPR: String(dpr) } : {}) } })
const poll = async (body, n = 80) => { for (let i = 0; i < n; i++) { const v = await app.ev(body).catch(() => null); if (v) return v; await wait(200) } return null }
const shot = (name) => app.shot(path.join(shotsDir, `${prefix}-${name}-${tag}.png`))
const esc = () => app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.activeElement?.blur(); await new Promise((r) => setTimeout(r, 300)); return true`)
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
const openMenu = (scope) => app.ev(`const b = document.querySelector(${JSON.stringify(scope)} + ' button[aria-haspopup="menu"]'); if (!b) return null; b.click(); await new Promise((r) => setTimeout(r, 400)); return [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => ({ t: e.textContent.trim(), role: e.getAttribute('role'), checked: e.getAttribute('aria-checked'), disabled: e.getAttribute('aria-disabled') }))`)
const pick = (scope, re) => app.ev(`
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const b = document.querySelector(${JSON.stringify(scope)} + ' button[aria-haspopup="menu"]')
  if (!b) return 'no menu button'
  b.click(); await wait(300)
  const it = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((e) => new RegExp(${JSON.stringify(re)}).test(e.textContent.trim()))
  if (!it) { const seen = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim()); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'no item: ' + seen.join(' | ') }
  it.click(); await wait(400)
  return 'clicked'`, 15000)
const key = async (k, code, vk, modifiers = 0) => {
  const t = (await app.targets()).find((x) => !x.url.includes('view='))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  let id = 0
  const send = (method, params) => new Promise((resolve) => { const i = ++id; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === i) resolve(m) }; ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk, modifiers })
  if (k === 'Enter') await send('Input.dispatchKeyEvent', { type: 'char', key: k, text: '\r', modifiers })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk, modifiers })
  ws.close()
  await wait(150)
}
const FOCUS = `const a = document.activeElement; return a ? { tag: a.tagName, text: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 60), role: a.getAttribute('role'), checked: a.getAttribute('aria-checked'), inStripMode: !!a.closest('[data-testid="mixer-automation-mode"]'), visible: a.matches(':focus-visible') } : null`
const facts = () => app.ev(`
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } }
  const btn = (sel) => [...document.querySelectorAll(sel + ' button[aria-haspopup="menu"]')].map((b) => ({ text: b.innerText.trim(), label: b.getAttribute('aria-label'), title: b.getAttribute('title'), box: r(b), clipped: b.scrollWidth > b.clientWidth + 1, font: getComputedStyle(b).fontSize, mode: b.closest('[data-mode]')?.dataset.mode }))
  const names = [...document.querySelectorAll('.arr-head')].slice(0, 6).map((h) => { const n = h.querySelector('[class*="name"]'); return n ? { t: n.textContent.trim(), clipped: n.scrollWidth > n.clientWidth + 1, w: Math.round(n.getBoundingClientRect().width) } : null })
  const lane = document.querySelector('[data-testid="arr-automation-lane"] .arr-auto-label')
  const line = document.querySelector('[data-testid="arr-automation-line"]')
  return { strip: btn('[data-testid="mixer-automation-mode"]'), header: btn('[data-testid="arr-automation-mode"]'), names, laneLabel: lane && { t: lane.textContent, box: r(lane), clipped: lane.scrollWidth > lane.clientWidth + 1 }, lineStroke: line && getComputedStyle(line).stroke, vw: innerWidth, vh: innerHeight, dpr: devicePixelRatio }`)
const axe = (sel) => app.ev(`if (!window.axe) { (0, eval)(${JSON.stringify(readFileSync(path.join(repo, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8'))}) } const root = document.querySelector(${JSON.stringify(sel)}); if (!root) return 'no root'; const r = await window.axe.run(root, { resultTypes: ['violations'] }); return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 6) }))`, 60000)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-empty-add-audio"]')?.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  check('clip placed', await poll(`return document.querySelector('[data-testid="music-empty"]')?.dataset.state === 'content'`, 40))
  check('Tools > Plugins... opens', (await menu('Tools', '^Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  check('scan lists the stub', !!(await poll(`const r = [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].map((x) => x.innerText).find((x) => /Stub ?Gain/i.test(x)); return r && /\\bFound\\b/.test(r) ? r : null`, 150)))
  await closeDialog()
  check('Plugins dialog opens', await openSlots())
  const opts = await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s?.tagName === 'SELECT' ? s : s?.querySelector('select'); return sel ? [...sel.options].map((o) => ({ v: o.value, t: o.textContent })) : null`)
  const row = (opts ?? []).find((o) => /Stub ?Gain/i.test(o.t))
  if (row) await app.ev(`const s = document.querySelector('[data-testid="plugin-slot-insert"]'); const sel = s.tagName === 'SELECT' ? s : s.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(sel, ${JSON.stringify(row?.v ?? '')}); sel.dispatchEvent(new Event('change', { bubbles: true })); return true`)
  check('stub inserted', await poll(`return document.querySelector('[data-testid="plugin-slot"]')?.dataset.status === 'ok'`, 30))

  // 1. slot menu open (Automate entries)
  const slotItems = await openMenu('[data-testid="plugin-slot-menu"]')
  check('slot menu items recorded', !!slotItems, slotItems)
  await shot('slot-menu')
  await esc()
  check('slot menu: Automate dry/wet', (await pick('[data-testid="plugin-slot-menu"]', '^Automate dry/wet$')) === 'clicked')
  await closeDialog()
  check('dry/wet lane shown', await poll(`return !!document.querySelector('[data-testid="arr-automation-lane"][data-prop="pluginMix"]')`, 30))
  // second click on the same entry: does the menu still offer it / show it already exists?
  await openSlots()
  const slotItems2 = await openMenu('[data-testid="plugin-slot-menu"]')
  check('slot menu after the lane exists: Automate dry/wet is checked', (slotItems2 ?? []).some((i) => i.t === 'Automate dry/wet' && i.checked === 'true'), slotItems2)
  await shot('slot-menu-checked')
  await esc()
  await closeDialog()

  // 2. states: Off and Write
  const readFacts = await facts()
  check('lane line drawn in the track colour (not the accent)', readFacts.lineStroke && readFacts.lineStroke !== 'rgb(255, 79, 154)', readFacts.lineStroke)
  await pick('[data-testid="mixer-automation-mode"]', '^Off$')
  await esc()
  const offFacts = await facts()
  check('layout facts (Off)', true, offFacts)
  check('strip Off: its lane is drawn muted', await app.ev(`return document.querySelector('[data-testid="arr-automation-curve"]')?.dataset.stripOff === 'true'`) && offFacts.lineStroke !== readFacts.lineStroke, { off: offFacts.lineStroke, read: readFacts.lineStroke })
  await shot('off')
  await pick('[data-testid="mixer-automation-mode"]', '^Write$')
  await esc()
  await shot('write')
  // mixer + lane with the mode in Touch in all 7 themes
  await pick('[data-testid="mixer-automation-mode"]', '^Touch$')
  await esc()
  const THEMES = [
    { id: 'mirage', skin: 'mirage', theme: 'dark' }, { id: 'studio', skin: 'studio', theme: 'dark' }, { id: 'hardware', skin: 'hardware', theme: 'dark' },
    { id: 'light', skin: 'mirage', theme: 'light' }, { id: 'gray', skin: 'gray', theme: 'dark' }, { id: 'pink', skin: 'pink', theme: 'dark' }, { id: 'hc', skin: 'mirage', theme: 'dark', contrast: 'high' },
  ]
  for (const t of THEMES) {
    await app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : 'delete r.dataset.contrast'}; await new Promise((x) => setTimeout(x, 500)); return true`)
    await shot(`touch-${t.id}`)
  }
  await app.ev(`const r = document.documentElement; r.dataset.skin = 'mirage'; r.dataset.theme = 'dark'; delete r.dataset.contrast; return true`)
  await pick('[data-testid="mixer-automation-mode"]', '^Read$')
  await esc()

  // 3. keyboard: Tab into the strip mode button, Enter, where does focus land?
  await app.ev(`const b = document.querySelector('[data-testid="mixer-automation-mode"] button'); const prev = b?.closest('.mx-strip, [class*="strip"]')?.querySelector('button, [tabindex="0"]'); (prev ?? b)?.focus(); return true`)
  let reached = null
  const walk = []
  for (let i = 0; i < 25 && !reached; i++) { const f = await app.ev(FOCUS); walk.push(f?.text); if (f?.inStripMode) { reached = f; break } await key('Tab', 'Tab', 9) }
  check('Tab reaches the strip mode button with a visible focus ring', reached?.visible, { reached, walk })
  await shot('focus-button')
  await key('Enter', 'Enter', 13)
  const inMenu = await app.ev(FOCUS)
  check('Enter opens the mode menu; focus lands on the current mode (Read, checked)', inMenu?.role?.startsWith('menuitem') && inMenu?.checked === 'true' && inMenu?.text === 'Read', inMenu)
  await shot('focus-menu')
  const menuBox = await app.ev(`const m = document.querySelector('[role="menu"]'); const b = m?.getBoundingClientRect(); return b ? { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), vh: innerHeight, vw: innerWidth, checkGlyph: [...m.querySelectorAll('[aria-checked="true"]')].map((e) => ({ t: e.textContent.trim(), before: getComputedStyle(e, '::before').content, bg: getComputedStyle(e).backgroundColor, weight: getComputedStyle(e).fontWeight })) } : null`)
  check('mode menu inside the window', menuBox && menuBox.bottom <= menuBox.vh && menuBox.right <= menuBox.vw && menuBox.top >= 0, menuBox)
  check('mode menu draws a check mark on the current mode', menuBox?.checkGlyph?.length === 1 && menuBox.checkGlyph[0].t === 'Read' && /✓/.test(menuBox.checkGlyph[0].before), menuBox?.checkGlyph)
  await key('Escape', 'Escape', 27)
  const back = await app.ev(FOCUS)
  check('Escape returns focus to the mode button', back?.inStripMode, back)

  // 4. axe on the mixer and the arrangement
  const axMix = await axe('[data-testid="mixer"], .mixer, [class*="mixer"]')
  const axMode = Array.isArray(axMix) ? axMix.map((v) => ({ id: v.id, targets: v.targets.filter((t) => /automation/i.test(t)) })).filter((v) => v.targets.length) : axMix
  check('axe: mixer, automation mode buttons (no serious/critical)', Array.isArray(axMode) && axMode.length === 0, axMode)
  check('axe: mixer, all serious/critical (recorded; pre-existing ids)', true, Array.isArray(axMix) ? axMix.map((v) => `${v.id}:${v.targets.length}`) : axMix)
  const axArr = await axe('[data-testid="arrangement"], .arrangement, .arr-body, [class*="arrange"]')
  check('axe: arrangement (no serious/critical)', Array.isArray(axArr) && axArr.length === 0, axArr)

  // 5. Ctrl K reaches the command
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  const palette = await app.ev(`const i = document.querySelector('[role="dialog"] input, [role="combobox"]'); if (!i) return null; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'automation mode'); i.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return [...document.querySelectorAll('[role="option"]')].slice(0, 6).map((o) => o.innerText.replace(/\\s+/g, ' ').trim())`)
  check('Ctrl K lists the automation mode command', Array.isArray(palette) && palette.some((t) => /automation/i.test(t)), palette)
  await shot('ctrlk')
  await key('Escape', 'Escape', 27)
  await key('Escape', 'Escape', 27)
  check('Ctrl K closed', !(await app.ev(`return !!document.querySelector('[role="option"]')`)))

  // 6. compact height (S): header button hidden?
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'S' && b.closest('[class*="height"], [aria-label*="eight"], [role="group"]'))?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)
  check('compact height header facts', true, await facts())
  await shot('compact')
  await app.ev(`[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'M' && b.closest('[class*="height"], [aria-label*="eight"], [role="group"]'))?.click(); await new Promise((r) => setTimeout(r, 500)); return true`)

  // 7. remove the slot -> lane notice
  await openSlots()
  const rem = await app.ev(`const b = document.querySelector('[data-testid="plugin-slot-remove"]'); b?.click(); await new Promise((r) => setTimeout(r, 600)); return !!b && !document.querySelector('[data-testid="plugin-slot"]')`)
  check('slot removed (Remove button)', rem, rem)
  await closeDialog()
  const notice = await poll(`const n = document.querySelector('[data-testid="arr-automation-notice"]'); const nb = n?.getBoundingClientRect(); const hit = nb ? document.elementFromPoint(Math.min(innerWidth - 1, nb.left + 4), nb.top + nb.height / 2) : null; return n ? { box: { x: Math.round(nb.left), right: Math.round(nb.right), y: Math.round(nb.top) }, vw: innerWidth, laneW: Math.round(n.parentElement.getBoundingClientRect().width), visibleAtPoint: hit === n || !!n.contains(hit), hitClass: String(hit?.className?.baseVal ?? hit?.className ?? ''), t: n.textContent.trim(), clipped: n.scrollWidth > n.clientWidth + 1, w: Math.round(n.getBoundingClientRect().width), label: document.querySelector('[data-testid="arr-automation-lane"] .arr-auto-label')?.textContent } : null`, 30)
  check('lane notice shown inside the window after the plugin is gone', !!notice && notice.visibleAtPoint && notice.box.x >= 0 && notice.box.right <= notice.vw, notice)
  check('unapplied lane line is muted + dashed', await app.ev(`const l = document.querySelector('[data-testid="arr-automation-line"]'); const s = l && getComputedStyle(l); return s && s.strokeDasharray !== 'none' ? s.strokeDasharray : null`))
  await shot('notice')
  check('app responsive', (await app.ev('return 1 + 1')) === 2)
} catch (error) {
  check('harness completed', false, { error: String(error?.stack ?? error) })
  await shot('failure').catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`uireview-daw-e7d ${tag}: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
