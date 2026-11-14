// check: oneoff owner=daw-carry-3b-clip-edit retire-after=never
// DAW-CARRY-3b in-app check: select an audio clip, move the playhead inside it, Split at playhead (Inspector), undo it,
// then check the clip count and that Split is disabled at the clip start. Screenshot: planning/app/shots/daw-carry-3b-split.png.
// Run via planning/hw.ps1 check planning/app/checks/daw-carry-3b-clip-edit.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-carry3b')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  // 6 s stereo 16-bit 48 kHz sine, so the clip is long enough to cut at a beat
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
const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1920x1080' } })
// waits up to 8 s for the element, then clicks it; a missing element is reported by its selector
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
// Keys go to the focused element first, then the window (the Music shortcuts and Undo are document-level).
const key = (k, extra = '', ms = 700) => app.ev(`
  const t = document.activeElement ?? document.body
  t.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, bubbles: true, cancelable: true, ${extra} }))
  await new Promise((r) => setTimeout(r, ${ms})); return true`)
const clipCount = () => app.ev(`return document.querySelectorAll('[data-testid="music-clip"]').length`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  // the toolbar item has no data-testid in this build: find the button by its label (the file dialog is answered by MM_TEST_PICK_AUDIO)
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.clipsAfterAdd = await clipCount()
  // select the clip (pointer down selects it; the synthetic event may not capture the pointer, the selection is set first)
  out.selectedClass = await app.ev(`
    const el = document.querySelector('[data-testid="music-clip"]')
    const r = el.getBoundingClientRect()
    const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
    await new Promise((r) => setTimeout(r, 600))
    return document.querySelector('[data-testid="music-clip"]').className`)
  // the clip editor is the Clip tab of the lower panel (Alt+L shows the panel); open it so its Inspector body is shown
  await click('[data-testid="lower-tab-clip"]', 700)
  // the Inspector lists the section 'Clip'; choose it so its fields are rendered
  await app.ev(`
    const s = [...document.querySelectorAll('[data-testid="music-inspector"] button')].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    return !!s`)
  out.inspectorClip = await app.ev(`return !!document.querySelector('[data-testid="inspector-clip"]')`)
  out.inspectorKind = await app.ev(`return document.querySelector('[data-testid="music-inspector"]')?.dataset.kind ?? null`)
  out.inspectorText = await app.ev(`return (document.querySelector('[data-testid="lower-inspector-host"]')?.innerText ?? '').slice(0, 300)`)
  out.splitAtStart = await app.ev(`return document.querySelector('[data-testid="insp-clip-split"]')?.disabled ?? null`)
  // move the playhead one beat (Right = music.locateForward) so it is inside the clip, then split
  await key('ArrowRight', '')
  out.splitAfterMove = await app.ev(`return document.querySelector('[data-testid="insp-clip-split"]')?.disabled ?? null`)
  await click('[data-testid="insp-clip-split"]', 800)
  out.clipsAfterSplit = await clipCount()
  await app.shot(path.join(shotsDir, 'daw-carry-3b-split.png'))
  // Undo (Ctrl+Z) must bring back the single clip
  await key('z', 'ctrlKey: true, code: "KeyZ"', 900)
  out.clipsAfterUndo = await clipCount()
} catch (e) {
  out.error = String(e)
  out.testids = await app.ev(`return [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid))].slice(0, 80)`).catch((x) => String(x))
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
