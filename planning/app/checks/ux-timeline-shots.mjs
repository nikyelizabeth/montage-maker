// UX-shared-timeline-visuals-b cp1: Video and Music timelines, dark + light. Run: node planning/app/checks/ux-timeline-shots.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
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
  const f = await app.makeProject({ name: 'ux-tl', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(f)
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
    await app.ev(pickStudio('video') + ' return 1')
    await app.shot(path.join(shotsDir, `ux-tl-video-${W}-${theme}.png`))
    await app.ev(pickStudio('music') + ' return 1')
    if (!audioAdded) {
      audioAdded = true
      await app.ev(`document.querySelector('[data-testid="music-add-audio"]')?.click(); await new Promise((r) => setTimeout(r, 3500)); return 1`)
    }
    const music = await app.ev(`const b = document.querySelector('[data-studio="music"]') ?? document.querySelector('[aria-label$="(switch Studio)"]'); return { found: !!b, label: b?.textContent, arrangement: !!document.querySelector('[data-testid="arrangement"]'), clips: document.querySelectorAll('[data-testid="music-clip"]').length }`)
    rec(`music studio shown with a clip (${W} ${theme})`, music.found && music.arrangement && music.clips > 0, music)
    await app.shot(path.join(shotsDir, `ux-tl-music-${W}-${theme}.png`))
  }
  }
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-tl-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
