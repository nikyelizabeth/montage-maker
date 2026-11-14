// check: oneoff owner=uireview-daw-e6b retire-after=never
// UIREVIEW-DAW-E6b extra evidence (copy of daw-e6b-hosting.mjs, review only; isolated temp MM_DATA). Scans the test-only
// Mirage Stub Gain, opens Tools > Plugins..., selects it, turns "Run alone" on (list note "(your choice)"), then:
// real keyboard Tab walk to the "Run plugins" row + the Run alone switch (focus shots), axe on the dialog, layout facts.
// Args: --size=1366x768|1440x900 (default 1366x768), --dpr=1.25|1.5 (optional).
// Run: node planning/app/checks/uireview-daw-e6b.mjs --size=1440x900
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const repo = process.cwd()
const stub = path.join(repo, 'native', 'audio-service', 'build', 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3')
const publicDocs = process.env.PUBLIC ? path.join(process.env.PUBLIC, 'Documents') : os.tmpdir()
const folder = path.join(publicDocs, 'MM Test VST3 UIR6b')
rmSync(folder, { recursive: true, force: true })
mkdirSync(folder, { recursive: true })
cpSync(stub, path.join(folder, 'MirageStubGain.vst3'), { recursive: true })
const size = process.argv.find((a) => a.startsWith('--size='))?.slice(7) ?? '1366x768'
const dpr = Number(process.argv.find((a) => a.startsWith('--dpr='))?.slice(6) ?? '') || null
const tag = `${size}${dpr ? `-${Math.round(dpr * 100)}` : ''}`

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const app = await startFresh({ port: 9447, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_PLUGIN_FOLDERS: folder, ...(dpr ? { MM_TEST_DPR: String(dpr) } : {}) } })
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
// Real key presses through DevTools (so :focus-visible behaves as for a keyboard user).
const tab = async (shift = false) => {
  const t = (await app.targets()).find((x) => !x.url.includes('view='))
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  let id = 0
  const send = (method, params) => new Promise((resolve) => { const i = ++id; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === i) resolve(m) }; ws.send(JSON.stringify({ id: i, method, params })) })
  const mod = shift ? 8 : 0
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: mod })
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: mod })
  ws.close()
  await wait(120)
}
const FOCUS = `const a = document.activeElement; return a ? { tag: a.tagName, text: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 40), testid: a.dataset?.testid ?? null, inHosting: !!a.closest('[data-testid="plugin-hosting"]'), visible: a.matches(':focus-visible') } : null`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  check('Tools > Plugins... opens', (await menu('Tools', 'Plugins')) === 'clicked' && await poll(`return !!document.querySelector('[data-testid="plugin-browser"]')`))
  await app.ev(`document.querySelector('[data-testid="plugin-scan"]').click();return true`)
  check('stub effect found', await poll(`return [...document.querySelectorAll('[data-testid="plugin-list"] tbody tr')].some((x) => /Stub ?Gain/i.test(x.innerText))`, 150))
  await app.ev(`[...document.querySelectorAll('[data-testid="plugin-select"]')].find((b) => /Stub ?Gain/i.test(b.textContent))?.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  const sw = await app.ev(`const s = document.querySelector('[data-testid="plugin-run-alone"]'); const i = s?.matches('input,button,[role="switch"]') ? s : s?.querySelector('input,button,[role="switch"]'); return i ? { tag: i.tagName, role: i.getAttribute('role'), checked: i.checked ?? i.getAttribute('aria-checked'), name: i.getAttribute('aria-label') ?? i.closest('label')?.textContent?.trim() } : null`)
  check('Run alone switch present', !!sw, sw)
  await app.ev(`const s = document.querySelector('[data-testid="plugin-run-alone"]'); const i = s?.matches('input,button,[role="switch"]') ? s : s?.querySelector('input,button,[role="switch"]'); i?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  const note = await poll(`const n = document.querySelector('[data-testid="plugin-alone-note"]'); return n ? n.textContent.trim() : null`, 20)
  check('list note after Run alone on', !!note, note)
  // layout facts: Hosting dt vs its row; caption font vs body
  const lay = await app.ev(`const h = document.querySelector('[data-testid="plugin-run-alone"]'); const dd = h?.closest('dd'); const dt = dd?.previousElementSibling; const r = (e) => e ? e.getBoundingClientRect() : null; const a = r(dt), b = r(h);
    const row = document.querySelector('[data-testid="plugin-hosting"]'); const cap = row ? [...row.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === 'Run plugins') : null
    const body = document.querySelector('[data-testid="plugin-list"] td')
    return { dtTop: a && Math.round(a.top), dtH: a && Math.round(a.height), rowTop: b && Math.round(b.top), rowH: b && Math.round(b.height), dtMid: a && Math.round(a.top + a.height / 2), rowMid: b && Math.round(b.top + b.height / 2), capFont: cap && getComputedStyle(cap).fontSize, bodyFont: body && getComputedStyle(body).fontSize, dlgBottom: Math.round(document.querySelector('[role="dialog"]').getBoundingClientRect().bottom), vh: innerHeight }`)
  check('layout facts recorded', !!lay, lay)
  // FIX-DAW-E6b-review cp2: "Hosting" text centre vs the switch label text centre (text boxes, not element boxes)
  const align = await app.ev(`const dt = document.querySelector('.mu-plugins-hosting-dt'); const lab = document.querySelector('[data-testid="plugin-run-alone"]')?.closest('.ui-field')?.querySelector('label');
    if (!dt || !lab) return null; const mid = (el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return b.top + b.height / 2 };
    return { dt: Math.round(mid(dt) * 10) / 10, label: Math.round(mid(lab) * 10) / 10, text: lab.textContent, dpr: window.devicePixelRatio }`)
  check('"Hosting" text centred on the "Always run alone" label (<= 1 px)', align && Math.abs(align.dt - align.label) <= 1 && align.text === 'Always run alone', align)
  await app.ev(`document.querySelector('[data-testid="plugin-selected"]')?.scrollIntoView({ block: 'nearest' }); return true`)
  await app.shot(path.join(shotsDir, `uireview-daw-e6b-alone-${tag}.png`))
  // keyboard: Tab from the search field until focus reaches the Run plugins row
  await app.ev(`document.querySelector('[data-testid="plugin-browser"] input[type="search"], [data-testid="plugin-browser"] input')?.focus(); return true`)
  let reached = null
  const walk = []
  for (let i = 0; i < 20 && !reached; i++) { await tab(); const f = await app.ev(FOCUS); walk.push(f?.text); if (f?.inHosting) reached = f }
  check('Tab reaches the Run plugins row with a visible focus ring', reached?.visible, { reached, walk })
  await app.ev(`document.querySelector('[data-testid="plugin-hosting"]')?.scrollIntoView({ block: 'nearest' }); return true`)
  await app.shotNow?.(path.join(shotsDir, `uireview-daw-e6b-focus-mode-${tag}.png`)) ?? await app.shot(path.join(shotsDir, `uireview-daw-e6b-focus-mode-${tag}.png`))
  let sReached = null
  for (let i = 0; i < 30 && !sReached; i++) { await tab(); const f = await app.ev(FOCUS + `; `); const onSwitch = await app.ev(`return !!document.activeElement?.closest('[data-testid="plugin-run-alone"]')`); walk.push(f?.text); if (onSwitch) sReached = f }
  check('Tab reaches the Run alone switch with a visible focus ring', sReached?.visible, { sReached })
  await app.shot(path.join(shotsDir, `uireview-daw-e6b-focus-switch-${tag}.png`))
  const ax = await app.ev(`if (!window.axe) { (0, eval)(${JSON.stringify(readFileSync(path.join(repo, 'node_modules', 'axe-core', 'axe.min.js'), 'utf8'))}) } const r = await window.axe.run(document.querySelector('[role="dialog"]'), { resultTypes: ['violations'] }); return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')).slice(0, 6) }))`, 60000)
  check('axe: no serious/critical violations in the Plugins dialog', Array.isArray(ax) && ax.length === 0, ax)
  const names = await app.ev(`return document.title`)
  check('window title does not carry a plugin name', !/Stub/i.test(names ?? ''), names)
} catch (error) {
  check('harness completed', false, { error: String(error) })
  await app.shot(path.join(shotsDir, `uireview-daw-e6b-failure-${tag}.png`)).catch(() => {})
} finally {
  await app.stop()
  await wait(1000)
  try { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }) } catch (e) { console.log('NOTE test folder not removed yet:', String(e)) }
}
const failed = results.filter((r) => !r.pass)
console.log(`uireview-daw-e6b ${tag}: ${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
