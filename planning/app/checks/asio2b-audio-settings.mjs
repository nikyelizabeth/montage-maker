// check: oneoff owner=asio2b-audio-settings retire-after=never
// DAW-ASIO2c cp4/cp5 extend it: Round-trip latency row + "Measure round trip…" (no cable -> no-loopback notice, shot per theme
// as asio2c-roundtrip-<theme>-<size>.png) and the "Output channels" stereo-pair Select on the ASIO preview.
// DAW-ASIO2b cp4: Settings › Audio (Audio device setup) in every theme. Real app, isolated data, default build (ASIO off).
// Part 1: the app's own Audio device setup dialog from the Music Studio (WASAPI as on this PC).
// Part 2: the audio test page (MM_TEST_GALLERY=audio, test hooks) with "Preview ASIO state": an open ASIO driver with the
//         fallback notice + "Use WASAPI", "Driver settings…" and the channel-name rows (renderer-only preview, no engine call).
// Shots: planning/app/shots/asio2b-<wasapi|asio>-<theme>-<size>.png (READ them).
// Run: node planning/app/checks/asio2b-audio-settings.mjs [1366x768|1440x900]   (after `npm run build`)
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
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
const look = (app, t) =>
  app.ev(`const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.theme)}; ${t.contrast ? `r.dataset.contrast = 'high'` : `delete r.dataset.contrast`}; await new Promise((x) => setTimeout(x, 400)); return true`)
async function poll(app, body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
// Visible = inside the viewport and not zero-size; text colour differs from its background (rough contrast check).
const visible = (app, sel) => app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
  return { w: Math.round(r.width), h: Math.round(r.height), inView: r.width > 0 && r.height > 0 && r.top >= 0 && r.left >= 0 && r.right <= innerWidth + 1, color: cs.color, vis: cs.visibility, text: e.textContent.trim().slice(0, 90) }`)

// Real key presses through DevTools (FIX-DAW-ASIO2b row 14): Tab walk + Esc in the app window.
async function keys(app) {
  const ts = await (await fetch(`http://127.0.0.1:${app.port}/json`)).json()
  const page = ts.find((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker')) ?? ts.find((t) => t.type === 'page' && !t.url.includes('#text-worker'))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) pending.get(m.id)(m) }
  await new Promise((r) => (ws.onopen = r))
  const send = (method, params = {}) => new Promise((resolve) => { const i = ++id; pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })) })
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const press = async (key, code, vk, shift = false) => {
    // Enter needs a keyDown with text so a focused button is activated (rawKeyDown alone sends no click).
    await send('Input.dispatchKeyEvent', key === 'Enter' ? { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, text: '\r', unmodifiedText: '\r' } : { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, modifiers: shift ? 8 : 0 })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, modifiers: shift ? 8 : 0 })
    await wait(120)
  }
  return { press, close: () => ws.close() }
}
// Focus ring of the focused element (outline or box-shadow), as the user sees it.
const FOCUS_INFO = `const a = document.activeElement; if (!a || a === document.body) return { body: true }; const cs = getComputedStyle(a);
  const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none');
  return { tag: a.tagName, label: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 40), testid: a.dataset?.testid ?? null, ring: !!ring, inDialog: !!a.closest('[data-testid="audio-setup-dialog"], .ui-dialog') }`
const MOVED_TEXT = ['Applies to live playback', 'While a track is armed', 'Low level, fades in and out', 'Choose inputs, then connect', 'MIDI recording controls are not available yet', 'Connect explicitly. Connecting', 'Connections are remembered']
const TIPS = ['Preview conversion quality', 'Recording buffer', 'Test tone', 'Measure round trip', 'MIDI inputs', 'MIDI outputs']
// FIX-DAW-ASIO2c row 1: text of an InfoTip (a click pins it open; a second click closes it).
const tipText = (app, topic) => app.ev(`const b = [...document.querySelectorAll('button.info-tip')].find((x) => x.getAttribute('aria-label') === ${JSON.stringify(`About ${topic}`)}); if (!b) return 'no tip button';
  b.click(); await new Promise((r) => setTimeout(r, 400)); const id = b.getAttribute('aria-describedby'); const t = id ? (document.getElementById(id)?.textContent.trim() ?? 'no tip element') : 'not open';
  b.click(); await new Promise((r) => setTimeout(r, 200)); return t`)
