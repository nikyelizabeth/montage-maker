// DAW-E9 in-app check: add a 2 s tone in a new Music project, select the clip, set Stretch 2 in the Clip inspector, Apply, and read
// the render summary (output length in samples) + the clip length; then Undo (one step) restores the 2 s clip.
// Screenshot: planning/app/shots/daw-e9-stretch.png (Clip inspector with the Stretch & pitch controls and the summary).
// Run via planning/hw.ps1 check planning/app/checks/daw-e9-stretch.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-e9')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone2s.wav')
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

const out = {}
const size = process.env.E9_SIZE ?? '1366x768'
const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const key = (k, extra = '', ms = 700) => app.ev(`
  const t = document.activeElement ?? document.body
  t.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const clipText = () => app.ev(`return (document.querySelector('[data-testid="inspector-clip"]')?.innerText ?? '').replace(/\\s+/g, ' ').match(/Length [0-9.]+ s/)?.[0] ?? null`)
const jobs = () => app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => ({ title: x.title, status: x.status }))`)
const selectClip = () => app.ev(`
  const el = document.querySelector('[data-testid="music-clip"]')
  const r = el.getBoundingClientRect()
  const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
  await new Promise((r) => setTimeout(r, 600)); return true`)
const setNumber = (sel, v) => app.ev(`
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(String(v))})
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((r) => setTimeout(r, 300)); return el.value`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  await selectClip()
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  out.lengthBefore = await clipText()
  out.qualityOptions = await app.ev(`return [...(document.querySelector('[data-testid="insp-clip-stretch-quality"]')?.options ?? [])].map((o) => o.textContent)`)
  out.ratioValue = await setNumber('[data-testid="insp-clip-stretch-ratio"]', 2)
  out.applyEnabled = await app.ev(`return document.querySelector('[data-testid="insp-clip-stretch-apply"]')?.disabled === false`)
  await click('[data-testid="insp-clip-stretch-apply"]', 300)
  out.summary = await app.ev(`
    const deadline = Date.now() + 30000
    while (Date.now() < deadline) {
      const s = document.querySelector('[data-testid="insp-clip-stretch-summary"]')?.textContent
      const p = document.querySelector('[data-testid="insp-clip-stretch-problem"]')?.textContent
      if (s || p) return s ?? ('PROBLEM: ' + p)
      await new Promise((r) => setTimeout(r, 300))
    }
    return null`)
  out.lengthAfter = await clipText()
  out.jobs = await jobs()
  out.derivedFiles = (() => { try { return readdirSync(path.join(app.userData ?? '', 'derived-audio')) } catch { return 'unknown userData' } })()
  await app.ev(`document.querySelector('[data-testid="insp-clip-stretch-summary"]')?.scrollIntoView({ block: 'end' }); await new Promise((r) => setTimeout(r, 400)); return true`)
  out.inView = await app.ev(`const r = document.querySelector('[data-testid="insp-clip-stretch-summary"]')?.getBoundingClientRect(); return r ? r.top >= 0 && r.bottom <= window.innerHeight : null`)
  await app.shot(path.join(shotsDir, `daw-e9-stretch${size === '1366x768' ? '' : '-' + size}.png`))
  await selectClip()
  await key('z', 'ctrlKey: true, code: "KeyZ"', 900)
  await selectClip()
  out.lengthAfterUndo = await clipText()
  out.undoRestored = out.lengthAfterUndo === out.lengthBefore
  out.pass = out.lengthBefore === 'Length 2 s' && out.lengthAfter === 'Length 4 s' && /192000 samples/.test(out.summary ?? '') && out.undoRestored
} catch (e) {
  out.error = String(e)
  out.testids = await app.ev(`return [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid))].slice(0, 80)`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
