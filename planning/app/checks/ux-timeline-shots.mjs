// check: oneoff owner=ux-timeline-shots retire-after=never
// UX-shared-timeline-visuals-b cp1: Video and Music timelines, dark + light. Run: node planning/app/checks/ux-timeline-shots.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

// A 6 s stereo tone with an amplitude envelope, picked through MM_TEST_PICK_AUDIO (same approach as b9b-run.mjs).
const wavDir = path.join(os.tmpdir(), 'mm-ux-tl')
mkdirSync(wavDir, { recursive: true })
const wav = path.join(wavDir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * (0.15 + 0.6 * Math.abs(Math.sin((i / frames) * Math.PI * 4))) * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}
let audioAdded = false

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 500)}`) }
let app
const keep = []
try {
  app = await startFresh({ port: 9372, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav } })
  // A video project has no music section any more (Music shows "No music yet"), so start from Hub > New music as b9b-run.mjs does.
  // The existing ux-tl-video-* shots are kept as they are; this run adds Music, Combined and the state shots.
  await new Promise((r) => setTimeout(r, 1500))
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  const setSize = async (w, h) => {
    const t = (await app.targets())[0]
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0
    const pend = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
    await new Promise((r) => (ws.onopen = r))
    const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
    // Electron ignores Browser.setWindowBounds here (window stays 5120x1440); emulate the viewport instead (screenshots follow it).
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false })
    keep.push(ws) // the override lasts only while this DevTools session stays open
    await new Promise((r) => setTimeout(r, 800))
    return app.ev(`return { w: innerWidth, h: innerHeight, dpr: devicePixelRatio }`)
  }
  for (const [W, H] of [[1280, 800], [1440, 900]]) {
  const size = await setSize(W, H)
  rec(`window size ${W}x${H}`, true, size)
  for (const theme of ['dark', 'light']) {
    await app.ev(`document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme)}); await new Promise((r) => setTimeout(r, 400)); return 1`)
    // At this width the studio switch is a menu ("Video ▾"), at wider sizes radio buttons.
    // Menu items are role=menuitemradio and their text may carry a check glyph, so match with includes, not startsWith.
    const pickStudio = (name) => `const sw = document.querySelector('[data-studio="${name}"]'); if (sw) sw.click(); else { document.querySelector('[aria-label$="(switch Studio)"]')?.click(); await new Promise((r) => setTimeout(r, 300)); const it = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => x.textContent.includes(${JSON.stringify(name[0].toUpperCase() + name.slice(1))})); it?.click() } await new Promise((r) => setTimeout(r, 1200));`
    await app.ev(pickStudio('music') + ' return 1')
    if (!audioAdded) {
      // The audio service can take a few seconds to become ready after the first switch to Music: poll for the button.
      // "Add audio…" is now a command (menu Media), not a button; pick it from the menu bar.
      // Command Search (Ctrl+Shift+P on body), type the command, click the matching result.
      audioAdded = await app.ev(`const w = (ms) => new Promise((r) => setTimeout(r, ms)); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await w(600); const inp = document.querySelector('.cmd-search input[role="combobox"]'); if (!inp) return 'no-palette'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(inp, 'Add audio'); inp.dispatchEvent(new Event('input', { bubbles: true })); await w(600); const it = [...document.querySelectorAll('.cmd-search [role="option"]')].find((x) => /Add audio/i.test(x.textContent)); if (!it) return 'no-result:' + [...document.querySelectorAll('[role=option]')].map((x) => x.textContent.slice(0, 40)).join('|') + ' input=' + inp.outerHTML.slice(0, 160); it.click(); await w(3500); return 'ok'`)
      console.log('add audio via menu:', audioAdded)
    }
    const music = await app.ev(`const b = document.querySelector('[data-studio="music"]') ?? document.querySelector('[aria-label$="(switch Studio)"]'); return { found: !!b, label: b?.textContent, arrangement: !!document.querySelector('[data-testid="arrangement"]'), clips: document.querySelectorAll('[data-testid="music-clip"]').length }`)
    rec(`music studio shown with a clip (${W} ${theme})`, music.found && music.arrangement && music.clips > 0, music)
    await app.shot(path.join(shotsDir, `ux-tl-music-${W}-${theme}.png`))
  }
  }
  // CP1 (UX-timeline-elements-side-by-side): Combined studio and Music states at 1440x900 dark.
  await app.ev(`document.documentElement.setAttribute('data-theme', 'dark'); return 1`)
  const pick = (name, label) => `const sw = document.querySelector('[data-studio="${name}"]'); if (sw) sw.click(); else { document.querySelector('[aria-label$="(switch Studio)"]')?.click(); await new Promise((r) => setTimeout(r, 300)); const it = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => x.textContent.includes(${JSON.stringify(label)})); it?.click() } await new Promise((r) => setTimeout(r, 1200)); return 1`
  // States (synthetic pointer events; each is best-effort and recorded)
  const state = async (name, js) => {
    const r = await app.ev(`${js}; await new Promise((r) => setTimeout(r, 500)); return 1`).catch((e) => String(e))
    await app.shot(path.join(shotsDir, `ux-tl-state-${name}.png`))
    rec(`state shot ${name}`, r === 1, r)
  }
  await state('hover-line', `{ const el = document.querySelector('[data-testid="arr-ruler"]'); const b = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: b.left + 220, clientY: b.top + 10, pointerId: 1 })) }`)
  await state('playhead-scrub', `{ const el = document.querySelector('[data-testid="arr-ruler"]'); const b = el.getBoundingClientRect(); for (const [t, x] of [['pointerdown', 180], ['pointermove', 260]]) el.dispatchEvent(new PointerEvent(t, { bubbles: true, clientX: b.left + x, clientY: b.top + 10, pointerId: 1, buttons: 1 })) }`)
  await state('loop-band', `{ const el = document.querySelector('[data-testid="arr-ruler"]'); const b = el.getBoundingClientRect(); for (const [t, x] of [['pointerdown', 150], ['pointermove', 330], ['pointerup', 330]]) el.dispatchEvent(new PointerEvent(t, { bubbles: true, shiftKey: true, clientX: b.left + x, clientY: b.top + 10, pointerId: 1, buttons: t === 'pointerup' ? 0 : 1 })) }`)
  await state('selected-clip', `document.querySelector('[data-testid="music-clip"]')?.click()`)
  await state('overview', `document.querySelector('[data-testid="arr-overview-toggle"]')?.click()`)
  // UX-timeline-combined-shot CP1: a video project (4 panels) opened, Combined studio, then a music clip via Command Search.
  // Opening a project over the open music session fails ("base project did not open"), so restart on a clean profile.
  await app.stop()
  app = await startFresh({ port: 9373, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1440x900' } })
  await new Promise((r) => setTimeout(r, 1500))
  // Seeded video project (f1) plus a starter music section, as ux-combined-shot.mjs does.
  await import('../../../test/ts-hooks.mjs')
  const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
  const vfile = app.path('combined.montage.json')
  const vproj = JSON.parse(readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
  vproj.music = starterMusicSection({})
  writeFileSync(vfile, JSON.stringify(vproj))
  await app.open(vfile)
  await new Promise((r) => setTimeout(r, 3000))
  await app.ev(`document.documentElement.setAttribute('data-theme', 'dark'); return 1`)
  await app.ev(pick('combined', 'Music Video'))
  await app.ev(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Advanced')?.click(); await new Promise((r) => setTimeout(r, 1200)); return 1`)
  const addAudio = await app.ev(`const w = (ms) => new Promise((r) => setTimeout(r, ms)); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true })); await w(600); const inp = document.querySelector('.cmd-search input[role="combobox"]'); if (!inp) return 'no-palette'; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(inp, 'Add audio'); inp.dispatchEvent(new Event('input', { bubbles: true })); await w(600); const it = [...document.querySelectorAll('.cmd-search [role="option"]')].find((x) => /Add audio/i.test(x.textContent)); if (!it) return 'no-result'; it.click(); await w(3500); return 'ok'`)
  console.log('combined add audio:', addAudio)
  const comb = await app.ev(`return { header: document.querySelector('[data-testid="studio-bar"], header')?.textContent?.slice(0, 80), noVideo: /No video yet/.test(document.body.textContent), clips: document.querySelectorAll('[data-testid="music-clip"]').length, lanes: document.querySelectorAll('[data-testid="music-lane"]').length, combinedMusic: !!document.querySelector('[data-testid="combined-music"]') }`)
  rec('combined studio shows video + music lanes', !comb.noVideo && comb.combinedMusic, { addAudio, ...comb })
  await app.shot(path.join(shotsDir, 'ux-tl-combined-1440-dark.png'))
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-tl-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
