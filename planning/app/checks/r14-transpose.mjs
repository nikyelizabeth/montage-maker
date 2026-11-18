// check: oneoff owner=R14-transpose-b retire-after=never
// R14-transpose-b: audio clip Transpose via planAudioTranspose + stretch job; MIDI clip via transposeMidiCommand;
// Ctrl K lists "Transpose…"; shots for help. Run: planning/hw.ps1 check planning/app/checks/r14-transpose.mjs after npm run build.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const sr = 48000
const dir = path.join(os.tmpdir(), 'mm-r14-transpose')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone2s.wav')
{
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

const app = await startFresh({ port: 9401, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1366x768', MM_TEST_WINDOW_MODE: 'desktop' } })
const click = (sel, ms = 600) => app.ev(`
  const deadline = Date.now() + 8000
  while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
/** Scope to a visible lower-panel tab (piano roll stays mounted while hidden, so bare querySelector hits MIDI first). */
const inPanel = (panel, sel) => `${panel}:not([hidden]) ${sel}`
const setNumber = (sel, v) => app.ev(`
  const el = document.querySelector(${JSON.stringify(sel)})
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ${JSON.stringify(String(v))})
  el.dispatchEvent(new Event('input', { bubbles: true }))
  await new Promise((r) => setTimeout(r, 300)); return el.value`)
const selectClip = () => app.ev(`
  const el = document.querySelector('[data-testid="music-clip"]')
  const r = el.getBoundingClientRect()
  const init = { bubbles: true, cancelable: true, button: 0, clientX: r.left + 20, clientY: r.top + 10 }
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, { ...init, isPrimary: true, pointerId: 1 }) : new MouseEvent(t, init))
  await new Promise((r) => setTimeout(r, 600)); return true`)
const clipRoot = '#lower-body-clip'
const pianoRoot = '#lower-body-piano'

try {
  const file = await app.makeProject({ name: 'r14-transpose', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const music = starterMusicSection({ sampleRate: sr })
  music.sources = [{ id: 't-src', ref: wav, name: 'tone2s', duration: 2, channels: 2, sampleRate: sr }]
  const length = sr * 2
  music.tracks = [
    { id: 't-audio', type: 'audio', name: 'Audio 1', gainDb: 0, pan: 0, mute: false, solo: false, clips: [
      { id: 't-clip', media: { kind: 'music', id: 't-src' }, sourceStart: 0, length, start: 0, fadeIn: 0, fadeOut: 0, gainDb: 0, anchor: 'absolute' }
    ] },
    { id: 't-midi', type: 'midi', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false }
  ]
  music.midi = { formatVersion: 1, clips: [{
    id: 't-mclip', trackId: 't-midi', startTick: 0, lengthTicks: 1920, events: [],
    notes: [60, 64, 67].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 100 })),
    musicalKey: { root: 0, scale: 'major' }
  }] }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(1500)
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 500)); return !!b`)
  await wait(1000)

  // Audio engine at project rate (stretch refuses a rate mismatch).
  let nullDevice = null
  for (let i = 0; i < 6 && !nullDevice?.ok; i++) {
    await app.ev(`return await window.api.audio.close()`, 20000).catch(() => null)
    nullDevice = await app.ev(`return await window.api.audio.debugNull(2)`, 30000).catch((e) => ({ ok: false, error: String(e) }))
    if (!nullDevice?.ok) await wait(2000)
  }
  check('null device at 48 kHz', !!nullDevice?.ok, nullDevice)
  await wait(800)

  // --- Audio transpose ---
  await selectClip()
  await click('[data-testid="lower-tab-clip"]', 700)
  await app.ev(`
    const host = document.querySelector(${JSON.stringify(clipRoot)})
    const s = [...(host?.querySelectorAll('[data-testid="music-inspector"] button') ?? [])].find((b) => b.textContent.trim() === 'Clip')
    if (s) { s.click(); await new Promise((r) => setTimeout(r, 500)) }
    const g = [...(host?.querySelectorAll('details.inspector-group') ?? [])].find((d) => d.querySelector('summary')?.textContent.trim() === 'Transpose')
    if (g) g.open = true
    return !!host?.querySelector('[data-testid="clip-transpose"]')`)
  check('audio Clip shows Transpose', await app.ev(`return !!document.querySelector(${JSON.stringify(inPanel(clipRoot, '[data-testid="insp-transpose-semitones"]'))})`))
  await setNumber(inPanel(clipRoot, '[data-testid="insp-transpose-semitones"]'), 2)
  await click(inPanel(clipRoot, '[data-testid="insp-transpose-apply"]'), 800)
  for (let n = 0; n < 40; n++) {
    const sum = await app.ev(`return document.querySelector(${JSON.stringify(inPanel(clipRoot, '[data-testid="insp-transpose-summary"]'))})?.textContent ?? ''`)
    const problem = await app.ev(`return document.querySelector(${JSON.stringify(inPanel(clipRoot, '[data-testid="insp-transpose-problem"]'))})?.textContent ?? ''`)
    if (sum || problem) { check('audio transpose applied', /samples|Stretched|s →|→/.test(sum) && !problem, { sum, problem }); break }
    await wait(500)
    if (n === 39) check('audio transpose applied', false, { sum, problem })
  }
  const pitch = await app.ev(`return document.querySelector(${JSON.stringify(inPanel(clipRoot, '[data-testid="insp-clip-stretch-pitch"]'))})?.value ?? null`)
  check('Stretch & pitch shows +2 after audio transpose', pitch === '2' || pitch === '2.0', pitch)
  await app.ev(`
    const el = document.querySelector(${JSON.stringify(inPanel(clipRoot, '[data-testid="clip-transpose"]'))})
    el?.scrollIntoView({ block: 'center' })
    const g = el?.closest('details'); if (g) g.open = true
    await new Promise((r) => setTimeout(r, 400)); return !!el`)
  await app.shot(path.join(shotsDir, 'r14-transpose-audio-mirage-1366x768.png'))

  // Ctrl K lists Transpose…
  await app.ev(`document.activeElement?.blur(); (document.querySelector('[data-testid="studio-search"]') || document.querySelector('[data-testid="topbar-search"]')).click(); return true`)
  await wait(400)
  const search = await app.ev(`
    const i = document.querySelector('.cmd-search input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Transpose')
    i.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const opt = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].find((o) => o.textContent.includes('Transpose'))
    return { found: !!opt, disabled: opt?.getAttribute('aria-disabled') === 'true', label: opt?.textContent ?? null }`)
  check('Ctrl K lists Transpose…', search?.found === true, search)
  await app.ev(`
    const dlg = document.querySelector('[role="dialog"][aria-label="Command Search"]')
    dlg?.parentElement?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 300)); return true`)

  // --- MIDI transpose (piano roll mount) ---
  await click('[data-testid="lower-tab-piano"]', 700)
  await wait(500)
  const midiUi = await app.ev(`return { piano: !!document.querySelector(${JSON.stringify(inPanel(pianoRoot, '[data-testid="piano-roll"]'))}), transpose: !!document.querySelector(${JSON.stringify(inPanel(pianoRoot, '[data-testid="clip-transpose"]'))}), fold: !!document.querySelector(${JSON.stringify(inPanel(pianoRoot, '[data-testid="insp-transpose-fold"]'))}) }`)
  check('piano roll shows Transpose with fold checkbox', midiUi.piano && midiUi.transpose && midiUi.fold, midiUi)
  // Scroll the C4 area into view so all three seeded notes are in the visible grid.
  await app.ev(`
    const sc = document.querySelector(${JSON.stringify(inPanel(pianoRoot, '[data-testid="piano-scroll"]'))})
    if (sc) sc.scrollTop = (127 - 72) * 20
    return sc?.scrollTop ?? null`)
  await wait(300)
  const beforePitches = await app.ev(`return [...document.querySelectorAll(${JSON.stringify(inPanel(pianoRoot, '[data-testid="piano-note"]'))})].map((n) => Number((n.getAttribute('aria-label') || '').match(/Pitch (\\d+)/)?.[1])).filter((p) => Number.isFinite(p)).sort((a, b) => a - b)`)
  check('MIDI notes seeded at 60/64/67', JSON.stringify(beforePitches) === JSON.stringify([60, 64, 67]), beforePitches)
  await app.ev(`
    const root = document.querySelector(${JSON.stringify(inPanel(pianoRoot, '[data-testid="clip-transpose"]'))})
    const input = root?.querySelector('[data-testid="insp-transpose-semitones"]')
    if (!input) throw new Error('no MIDI transpose field')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '2')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 300))
    root.querySelector('[data-testid="insp-transpose-apply"]')?.click()
    await new Promise((r) => setTimeout(r, 600))
    return true`)
  const midiResult = await app.ev(`
    const root = document.querySelector(${JSON.stringify(inPanel(pianoRoot, '[data-testid="clip-transpose"]'))})
    const sum = root?.querySelector('[data-testid="insp-transpose-summary"]')?.textContent ?? ''
    const problem = root?.querySelector('[data-testid="insp-transpose-problem"]')?.textContent ?? ''
    const pitches = [...document.querySelectorAll(${JSON.stringify(inPanel(pianoRoot, '[data-testid="piano-note"]'))})].map((n) => Number((n.getAttribute('aria-label') || '').match(/Pitch (\\d+)/)?.[1])).filter((p) => Number.isFinite(p)).sort((a, b) => a - b)
    return { sum, problem, pitches }`)
  check('MIDI transpose applied', /Transposed up 2/.test(midiResult.sum) && !midiResult.problem, midiResult)
  check('MIDI pitches moved +2', JSON.stringify(midiResult.pitches) === JSON.stringify([62, 66, 69]), midiResult.pitches)
  await app.ev(`
    const el = document.querySelector(${JSON.stringify(inPanel(pianoRoot, '[data-testid="clip-transpose"]'))})
    el?.scrollIntoView({ block: 'nearest' })
    await new Promise((r) => setTimeout(r, 400)); return !!el`)
  await app.shot(path.join(shotsDir, 'r14-transpose-midi-mirage-1366x768.png'))

  // Light theme shot of MIDI transpose for help contrast check
  await app.ev(`document.documentElement.dataset.theme = 'light'; await new Promise((r) => setTimeout(r, 500)); return true`)
  await app.shot(path.join(shotsDir, 'r14-transpose-midi-light-1366x768.png'))
} catch (e) {
  check('check completed', false, String(e))
  await app.shot(path.join(shotsDir, 'r14-transpose-failure.png')).catch(() => {})
}

const failed = results.filter((r) => !r.pass)
writeFileSync(path.join(shotsDir, 'r14-transpose.json'), JSON.stringify({ results, failed: failed.length }, null, 2))
console.log(failed.length ? `FAILED ${failed.length}` : 'ALL PASS', JSON.stringify(results))
await app.stop()
process.exit(failed.length ? 1 : 0)
