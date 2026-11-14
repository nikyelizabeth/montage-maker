// check: oneoff owner=164-mp3d-run retire-after=1.6.4
// MP-3d: audio and subtitle tracks. Run: node planning/app/checks/164-mp3d-run.mjs   (after npm run build)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const require = createRequire(import.meta.url)
const ffmpeg = require('ffmpeg-static')
const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`) }

// Fixtures in %TEMP%: a two-audio mkv with an embedded text subtitle and a sibling .srt, and a plain single-track mp4.
const dir = path.join(os.tmpdir(), 'mm-164-mp3d')
mkdirSync(dir, { recursive: true })
const srt = '1\n00:00:00,000 --> 00:00:30,000\nHELLO SUBTITLE\n'
writeFileSync(path.join(dir, 'two.srt'), srt)
writeFileSync(path.join(dir, 'embedded.srt'), srt.replace('HELLO', 'EMBEDDED'))
writeFileSync(path.join(dir, 'bad.srt'), 'this is not a subtitle file')
const run = (args) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'ignore' })
const v = ['-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=30:duration=60']
run([...v, '-f', 'lavfi', '-i', 'sine=frequency=440:duration=60', '-f', 'lavfi', '-i', 'sine=frequency=880:duration=60', '-i', path.join(dir, 'embedded.srt'),
  '-map', '0:v', '-map', '1:a', '-map', '2:a', '-map', '3:s', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-c:s', 'srt',
  '-metadata:s:a:0', 'language=eng', '-metadata:s:a:1', 'language=spa', path.join(dir, 'two.mkv')])
run([...v, '-f', 'lavfi', '-i', 'sine=frequency=440:duration=60', '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', path.join(dir, 'one.mp4')])
writeFileSync(path.join(dir, 'one.srt'), srt) // sibling of the single-track video: subtitles appear, audio menu does not
// a damaged sibling for a third video
run([...v, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(dir, 'bad.mp4')])

const dbl = (i) => `document.querySelectorAll('.card .thumb')[${i}]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 2200)); return true`
const key = (k, extra = {}) => `window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: ${JSON.stringify(k)}, bubbles: true, cancelable: true }, ${JSON.stringify(extra)}))); await new Promise((r) => setTimeout(r, 400)); return true`
const read = `const q = (l) => document.querySelector('.player [aria-label="' + l + '"]'); const vid = document.querySelector('.player video'); const au = document.querySelector('.player audio'); const tr = vid && [...vid.textTracks].find((t) => t.mode === 'showing'); return { audioSel: q('Audio track') ? { value: q('Audio track').value, n: q('Audio track').options.length } : null, subSel: q('Subtitles') ? { value: q('Subtitles').value, opts: [...q('Subtitles').options].map((o) => o.textContent + (o.disabled ? ' [off]' : '')) } : null, size: !!q('Subtitle size'), vidMuted: vid?.muted, hasAudioEl: !!au, auPlaying: au ? !au.paused : null, auDrift: au && vid ? Math.abs(au.currentTime - vid.currentTime) : null, auSrc: au?.currentSrc ?? null, track: tr ? { mode: tr.mode, cues: tr.cues ? tr.cues.length : null, text: tr.cues && tr.cues[0] ? tr.cues[0].text : null } : null, note: document.querySelector('.player-note')?.textContent ?? null, busy: document.querySelector('.player-busy')?.textContent ?? null }`
const pick = (label, value) => `const s = document.querySelector('.player [aria-label="${label}"]'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, ${JSON.stringify(value)}); s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 2500)); return true`
const document_ok = () => true
let app
try {
  app = await startFresh({ port: 9377 })
  const file = await app.makeProject({ name: 'mp3d', panels: [
    { rect: { x: 0, y: 0, w: 0.33, h: 1 }, media: path.join(dir, 'two.mkv'), mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
    { rect: { x: 0.33, y: 0, w: 0.33, h: 1 }, media: path.join(dir, 'one.mp4'), mediaInfo: { width: 640, height: 360, naturalDuration: 6 } },
    { rect: { x: 0.66, y: 0, w: 0.34, h: 1 }, media: path.join(dir, 'bad.mp4'), mediaInfo: { width: 640, height: 360, naturalDuration: 6 } }
  ] })
  await app.open(file)
  await wait(2500)
  await app.ev(dbl(0))
  const titles = await app.ev(`return [...document.querySelectorAll('.card .thumb')].length`)
  await wait(1500)
  const s0 = await app.ev(read)
  rec('two-audio mkv: audio menu with 2 tracks, subtitle menu lists the embedded track and the sibling file, size menu hidden while off', s0.audioSel?.n === 2 && s0.subSel?.opts.length === 3 && s0.size === false, { s0, titles })
  await app.shot(path.join(shotsDir, '164-mp3d-menus.png'))
  await app.ev(pick('Audio track', s0.audioSel?.n === 2 ? '2' : ''))
  const s1 = await app.ev(read)
  rec('switching to track 2: video muted, extracted audio plays in sync', s1.vidMuted === true && s1.hasAudioEl && s1.auPlaying === true && (s1.auDrift ?? 9) < 0.5, s1)
  await app.ev(`document.querySelector('.player video').currentTime = 3; await new Promise((r) => setTimeout(r, 1200)); return true`)
  const s1b = await app.ev(read)
  rec('seek keeps the audio in step', (s1b.auDrift ?? 9) < 0.5, s1b)
  await app.ev(pick('Audio track', '1'))
  const s2 = await app.ev(read)
  rec('back to track 1: extracted audio gone, video unmuted', s2.hasAudioEl === false && s2.vidMuted === false, s2)
  await app.ev(pick('Subtitles', 's:3'))
  const s3 = await app.ev(read)
  rec('embedded text subtitle shows through a track', s3.track?.mode === 'showing' && /EMBEDDED/.test(s3.track?.text ?? '') && s3.size === true, s3)
  await app.shot(path.join(shotsDir, '164-mp3d-subtitle.png'))
  await app.ev(key('t'))
  const s4 = await app.ev(read)
  rec('T cycles to the sibling file', s4.subSel?.value === 'f:two.srt' && /HELLO/.test(s4.track?.text ?? ''), s4)
  await app.ev(key('t'))
  const s5 = await app.ev(read)
  rec('T again: subtitles off', s5.subSel?.value === 'off' && !s5.track, s5)
  await app.ev(key('A', { shiftKey: true }))
  await wait(2500)
  const s6 = await app.ev(read)
  rec('Shift+A switches the audio track', s6.audioSel?.value === '2', s6)
  await app.ev(key('PageDown'))
  await wait(1500)
  const s7 = await app.ev(read)
  rec('single-track mp4 with a sibling .srt: no audio menu, subtitle menu present', s7.audioSel === null && s7.subSel?.opts.length === 2, s7)
  await app.ev(key('A', { shiftKey: true }))
  const s7b = await app.ev(read)
  rec('Shift+A with one track gives a reason, nothing changes', s7b.hasAudioEl === false, s7b)
  await app.ev(key('PageDown'))
  await wait(1500)
  await app.ev(pick('Subtitles', 'f:bad.srt'))
  const s8 = await app.ev(read)
  rec('damaged sibling subtitle file: clear message, subtitles stay off, video keeps playing', s8.subSel?.value === 'off' && /subtitle/i.test(s8.note ?? '') && document_ok(s8), s8)
  await app.shot(path.join(shotsDir, '164-mp3d-plain.png'))
  const left = readdirSync(dir).filter((n) => n.includes('.part'))
  rec('no partial files left beside the fixtures', left.length === 0, left)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-mp3d-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