// Row 5: the Measure trigger lives in the dd right after the "Round-trip latency" dt.
const MEASURE_PLACE = `const b = document.querySelector('[data-testid="audio-measure-roundtrip"]'); const dd = b?.closest('dd'); return { dt: dd?.previousElementSibling?.textContent.trim() ?? null, rowHasValue: !!dd?.querySelector('[data-testid="audio-roundtrip"]') }`
// Row 2: watch for any measurement start ("Measuring…" on the trigger) while the confirm is open / cancelled.
const WATCH = `window.__mmMeasureSeen = 0; const b = document.querySelector('[data-testid="audio-measure-roundtrip"]'); window.__mmMo?.disconnect();
  window.__mmMo = new MutationObserver(() => { if (/Measuring/.test(b.textContent)) window.__mmMeasureSeen++ }); window.__mmMo.observe(b, { childList: true, characterData: true, subtree: true }); return true`
const CONFIRM = `const c = document.querySelector('[data-testid="audio-measure-confirm"]'); return c ? { text: c.querySelector('p')?.textContent ?? '', focus: document.activeElement?.dataset?.testid ?? null, expanded: document.querySelector('[data-testid="audio-measure-roundtrip"]').getAttribute('aria-expanded') } : null`

// ---- Part 1: WASAPI in the app dialog ---------------------------------------------------------------------------------
{
  const app = await startFresh({ port: 9531, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
  try {
    await wait(1500)
    const made = await app.makeProject({ name: 'Audio Setup', resolution: '1920x1080', fps: 30, sceneLength: 2, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
    const project = JSON.parse(readFileSync(made, 'utf8'))
    project.music = starterMusicSection({})
    const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-asio2b-')), 'audio.montage.json')
    writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await wait(1500)
    // music.deviceSetup needs the Music (or Music Video) studio: the studio tab row "Video | Music | Music Video".
    const tab = await app.ev(`const b = [...document.querySelectorAll('button, [role="tab"]')].find((x) => x.textContent.trim() === 'Music'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
    check('wasapi: Music studio tab', tab === true, tab)
    // Command Search (Ctrl+Shift+P) -> "Audio device setup…" (music.deviceSetup), the registered way in.
    const opened = await app.ev(`
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }));
      await new Promise((r) => setTimeout(r, 700));
      const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return 'no search';
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Audio device setup'); inp.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 500));
      inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      for (let i = 0; i < 20 && !document.querySelector('[data-testid="audio-setup-dialog"]'); i++) await new Promise((r) => setTimeout(r, 200));
      return !!document.querySelector('[data-testid="audio-setup-dialog"]')`)
    check('wasapi: Command Search opens Audio device setup', opened === true, opened)
    // Row 7: focus starts on the first field (Driver), no tooltip open.
    const focus0 = await app.ev(`const a = document.activeElement; return { testid: a?.dataset?.testid ?? null, tag: a?.tagName ?? null, tooltip: [...document.querySelectorAll('[role="tooltip"]')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(x).visibility !== 'hidden' }).map((x) => ({ text: x.textContent.trim().slice(0, 60), cls: x.className, inDialog: !!x.closest('[role="dialog"]') })) }`)
    check('wasapi: initial focus on Driver, no tooltip open', focus0?.testid === 'audio-driver' && focus0.tooltip.length === 0, focus0)
    const status = await poll(app, `const s = document.querySelector('[data-testid="audio-setup-dialog"] [data-testid="audio-status"]'); return s && !/Looking/.test(s.textContent) ? s.textContent : null`, 30000)
    check('wasapi: device status settles', !!status, status)
    check('wasapi: no ASIO channel rows (WASAPI parity)', (await app.ev(`return !document.querySelector('[data-testid="audio-asio-out-channels"]') && !document.querySelector('[data-testid="audio-driver-settings"]')`)) === true)
    const asioOpt = await app.ev(`const o = [...document.querySelectorAll('[data-testid="audio-setup-dialog"] .mu-audio-grid select option')].find((x) => /ASIO/.test(x.textContent)); return o ? { text: o.textContent, disabled: o.disabled } : null`)
    check('wasapi: ASIO listed as not available in this build', /not available in this build/.test(asioOpt?.text ?? ''), asioOpt)
    check('wasapi: ASIO option disabled (row 11)', asioOpt?.disabled === true, asioOpt)
    // Row 1: exactly one heading, the dialog title.
    const heads = await app.ev(`const d = document.querySelector('[data-testid="audio-setup-dialog"]').closest('[role="dialog"]'); return [...d.querySelectorAll('h1, h2')].map((h) => h.textContent.trim())`)
    check('wasapi: one heading "Audio device setup" (row 1)', heads?.length === 1 && heads[0] === 'Audio device setup', heads)
    // Row 2: moved help text is gone from the body and each topic has a "?" (InfoTip) button.
    const body = await app.ev(`const b = document.querySelector('[data-testid="audio-setup-dialog"]'); return { text: b.innerText, tips: [...b.querySelectorAll('button.info-tip')].map((x) => x.getAttribute('aria-label')) }`)
    check('wasapi: explanation paragraphs gone from the body (row 2)', MOVED_TEXT.every((s) => !body.text.includes(s)), MOVED_TEXT.filter((s) => body.text.includes(s)))
    check('wasapi: "?" tips present (row 2)', TIPS.every((t) => body.tips.includes(`About ${t}`)), body.tips)
    // Row 3: only shared controls in the device section (selects = .ui-input, buttons = .ui-btn / .info-tip / checkbox parts).
    const raw = await app.ev(`const b = document.querySelector('[data-testid="audio-setup-dialog"] .mu-audio'); return { selects: [...b.querySelectorAll('select:not(.ui-input)')].length, buttons: [...b.querySelectorAll('button')].filter((x) => !x.className.match(/ui-btn|info-tip|ui-/)).map((x) => x.textContent.trim()) }`)
    check('wasapi: no raw select/button (row 3)', raw.selects === 0 && raw.buttons.length === 0, raw)
    // Row 13: short label, qualifier as tooltip.
    const inLabel = await app.ev(`const s = document.querySelector('[data-testid="audio-input"]'); return { label: document.querySelector('label[for="' + s.id + '"]')?.textContent.trim(), title: s.title }`)
    check('wasapi: "Input device" short label + tooltip (row 13)', inLabel?.label === 'Input device' && /monitoring is off/i.test(inLabel.title), inLabel)
    // Row 4: no adaptation notice in the error tone (only role=alert failures may use it).
    const errTone = await app.ev(`return [...document.querySelectorAll('[data-testid="audio-setup-dialog"] .ui-notice.ui-tone-error:not([role="alert"])')].length`)
    check('wasapi: no non-error notice in error tone (row 4)', errTone === 0, errTone)
    // Row 6: status is text, not a bordered box.
    const stBox = await app.ev(`const s = document.querySelector('[data-testid="audio-status-row"]'); const cs = getComputedStyle(s); return { border: cs.borderTopWidth, bg: cs.backgroundColor }`)
    check('wasapi: status row has no field border (row 6)', stBox?.border === '0px', stBox)
    // Row 12: wait until Dropouts per minute has its first reading so every shot shows the same state.
    const rate = await poll(app, `const r = document.querySelector('[data-testid="audio-setup-dialog"] [data-testid="audio-xruns-rate"]')?.textContent; return r && r !== '—' ? r : null`, 15000)
    check('wasapi: Dropouts per minute settled before shots (row 12)', rate !== null, rate)
    // DAW-ASIO2c cp4: "Measure round trip…" on the real WASAPI device without a loopback cable -> the honest no-loopback notice.
    const rt0 = await app.ev(`const q = (s) => document.querySelector('[data-testid="audio-setup-dialog"] ' + s); return { row: q('[data-testid="audio-roundtrip"]')?.textContent ?? null, btn: q('[data-testid="audio-measure-roundtrip"]')?.textContent ?? null, cls: q('[data-testid="audio-measure-roundtrip"]')?.className ?? '' }`)
    check('roundtrip: row + shared secondary button before measuring', /^(not measured|Reported: [\d.]+ ms)$/.test(rt0?.row ?? '') && rt0?.btn === 'Measure round trip…' && /ui-btn/.test(rt0.cls), rt0)
    const pickedIn = await app.ev(`const s = document.querySelector('[data-testid="audio-input"]'); const o = [...s.options].find((x) => x.value); if (!o) return null; if (s.value !== o.value) { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, o.value); s.dispatchEvent(new Event('change', { bubbles: true })) } return o.textContent`)
    check('roundtrip: an input is chosen (the measurement records input 1)', !!pickedIn, pickedIn)
    await poll(app, `const s = document.querySelector('[data-testid="audio-status"]')?.textContent ?? ''; return /^Open:/.test(s)`, 15000)
    await wait(1000)
    // FIX-DAW-ASIO2c rows 1, 2, 5: tip names the open output, the trigger sits in the Round-trip row, opening the confirm plays nothing.
    const tip1 = await tipText(app, 'Measure round trip')
    check('row 1: WASAPI tip names output 1', tip1 === 'Connect output 1 to input 1 with a cable, turn monitoring off, then measure.', tip1)
    const place1 = await app.ev(MEASURE_PLACE)
    check('row 5: Measure is in the Round-trip latency row', place1?.dt === 'Round-trip latency' && place1.rowHasValue, place1)
    await app.ev(WATCH)
    const rowBefore = await app.ev(`return document.querySelector('[data-testid="audio-roundtrip"]').textContent`)
    await poll(app, `const b = document.querySelector('[data-testid="audio-measure-roundtrip"]'); if (b.disabled) return null; b.click(); return true`, 15000)
    await wait(1500)
    const conf1 = await app.ev(CONFIRM)
    // (Focus on Cancel is asserted in the keyboard step, where DevTools focus emulation makes focus real.)
    check('row 2: "Measure round trip…" opens the confirm with the cable text', conf1?.text === 'Connect output 1 to input 1 with a cable and turn monitoring off. A short click plays on output 1.' && conf1.expanded === 'true', conf1)
    const quiet1 = await app.ev(`return { seen: window.__mmMeasureSeen, err: !!document.querySelector('[data-testid="audio-roundtrip-error"]'), row: document.querySelector('[data-testid="audio-roundtrip"]').textContent }`)
    check('row 2: opening the confirm measures nothing', quiet1?.seen === 0 && !quiet1.err && quiet1.row === rowBefore, quiet1)
    await app.ev(`document.querySelector('[data-testid="audio-measure-cancel"]').click(); await new Promise((r) => setTimeout(r, 1200)); return true`)
    const quiet2 = await app.ev(`return { open: !!document.querySelector('[data-testid="audio-measure-confirm"]'), dialog: !!document.querySelector('[data-testid="audio-setup-dialog"]'), seen: window.__mmMeasureSeen, err: !!document.querySelector('[data-testid="audio-roundtrip-error"]'), focus: document.activeElement?.dataset?.testid ?? null }`)
    check('row 2: Cancel closes the confirm, measures nothing, focus back on the trigger', quiet2 && !quiet2.open && quiet2.dialog && quiet2.seen === 0 && !quiet2.err && quiet2.focus === 'audio-measure-roundtrip', quiet2)
    const measured = await poll(app, `const b = document.querySelector('[data-testid="audio-measure-roundtrip"]'); if (b.disabled) return null; b.click();
      for (let i = 0; i < 20 && !document.querySelector('[data-testid="audio-measure-go"]'); i++) await new Promise((r) => setTimeout(r, 100));
      document.querySelector('[data-testid="audio-measure-go"]').click();
      for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 250)); const e = document.querySelector('[data-testid="audio-roundtrip-error"]')?.textContent.trim(); const row = document.querySelector('[data-testid="audio-roundtrip"]')?.textContent ?? '';
        if (e) return { error: e, row }; if (/^Measured:/.test(row)) return { row } } return null`, 30000)
    // The notice text starts with its warning glyph (⚠), so compare the message after it.
    check('roundtrip: no cable -> "No loopback signal found. Connect output 1 to input 1 and try again."', (measured?.error ?? '').replace(/^\W+/, '') === 'No loopback signal found. Connect output 1 to input 1 and try again.', measured)
    const seen = await app.ev(`return window.__mmMeasureSeen`)
    check('row 2: the confirm\'s Measure button runs the measurement', seen > 0, seen)
    const rtLook = await app.ev(`const n = document.querySelector('[data-testid="audio-roundtrip-error"]'); return n ? { warn: n.classList.contains('ui-tone-warn'), error: n.classList.contains('ui-tone-error') } : null`)
    check('roundtrip: failure notice in warning tone, nothing stored (row still not Measured)', rtLook?.warn && !rtLook.error && !/^Measured/.test(measured?.row ?? ''), { rtLook, row: measured?.row })
    const tokens = {}
    for (const t of THEMES) {
      await look(app, t)
      const f = path.join(shotsDir, `asio2b-wasapi-${t.id}-${size}.png`)
      await app.shot(f)
      const st = await visible(app, '[data-testid="audio-setup-dialog"] [data-testid="audio-status"]')
      check(`wasapi ${t.id}: status visible`, st?.inView && st.vis === 'visible', st)
      // Row 10: the theme really applied (dataset + token values read from the DOM).
      tokens[t.id] = await app.ev(`const r = document.documentElement; const cs = getComputedStyle(r); return { skin: r.dataset.skin, panel: cs.getPropertyValue('--panel').trim(), bg: cs.getPropertyValue('--bg').trim(), accent: cs.getPropertyValue('--accent').trim(), dialog: getComputedStyle(document.querySelector('.ui-dialog')).backgroundColor }`)
      check(`wasapi ${t.id}: theme applied`, tokens[t.id]?.skin === t.skin, tokens[t.id])
      // Row 8: Test tone, Output meter, Input meter on one row.
      const row = await app.ev(`const r = document.querySelector('[data-testid="audio-setup-dialog"] [data-testid="audio-tone-row"]'); const kids = [...r.children].map((k) => Math.round(k.getBoundingClientRect().top)); return kids`)
      check(`wasapi ${t.id}: tone row on one line`, row?.length === 3 && Math.max(...row) - Math.min(...row) <= 24, row)
      // DAW-ASIO2c cp4: the round-trip row, Measure button and the no-loopback notice in this theme.
      await app.ev(`document.querySelector('[data-testid="audio-measure-roundtrip"]')?.scrollIntoView({ block: 'center' }); return true`)
      await wait(200)
      await app.shot(path.join(shotsDir, `asio2c-roundtrip-${t.id}-${size}.png`))
      for (const sel of ['[data-testid="audio-roundtrip"]', '[data-testid="audio-measure-roundtrip"]', '[data-testid="audio-roundtrip-error"]']) {
        const v = await visible(app, sel)
        check(`roundtrip ${t.id}: ${sel} visible`, v?.inView && v.vis === 'visible' && v.h > 0, v)
      }
      // Row 2: the confirm open in this theme (Cancel closes it again; nothing is measured).
      await app.ev(`document.querySelector('[data-testid="audio-measure-roundtrip"]').click(); await new Promise((r) => setTimeout(r, 500)); return true`)
      await app.shot(path.join(shotsDir, `asio2c-confirm-${t.id}-${size}.png`))
      const cv = await visible(app, '[data-testid="audio-measure-confirm"]')
      check(`confirm ${t.id}: visible inside the window`, cv?.inView && cv.vis === 'visible', cv)
      await app.ev(`document.querySelector('[data-testid="audio-measure-cancel"]')?.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
      // Back to the top for the next theme's first shot: reset every scrolled ancestor of the dialog body.
      await app.ev(`for (let e = document.querySelector('[data-testid="audio-measure-roundtrip"]'); e; e = e.parentElement) e.scrollTop = 0; document.scrollingElement.scrollTop = 0; await new Promise((r) => setTimeout(r, 200)); return true`)
    }
    console.log('THEME TOKENS', JSON.stringify(tokens))
    // Row 14: keyboard only. Tab through the dialog (focus ring on every stop, focus stays inside), Esc closes, focus goes back.
    await look(app, THEMES[0])
    const k = await keys(app)
    try {
      const stops = []
      for (let i = 0; i < 40; i++) { await k.press('Tab', 'Tab', 9); stops.push(await app.ev(FOCUS_INFO)) }
      const noRing = stops.filter((s) => !s.ring)
      check('keyboard: Tab stays in the dialog', stops.every((s) => s.inDialog), stops.filter((s) => !s.inDialog).slice(0, 3))
      check('keyboard: focus visible on every stop', noRing.length === 0, { stops: stops.length, noRing: noRing.slice(0, 5) })
      // Row 8: Tab reaches the Measure trigger and its i-tip; Enter opens the confirm; Esc closes only the confirm.
      check('keyboard: Tab reaches "Measure round trip…" and its i-tip', stops.some((s) => s.testid === 'audio-measure-roundtrip') && stops.some((s) => s.label === 'About Measure round trip'), stops.map((s) => s.testid ?? s.label).slice(0, 40))
      await app.ev(`document.querySelector('[data-testid="audio-measure-roundtrip"]').focus(); return true`)
      await k.press('Enter', 'Enter', 13)
      await wait(400)
      const kc = await app.ev(CONFIRM)
      check('keyboard: Enter opens the confirm (focus on Cancel)', kc?.focus === 'audio-measure-cancel', kc)
      await k.press('Escape', 'Escape', 27)
      await wait(400)
      const ke = await app.ev(`return { confirm: !!document.querySelector('[data-testid="audio-measure-confirm"]'), dialog: !!document.querySelector('[data-testid="audio-setup-dialog"]'), focus: document.activeElement?.dataset?.testid ?? null }`)
      check('keyboard: Esc closes the confirm, the dialog stays, focus back on the trigger', ke && !ke.confirm && ke.dialog && ke.focus === 'audio-measure-roundtrip', ke)
      await app.ev(`document.querySelector('[data-testid="audio-driver"]')?.focus(); return true`)
      await k.press('Escape', 'Escape', 27)
      await wait(400)
      const after = await app.ev(`const a = document.activeElement; return { open: !!document.querySelector('[data-testid="audio-setup-dialog"]'), body: !a || a === document.body, tag: a?.tagName ?? null, label: (a?.getAttribute?.('aria-label') ?? a?.textContent ?? '').trim().slice(0, 40) }`)
      check('keyboard: Esc closes the dialog', after?.open === false, after)
      console.log('FOCUS AFTER ESC', JSON.stringify(after))
    } finally { k.close() }
  } catch (e) { check('wasapi: no exception', false, String(e)) }
  await app.stop()
}

