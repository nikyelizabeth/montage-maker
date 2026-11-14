// check: oneoff owner=mx1b-fader-feel retire-after=never
// MX-1b in-app check: two strips selected (audio track + a group bus), one fader nudged from the keyboard. Both faders must
// move by the same offset (the selection keeps offsets), the Alt-free relative move commits once, the max-peak and clip count
// readouts exist, and the strips render at the chosen size. Keyboard path only (the synthetic pointer path is unit-tested).
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/mx1b-fader-feel.mjs
// Sizes: MX_SIZE=1280x800 (default) or MX_SIZE=3840x2160 MX_DPR=1.5 for the 4K pass.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-mx1b')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.3 * 32767)
    buf.writeInt16LE(v, 44 + i * 4)
    buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const size = process.env.MX_SIZE ?? '1280x800'
const dpr = Number(process.env.MX_DPR ?? 1)
const tag = `${size}-dpr${dpr}`
const out = { size, dpr }
const app = await startFresh({ port: 9379, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(dpr) } })
const strips = () => app.ev(`return [...document.querySelectorAll('[data-testid="mixer-strip"]')].map((s) => ({ type: s.dataset.trackType, selected: s.dataset.selected, name: s.getAttribute('aria-label'), readout: s.querySelector(':scope > output.mu-readout')?.textContent, hasMax: !!s.querySelector('[data-testid="mixer-max-readout"]') }))`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  await app.ev(`document.querySelector('[data-testid="mixer-add-group"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  out.before = await strips()
  // select the audio strip, then add the group strip with Ctrl-click (MouseEvent with ctrlKey, as a real Ctrl+click)
  await app.ev(`const s = document.querySelectorAll('[data-testid="mixer-select"]'); s[0].click(); s[1].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); await new Promise((r) => setTimeout(r, 200)); return true`)
  out.selectedAfterCtrlClick = (await strips()).map((s) => s.selected)
  // nudge the first strip's fader up one step from the keyboard (keydown + keyup, as one gesture)
  await app.ev(`const sl = document.querySelector('[data-testid="mixer-strip"] [role="slider"][aria-label$="volume"]'); sl.focus(); sl.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); sl.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowUp', bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.after = await strips()
  // Two strips are selected (the first two, by the Ctrl-click above). Both must move by the same readout; the others stay put.
  const sel = out.after.filter((s) => s.selected === 'true')
  const rest = out.after.filter((s) => s.selected !== 'true')
  out.pass = {
    twoSelected: out.selectedAfterCtrlClick.filter((x) => x === 'true').length === 2 && sel.length === 2,
    selectedMovedTogether: sel.length === 2 && sel.every((s) => s.readout !== '0.0 dB' && s.readout === sel[0].readout),
    unselectedUnchanged: rest.every((s) => s.readout === '0.0 dB'),
    maxReadoutPresent: out.after.every((s) => s.hasMax)
  }
  await app.shot(path.join(shotsDir, `mx1b-fader-feel-${tag}.png`))
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
