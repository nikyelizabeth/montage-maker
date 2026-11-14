// check: oneoff owner=b9b-run retire-after=never
// DAW-B9b in-app check: arrangement (track headers, ruler, clips), click-to-locate, Shift-drag loop, snapped move and trim,
// undo, delete. Run after `npm run build`:  node planning/app/checks/b9b-run.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-b9b')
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
    const env = 0.15 + 0.6 * Math.abs(Math.sin((i / frames) * Math.PI * 4))
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * env * 32767)
    buf.writeInt16LE(v, 44 + i * 4)
    buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const out = {}
const app = await startFresh({ port: 9376, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav } })
const clip = `(() => { const c = document.querySelector('[data-testid="music-clip"]'); return c ? { start: Number(c.dataset.start), length: Number(c.dataset.length) } : null })()`
const ptr = (type, el, x, y, extra = '') => `${el}.dispatchEvent(new PointerEvent('${type}', { bubbles: true, pointerId: 1, button: 0, clientX: ${x}, clientY: ${y}${extra} }))`
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  out.layout = await app.ev(`return { arrangement: !!document.querySelector('[data-testid="arrangement"]'), headers: document.querySelectorAll('[data-testid="arr-header"]').length, marks: document.querySelectorAll('.arr-mark').length, clip: ${clip} }`)
  await app.shot(path.join(shotsDir, 'b9b-arrangement.png'))

  // click-to-locate on the ruler (snap = beat): 2.3 s -> 2.5 s at 120 bpm
  out.locate = await app.ev(`
    const r = document.querySelector('[data-testid="arr-ruler"]'); const b = r.getBoundingClientRect()
    ${ptr('pointerdown', 'r', 'b.left + 2.3 * 40', 'b.top + 5')}
    ${ptr('pointerup', 'r', 'b.left + 2.3 * 40', 'b.top + 5')}
    await new Promise((x) => setTimeout(x, 500))
    return { sample: Number(document.querySelector('[data-testid="arr-playhead"]').dataset.sample) }`)

  // Shift-drag sets the loop
  out.loop = await app.ev(`
    const r = document.querySelector('[data-testid="arr-ruler"]'); const b = r.getBoundingClientRect()
    ${ptr('pointerdown', 'r', 'b.left + 1 * 40', 'b.top + 5', ', shiftKey: true')}
    ${ptr('pointermove', 'r', 'b.left + 3 * 40', 'b.top + 5', ', shiftKey: true')}
    ${ptr('pointerup', 'r', 'b.left + 3 * 40', 'b.top + 5', ', shiftKey: true')}
    await new Promise((x) => setTimeout(x, 500))
    const l = document.querySelector('[data-testid="arr-loop"]')
    return { shown: !!l, enabled: l?.dataset.enabled ?? null, width: l ? l.getBoundingClientRect().width : 0 }`)

  // move: drag the clip body right by 55 px (1.375 s) -> snaps to a beat (grid 0.5 s)
  const before = await app.ev(`return ${clip}`)
  await app.ev(`
    const c = document.querySelector('[data-testid="music-clip"]'); const b = c.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2
    ${ptr('pointerdown', 'c', 'x', 'y')}
    ${ptr('pointermove', 'c', 'x + 55', 'y')}
    ${ptr('pointerup', 'c', 'x + 55', 'y')}
    await new Promise((r) => setTimeout(r, 600)); return true`)
  out.move = { before, after: await app.ev(`return ${clip}`) }

  // trim the end: drag the right edge left by 80 px (2 s)
  await app.ev(`
    const c = document.querySelector('[data-testid="music-clip"]'); const b = c.getBoundingClientRect(); const x = b.right - 2, y = b.top + b.height / 2
    ${ptr('pointerdown', 'c', 'x', 'y')}
    ${ptr('pointermove', 'c', 'x - 80', 'y')}
    ${ptr('pointerup', 'c', 'x - 80', 'y')}
    await new Promise((r) => setTimeout(r, 600)); return true`)
  out.trimEnd = await app.ev(`return ${clip}`)
  await app.shot(path.join(shotsDir, 'b9b-edited.png'))

  // undo twice (trim, move) with Ctrl+Z
  for (let i = 0; i < 2; i++) await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return true`)
  out.undo = await app.ev(`return ${clip}`)

  // select + Delete
  out.del = await app.ev(`
    const c = document.querySelector('[data-testid="music-clip"]'); const b = c.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2
    ${ptr('pointerdown', 'c', 'x', 'y')}
    ${ptr('pointerup', 'c', 'x', 'y')}
    const sel = c.dataset.selected
    document.querySelector('[data-testid="arrangement"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    await new Promise((r) => setTimeout(r, 500))
    return { selected: sel, clips: document.querySelectorAll('[data-testid="music-clip"]').length }`)
  await app.shot(path.join(shotsDir, 'b9b-deleted.png'))
} catch (e) {
  out.error = String(e)
} finally {
  await app.stop()
}
console.log(JSON.stringify(out, null, 1))
