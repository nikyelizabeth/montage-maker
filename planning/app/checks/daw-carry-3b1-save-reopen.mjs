// check: oneoff owner=daw-carry-3b1-save-reopen retire-after=never
// DAW-CARRY-3b1 in-app check (save and reopen): new music project, add audio (toolbar test id), select the clip, S at the
// playhead (arrangement key), Ctrl+S saves to a file (MM_TEST_SAVEAS_PATH answers the Save As dialog), then the app is restarted on
// that file (Project > Open, answered by MM_TEST_OPEN_PATH) and the clip count must be 2. Screenshot after reopen with the Clip fields.
// Run via planning/hw.ps1 check planning/app/checks/daw-carry-3b1-save-reopen.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-carry3b1-'))
mkdirSync(scratch, { recursive: true })
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'carry3b1.montage.json')
{
  // 6 s stereo 16-bit 48 kHz sine, long enough to cut at a beat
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
const app = await startFresh({ port: 9393, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_WINDOW_SIZE: '1920x1080' } })
// waits up to 8 s for the element, then clicks it
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
// A key goes to the element that has focus (the Arrangement for S), so the local key handler sees it.
const keyOn = (sel, k, extra = '', ms = 700) => app.ev(`
  const el = ${sel ? `document.querySelector(${JSON.stringify(sel)})` : 'document.activeElement ?? document.body'}
  if (!el) throw new Error('no focus target for key ' + ${JSON.stringify(k)})
  el.focus()
  el.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const clipCount = () => app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await click('[data-testid="music-add-audio"]', 3500)
  out.clipsAfterAdd = await clipCount()
  // select the clip (pointer events, as in the other music checks)
  await app.ev(`
    const el = document.querySelector('[data-testid="music-clip"]')
    const r = el.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
    await new Promise((r) => setTimeout(r, 600)); return true`)
  // move the playhead one beat into the clip (Right), then S on the arrangement splits it
  await keyOn('[data-testid="arrangement"]', 'ArrowRight', '', 500)
  await keyOn('[data-testid="arrangement"]', 's', '', 900)
  out.clipsAfterSplitKey = await clipCount()
  // Ctrl+S: no file yet, so Save As is answered with MM_TEST_SAVEAS_PATH
  await keyOn('[data-testid="arrangement"]', 's', 'ctrlKey: true, code: "KeyS"', 1500)
  out.savedFile = existsSync(file)
  out.savedClipCount = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')).music?.tracks ?? []).flatMap((t) => t.clips ?? []).length : null
  // restart on the file (Project > Open), then count the clips again
  await app.open(file, { music: true })
  await wait(1500)
  await click('[data-testid="lower-tab-clip"]', 700).catch(() => null)
  out.clipsAfterReopen = await clipCount()
  // show the Clip fields: select a clip, then choose the Clip section of the Inspector
  await app.ev(`
    const el = document.querySelector('[data-testid="music-clip"]')
    if (el) { const r = el.getBoundingClientRect(); const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init)) }
    await new Promise((r) => setTimeout(r, 500))
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return true`)
  // the lower panel is short at 1920x1080: scroll the gain field into view so the screenshot shows the Clip fields
  out.clipFieldsShown = await app.ev(`
    const g = document.querySelector('[data-testid="insp-clip-gain"]')
    if (g) g.scrollIntoView({ block: 'center' })
    await new Promise((r) => setTimeout(r, 400))
    return !!g`)
  await app.shot(path.join(shotsDir, 'daw-carry-3b1-reopen.png'))
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
