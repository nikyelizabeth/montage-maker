// check: oneoff owner=ux-timeline-dpi retire-after=never
// UX-shared-timeline-visuals-d cp1: timeline text sizes and minimum clip/track heights at 100/125/150/200 % display scaling.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-timeline-dpi.mjs
// Scaling is emulated like Windows does it: a 2560x1440 physical screen at S % has a (2560/S x 1440/S) CSS viewport and devicePixelRatio S.
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh } from './lib/fresh.mjs'

const wavDir = path.join(os.tmpdir(), 'mm-ux-tl')
mkdirSync(wavDir, { recursive: true })
const wav = path.join(wavDir, 'tone.wav')
{
  const sr = 48000, frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 900)}`) }
// Measures, inside the page: smallest computed font size of text in timeline parts, and smallest height of clips / lanes.
const measure = (sels) => `
const sels = ${JSON.stringify(sels)};
const out = { minFont: null, minFontSel: null, heights: {} };
for (const [key, sel] of Object.entries(sels)) {
  const els = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().height > 0);
  let minH = null, minF = null;
  for (const e of els) {
    const h = e.getBoundingClientRect().height;
    if (minH === null || h < minH) minH = h;
    const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (hasText) { const f = parseFloat(getComputedStyle(e).fontSize); if (minF === null || f < minF) minF = f; if (out.minFont === null || f < out.minFont) { out.minFont = f; out.minFontSel = key } }
  }
  out.heights[key] = { count: els.length, minHeight: minH === null ? null : +minH.toFixed(1), minFont: minF };
}
return out;`
// The Video timeline is a <canvas> (TimelineView.tsx): clip/track text is drawn at 9-11 px (CSS px) and heights come from shared/timelineLayout
// (ROW_H_MIN 8, GROUP_HEADER_H 16, RULER_H 18), so only its DOM parts (toolbar, overview) and the canvas backing ratio are measured here.
const VIDEO = { tlCanvas: '.tl-canvas canvas, canvas.tl-canvas', tlToolbar: '.tl-toolbar button, .tl-toolbar select, .tl-toolbar input', tlOverview: '.tl-overview-row, .tl-overview' }
const canvasProbe = `const cs = [...document.querySelectorAll('.tl-canvas canvas, canvas.tl-canvas')].map((c) => ({ backing: c.width + 'x' + c.height, css: Math.round(c.getBoundingClientRect().width) + 'x' + Math.round(c.getBoundingClientRect().height), ratio: +(c.width / (c.getBoundingClientRect().width || 1)).toFixed(2) })); return cs;`
const MUSIC = { musicClip: '[data-testid="music-clip"]', arrLane: '.arr-lane', arrHead: '.arr-head', arrTrackName: '.arr-track-name', arrMark: '.arr-mark' }

let app
const keep = []
try {
  app = await startFresh({ port: 9373, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav } })
  const f = await app.makeProject({ name: 'ux-dpi', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: 'images/photo01.png' },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: 'images/photo02.png' }
  ] })
  await app.open(f)
  const setScale = async (pct) => {
    const t = (await app.targets())[0]
    const ws = new WebSocket(t.webSocketDebuggerUrl)
    let id = 0
    const pend = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); pend.get(m.id)?.(m) }
    await new Promise((r) => (ws.onopen = r))
    const send = (method, params = {}) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })) })
    const s = pct / 100
    await send('Emulation.setDeviceMetricsOverride', { width: Math.round(2560 / s), height: Math.round(1440 / s), deviceScaleFactor: s, mobile: false })
    keep.push(ws)
    await new Promise((r) => setTimeout(r, 900))
    return app.ev(`return { w: innerWidth, h: innerHeight, dpr: devicePixelRatio }`)
  }
  const pick = (name) => `const sw = document.querySelector('[data-studio="${name}"]'); if (sw) sw.click(); else { document.querySelector('[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); const it = [...document.querySelectorAll('[role^="menuitem"]')].find((x) => x.textContent.includes(${JSON.stringify(name[0].toUpperCase() + name.slice(1))})); it?.click() } await new Promise((r) => setTimeout(r, 1200));`
  let audioAdded = false
  for (const pct of [100, 125, 150, 200]) {
    const size = await setScale(pct)
    await app.ev(pick('video') + ' return 1')
    const v = await app.ev(measure(VIDEO))
    v.canvas = await app.ev(canvasProbe)
    rec(`video studio ${pct}% (viewport ${size.w}x${size.h}, dpr ${size.dpr})`, v.canvas.length > 0 && v.canvas.every((c) => Math.abs(c.ratio - size.dpr) < 0.05), v)
    await app.shot(path.join(shotsDir, `ux-tl-dpi-video-${pct}.png`))
    await app.ev(pick('music') + ' return 1')
    if (!audioAdded) {
      audioAdded = true
      await app.ev(`document.querySelector('[data-testid="music-add-audio"]')?.click(); await new Promise((r) => setTimeout(r, 3500)); return 1`)
    }
    const m = await app.ev(measure(MUSIC))
    rec(`music studio ${pct}% (viewport ${size.w}x${size.h}, dpr ${size.dpr})`, m.heights.musicClip.count > 0, m)
    await app.shot(path.join(shotsDir, `ux-tl-dpi-music-${pct}.png`))
  }
  const fonts = results.map((r) => ({ n: r.name.split(' (')[0], f: r.detail.minFont, sel: r.detail.minFontSel }))
  console.log('\nSMALLEST TEXT PER RUN: ' + JSON.stringify(fonts))
  rec('no timeline text under 9 px', fonts.every((x) => x.f === null || x.f >= 9), fonts)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, 'ux-tl-dpi-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
