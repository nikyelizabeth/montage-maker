// check: oneoff owner=r12b-resampling-b retire-after=never
// R12b-resampling-b in-app check: record the master onto an audio track in a session with NO device inputs (manual null clock,
// audio:debugNull(0)). New music project + one audio clip (the master has a signal). "Print the mix" adds recording strips whose
// source is the master; the strip whose track holds the clip is left unarmed (a print silences its own track), the next strip is
// armed and recorded for 2 s; the take must become one 2 s clip on that track. Also: each strip's own track is a disabled row
// with its reason as tooltip, and Ctrl K "Record source…" focuses a source picker. Shots mirage/light/hc 1366x768.
// Run via planning/hw.ps1 check planning/app/checks/r12b-record-sources.mjs after `npm run build`.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdtempSync, readFileSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-rs-'))
const wav = path.join(scratch, 'tone.wav')
const file = path.join(scratch, 'rs.montage.json')
{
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
const THEMES = [{ id: 'mirage', skin: 'mirage' }, { id: 'light', skin: 'light' }, { id: 'hc', skin: 'mirage', contrast: true }]
const look = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const out = {}
const app = await startFresh({ port: 9431, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_SAVEAS_PATH: file, MM_TEST_WINDOW_SIZE: '1366x768' } })
const click = (sel, ms = 600, nth = 0) => app.ev(`
  const deadline = Date.now() + 8000
  while (document.querySelectorAll(${JSON.stringify(sel)}).length <= ${nth} && Date.now() < deadline) await new Promise((r) => setTimeout(r, 200))
  const el = document.querySelectorAll(${JSON.stringify(sel)})[${nth}]
  if (!el) throw new Error('missing ' + ${JSON.stringify(sel)})
  if (el.disabled) throw new Error('disabled ' + ${JSON.stringify(sel)})
  el.click(); await new Promise((r) => setTimeout(r, ${ms})); return true`)
