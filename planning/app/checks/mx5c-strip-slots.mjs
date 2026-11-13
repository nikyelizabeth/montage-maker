// check: oneoff owner=MX5c-strip-insert-send-slots-ui retire-after=MX5c1
// MX-5c in-app check: a strip's empty insert row opens "Effects on <track>", + Insert adds a compressor (editor open), a send
// to a new return is added there, the strip shows the chip and the send bar at the same width / fader position, and a send
// bar click opens the dialog with that send's level focused. Shots at MX_SIZE (default 1280x800).
// Run after `npm run build`:  powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/mx5c-strip-slots.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-mx5c')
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

const sizes = process.env.MX_SIZE ? [process.env.MX_SIZE] : ['1280x800', '1366x768']
const results = []
for (const size of sizes) results.push(await run(size))
console.log(JSON.stringify(results, null, 1))

async function run(size) {
const tag = size
const out = { size }
const app = await startFresh({ port: 9381, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const q = (sel, fn) => app.ev(`const e = document.querySelector('${sel}'); return e ? (${fn})(e) : null`)
const click = (sel) => app.ev(`const e = document.querySelector('${sel}'); if (!e) return false; e.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
const pick = (sel, value) => app.ev(`const s = document.querySelector('${sel}'); if (!s) return false;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)});
  s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
// the first audio strip: width, height and where its fader row starts (the strip must keep all three)
const geom = () => app.ev(`const s = document.querySelector('[data-testid="mixer-strip"]'); const f = s?.querySelector('.mu-fader-row');
  return s && f ? { w: Math.round(s.getBoundingClientRect().width), h: Math.round(s.getBoundingClientRect().height), faderTop: Math.round(f.getBoundingClientRect().top - s.getBoundingClientRect().top) } : null`)
try {
  await wait(1500)
  out.steps = []
  out.steps.push(await click('[data-hub="new-music"]'))
  await wait(500)
  out.steps.push(await click('[data-testid="nm-create"]'))
  await wait(2200)
  out.steps.push(await click('[data-testid="music-add-audio"], [data-testid="music-empty-add-audio"]'))
  await wait(3500)
  out.strips = await app.ev(`return document.querySelectorAll('[data-testid="mixer-strip"]').length`)
  out.returnAdded = await click('[data-testid="mixer-add-return"]')
  out.before = await geom()
  await app.shot(path.join(shotsDir, `mx5c-strip-before-${tag}.png`))
  out.addRow = await click('[data-testid="mixer-strip"] [data-testid="mixer-chip-add"]')
  out.dialogOpen = await q('[data-testid="strip-slots"]', 'e => true')
  out.addedInsert = await pick('[data-testid="strip-slots"] [data-testid="insert-add"]', 'compressor')
  out.editorOpen = await q('[data-testid="strip-slots"] [data-testid="insert-open"]', 'e => e.getAttribute("aria-expanded")')
  await app.shot(path.join(shotsDir, `mx5c-dialog-insert-${tag}.png`))
  out.addedSend = await pick('[data-testid="strip-slots"] [data-testid="send-add"]', await q('[data-testid="send-add"] option:nth-child(2)', 'e => e.value'))
  out.sendRows = await app.ev(`return document.querySelectorAll('[data-testid="send-row"]').length`)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.querySelector('[data-testid="strip-slots"]')?.closest('[role="dialog"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.dialogClosed = (await q('[data-testid="strip-slots"]', 'e => true')) === null
  out.chips = await app.ev(`return [...document.querySelector('[data-testid="mixer-strip"]').querySelectorAll('[data-testid="mixer-chip"]')].map((c) => c.textContent + ':' + c.dataset.action)`)
  out.sendBars = await app.ev(`return document.querySelector('[data-testid="mixer-strip"]').querySelectorAll('[data-testid="mixer-sendbar"]').length`)
  out.after = await geom()
  await app.shot(path.join(shotsDir, `mx5c-strip-after-${tag}.png`))
  await click('[data-testid="mixer-strip"] [data-testid="mixer-sendbar"]')
  out.sendFocused = await app.ev(`const a = document.activeElement; return !!a && a.type === 'range' && !!a.closest('[data-testid="send-row"]')`)
  await app.shot(path.join(shotsDir, `mx5c-dialog-send-${tag}.png`))
  out.pass = {
    dialogFromEmptyRow: out.dialogOpen === true,
    insertAddedWithEditor: out.addedInsert === true && out.editorOpen === 'true',
    sendAdded: out.sendRows === 1,
    chipShown: Array.isArray(out.chips) && out.chips.some((c) => c.startsWith('Comp') && c.endsWith(':slots')),
    sendBarShown: out.sendBars === 1,
    sameWidth: out.before?.w === out.after?.w,
    sameFaderRow: out.before?.faderTop === out.after?.faderTop,
    sendBarOpensLevel: out.sendFocused === true
  }
} catch (e) {
  out.error = String(e)
}
await app.stop()
return out
}
