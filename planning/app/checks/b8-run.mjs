// check: oneoff owner=b8-run retire-after=never
// DAW-B8 in-app check: File > Export > Mix as WAV… renders the arrangement as a job (save dialog answered by MM_TEST_SAVE_WAV).
// Generates a 3 s stereo 48 kHz WAV, imports it, opens the dialog, renders 24-bit, checks the job and the file. Run after `npm run build`:
//   node planning/app/checks/b8-run.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, existsSync, readFileSync, rmSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-b8')
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
const outWav = path.join(dir, 'Mix out.wav')
{
  const sr = 48000
  const frames = sr * 3
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 0.5 * 32767)
    buf.writeInt16LE(v, 44 + i * 4)
    buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const out = {}
const app = await startFresh({ port: 9376, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVE_WAV: outWav } })
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.clips = await app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)

  // File > Export > Mix as WAV…
  const items = (label) => `const els = [...document.querySelectorAll('button, [role="menuitem"], [role="menuitemradio"], li, div')].filter((e) => e.children.length < 3 && (e.textContent || '').trim().startsWith(${JSON.stringify(label)})); return els.length`
  out.menuFile = await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.menuTexts = await app.ev(`return [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((e) => (e.textContent || '').trim().slice(0, 40) + (e.hasAttribute('disabled') || e.getAttribute('aria-disabled') ? ' (disabled)' : ''))`)
  out.menuExport = await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.getAttribute('role') === 'menuitem') && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); if (!b) return false; b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.menuMix = await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as WAV')); if (!b) return false; b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  out.dialog = await app.ev(`return !!document.querySelector('[data-testid="render-mix-dialog"]')`)
  await app.shot(path.join(shotsDir, '165-b8-dialog.png'))
  if (out.dialog) {
    await app.ev(`document.querySelector('[data-testid="render-start"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
    out.dialogClosed = await app.ev(`return !document.querySelector('[data-testid="render-mix-dialog"]')`)
    out.jobs = await app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => ({ status: x.status, error: x.error ?? null, outputs: x.outputs, stages: x.stages }))`)
    await app.shot(path.join(shotsDir, '165-b8-done.png'))
  }
  out.file = existsSync(outWav)
  if (out.file) {
    const b = readFileSync(outWav)
    out.header = { riff: b.toString('latin1', 0, 4), channels: b.readUInt16LE(22), rate: b.readUInt32LE(24), bits: b.readUInt16LE(34), size: b.length, expectedSize: 44 + 144000 * 2 * 3 }
  }
  out.leftovers = readdirSync(dir).filter((n) => /\.part$/i.test(n))
} catch (e) {
  out.error = String(e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
