// check: oneoff owner=ux-music-fidelity-shot retire-after=never
// UX-fidelity-music-c cp0: Music Studio at 1440x900 (mixer open, a track selected) + side-by-side with Main.png.
// Run: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-music-fidelity-shot.mjs
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'

const fid = path.join(process.cwd(), 'planning', 'reports', 'fidelity')
const appPng = path.join(fid, 'music-app.png')
const log = (ok, n, d) => console.log(ok ? 'PASS' : 'FAIL', n, JSON.stringify(d ?? '').slice(0, 400))
{
  // Generated stereo tone (isolated temp dir) used as the audio source of every clip.
  const scratch = mkdtempSync(path.join(os.tmpdir(), 'mm-music-fid-'))
  const wav = path.join(scratch, 'tone.wav')
  const file = path.join(scratch, 'fid.montage.json')
  {
    const sr = 48000, frames = sr * 8
    const buf = Buffer.alloc(44 + frames * 4)
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + frames * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16)
    buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34)
    buf.write('data', 36); buf.writeUInt32LE(frames * 4, 40)
    for (let i = 0; i < frames; i++) {
      const env = 0.25 + 0.7 * Math.abs(Math.sin((2 * Math.PI * i) / (sr * 1.5)))
      const v = Math.round(Math.sin((2 * Math.PI * 220 * i) / sr) * env * 32767)
      buf.writeInt16LE(v, 44 + i * 4); buf.writeInt16LE(v, 46 + i * 4)
    }
    writeFileSync(wav, buf)
  }
  await import('../../../test/ts-hooks.mjs')
  const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
  const app = await startFresh({ port: 9398, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1440x900' } })
  try {
    // Seed: a music project with the generated WAV as one source, two clips on each of four audio tracks, a MIDI track with notes and two markers.
    const doc = JSON.parse(readFileSync('planning/spikes/tm/f1.montage.json', 'utf8'))
    const m = starterMusicSection({}), sr = m.sampleRate
    const srcLen = sr * 8
    m.sources = [{ id: 'fid-src', ref: wav, name: 'tone.wav', duration: 8, channels: 2, sampleRate: sr }]
    const place = [[0, 1, 0.5], [1, 3, 0.4], [2, 0, 0.3], [3, 2, 0.6]]
    for (const [ti, startSec, lenFrac] of place) {
      m.tracks[ti].clips = [[startSec, lenFrac], [startSec + 4.5, 0.35]].map(([s, f], k) => ({ id: `fid-c${ti}${k}`, media: { kind: 'music', id: 'fid-src' }, sourceStart: 0, length: Math.round(srcLen * f), start: Math.round(s * sr), anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }))
    }
    doc.music = m
    const tick = 480
    m.tracks.push({ id: 'fid-midi', type: 'midi', name: 'Keys', gainDb: 0, pan: 0, mute: false, solo: false, clips: [] })
    m.midi = { formatVersion: 1, clips: [{ id: 'fid-mc1', trackId: 'fid-midi', startTick: 0, lengthTicks: tick * 8, events: [],
      notes: [60, 64, 67, 72, 67, 64, 62, 65].map((p, i) => ({ id: `fn${i}`, tick: i * tick, duration: tick, channel: 0, pitch: p, velocity: 90 })) }] }
    m.markers = [{ id: 'fm1', sample: 0, name: 'Intro' }, { id: 'fm2', sample: sr * 4, name: 'Verse' }]
    writeFileSync(file, JSON.stringify(doc, null, 2))
    await app.open(file, { music: true })
    await app.ev(`const b = document.querySelector('[data-studio="music"]'); if (b) { b.click(); return 'switch' } const t = [...document.querySelectorAll('button')].find((x) => /^Video\\s*▾?$/.test(x.textContent.trim())); if (t) { t.click(); await new Promise((r) => setTimeout(r, 300)); [...document.querySelectorAll('[role^="menuitem"]')].find((x) => /^Music Studio/.test(x.textContent.trim()))?.click(); return 'menu' } return 'none'`)
    await wait(2500)
    const info = await app.ev(`const m = [...document.querySelectorAll('button')].find((b) => /mixer/i.test(b.getAttribute('aria-label') || b.textContent || '')); if (m && !document.querySelector('[data-testid="mixer-strip"]')) m.click(); await new Promise((r) => setTimeout(r, 600)); document.querySelector('[data-testid="mixer-select"]')?.click(); await new Promise((r) => setTimeout(r, 400)); return { clips: document.querySelectorAll('.arr-clip').length, midi: document.querySelectorAll('[data-testid="arr-midi-clip"]').length, strips: document.querySelectorAll('[data-testid="mixer-strip"]').length, w: innerWidth, h: innerHeight }`)
    log(info.strips > 0 && info.clips >= 8 && info.midi === 1, 'mixer open', info)
    // The bottom editor stays at its default (expanded); select the Keys track so it shows the MIDI clip.
    await app.ev(`[...document.querySelectorAll('[data-testid="arr-track-select"]')].find((b) => /^Keys/.test(b.textContent.trim()))?.click(); await new Promise((r) => setTimeout(r, 700)); return 1`)
    await app.shot(appPng)
  } catch (e) { log(false, 'app shot', String(e?.stack ?? e)) }
  await app.stop()
}
{
  const b64 = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64')
  const app = await startFresh({ port: 9399, env: { MM_TEST_WINDOW_SIZE: '2900x1000' } })
  try {
    await wait(1200)
    const left = b64(appPng)
    const right = b64(path.join(process.cwd(), 'planning', 'designs', 'concept', 'Main.png'))
    await app.ev(`document.body.innerHTML = '<div style="position:fixed;inset:0;display:flex;gap:10px;background:#000"><img style="width:1440px;height:900px" src="${left}"><img style="width:1440px;height:900px" src="${right}"></div>'; await new Promise((r) => setTimeout(r, 800)); return 1`)
    await app.shot(path.join(fid, 'music.png'))
    log(true, 'side-by-side written')
  } catch (e) { log(false, 'compose', String(e?.stack ?? e)) }
  await app.stop()
}
process.exit(0)
