// check: oneoff owner=mx1c-strip-entry retire-after=never
// MX-1c in-app check: typed exact dB/pan, hide/show strip, narrow/wide, arm button state (real audio service).
// Run after `npm run build`:  powershell -File planning/hw.ps1 check planning/app/checks/mx1c-strip-entry.mjs
// Sizes: MX_SIZE=1280x800 (default) or 3840x2160 with MX_DPR=1 / 1.5.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-mx1c')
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
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const size = process.env.MX_SIZE ?? '1280x800'
const dpr = Number(process.env.MX_DPR ?? 1)
const tag = `${size}-dpr${dpr}`
const out = { size, dpr }
const app = await startFresh({ port: 9379, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(dpr) } })
const q = (sel, fn) => app.ev(`const e = document.querySelector('${sel}'); return e ? (${fn})(e) : null`)
const click = (sel) => app.ev(`document.querySelector('${sel}').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
const typeInto = (sel, text) => app.ev(`const i = document.querySelector('${sel}'); i.value = ${JSON.stringify(text)}; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.before = await q('[data-testid="mixer-db"]', 'e => e.textContent')
  await click('[data-testid="mixer-db"]')
  await typeInto('[data-testid="mixer-db-input"]', '-6')
  out.afterDb = await q('[data-testid="mixer-db"]', 'e => e.textContent')
  await click('[data-testid="mixer-pan"]')
  await typeInto('[data-testid="mixer-pan-input"]', 'L40')
  out.afterPan = await q('[data-testid="mixer-pan"]', 'e => e.textContent')
  await click('[data-testid="mixer-db"]')
  await typeInto('[data-testid="mixer-db-input"]', 'abc')
  out.badInvalid = await q('[data-testid="mixer-db-input"]', 'e => e.getAttribute("aria-invalid")')
  await app.ev(`document.querySelector('[data-testid="mixer-db-input"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 200)); return true`)
  out.afterEscape = await q('[data-testid="mixer-db"]', 'e => e.textContent')
  await app.shot(path.join(shotsDir, `mx1c-entry-${tag}.png`))
  out.armDisabledReason = await q('[data-testid="mixer-arm"]', 'e => ({ disabled: e.disabled, title: e.title })')
  await click('[data-testid="mixer-width"]')
  out.narrow = await q('[data-testid="mixer"]', 'e => e.dataset.wide')
  await app.shot(path.join(shotsDir, `mx1c-narrow-${tag}.png`))
  await click('[data-testid="mixer-width"]')
  const strips = async () => (await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]').length`))
  out.stripsBefore = await strips()
  await click('[data-testid="mixer-strip"] [data-testid="mixer-hide"]')
  out.stripsHidden = await strips()
  out.hiddenList = await q('[data-testid="mixer-hidden-list"]', 'e => e.textContent')
  await app.shot(path.join(shotsDir, `mx1c-hidden-${tag}.png`))
  await click('[data-testid="mixer-show"]')
  out.stripsShown = await strips()
  out.pass = {
    typedDb: out.afterDb?.trim() === '-6.0 dB',
    typedPan: out.afterPan?.trim() === 'L40',
    badFlagged: out.badInvalid === 'true',
    escapeKeepsValue: out.afterEscape?.trim() === '-6.0 dB',
    narrowToggles: out.narrow === 'false',
    hideShow: out.stripsHidden === out.stripsBefore - 1 && out.stripsShown === out.stripsBefore
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
