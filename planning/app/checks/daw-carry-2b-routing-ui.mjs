// check: oneoff owner=daw-carry-2b-routing-ui retire-after=never
// DAW-CARRY-2b cp4 in-app check: mixer routing UI (group, return, output, send, polarity), then play with the routed graph.
// Run via planning/hw.ps1 check planning/app/checks/daw-carry-2b-routing-ui.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-carry2b')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 6
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const out = {}
const app = await startFresh({ port: 9378, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`document.querySelector(${JSON.stringify(sel)}).click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const setSelect = (sel, idx, value) => app.ev(`
  const s = document.querySelectorAll(${JSON.stringify(sel)})[${idx}]
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
  set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('change', { bubbles: true }))
  await new Promise((r) => setTimeout(r, 600)); return true`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  for (let i = 0; i < 2; i++) await click('[data-testid="music-add-audio"]', 3500)
  await click('[data-testid="mixer-add-group"]')
  await click('[data-testid="mixer-add-return"]')
  const ids = await app.ev(`return [...document.querySelectorAll('[data-testid="mixer-output"] option')].map((o) => [o.value, o.textContent]).slice(0, 4)`)
  const groupId = ids.find((o) => o[1].startsWith('Group'))?.[0]
  const returnId = await app.ev(`return [...document.querySelectorAll('[data-testid="mixer-add-send"] option')].map((o) => o.value).find(Boolean) ?? null`)
  out.found = { groupId, returnId }
  await setSelect('[data-testid="mixer-output"]', 0, groupId)
  await setSelect('[data-testid="mixer-add-send"]', 1, returnId)
  await click('[data-testid="mixer-invert"]')
  out.state = await app.ev(`return {
    outputs: [...document.querySelectorAll('[data-testid="mixer-output"]')].map((s) => s.options[s.selectedIndex].textContent),
    sends: document.querySelectorAll('[data-testid="mixer-send"]').length,
    inverted: [...document.querySelectorAll('[data-testid="mixer-invert"]')].map((b) => b.getAttribute('aria-pressed')),
    unsupportedBanner: document.body.innerText.includes('not supported by this version'),
    refused: document.querySelector('[data-testid="mixer-routing-refused"]')?.textContent ?? null }`)
  // a loop must be refused: group -> its own member is not offered, so try group output to return then return send back is blocked by the model
  await click('[data-testid="transport-play"]', 400)
  const a = await app.ev(`return Number(document.querySelector('[data-testid="arr-playhead"]')?.dataset.sample ?? -1)`)
  await wait(1500)
  const b = await app.ev(`return Number(document.querySelector('[data-testid="arr-playhead"]')?.dataset.sample ?? -1)`)
  out.play = { before: a, after: b, moved: b > a }
  await app.shot(path.join(shotsDir, '166-carry2b-routing.png'))
  await click('[data-testid="transport-stop"]')
} catch (e) {
  out.error = String(e)
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
