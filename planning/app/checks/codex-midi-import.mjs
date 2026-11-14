// check: oneoff owner=codex-midi-import retire-after=never
// DAW-D15b cp3 in-app check: File > Import > Import MIDI… in a new music project (the open dialog is answered with MM_TEST_OPEN_MIDI).
// Reports the menu path, the result dialog text and the track list afterwards, then screenshots. Run via planning/hw.ps1 check after `npm run build`.
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-midi-'))
const file = path.join(dir, 'lead.mid')
fs.writeFileSync(file, Buffer.from([
  0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, 2, 0x01, 0xe0,
  0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 11, 0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20, 0, 0xff, 0x2f, 0,
  0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 20, 0, 0xff, 3, 4, 0x4c, 0x65, 0x61, 0x64, 0, 0x90, 0x3c, 0x64, 0x81, 0x70, 0x80, 0x3c, 0, 0, 0xff, 0x2f, 0
]))
const out = {}
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1920x1080', MM_TEST_OPEN_MIDI: file } })
const clickText = (match) => app.ev(`
  const deadline = Date.now() + 8000
  const find = () => [...document.querySelectorAll('[role^=menuitem], button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(match)}))
  while (!find() && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = find(); if (!el) throw new Error('missing ' + ${JSON.stringify(match)})
  el.click(); await new Promise((r) => setTimeout(r, 800)); return true`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await clickText('File')
  await clickText('Import')
  out.items = await app.ev(`return [...document.querySelectorAll('[role^=menuitem]')].map((x) => x.textContent.trim().slice(0, 40))`)
  await clickText('Import MIDI')
  out.message = await app.ev(`const d = document.querySelector('[data-testid="midi-file-message"]'); return d ? d.textContent : null`)
  await app.shot(path.join(shotsDir, 'codex-midi-import.png'))
  await app.ev(`document.querySelector('[data-testid="midi-file-ok"]')?.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.hasLeadTrack = await app.ev(`return document.body.innerText.includes('Lead')`)
  out.ok = !!out.message && /1 MIDI track added/.test(out.message) && out.hasLeadTrack === true
} catch (e) {
  out.error = String(e)
}
await app.stop()
fs.rmSync(dir, { recursive: true, force: true })
console.log(JSON.stringify(out, null, 1))
