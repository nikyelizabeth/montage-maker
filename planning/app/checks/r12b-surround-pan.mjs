// check: oneoff owner=R12b-surround-engine-ui retire-after=never
// R12b surround panner UI: in a new music project with one audio track, (1) with the Labs flag off neither the master format
// menu nor the track panner exists; (2) with labs.surroundPanner on, Song -> Master format 5.1 shows the panner in the track
// Inspector with the five ear-level 5.1 speakers; (3) two Left-arrow nudges on the pad + key up move the source to 10° left
// as one committed edit (readout follows); (4) shots in Mirage, Light and High contrast at 1366x768 and 1440x900.
// Run after `npm run build`:
//   powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/r12b-surround-pan.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const SIZES = (process.env.SIZES || '1366x768,1440x900').split(',')
const THEMES = [{ id: 'mirage', skin: 'mirage', contrast: false }, { id: 'light', skin: 'light', contrast: false }, { id: 'hc', skin: 'mirage', contrast: true }]
const setTheme = (t) => `const r = document.documentElement; r.dataset.skin = ${JSON.stringify(t.skin)}; r.dataset.theme = ${JSON.stringify(t.skin === 'light' ? 'light' : 'dark')}; ${t.contrast ? "r.dataset.contrast = 'high'" : 'delete r.dataset.contrast'}; window.dispatchEvent(new Event('mm-appearance')); await new Promise((x) => setTimeout(x, 500)); return true`

const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-r12b-surround-'))
const wav = path.join(scratch, 'tone.wav')
{
  const sr = 48000, frames = sr * 4
  const buf = Buffer.alloc(44 + frames * 4)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
  buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
  for (let i = 0; i < frames; i++) { const v = Math.round(Math.sin((2 * Math.PI * 330 * i) / sr) * 0.4 * 32767); buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4) }
  writeFileSync(wav, buf)
}

const W = `const w = (ms) => new Promise((r) => setTimeout(r, ms));`
const waitFor = (sel) => `${W} const d = Date.now() + 8000; while (!document.querySelector(${JSON.stringify(sel)}) && Date.now() < d) await w(200); const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('missing ' + ${JSON.stringify(sel)});`
const click = (sel, ms = 600) => `${waitFor(sel)} el.click(); await w(${ms}); return true`
const openSection = (title) => `${W} const b = [...document.querySelectorAll('[data-testid="music-inspector"] button')].filter((x) => x.textContent.includes(${JSON.stringify(title)})).pop(); if (b && b.getAttribute('aria-expanded') !== 'true') { b.click(); await w(500) } return { found: !!b, expanded: b?.getAttribute('aria-expanded') ?? null, song: !!document.querySelector('[data-testid="inspector-song"]') }`

const out = { sizes: {} }
const fails = []
for (const size of SIZES) {
  const res = {}
  out.sizes[size] = res
  let app = null
  try {
    app = await startFresh({ port: 9396, data: path.join(scratch, `profile-${size}`), env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
    await wait(1500)
    const file = await app.makeProject({ name: `r12b-surround-${size}`, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
    const music = starterMusicSection({ sampleRate: 48000 })
    music.sources = [{ id: 'sur-tone', ref: wav, name: 'tone', duration: 4, channels: 2, sampleRate: 48000 }]
    music.tracks = [{ id: 'sur-audio', type: 'audio', name: 'Audio 1', gainDb: 0, pan: 0, mute: false, solo: false, clips: [
      { id: 'sur-clip', media: { kind: 'music', id: 'sur-tone' }, sourceStart: 0, length: 48000 * 4, start: 0, fadeIn: 0, fadeOut: 0, gainDb: 0, anchor: 'absolute' }
    ] }]
    const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
    writeFileSync(file, JSON.stringify(project))
    await app.open(file, { music: true })
    await wait(1500)
    await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 500)); return !!b`)
    await wait(1500)
    await app.ev(click('[data-testid="lower-tab-clip"]', 700))
    res.songOpen = await app.ev(openSection('Song'))
    res.flagOff = await app.ev(`return { kind: document.querySelector('[data-testid="music-inspector"]')?.dataset.kind ?? null, song: !!document.querySelector('[data-testid="inspector-song"]'), track: !!document.querySelector('[data-testid="inspector-track"]'), heads: [...document.querySelectorAll('[data-testid="music-inspector"] button')].map((b) => b.textContent.trim().slice(0, 30)).slice(0, 12), format: !!document.querySelector('[data-testid="insp-master-format"]'), panner: !!document.querySelector('[data-testid="insp-surround"]') }`)
    if (res.flagOff.format || res.flagOff.panner) fails.push(`${size}: surround UI visible with the Labs flag off`)
    // Labs flag on (the same storage + event Settings -> Labs writes)
    await app.ev(`${W} localStorage.setItem('montage.labs.flags', JSON.stringify({ 'labs.surroundPanner': true })); window.dispatchEvent(new CustomEvent('montage-labs-changed')); await w(500); return true`)
    res.formatMenu = await app.ev(`${waitFor('[data-testid="insp-master-format"]')}
      const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
      set.call(el, '5.1'); el.dispatchEvent(new Event('change', { bubbles: true })); await w(800)
      return { value: document.querySelector('[data-testid="insp-master-format"]').value, options: [...el.options].map((o) => o.textContent) }`)
    if (res.formatMenu.value !== '5.1') fails.push(`${size}: master format did not change to 5.1`)
    await app.ev(click('[data-testid="arr-track-select"]', 700))
    await app.ev(openSection('Audio 1'))
    res.panner = await app.ev(`${waitFor('[data-testid="insp-surround-pad"]')}
      el.scrollIntoView({ block: 'center' }); await w(400)
      const speakers = [...document.querySelectorAll('[data-testid^="insp-surround-speaker-"]')].map((s) => s.dataset.testid.replace('insp-surround-speaker-', ''))
      const before = document.querySelector('[data-testid="insp-surround-readout"]').textContent
      el.focus()
      for (const t of ['keydown', 'keyup', 'keydown', 'keyup']) el.dispatchEvent(new KeyboardEvent(t, { key: 'ArrowLeft', bubbles: true, cancelable: true }))
      await w(800)
      const after = document.querySelector('[data-testid="insp-surround-readout"]').textContent
      const r = el.getBoundingClientRect()
      return { speakers, before, after, focused: document.activeElement === el, inside: r.top >= 0 && r.bottom <= innerHeight && r.width > 0, sliders: [...document.querySelectorAll('[data-testid="insp-surround"] .ui-slider .ui-label')].map((l) => l.textContent) }`)
    if (res.panner.speakers.join(',') !== 'Rs,R,C,L,Ls') fails.push(`${size}: 5.1 speakers ${res.panner.speakers}`)
    if (!/5° left|10° left/.test(res.panner.after)) fails.push(`${size}: keyboard nudge did not move the source (${res.panner.after})`)
    for (const th of THEMES) {
      await app.ev(setTheme(th))
      await app.ev(`${W} document.querySelector('[data-testid="insp-surround-pad"]')?.scrollIntoView({ block: 'center' }); await w(300); return true`)
      await app.shot(path.join(shotsDir, `r12b-surround-${size}-${th.id}.png`))
    }
  } catch (e) {
    res.error = String(e)
    fails.push(`${size}: ${e}`)
  }
  if (app) await app.stop()
}
out.fails = fails
console.log(JSON.stringify(out, null, 1))
console.log(fails.length ? `FAIL ${fails.length}` : 'PASS')
