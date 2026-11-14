// check: oneoff owner=mx3b-journey retire-after=never
// MX-3b cp4 journey proof (unprotected path): new music project + 6 s tone clip, Alt+click draws a gain envelope, Play moves the
// playhead, Ctrl+S saves, File > Export > Mix as WAV renders (MM_TEST_SAVE_WAV) -> sha A; the app reopens the saved file: envelope
// points identical, render again -> sha B must equal sha A (and the WAV peak must differ from the 0.5 unity peak: the envelope is
// applied). Undo removes the envelope (setClipEnvelope step), Redo brings it back.
// Run via planning/hw.ps1 check planning/app/checks/mx3b-journey.mjs after `npm run build`.
import { startFresh, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, existsSync, copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-mx3bj-'))
mkdirSync(scratch, { recursive: true })
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'mx3b.montage.json')
const outWav = path.join(scratch, 'Env mix.wav')
const sr = 48000
{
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
const app = await startFresh({ port: 9396, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_SAVE_WAV: outWav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const keyOn = (sel, k, extra = '', ms = 700) => app.ev(`
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('no focus target for key ' + ${JSON.stringify(k)})
  el.focus()
  el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const text = (sel) => app.ev(`return document.querySelector(${JSON.stringify(sel)})?.textContent ?? null`)
const envPoints = () => app.ev(`return document.querySelector('[data-testid="clip-envelope"]')?.dataset.points ?? null`)
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
const peak = (p) => {
  const b = readFileSync(p)
  const channels = b.readUInt16LE(22), bits = b.readUInt16LE(34), bytes = bits / 8
  const frames = (b.length - 44) / (channels * bytes)
  let m = 0
  for (let i = 0; i < frames; i++) for (let c = 0; c < channels; c++) m = Math.max(m, Math.abs(b.readIntLE(44 + (i * channels + c) * bytes, bytes)))
  return { peak: m / 2 ** (bits - 1), frames }
}
const renderMix = async () => {
  await app.ev(`const b = [...document.querySelectorAll('button, [role="menuitem"]')].find((e) => (e.textContent || '').trim() === 'File'); b.click(); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => e.getAttribute('role') === 'menuitem' && (e.textContent || '').trim().startsWith('Export') && (e.textContent || '').includes('▸')); b.click(); b.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); await new Promise((r) => setTimeout(r, 400)); return true`)
  await app.ev(`const b = [...document.querySelectorAll('[role="menuitem"], button')].find((e) => (e.textContent || '').trim().startsWith('Mix as WAV')); b.click(); await new Promise((r) => setTimeout(r, 600)); return true`)
  await click('[data-testid="render-start"]', 7000)
  return app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => ({ status: x.status, error: x.error ?? null }))`)
}
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="music-add-audio"]', 3500)
  await app.ev(`
    const el = document.querySelector('[data-testid="music-clip"]')
    const r = el.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
    await new Promise((r) => setTimeout(r, 500)); return true`)
  await app.ev(`
    const w = document.querySelector('[data-testid="clip-wave"]')
    const r = w.getBoundingClientRect()
    const p = { bubbles: true, cancelable: true, button: 0, altKey: true, isPrimary: true, pointerId: 2, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.4 }
    w.dispatchEvent(new PointerEvent('pointerdown', p)); w.dispatchEvent(new PointerEvent('pointerup', p))
    await new Promise((r) => setTimeout(r, 800)); return true`)
  out.pointsDrawn = await envPoints()
  await click('[data-testid="transport-play"]', 800)
  const t1 = await text('[data-testid="transport-time"]')
  await wait(600)
  out.playheadMoved = t1 !== (await text('[data-testid="transport-time"]'))
  out.transportError = await text('[data-testid="transport-error"]')
  await click('[data-testid="transport-stop"]', 500)
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedFile = existsSync(file)
  out.savedHasEnvelope = existsSync(file) ? JSON.stringify(JSON.parse(readFileSync(file, 'utf8')).music?.tracks ?? []).includes('gainEnv') : null
  out.jobs1 = await renderMix()
  if (existsSync(outWav)) {
    out.render1 = { sha256: sha(outWav), ...peak(outWav) }
    copyFileSync(outWav, path.join(scratch, 'render1.wav'))
  }
  // reopen the saved file
  await app.open(file, { music: true })
  await wait(1500)
  out.pointsAfterReopen = await envPoints()
  out.jobs2 = await renderMix()
  if (existsSync(outWav)) out.render2 = { sha256: sha(outWav), ...peak(outWav) }
  out.rendersEqual = !!out.render1 && !!out.render2 && out.render1.sha256 === out.render2.sha256
  // undo removes the envelope, redo restores it
  await app.ev(`
    const el = document.querySelector('[data-testid="music-clip"]')
    const r = el.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
    await new Promise((r) => setTimeout(r, 500)); return true`)
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  await click('[data-testid="insp-clip-envelope-remove"]', 800)
  out.pointsAfterRemove = await envPoints()
  await keyOn('[data-testid="arrangement"]', 'z', 'ctrlKey: true, code: "KeyZ"', 900)
  out.pointsAfterUndo = await envPoints()
  await keyOn('[data-testid="arrangement"]', 'z', 'ctrlKey: true, shiftKey: true, code: "KeyZ"', 900)
  out.pointsAfterRedo = await envPoints()
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
