// check: oneoff owner=daw-carry-4b-derive retire-after=never
// DAW-CARRY-4b in-app check: select an audio clip, press Reverse, Consolidate and Bounce in the Clip section, and Undo each in ONE step.
// Evidence per step: clip count, the clip's source name in the Inspector, finished audio-render jobs; the wav files exist in derived-audio.
// Screenshot: planning/app/shots/daw-carry-4b-derive.png (Clip section with the buttons).
// Run via planning/hw.ps1 check planning/app/checks/daw-carry-4b-derive.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-carry4b')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 3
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
const app = await startFresh({ port: 9397, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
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
const clipCount = () => app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)
const clipText = () => app.ev(`return (document.querySelector('[data-testid="inspector-clip"]')?.innerText ?? '').replace(/\\s+/g, ' ').slice(0, 160)`)
const jobs = () => app.ev(`const j = await window.api.jobs.list(); return j.filter((x) => x.type === 'audio-render').map((x) => x.status)`)
const selectClip = () => app.ev(`
  const el = document.querySelector('[data-testid="music-clip"]')
  const r = el.getBoundingClientRect()
  const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
  await new Promise((r) => setTimeout(r, 600)); return true`)
const step = async (op) => {
  const s = { clipsBefore: await clipCount(), textBefore: await clipText() }
  await click(`[data-testid="derive-${op}"]`, 5000)
  s.clipsAfter = await clipCount()
  s.textAfter = await clipText()
  s.jobs = await jobs()
  s.error = await app.ev(`return document.querySelector('[data-testid="derived-audio-actions"]')?.parentElement?.querySelector('[role="alert"]')?.textContent ?? null`)
  if (op === 'bounce') await selectClip()
  await key('z', 'ctrlKey: true, code: "KeyZ"', 900)
  s.clipsAfterUndo = await clipCount()
  s.textAfterUndo = await clipText()
  // one undo step: the state before the op is back (a second Undo would also remove the added clip, so it is not pressed)
  s.undoRestored = s.clipsAfterUndo === s.clipsBefore && s.textAfterUndo === s.textBefore
  out[op] = s
}
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.clipsAfterAdd = await clipCount()
  await selectClip()
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  out.buttons = await app.ev(`return ['reverse', 'consolidate', 'bounce'].map((o) => { const b = document.querySelector('[data-testid="derive-' + o + '"]'); return b ? { o, disabled: b.disabled, label: b.textContent } : { o, missing: true } })`)
  await app.ev(`document.querySelector('[data-testid="derived-audio-actions"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.actionsInView = await app.ev(`const r = document.querySelector('[data-testid="derived-audio-actions"]')?.getBoundingClientRect(); return r ? r.top >= 0 && r.bottom <= window.innerHeight : null`)
  await app.shot(path.join(shotsDir, 'daw-carry-4b-derive.png'))
  for (const op of ['reverse', 'consolidate', 'bounce']) {
    await selectClip()
    await step(op)
  }
} catch (e) {
  out.error = String(e)
  out.testids = await app.ev(`return [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid))].slice(0, 80)`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
