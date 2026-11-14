// check: oneoff owner=carry5-arrangement-popout retire-after=never
// DAW-CARRY-5b CP2: the Arrangement in its own window. Opens it from the Window menu, checks the waveform peaks path (allowed
// for the arrangement window only), splits a clip there (one music intent), editor Undo reverts it, a non-music intent from the
// window is refused, record arm and the file drop target are absent, Dock back restores the docked arrangement.
// Isolated data (startFresh).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-carry5b-arr')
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
    const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.5 * 32767 * (1 - i / frames))
    buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
  }
  writeFileSync(wav, buf)
}

const app = await startFresh({ port: 9393, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: '1366x768' } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const isArr = (t) => /[?&]view=arrangement/.test(t.url)
const isMixer = (t) => /[?&]view=musicMixer/.test(t.url)
const project = async () => (await app.ev(`return (await window.api.getSession()).project`))
const clips = (p) => p.music.tracks.reduce((n, t) => n + (t.clips ?? []).length, 0)
const openFromMenu = (label, top = 'Window') => app.ev(`const w = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(top)}); w.click(); await new Promise((r) => setTimeout(r, 250)); const item = [...document.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].find((i) => i.textContent.includes(${JSON.stringify(label)})); if (!item) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return 'missing' } item.click(); return 'clicked'`)
const rawIntent = (pred, patches) => app.evOn(pred, `
  const api = window.api.replica
  const rev = await new Promise((resolve) => { const off = api.onMessage((m) => { if (m.kind === 'snapshot') { off(); resolve(m.rev) } }); api.request() })
  return await new Promise((resolve) => { const off = api.onResult((r) => { off(); resolve(r) }); api.sendIntent({ kind: 'edit', id: 900002, baseRev: rev, label: 'Harness', patches: ${JSON.stringify(patches)} }) })`)
// Calls the peaks invoke from a window; returns { ok } or the refusal text.
const peaksFrom = (pred, src, sr) => app.evOn(pred, `try { const r = await window.api.audio.playback.peaks(${JSON.stringify(src.ref)}, ${JSON.stringify(src.id)}, ${src.channels ?? 2}, ${sr}); return { ok: r?.ok === true, frames: r?.totalFrames ?? null, error: r?.error ?? null } } catch (e) { return { ok: false, thrown: String(e.message ?? e) } }`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); return true`)
  await wait(700)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); return true`)
  await wait(2500)
  // "Add audio…" (music.addAudio) is a Command Search entry; the file dialog is answered by MM_TEST_PICK_AUDIO.
  const add = await app.ev(`
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 600))
    const input = document.querySelector('[role="dialog"] input') ?? document.querySelector('input[role="combobox"]')
    if (!input) return 'no search'
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, 'Add audio')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const opt = [...document.querySelectorAll('[role="option"], [role="dialog"] button, [role="dialog"] li')].find((o) => /Add audio/i.test(o.textContent))
    if (!opt) return 'no option: ' + (document.querySelector('[role="dialog"]')?.innerText ?? document.activeElement?.outerHTML ?? '').slice(0, 400)
    opt.click(); return 'clicked'`)
  if (add !== 'clicked') throw new Error('Add audio via Command Search: ' + add)
  await wait(3500)
  const p0 = await project()
  check('an audio clip exists (docked arrangement)', clips(p0) === 1, clips(p0))
  const menu = await openFromMenu('Arrangement in its own window')
  check('Window menu offers "Arrangement in its own window"', menu === 'clicked', menu)
  await wait(2800)
  check('an arrangement pop-out window opened', (await app.targets()).some(isArr))
  check('docked arrangement shows "in a separate window" with Dock back', await app.ev(`const d = document.querySelector('[data-testid="music-panel-arrangement"] .panel-detached'); return !!d && /arrangement/i.test(d.textContent) && !document.querySelector('[data-testid="arrangement"]')`))
  const pop = await app.evOn(isArr, `for (let i = 0; i < 30 && !document.querySelector('[data-testid="music-clip"]'); i++) await new Promise((r) => setTimeout(r, 150)); await new Promise((r) => setTimeout(r, 800)); const lanes = document.querySelector('[data-testid="music-lanes"]'); return { arr: !!document.querySelector('[data-testid="arrangement"]'), clips: document.querySelectorAll('[data-testid="music-clip"]').length, arm: document.querySelectorAll('[data-testid="arr-arm"]').length, wave: document.querySelectorAll('[data-testid="music-clip"] canvas, [data-testid="music-clip"] svg path, [data-testid="clip-wave"]').length, title: document.title, head: document.querySelector('.view-head')?.textContent ?? '', lanesH: Math.round(lanes?.getBoundingClientRect().height ?? 0), inner: innerHeight, bottomBand: Math.round(innerHeight - lanes.getBoundingClientRect().bottom), undo: !!document.querySelector('[data-testid="view-undo"]') }`)
  check('pop-out shows the real arrangement with the clip', pop.arr && pop.clips === 1, pop)
  check('record arm (editor-only audio IPC) is absent in the pop-out', pop.arm === 0, pop)
  check('pop-out title and header carry no path', !/[\\/]|\.montage/i.test(pop.title + pop.head), pop)
  check('pop-out has Undo/Redo and the lanes take the window height', pop.undo && pop.bottomBand <= 2 && pop.lanesH >= pop.inner - 260, pop)
  // Peaks: allowed for the arrangement window (main's registry), refused for another music pop-out.
  const src = p0.music.sources?.[0]
  check('the project has the clip source', !!src?.ref, src)
  const okPeaks = await peaksFrom(isArr, src, p0.music.sampleRate)
  check('audio:playback:peaks works from the arrangement pop-out', okPeaks.ok === true, okPeaks)
  // File drop: dragover is not accepted (no preventDefault) in the pop-out.
  const drop = await app.evOn(isArr, `const el = document.querySelector('[data-testid="music-lanes"]'); const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.wav', { type: 'audio/wav' })); const ev = new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }); el.dispatchEvent(ev); return { accepted: ev.defaultPrevented, cls: el.className }`)
  check('the pop-out is no file drop target', drop.accepted === false && !/dropping/.test(drop.cls), drop)
  // Split there: playhead one beat in (ruler ArrowRight -> audio:transport locate), select the clip, press S.
  await app.evOn(isArr, `const r = document.querySelector('[data-testid="arr-ruler"]'); r.focus(); for (let i = 0; i < 2; i++) { r.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); await new Promise((x) => setTimeout(x, 400)) } return true`)
  const ph = await app.evOn(isArr, `return Number(document.querySelector('[data-testid="arr-playhead"]')?.dataset.sample ?? -1)`)
  check('the pop-out playhead moved inside the clip', ph > 0, ph)
  await app.evOn(isArr, `const el = document.querySelector('[data-testid="music-clip"]'); const r = el.getBoundingClientRect(); const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 6, clientY: r.top + 10 }; for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init)); await new Promise((x) => setTimeout(x, 400)); const a = document.querySelector('[data-testid="arrangement"]'); a.focus(); a.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true, cancelable: true })); return true`)
  await wait(1500)
  // CP3: the clip selected in the pop-out is what the editor's Inspector shows (shared musicSelection).
  const kindSel = await app.ev(`return document.querySelector('[data-testid="music-inspector"]')?.dataset.kind ?? null`)
  check('the clip selected in the pop-out is the editor Inspector selection', kindSel === 'audioClip', kindSel)
  const p1 = await project()
  check('Split in the pop-out reaches the editor project (one music step)', clips(p1) === 2, { before: clips(p0), after: clips(p1) })
  const popClips = await app.evOn(isArr, `for (let i = 0; i < 20 && document.querySelectorAll('[data-testid="music-clip"]').length !== 2; i++) await new Promise((r) => setTimeout(r, 100)); return document.querySelectorAll('[data-testid="music-clip"]').length`)
  check('the pop-out shows the editor result (2 clips)', popClips === 2, popClips)
  await app.evOn(isArr, `document.activeElement?.blur(); await new Promise((r) => setTimeout(r, 200)); return true`)
  await app.shotOf(isArr, path.join(shotsDir, 'carry5-arrangement-popout.png'))
  await app.shot(path.join(shotsDir, 'carry5-editor-arrangement-detached-1366.png'))
  // A non-music intent from the arrangement window is refused.
  const res0 = p1.render.resolution
  const refused = await rawIntent(isArr, [{ op: 'replace', path: ['render', 'resolution'], value: '320x240' }])
  await wait(400)
  check('a non-music intent from the arrangement window is refused and changes nothing', refused?.ok === false && (await project()).render.resolution === res0, { refused, resolution: (await project()).render.resolution })
  // Peaks from another music pop-out (mixer) are refused by main's guard.
  const mm = await openFromMenu('Music mixer in its own window')
  await wait(2500)
  if (mm === 'clicked' && (await app.targets()).some(isMixer)) {
    const no = await peaksFrom(isMixer, src, p0.music.sampleRate)
    check('audio:playback:peaks is refused from the music mixer pop-out', no.ok === false && !!no.thrown, no)
    await app.evOn(isMixer, `window.close(); return true`).catch(() => {})
    await wait(1200)
  } else check('music mixer pop-out opened for the refusal check', false, mm)
  // Editor Undo reverts the split (one history).
  await app.ev(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true })); return true`)
  await wait(1800)
  const p2 = await project()
  check('editor Undo reverts the pop-out split', clips(p2) === 1, clips(p2))
  const popAfterUndo = await app.evOn(isArr, `for (let i = 0; i < 20 && document.querySelectorAll('[data-testid="music-clip"]').length !== 1; i++) await new Promise((r) => setTimeout(r, 100)); return document.querySelectorAll('[data-testid="music-clip"]').length`)
  check('the pop-out follows the Undo', popAfterUndo === 1, popAfterUndo)
  await app.ev(`[...document.querySelectorAll('[data-testid="music-panel-arrangement"] .panel-detached button')].find((b) => b.textContent.trim() === 'Dock back').click(); return true`)
  await wait(1500)
  check('Dock back closes the window and the docked arrangement returns', !(await app.targets()).some(isArr) && (await app.ev(`return !!document.querySelector('[data-testid="arrangement"]')`)))
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'carry5-arrangement-popout-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((r) => r.pass).length}/${results.length} passed`)
process.exit(results.every((r) => r.pass) ? 0 : 1)