const clips = () => app.ev(`return [...document.querySelectorAll('[data-testid="music-clip"]')].map((c) => Number(c.dataset.length))`)
try {
  await wait(1500)
  await click('[data-hub="new-music"]', 800)
  await click('[data-testid="nm-create"]', 2500)
  await app.ev(`
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('Add audio'))
    if (!b) throw new Error('no Add audio button')
    b.click(); await new Promise((r) => setTimeout(r, 3500)); return true`)
  await app.ev(`
    const el = document.querySelector('[data-testid="arrangement"]'); el.focus()
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 1500)); return true`)
  out.savedFile = existsSync(file)
  const doc = JSON.parse(readFileSync(file, 'utf8'))
  const audio = doc.music.tracks.filter((t) => t.type === undefined || t.type === 'audio')
  const k = audio.findIndex((t) => (t.clips ?? []).length > 0)
  const j = k === 0 ? 1 : 0 // the strip that prints: its track must not be the one with the clip
  out.clipTrack = k
  out.printStrip = j
  out.printTrackName = audio[j]?.name ?? null
  out.clipsBefore = await clips()

  // A session with no inputs at all: the manual null clock with 0 input channels.
  await app.ev(`return await window.api.audio.close()`)
  out.nullClock = (await app.ev(`return await window.api.audio.debugNull(0)`))?.ok === true
  await wait(800)
  // The recorder sits in the Mixer's Tools; it reads the status at mount, so open the Mix view after the clock is up.
  const view = (label) => app.ev(`const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === ${JSON.stringify(label)}); b?.click(); await new Promise((r) => setTimeout(r, 900)); return !!b`)
  out.mixView = await view('Mix')
  out.tools = await app.ev(`const d = document.querySelector('[data-testid="mixer-tools"]'); if (d) d.open = true; await new Promise((r) => setTimeout(r, 1200)); return !!document.querySelector('[data-testid="rec-inputs"]')`)
  for (let s = 0; s <= j; s++) await click('[data-testid="rec-print-strip"]', 1200)
  out.strips = await app.ev(`return [...document.querySelectorAll('[data-testid="rec-strip"]')].map((s) => ({ source: s.dataset.source, picker: s.querySelector('select[data-testid="rec-source"]')?.value ?? null, label: s.querySelector('.mx-name')?.textContent ?? '' }))`)
  // The strip's own track is listed but disabled, with the reason as its tooltip; the master row is selected.
  out.ownRow = await app.ev(`
    const sel = document.querySelectorAll('select[data-testid="rec-source"]')[${j}]
    const own = [...sel.options].find((o) => o.textContent === ${JSON.stringify(audio[j]?.name ?? '')})
    return own ? { disabled: own.disabled, title: own.title } : null`)
  out.options = await app.ev(`const sel = document.querySelectorAll('select[data-testid="rec-source"]')[${j}]; return [...sel.options].map((o) => o.textContent + (o.disabled ? ' (disabled)' : ''))`)

  // Ctrl K "Record source…" puts focus on a source picker.
  await app.ev(`document.activeElement?.blur(); (document.querySelector('[data-testid="studio-search"]') || document.querySelector('[data-testid="topbar-search"]')).click(); return true`)
  await wait(400)
  out.search = await app.ev(`
    const i = document.querySelector('.cmd-search input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Record source')
    i.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 400))
    const opt = [...document.querySelectorAll('[data-testid="command-search-list"] [role="option"]')].find((o) => o.textContent.includes('Record source'))
    if (!opt) return { found: false }
    const disabled = opt.getAttribute('aria-disabled') === 'true'
    opt.click()
    await new Promise((r) => setTimeout(r, 600))
    return { found: true, disabled, focused: document.activeElement?.dataset?.testid ?? document.activeElement?.tagName ?? null }`)
  await app.ev(`document.activeElement?.blur(); return true`)

  // Arm only the print strip, then shots of the recorder with the pickers.
  await click('[data-testid="rec-arm"]', 700, j)
  await app.ev(`document.querySelector('[data-testid="rec-inputs"]')?.scrollIntoView({ block: 'center' }); await new Promise((r) => setTimeout(r, 400)); return true`)
  for (const t of THEMES) {
    await app.ev(look(t))
    await app.shot(path.join(shotsDir, `r12b-record-sources-${t.id}-1366x768.png`))
  }
  await app.ev(look(THEMES[0]))

  // Record 2 s of the master onto the print strip's track.
  await click('[data-testid="rec-start"]', 700)
  for (let i = 0; i < 2; i++) { await app.ev(`return await window.api.audio.debugAdvance(48000)`); await wait(200) }
  out.peakWhileRecording = await app.ev(`return [...document.querySelectorAll('[data-testid="rec-meter"]')].map((m) => Number(m.dataset.peak))`)
  out.recordedFrames = await app.ev(`const r = await window.api.audio.rec.status(); return r.ok ? r.status.tracks.map((t) => t.recordedFrames) : r`)
  await wait(800)
  await click('[data-testid="rec-stop"]', 3500)
  out.note = await app.ev(`return document.querySelector('[data-testid="rec-note"]')?.textContent ?? null`)
  await view('Arrange')
  await wait(800)
  out.clipsAfter = await clips()
  const added = out.clipsAfter.length - out.clipsBefore.length
  out.pass =
    out.savedFile === true && k >= 0 && out.nullClock === true &&
    out.strips.length === j + 1 && out.strips[j].source === 'master' && out.strips[j].picker === 'master' &&
    out.ownRow?.disabled === true && /own output/.test(out.ownRow?.title ?? '') &&
    out.search?.found === true && out.search.disabled === false && out.search.focused === 'rec-source' &&
    out.peakWhileRecording[j] > 0.1 && out.recordedFrames[j] === 96000 && // the print carries the mix (the clip's track is not the target)
    added === 1 && out.clipsAfter.includes(96000) && /Added 1 recorded clip/.test(out.note ?? '')
} catch (e) {
  out.error = String(e)
  out.url = await app.ev(`return location.hash + ' ' + document.title`).catch((x) => String(x))
}
await app.stop()
console.log(JSON.stringify(out, null, 1))
process.exit(out.pass ? 0 : 1)
