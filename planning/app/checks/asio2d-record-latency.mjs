// check: oneoff owner=asio2d-record-latency retire-after=never
// DAW-ASIO2d cp3: the Record panel's latency line uses the stored measured round trip for the OPEN setup.
// Real app, isolated data (startFresh, %TEMP%), real WASAPI device as on this PC. No loopback cable here, so the stored rows are
// SEEDED into the isolated profile's `audioroundtrips` app file (plain: the fresh profile has no password) — never a claim that
// a real measurement was taken. "Measure round trip…" is clicked to make the panel re-read (it fails honestly: no loopback).
//  1. a row for another buffer size -> the panel stays "Reported latency …"
//  2. a row for the open backend + driver + buffer + rate -> "Measured round trip X ms"
// Shot: planning/app/shots/asio2d-record-latency-measured-1366x768.png (READ it).
// Run: node planning/app/checks/asio2d-record-latency.mjs   (after `npm run build`)
import path from 'node:path'
import { writeFileSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '')) }
async function poll(app, body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }

const app = await startFresh({ port: 9534, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768' } })
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(500)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2500)
  // Open Audio device setup (Command Search), choose an input so the device is open with one.
  const opened = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true }));
    await new Promise((r) => setTimeout(r, 700));
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]'); const inp = dlg?.querySelector('input'); if (!inp) return 'no search';
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Audio device setup'); inp.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
    inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    for (let i = 0; i < 20 && !document.querySelector('[data-testid="audio-setup-dialog"]'); i++) await new Promise((r) => setTimeout(r, 200));
    return !!document.querySelector('[data-testid="audio-setup-dialog"]')`)
  check('Audio device setup opens', opened === true, opened)
  await poll(app, `const s = document.querySelector('[data-testid="audio-status"]'); return s && !/Looking/.test(s.textContent)`, 30000)
  const pickedIn = await app.ev(`const s = document.querySelector('[data-testid="audio-input"]'); const o = [...s.options].find((x) => x.value); if (!o) return null; if (s.value !== o.value) { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, o.value); s.dispatchEvent(new Event('change', { bubbles: true })) } return o.textContent`)
  console.log('input device:', JSON.stringify(pickedIn)) // none on a PC without an input device: Measure then refuses, stores nothing
  await poll(app, `return /^Open:/.test(document.querySelector('[data-testid="audio-status"]')?.textContent ?? '')`, 15000)
  await wait(1000)
  const st = await app.ev(`const r = await window.api.audio.setup(); const s = r.state ?? {}; return { state: s.state, backend: s.backend, driver: s.outputId, bufferFrames: s.bufferFrames, sampleRate: s.sampleRate }`)
  check('device open with a key (backend + driver + buffer + rate)', st?.state === 'open' && st.backend && st.driver && st.bufferFrames > 0 && st.sampleRate > 0, st)
  const key = { backend: st.backend, driver: st.driver, bufferFrames: st.bufferFrames, sampleRate: st.sampleRate }
  const at = new Date().toISOString()
  const seed = (rows) => writeFileSync(path.join(app.data, 'audioroundtrips.json'), JSON.stringify({ formatVersion: 1, roundTrips: rows }))
  // Clicking Measure (no cable -> no-loopback notice) makes the open Record panel re-read the stored row.
  const measureOnce = () => app.ev(`const b = document.querySelector('[data-testid="audio-measure-roundtrip"]'); if (!b || b.disabled) return 'no button'; b.click();
    for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 250)); const e = document.querySelector('[data-testid="audio-roundtrip-error"]')?.textContent.trim(); const row = document.querySelector('[data-testid="audio-roundtrip"]')?.textContent ?? ''; if (e || /^Measured:/.test(row)) return e || row } return 'timeout'`)
  const label = () => app.ev(`return document.querySelector('[data-testid="rec-latency"]')?.textContent ?? null`)

  // 1. Row for another buffer size only.
  const otherBuf = key.bufferFrames === 512 ? 256 : 512
  seed([{ ...key, bufferFrames: otherBuf, samples: 4321, measuredAt: at }])
  const m1 = await measureOnce()
  // No cable (or no input device) here: the honest refusal; either way nothing real is measured or stored.
  const refused = /No loopback signal found|Choose an input first/
  check('Measure clicked (no cable/input here -> refusal notice, stores nothing)', refused.test(m1 ?? ''), m1)
  const route1 = await app.ev(`return await window.api.audio.measuredRoundTrip()`)
  check('route: other buffer -> no row for the open setup', route1?.ok === true && route1.value === null, route1)
  const l1 = await poll(app, `const t = document.querySelector('[data-testid="rec-latency"]')?.textContent ?? ''; return /^Reported latency in /.test(t) ? t : null`, 15000)
  check('Record panel: another buffer -> stays "Reported latency …"', !!l1, l1 ?? await label())

  // 2. Row for the open setup (kept alongside the other one).
  const samples = Math.round(key.sampleRate * 0.0612) // 61.2 ms
  seed([{ ...key, bufferFrames: otherBuf, samples: 4321, measuredAt: at }, { ...key, samples, measuredAt: at }])
  const m2 = await measureOnce()
  check('second Measure click (refused again)', refused.test(m2 ?? ''), m2)
  const route2 = await app.ev(`return await window.api.audio.measuredRoundTrip()`)
  check('route: the open setup\'s row comes back', route2?.ok === true && route2.value?.samples === samples && route2.value.bufferFrames === key.bufferFrames, route2)
  const want = `Measured round trip ${Math.round((samples / key.sampleRate) * 10000) / 10} ms`
  const l2 = await poll(app, `const t = document.querySelector('[data-testid="rec-latency"]')?.textContent ?? ''; return t === ${JSON.stringify(want)} ? t : null`, 15000)
  check(`Record panel: open setup -> "${want}"`, l2 === want, l2 ?? await label())

  // Shot: close the dialog, show the recorder tools with the label.
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 500));
    const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 400));
    document.querySelector('[data-testid="rec-latency"]')?.scrollIntoView({ block: 'center' }); return true`)
  await wait(600)
  const vis = await app.ev(`const e = document.querySelector('[data-testid="rec-latency"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { text: e.textContent, w: Math.round(r.width), h: Math.round(r.height), inView: r.width > 0 && r.top >= 0 && r.bottom <= innerHeight, dialog: !!document.querySelector('[data-testid="audio-setup-dialog"]') }`)
  check('latency line visible in the recorder tools for the shot', vis?.inView && vis.text === want, vis)
  await app.shot(path.join(shotsDir, 'asio2d-record-latency-measured-1366x768.png'))
} finally {
  await app.stop()
}
const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} pass`)
process.exitCode = failed ? 1 : 0
