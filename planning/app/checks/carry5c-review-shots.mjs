// check: oneoff owner=carry5c-review-shots retire-after=never
// UIREVIEW-DAW-CARRY-5c: evidence for the Music mixer pop-out meters (review only, no product change).
// Docked mixer playing vs the pop-out playing for the same audio window (scale, colours, peak hold), the pop-out in
// Mirage/Light/High contrast, at 125 % / 150 % UI scale and 1280x800 while playing, the clip latch, flat after stop,
// no stale meter after re-opening, keyboard focus order and the InfoTip text. Isolated data (startFresh). Run after `npm run build`:
//   powershell -File planning/hw.ps1 check planning/app/checks/carry5c-review-shots.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-carry5c-review')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone40.wav')
{
  const sr = 48000
  const frames = sr * 40
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  // Steady 440 Hz, peak 0.6 (-4.4 dBFS) left, 0.3 (-10.5 dBFS) right: L/R differ so the bars can be told apart; +6 dB clips L.
  for (let i = 0; i < frames; i++) {
    const s = Math.sin((2 * Math.PI * 440 * i) / sr)
    buf.writeInt16LE(Math.round(s * 0.6 * 32767), 44 + i * 4)
    buf.writeInt16LE(Math.round(s * 0.3 * 32767), 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const app = await startFresh({ port: 9396, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isMixer = (t) => /[?&]view=musicMixer/.test(t.url)
const THEMES = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t, zoom = 1) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; r.style.zoom = ${JSON.stringify(zoom === 1 ? '' : String(zoom))}; await new Promise((x) => setTimeout(x, 500)); return true`
const resize = (w, h) => app.evOn(isMixer, `window.resizeTo(${w}, ${h}); await new Promise((r) => setTimeout(r, 900)); return { iw: innerWidth, ih: innerHeight }`)
// One reading of the first strip and Master (numbers as strings so -Infinity survives DevTools), plus how the bars look.
const READ = `const m = document.querySelector('[data-testid="mixer-strip-meters"]'); const ms = document.querySelector('[data-testid="mixer-master-meter"]');
  const bars = m ? [...m.querySelectorAll('.mu-meter')] : [];
  const look = (el) => { const b = el?.querySelector('.mu-meter-bar'); if (!b) return null; const cs = getComputedStyle(b); const h = el.querySelector('.mu-meter-hold'); return { cls: el.className, bg: cs.backgroundImage !== 'none' ? cs.backgroundImage : cs.backgroundColor, fill: b.style.height, hold: h ? h.style.bottom : null, w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) } };
  const clip = m?.querySelector('[data-testid="mixer-clip"]');
  return { l: m?.dataset.peakL, r: m?.dataset.peakR, rms: m?.dataset.rms, clip: m?.dataset.clip, clipText: clip?.textContent ?? null, master: ms?.dataset.peak, bars: bars.map(look), masterBar: look(ms?.querySelector('.mu-meter')),
    holdText: document.querySelector('[data-testid="mixer-peak-readout"]')?.textContent ?? null }`
const readOn = (pick) => (pick ? app.evOn(pick, READ) : app.ev(READ))
const num = (s) => (s === undefined || s === null ? NaN : Number(s))
async function sampleMax(pick, n = 10) {
  const out = []
  for (let i = 0; i < n; i++) { out.push(await readOn(pick)); await wait(100) }
  const mx = (k) => Math.max(...out.map((o) => num(o[k])).filter(Number.isFinite), -Infinity)
  return { l: mx('l'), r: mx('r'), rms: mx('rms'), master: mx('master'), last: out[out.length - 1] }
}
const play = async () => { await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="transport-start"]')?.click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-testid="transport-play"]').click(); return true`); await wait(1000) }
const stop = () => app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); return true`)
const close = 1.5 // dB tolerance between docked and pop-out readings of the same audio
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  const add = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 600))
    const input = document.querySelector('[role="dialog"] input') ?? document.querySelector('input[role="combobox"]')
    if (!input) return 'no search'
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Add audio')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const opt = [...document.querySelectorAll('[role="option"], [role="dialog"] button, [role="dialog"] li')].find((o) => /Add audio/i.test(o.textContent))
    if (!opt) return 'no option'
    opt.click(); return 'clicked'`)
  if (add !== 'clicked') throw new Error('Add audio via Command Search: ' + add)
  await wait(3500)

  // 1. Docked mixer playing (reference for parity).
  await play()
  const docked = await sampleMax(null)
  await app.shot(path.join(shotsDir, 'carry5c-review-docked-playing-1366.png'))
  check('docked mixer playing: strip L ≈ -4.4 dBFS, R ≈ -10.5 dBFS, master lit', Math.abs(docked.l + 4.4) < 1.5 && Math.abs(docked.r + 10.5) < 1.5 && docked.master > 0.3, docked)
  await stop(); await wait(2500)
  const dockedIdle = await readOn(null)
  check('docked mixer: flat after stop', !(num(dockedIdle.l) > -100) && !(num(dockedIdle.master) > 0.001), dockedIdle)

  // 2. Pop-out at 900x600, same audio window.
  await app.ev(`return await window.api.workspace.popOut('musicMixer')`)
  await wait(3000)
  check('Music mixer pop-out opened', (await app.targets()).some(isMixer))
  await resize(900, 600)
  await play()
  const pop = await sampleMax(isMixer)
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5c-review-popout-playing-mirage.png'))
  await app.shot(path.join(shotsDir, 'carry5c-review-editor-while-popout-plays-1366.png'))
  check('parity: pop-out strip L/R/RMS and master read the same as the docked mixer (±1.5 dB)', Math.abs(pop.l - docked.l) <= close && Math.abs(pop.r - docked.r) <= close && Math.abs(pop.rms - docked.rms) <= close && Math.abs(pop.master - docked.master) < 0.1, { docked: { l: docked.l, r: docked.r, rms: docked.rms, master: docked.master }, pop: { l: pop.l, r: pop.r, rms: pop.rms, master: pop.master } })
  const db = docked.last.bars; const pb = pop.last.bars
  check('parity: same meter kinds/zones and the same bar paint (Mirage)', db.length === pb.length && db.every((b, i) => b && pb[i] && b.cls === pb[i].cls && b.bg === pb[i].bg), { docked: db.map((b) => b && { cls: b.cls, bg: b.bg.slice(0, 80) }), pop: pb.map((b) => b && { cls: b.cls, bg: b.bg.slice(0, 80) }) })
  check('peak hold shown in the pop-out while playing (strip and master)', pop.last.bars[0]?.hold && pop.last.masterBar?.hold, { strip: pop.last.bars[0]?.hold, master: pop.last.masterBar?.hold, holdText: pop.last.holdText })
  check('bar sizes in the pop-out vs docked (informative)', true, { docked: db.map((b) => b && `${b.w}x${b.h}`), pop: pb.map((b) => b && `${b.w}x${b.h}`) })

  // 3. Themes and scales while playing.
  for (const t of THEMES.slice(1)) {
    await app.evOn(isMixer, look(t))
    await wait(300)
    const r = await readOn(isMixer)
    await app.shotOf(isMixer, path.join(shotsDir, `carry5c-review-popout-playing-${t.id}.png`))
    check(`pop-out ${t.id}: meters lit while playing`, num(r.l) > -20 && num(r.master) > 0.1, { l: r.l, master: r.master, bar: r.bars[0]?.bg?.slice(0, 80) })
  }
  await app.evOn(isMixer, look(THEMES[0]))
  for (const z of [1.25, 1.5]) {
    await app.evOn(isMixer, look(THEMES[0], z))
    await wait(300)
    const r = await readOn(isMixer)
    const fit = await app.evOn(isMixer, `const s = document.querySelector('[data-testid="mixer-strip"]').getBoundingClientRect(); const m = document.querySelector('[data-testid="mixer-strip-meters"]').getBoundingClientRect(); return { stripBottom: Math.round(s.bottom), meterBottom: Math.round(m.bottom), ih: innerHeight, meterH: Math.round(m.height) }`)
    await app.shotOf(isMixer, path.join(shotsDir, `carry5c-review-popout-playing-${Math.round(z * 100)}.png`))
    check(`pop-out @${Math.round(z * 100)} %: meters lit and inside the strip`, num(r.l) > -20 && fit.meterBottom <= fit.stripBottom + 1 && fit.meterH > 40, { l: r.l, ...fit })
  }
  await app.evOn(isMixer, look(THEMES[0]))
  const big = await resize(1280, 800)
  await wait(300)
  const rb = await readOn(isMixer)
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5c-review-popout-playing-1280x800.png'))
  check('pop-out 1280x800 playing: meters lit, bars grow with the window', num(rb.l) > -20 && (rb.bars[0]?.h ?? 0) > (pb[0]?.h ?? 0), { big, h: rb.bars[0]?.h, before: pb[0]?.h })
  await resize(900, 600)

  // 4a. Stop: flat after stop, same timing as the docked reading (2.5 s), peak hold compared with the docked mixer.
  await stop(); await wait(2500)
  const popIdle = await readOn(isMixer)
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5c-review-popout-stopped.png'))
  check('pop-out meters fall back to flat after stop (strip and master)', !(num(popIdle.l) > -100) && !(num(popIdle.master) > 0.001), { l: popIdle.l, master: popIdle.master })
  check('parity after stop: peak hold / readout behave like the docked mixer', (popIdle.bars[0]?.hold ?? null) === (dockedIdle.bars[0]?.hold ?? null) && (popIdle.masterBar?.hold ?? null) === (dockedIdle.masterBar?.hold ?? null) && popIdle.holdText === dockedIdle.holdText, { pop: { hold: popIdle.bars[0]?.hold, mHold: popIdle.masterBar?.hold, text: popIdle.holdText }, docked: { hold: dockedIdle.bars[0]?.hold, mHold: dockedIdle.masterBar?.hold, text: dockedIdle.holdText } })
  await play()

  // 4. Clip latch: Audio 1 fader to the top (+6 dB) makes L 0.5 -> 1.0 = 0 dBFS (clip at >= 0 dBFS). Then back to 0 dB.
  const faderSel = `[role="slider"][aria-label="Audio 1 volume"]`
  await app.evOn(isMixer, `const f = document.querySelector('${faderSel}'); f.focus(); f.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })); f.dispatchEvent(new KeyboardEvent('keyup', { key: 'End', bubbles: true })); return true`)
  await wait(1500)
  const rc = await readOn(isMixer)
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5c-review-popout-clip.png'))
  const dc = await readOn(null).catch(() => null)
  check('clip latch lights in the pop-out (CLIP)', rc.clip === 'true' && /CLIP/.test(rc.clipText ?? ''), { clip: rc.clip, text: rc.clipText, l: rc.l })
  await app.evOn(isMixer, `const f = document.querySelector('${faderSel}'); f.dispatchEvent(new KeyboardEvent('dblclick', { bubbles: true })); f.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return true`)
  await wait(500)
  await stop()
  await wait(1200)
  const latched = await readOn(isMixer)
  check('clip latch stays lit after stop until clicked (like docked)', latched.clip === 'true', { clip: latched.clip, editorDock: dc && dc.clip })
  await app.evOn(isMixer, `document.querySelector('[data-testid="mixer-clip"]').click(); return true`)
  await wait(300)
  const unl = await readOn(isMixer)
  check('clicking the latch resets it in the pop-out', unl.clip === 'false', { clip: unl.clip, text: unl.clipText })

  // 6. Re-open: close while playing, stop, open again -> no stale lit meter.
  await play()
  await app.evOn(isMixer, `setTimeout(() => window.close(), 50); return true`).catch(() => {})
  await wait(1500)
  await stop()
  await wait(1500)
  await app.ev(`return await window.api.workspace.popOut('musicMixer')`)
  await wait(2500)
  const re = await readOn(isMixer)
  await app.shotOf(isMixer, path.join(shotsDir, 'carry5c-review-popout-reopened.png'))
  check('re-opened pop-out shows flat meters (nothing stale)', !(num(re.l) > -100) && !(num(re.master) > 0.001) && !re.bars[0]?.hold, { l: re.l, master: re.master, hold: re.bars[0]?.hold, mHold: re.masterBar?.hold })

  // 7. Keyboard: meters are not tab stops; first focus stops of the pop-out; InfoTip text.
  const kb = await app.evOn(isMixer, `const f = [...document.querySelectorAll('button, [tabindex]:not([tabindex="-1"]), input, select, [role="slider"]')].filter((e) => e.getBoundingClientRect().width > 0 && !e.closest('[aria-hidden="true"]') && e.tabIndex >= 0); const meters = [...document.querySelectorAll('.mu-meter')].filter((e) => e.tabIndex >= 0); const tip = document.querySelector('.view-head [aria-label*="nfo"], .view-head .infotip, [data-testid="infotip"]'); return { first: f.slice(0, 14).map((e) => (e.getAttribute('aria-label') || e.textContent.trim()).slice(0, 30)), meterStops: meters.length, tip: tip ? (tip.getAttribute('aria-label') || tip.getAttribute('title') || tip.textContent).slice(0, 160) : null }`)
  check('keyboard: no meter is a tab stop; focus order recorded', kb.meterStops === 0, kb)
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5c-review-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