// ---- Part 2: ASIO preview on the audio test page ----------------------------------------------------------------------
{
  const app = await startFresh({ port: 9532, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size, MM_TEST_GALLERY: 'audio' } })
  try {
    check('asio: preview hook present (test page only)', await poll(app, `return !!document.querySelector('[data-testid="audio-preview-asio"]')`, 20000))
    await poll(app, `const s = document.querySelector('[data-testid="audio-status"]'); return s && !/Looking/.test(s.textContent)`, 20000)
    // The page's own start-up (list + open of the saved/default device) can finish after the first click and replace the
    // preview, so click until the preview rows stay for 1 s.
    await poll(app, `document.querySelector('[data-testid="audio-preview-asio"]').click(); await new Promise((r) => setTimeout(r, 1000)); return !!document.querySelector('[data-testid="audio-asio-fallback"]')`, 20000)
    const rows = await app.ev(`const q = (s) => document.querySelector(s)?.textContent.trim() ?? null; return { fb: q('[data-testid="audio-asio-fallback"]'), use: q('[data-testid="audio-use-wasapi"]'), drv: q('[data-testid="audio-driver-settings"]'), outs: q('[data-testid="audio-asio-out-channels"]'), ins: q('[data-testid="audio-asio-in-channels"]') }`)
    check('asio: fallback notice + Use WASAPI', /WASAPI/.test(rows?.fb ?? '') && rows?.use === 'Use WASAPI', rows)
    check('asio: Driver settings… row', rows?.drv === 'Driver settings…', rows?.drv)
    // DAW-ASIO2c cp5: "Output channels" is a shared Select of the open driver's stereo pairs (one pair on the Scarlett Solo).
    const outSel = await app.ev(`const s = document.querySelector('[data-testid="audio-asio-out-channels"]'); return s ? { tag: s.tagName, shared: s.classList.contains('ui-input'), options: [...s.options].map((o) => o.textContent), value: s.value, disabled: s.disabled } : null`)
    check('asio: output channels = shared Select of stereo pairs', outSel?.tag === 'SELECT' && outSel.shared && outSel.options.join('|') === 'Output 1 / Output 2' && outSel.value === '0', outSel)
    check('asio: input channels row', /Input 1 \(first input\).*Input 2/.test(rows?.ins ?? ''), rows?.ins)
    // FIX-DAW-ASIO2c row 1: the tip names the open pair (the preview opens the first pair: output 1).
    const tip2 = await tipText(app, 'Measure round trip')
    check('row 1: ASIO tip names the open pair (start 0 -> output 1)', tip2 === 'Connect output 1 to input 1 with a cable, turn monitoring off, then measure.', tip2)
    // Row 3: Output channels in the same label-left facts list as Input channels, no wider than Buffer size.
    const lay = await app.ev(`const s = document.querySelector('[data-testid="audio-asio-out-channels"]'); const dd = s.closest('dd'); const dl = dd?.closest('dl');
      const dts = dl ? [...dl.querySelectorAll('dt')].map((x) => x.textContent.trim()) : []; const buf = document.querySelector('[data-testid="audio-buffer-size"]');
      const inDd = document.querySelector('[data-testid="audio-asio-in-channels"]');
      return { dt: dd?.previousElementSibling?.textContent.trim() ?? null, sameList: !!inDd && inDd.closest('dl') === dl, hasInDt: dts.includes('Input channels'), outW: Math.round(s.getBoundingClientRect().width), bufW: Math.round(buf.getBoundingClientRect().width),
        outLeft: Math.round(s.getBoundingClientRect().left), inLeft: Math.round(inDd.getBoundingClientRect().left) }`)
    check('row 3: Output channels is a label-left fact next to Input channels', lay?.dt === 'Output channels' && lay.sameList && lay.hasInDt && Math.abs(lay.outLeft - lay.inLeft) <= 2, lay)
    check('row 3: Output channels Select no wider than Buffer size', lay && lay.outW <= lay.bufW, lay)
    // Row 4: the disabled Select explains itself (title + i-tip).
    const why = await app.ev(`return document.querySelector('[data-testid="audio-asio-out-channels"]').title`)
    const whyTip = await tipText(app, 'Output channels')
    check('row 4: disabled Output channels says "This driver has one output pair."', why === 'This driver has one output pair.' && whyTip === 'This driver has one output pair.', { why, whyTip })
    const place2 = await app.ev(MEASURE_PLACE)
    check('row 5: ASIO Measure is in the Round-trip latency row', place2?.dt === 'Round-trip latency' && place2.rowHasValue, place2)
    // Row 4: the fallback notice is a warning, not an error. Row 5: Use WASAPI sits after the notice, not inside the sentence.
    const fbLook = await app.ev(`const row = document.querySelector('[data-testid="audio-asio-fallback"]'); const n = row.querySelector('.ui-notice'); const b = row.querySelector('[data-testid="audio-use-wasapi"]');
      const nr = n.getBoundingClientRect(), br = b.getBoundingClientRect(); return { warn: n.classList.contains('ui-tone-warn'), error: n.classList.contains('ui-tone-error'), btnInsideNotice: n.contains(b), btnLeftOfNoticeEnd: br.left < nr.right - 1 }`)
    check('asio: fallback notice warning tone, Use WASAPI after it (rows 4, 5)', fbLook?.warn && !fbLook.error && !fbLook.btnInsideNotice && !fbLook.btnLeftOfNoticeEnd, fbLook)
    // Row 12: same Dropouts-per-minute state in every shot.
    const rate2 = await poll(app, `const r = document.querySelector('[data-testid="audio-xruns-rate"]')?.textContent; return r && r !== '—' ? r : null`, 15000)
    check('asio: Dropouts per minute settled before shots (row 12)', rate2 !== null, rate2)
    for (const t of THEMES) {
      await look(app, t)
      await app.ev(`document.querySelector('[data-testid="audio-asio-fallback"]')?.scrollIntoView({ block: 'start' }); return true`)
      await app.shot(path.join(shotsDir, `asio2b-asio-${t.id}-${size}.png`))
      for (const sel of ['[data-testid="audio-use-wasapi"]', '[data-testid="audio-driver-settings"]']) {
        const v = await app.ev(`const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1, vis: getComputedStyle(e).visibility }`)
        check(`asio ${t.id}: ${sel} visible`, v?.inView && v.vis === 'visible', v)
      }
      await app.ev(`document.querySelector('[data-testid="audio-driver-settings"]')?.scrollIntoView({ block: 'center' }); return true`)
      await app.shot(path.join(shotsDir, `asio2b-asio-rows-${t.id}-${size}.png`))
    }
    // Row 6: the success state "Measured: X ms (date)" (renderer-only test-hook preview over the ASIO preview; nothing plays).
    await app.ev(`document.querySelector('[data-testid="audio-preview-measured"]').click(); await new Promise((r) => setTimeout(r, 400)); return true`)
    const mrow = await app.ev(`return document.querySelector('[data-testid="audio-roundtrip"]')?.textContent ?? null`)
    check('row 6: success row "Measured: X ms (date)"', /^Measured: [\d.]+ ms \(.+\)$/.test(mrow ?? ''), mrow)
    for (const t of THEMES.filter((x) => ['mirage', 'light', 'hc'].includes(x.id))) {
      await look(app, t)
      await app.ev(`document.querySelector('[data-testid="audio-roundtrip"]')?.scrollIntoView({ block: 'center' }); return true`)
      await app.shot(path.join(shotsDir, `asio2c-measured-${t.id}-${size}.png`))
    }
  } catch (e) { check('asio: no exception', false, String(e)) }
  await app.stop()
}

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
