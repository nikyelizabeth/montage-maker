// check: oneoff owner=mx1b2-strip-features retire-after=never
// MX-1b2 in-app check: input trim knob, strip lock (a nudge on a locked strip changes nothing and says why), strip note, pinned strip
// stays visible when the strips scroll, +12 dB fader top readout. Keyboard path only.
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/mx1b2-strip-features.mjs
// Sizes: MX_SIZE=1280x800 (default) or MX_SIZE=3840x2160 MX_DPR=1.5 for the 4K pass.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-mx1b2')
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
const app = await startFresh({ port: 9381, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(dpr) } })
const first = (sel) => `document.querySelector('[data-testid="mixer-strip"] ${sel}')`
const key = (sel, k, up = true) => app.ev(`const e = ${first(sel)}; e.focus(); e.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true })); ${up ? `e.dispatchEvent(new KeyboardEvent('keyup', { key: ${JSON.stringify(k)}, bubbles: true }));` : ''} await new Promise((r) => setTimeout(r, 300)); return true`)
const text = (sel, attr) => app.ev(`const e = ${first(sel)}; return ${attr ? `e?.getAttribute(${JSON.stringify(attr)})` : 'e?.textContent'}`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  for (let i = 0; i < 12; i++) await app.ev(`document.querySelector('[data-testid="mixer-add-group"]').click(); await new Promise((r) => setTimeout(r, 250)); return true`)

  // 1. trim: ArrowUp twice = +1.0 dB, readout and valuetext agree; Home/double-click is not needed here
  out.trimBefore = await text('[aria-label$="input trim"]', 'aria-valuetext')
  await key('[aria-label$="input trim"]', 'ArrowUp'); await key('[aria-label$="input trim"]', 'ArrowUp')
  out.trimAfter = await text('[aria-label$="input trim"]', 'aria-valuetext')
  out.trimLabel = await text('.mx-trim-label')

  // 2. lock: fader nudge works unlocked, then lock and nudge again: nothing changes and the reason is shown
  const readout = () => app.ev(`return ${first(':scope > output.mu-readout')}?.textContent ?? ${first('[data-testid="mixer-db"]')}?.textContent`)
  out.faderUnlockedBefore = await readout()
  await key('[role="slider"][aria-label$="volume"]', 'ArrowUp')
  out.faderUnlockedAfter = await readout()
  await app.ev(`${first('[data-testid="mixer-lock"]')}.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.lockPressed = await text('[data-testid="mixer-lock"]', 'aria-pressed')
  await key('[role="slider"][aria-label$="volume"]', 'ArrowUp')
  out.faderLocked = await readout()
  await app.ev(`${first('[data-testid="mixer-mute"]')}.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.mutePressedWhileLocked = await text('[data-testid="mixer-mute"]', 'aria-pressed')
  out.lockWhy = await text('[data-testid="mixer-lock-why"]')
  await app.shot(path.join(shotsDir, `mx1b2-lock-${tag}.png`))
  await app.ev(`${first('[data-testid="mixer-lock"]')}.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.lockPressedAfterUnlock = await text('[data-testid="mixer-lock"]', 'aria-pressed')

  // 3. note: type and leave the box, the summary shows the dot
  await app.ev(`const d = ${first('[data-testid="mixer-note"]')}; d.open = true; const t = d.querySelector('textarea'); t.focus(); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(t, 'Check the room mic'); t.dispatchEvent(new Event('input', { bubbles: true })); t.blur(); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.noteSummary = await text('[data-testid="mixer-note"] summary')
  out.noteValue = await app.ev(`return ${first('[data-testid="mixer-note"] textarea')}?.value`)

  // 4. pin: pin the first strip, scroll the strips far right, the pinned strip stays inside the mixer box
  await app.ev(`${first('[data-testid="mixer-pin"]')}.click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.pin = await app.ev(`
    const m = document.querySelector('[data-testid="mixer"]'); m.scrollLeft = 0
    const s = document.querySelector('[data-testid="mixer-strip"]')
    const before = s.getBoundingClientRect().left - m.getBoundingClientRect().left
    m.scrollLeft = m.scrollWidth
    await new Promise((r) => setTimeout(r, 300))
    const after = s.getBoundingClientRect().left - m.getBoundingClientRect().left
    return { scrollable: m.scrollWidth > m.clientWidth + 50, before, after, pinned: s.dataset.pinned }`)
  await app.shot(path.join(shotsDir, `mx1b2-pin-${tag}.png`))

  // 5. fader top +12: the End key puts the fader at the top and the readout says +12.0 dB
  await app.ev(`document.querySelector('[data-testid="mixer-fader-top"]').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  out.top12Pressed = await app.ev(`return document.querySelector('[data-testid="mixer-fader-top"]').getAttribute('aria-pressed')`)
  out.masterTop = await app.ev(`const sl = document.querySelector('.mx-master [role="slider"][aria-label$="volume"]'); sl.focus(); sl.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })); sl.dispatchEvent(new KeyboardEvent('keyup', { key: 'End', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return document.querySelector('.mx-master [role="slider"][aria-label$="volume"]').getAttribute('aria-valuetext')`)
  await app.shot(path.join(shotsDir, `mx1b2-top12-${tag}.png`))

  out.pass = {
    trimMoved: out.trimBefore === '0.0 dB' && out.trimAfter === '+1.0 dB',
    lockNoChange: out.faderUnlockedAfter !== out.faderUnlockedBefore && out.faderLocked === out.faderUnlockedAfter && out.lockPressed === 'true',
    lockRefusedMute: out.mutePressedWhileLocked === 'false' && /locked/i.test(out.lockWhy ?? ''),
    unlockWorks: out.lockPressedAfterUnlock === 'false',
    noteSaved: /•/.test(out.noteSummary ?? '') && out.noteValue === 'Check the room mic',
    // when every strip fits (4K) there is nothing to scroll: only the pinned flag can be checked
    pinnedStaysVisible: out.pin.pinned === 'true' && !out.pin.scrollable || out.pin.scrollable && out.pin.pinned === 'true' && out.pin.after >= 0 && out.pin.after <= 24,
    top12: out.top12Pressed === 'true' && out.masterTop === '+12.0 dB'
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
