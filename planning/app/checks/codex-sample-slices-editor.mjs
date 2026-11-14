// check: oneoff owner=codex-sample-slices-editor retire-after=never
// DAW-D13b2 cp1. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-slices-editor.mjs
// Real app, Music Studio on: a sampler zone is made from a deterministic 1 s sine WAV, the slice panel makes 4 equal slices, one marker is
// dragged (one undoable edit), Ctrl+Z restores the equal slices exactly, the onset control is disabled with its reason, and the project
// is saved and reopened with the markers intact.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const tmp = process.env.TEMP ?? '.'
const stamp = Date.now()
const wav = path.join(tmp, `mm-slices-${stamp}.wav`)
function sine(file, hz) {
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * hz * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(file, buf)
}
sine(wav, 220)
const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800', MM_TEST_PICK_AUDIO: wav } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const setNum = (testid, v) => app.ev(`const el = document.querySelector('[data-testid="${testid}"]'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input', { bubbles: true })); return true`)
const sampler = async () => (await wait(800), await app.ev(`return await window.api.getSession()`)).project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler
const slices = async () => (await sampler())?.zones?.[0]?.slices ?? null
try {
  const file = await app.makeProject({ name: 'slice-editor', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: [48, 52, 55, 60, 64, 67, 72, 76].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="music"]') ?? [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /Music/.test(i.textContent) && !/Combined/.test(i.textContent)); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  check('the Sampler editor is shown for the instrument clip', await app.ev(`return !!document.querySelector('[data-testid="sampler-editor"]')`))
  await app.ev(`document.querySelector('[data-testid="sampler-add"]')?.click(); return true`)
  await wait(2500)
  check('a sampler zone exists', (await sampler())?.zones?.length === 1)
  await app.ev(`const d = document.querySelector('[data-testid="sampler-slices-0"]'); if (d) d.open = true; return !!d`)
  await wait(400)

  check('onset control is disabled with the reason (no analysis yet)', await app.ev(`const b = document.querySelector('[data-testid="slice-onsets-0"]'); return !!b && b.disabled`), await app.ev(`return [...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid).filter((t) => /sampler|slice/.test(t))`))
  check('the reason is shown', /No analysis yet for this sample\./.test(await app.ev(`return document.querySelector('[data-testid="slice-onsets-reason-0"]')?.textContent ?? ''`)))

  await setNum('slice-count-0', 4); await wait(200)
  await app.ev(`document.querySelector('[data-testid="slice-equal-0"]')?.click(); return true`)
  await wait(800)
  const equal = await slices()
  check('Slice equally makes 4 slices (3 markers)', Array.isArray(equal) && equal.length === 3, equal)
  check('the markers are at 1/4, 2/4, 3/4 of the sample', Array.isArray(equal) && equal.length === 3 && Math.abs(equal[0] / equal[2] - 1 / 3) < 0.001, equal)
  await app.ev(`document.querySelector('[data-testid="slice-editor-0"]')?.scrollIntoView({ block: 'center' }); return true`)
  await wait(600)
  check('the waveform is drawn (peaks ready)', await app.ev(`return document.querySelector('[data-testid="slice-wave-0"]')?.dataset.state === 'ready'`), await app.ev(`return document.querySelector('[data-testid="slice-wave-0"]')?.dataset.state ?? null`))
  await app.shot(path.join(shotsDir, 'sample-slices-editor.png'))

  // drag marker 2 (index 1) from 50% to 62% of the waveform width: one undoable edit
  const drag = await app.ev(`const w = document.querySelector('[data-testid="slice-wave-0"]').getBoundingClientRect(); const m = document.querySelector('[data-testid="slice-marker-0-1"]'); const r = m.getBoundingClientRect(); const x0 = r.left + r.width / 2; const x1 = w.left + w.width * 0.62;
    const ev = (t, x) => new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: r.top + 5, pointerId: 1, button: 0 });
    m.dispatchEvent(ev('pointerdown', x0)); m.dispatchEvent(ev('pointermove', x1)); m.dispatchEvent(ev('pointerup', x1)); return true`)
  await wait(800)
  const dragged = await slices()
  check('dragging a marker moves it (one edit)', drag && Array.isArray(dragged) && dragged[1] > equal[1] + 1000 && dragged[0] === equal[0] && dragged[2] === equal[2], { equal, dragged })

  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); return true`)
  await wait(800)
  check('Ctrl+Z restores the equal markers exactly', JSON.stringify(await slices()) === JSON.stringify(equal), { equal, afterUndo: await slices() })

  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true })); return true`)
  await wait(800)
  const redone = await slices()
  check('Ctrl+Y redoes the drag', Array.isArray(redone) && redone[1] > equal[1] + 1000, redone)

  // save, reopen, same markers
  const before = JSON.stringify(await slices())
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  await wait(1500)
  await app.open(file, { music: true })
  await wait(1500)
  check('save and reopen keep the slice markers identical', JSON.stringify(await slices()) === before, { before, after: JSON.stringify(await slices()) })
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sample-slices-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
