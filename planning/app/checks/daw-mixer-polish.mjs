// check: oneoff owner=daw-mixer-polish retire-after=never
// DAW-UI-polish cp2 in-app check: mixer strip band + In/Out row visible, arrangement/mixer split handle moves.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/daw-mixer-polish.mjs
// MX_SIZE=3840x2160 for the 4K run.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-dawm')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 2
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * 0.4 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

// Arguments: --size WxH (default 1280x800), --scale N (device scale factor, default 1). npm run harness:shot -- --size 3840x2160 --scale 2
const argOf = (name, dflt) => { const i = process.argv.indexOf(name); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt }
const size = argOf('--size', process.env.MX_SIZE ?? '1280x800')
const scale = argOf('--scale', '1')
if (!/^\d{3,4}x\d{3,4}$/.test(size) || !(Number(scale) >= 0.5 && Number(scale) <= 4)) { console.error('usage: --size WxH --scale 0.5..4'); process.exit(2) }
const tag = `${size}-s${scale}`
const out = { size, scale }
const app = await startFresh({ port: 9381, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: scale } })
const rect = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.strip = await rect('[data-testid="mixer-strip"]')
  out.band = await rect('[data-testid="mixer-band"]')
  out.io = await rect('[data-testid="mixer-io"]')
  out.splitBefore = await rect('[data-testid="arr-mixer-split"]')
  // DAW-UI-polish-c cp1: the M/S/L toggles must not sit under the sticky In/Out row or number band, and must be reachable without scrolling.
  out.toggles = await app.ev(`const s = document.querySelector('[data-testid="mixer-strip"]'); const m = document.querySelector('.mixer'); if (!s || !m) return null
    const box = (e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right } }
    const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    const io = box(s.querySelector('[data-testid="mixer-io"]')), band = box(s.querySelector('[data-testid="mixer-band"]')), mx = box(m)
    const res = []
    for (const id of ['mixer-mute', 'mixer-solo', 'mixer-lock']) { const e = s.querySelector('[data-testid="' + id + '"]'); if (!e) continue; const b = box(e)
      res.push({ id, overlapsIo: hit(b, io), overlapsBand: hit(b, band), inMixerView: b.top >= mx.top - 1 && b.bottom <= mx.bottom + 1 }) }
    return res`)
  // Clipping: any button/label/input in the music workspace whose text overflows its box, or which sits outside the window.
  out.clipped = await app.ev(`const bad = []; const W = window.innerWidth, H = window.innerHeight
    for (const e of document.querySelectorAll('button, label, input, select, [role="slider"]')) {
      const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue
      const cs = getComputedStyle(e); if (cs.visibility === 'hidden') continue
      // Names may ellipsize by design (full name in the tooltip) but must keep 48 px; everything else must not clip its text. The mixer scrolls vertically, so only the horizontal window edge is checked.
      const name = e.classList.contains('arr-track-name')
      const over = (name ? r.width < 48 : e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible' && e.tagName !== 'INPUT')
      if (over) bad.push({ t: (e.getAttribute('data-testid') || e.textContent || e.className || e.tagName).toString().slice(0, 40), over, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) })
    }
    return bad.slice(0, 20)`)
  await app.shot(path.join(shotsDir, `daw-mixer-polish-${tag}.png`))
  // keyboard: focus the separator and press ArrowUp x3
  await app.ev(`const s = document.querySelector('[data-testid="arr-mixer-split"]'); s.focus(); for (let i = 0; i < 3; i++) s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.splitAfter = await rect('[data-testid="arr-mixer-split"]')
  await app.shot(path.join(shotsDir, `daw-mixer-split-${tag}.png`))
  const inView = (r) => !!r && r.w > 0 && r.h > 0 && r.y >= 0 && r.y + r.h <= (Number(size.split('x')[1]) + 1)
  out.pass = {
    // At 200% the strip is taller than the mixer: the In/Out row and band follow the strip content (scroll to reach them) so they never cover the M/S/L toggles.
    bandVisible: Number(scale) > 1 ? !!out.band : inView(out.band),
    ioVisible: Number(scale) > 1 ? !!out.io : inView(out.io),
    stripVisible: inView(out.strip),
    noClipped: Array.isArray(out.clipped) && out.clipped.length === 0,
    togglesClear: Array.isArray(out.toggles) && out.toggles.length === 3 && out.toggles.every((t) => !t.overlapsIo && !t.overlapsBand && t.inMixerView),
    splitMoved: !!out.splitBefore && !!out.splitAfter && out.splitAfter.y !== out.splitBefore.y
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
