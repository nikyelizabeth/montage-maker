// check: oneoff owner=codex-sample-slices-audition retire-after=never
// DAW-D13b3 cp1. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-slices-audition.mjs
// Real app, Music Studio on, a sampler zone from a deterministic 1 s sine WAV cut into 4 equal slices. Audition of slice 2 (0.25 s to 0.5 s)
// plays the audio element from the slice start, stops by itself at the slice end, and leaves the session project (and the undo state) identical.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const wav = path.join(process.env.TEMP ?? '.', `mm-slice-aud-${Date.now()}.wav`)
{
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 220 * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(wav, buf)
}
const app = await startFresh({ port: 9392, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800', MM_TEST_PICK_AUDIO: wav } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const setNum = (testid, v) => app.ev(`const el = document.querySelector('[data-testid="${testid}"]'); if (!el) return false; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '${v}'); el.dispatchEvent(new Event('input', { bubbles: true })); return true`)
const project = async () => JSON.stringify((await (wait(300), app.ev(`return await window.api.getSession()`))).project)
const audio = () => app.ev(`const a = document.querySelector('[data-testid="slice-audio-0"]'); return a ? { paused: a.paused, t: a.currentTime, err: a.error ? a.error.code : null } : null`)
try {
  const file = await app.makeProject({ name: 'slice-audition', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const p = JSON.parse(readFileSync(file, 'utf8'))
  p.music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: [48, 52, 55, 60, 64, 67, 72, 76].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  writeFileSync(file, JSON.stringify(p))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="music"]') ?? [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /Music/.test(i.textContent) && !/Combined/.test(i.textContent)); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  await app.ev(`document.querySelector('[data-testid="sampler-add"]')?.click(); return true`)
  await wait(2500)
  await app.ev(`const d = document.querySelector('[data-testid="sampler-slices-0"]'); if (d) d.open = true; return !!d`)
  await wait(400)
  await setNum('slice-count-0', 4); await wait(200)
  await app.ev(`document.querySelector('[data-testid="slice-equal-0"]')?.click(); return true`)
  await wait(1000)
  const btns = await app.ev(`return [...document.querySelectorAll('[data-testid^="slice-audition-0-"]')].length`)
  if (btns !== 4) console.log('DIAG', await app.ev(`return [...document.querySelectorAll('[data-testid]')].map((e) => e.dataset.testid).filter((t) => /sampler|slice/.test(t))`))
  check('one Audition button per slice (4)', btns === 4, btns)
  await app.ev(`document.querySelector('[data-testid="slice-editor-0"]')?.scrollIntoView({ block: 'center' }); return true`)
  await wait(500)
  const before = await project()
  await app.ev(`document.querySelector('[data-testid="slice-audition-0-1"]')?.click(); return true`)
  await wait(120)
  const during = await audio()
  check('audition starts the audio element inside slice 2 (0.25 s to 0.5 s)', during && during.paused === false && during.t >= 0.25 && during.t < 0.5, during)
  await app.shot(path.join(shotsDir, 'sample-slices-audition.png'))
  await wait(700)
  const after = await audio()
  check('audition stops by itself at the slice end', after && after.paused === true && after.t >= 0.24 && after.t <= 0.6, after)
  check('the session project is identical before and after the audition', (await project()) === before)
  const label = await app.ev(`return document.querySelector('[data-testid="slice-audition-0-1"]')?.textContent ?? ''`)
  check('the button is back to Audition after the slice ends', label === 'Audition 2', label)
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sample-slices-audition-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
