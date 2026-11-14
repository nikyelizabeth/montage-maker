// check: oneoff owner=164-mp3e-run retire-after=1.6.4
// MP-3e: volume normalization. Run: node planning/app/checks/164-mp3e-run.mjs   (after npm run build)
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { shotsDir, startFresh, wait } from './lib/fresh.mjs'

const require = createRequire(import.meta.url)
const ffmpeg = require('ffmpeg-static')
const results = []
const rec = (name, pass, detail) => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail).slice(0, 600)}`) }

const dir = path.join(os.tmpdir(), 'mm-164-mp3e')
mkdirSync(dir, { recursive: true })
const run = (args) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'ignore' })
const v = ['-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=30:duration=20']
// sine's own amplitude is 0.125: volume 0.4 gives a quiet 0.05, volume 7 a loud 0.875
const tone = (amp, out) => run([...v, '-f', 'lavfi', '-i', `sine=frequency=440:duration=20`, '-filter_complex', `[1:a]volume=${amp}[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', out])
tone(0.4, path.join(dir, 'quiet.mp4'))
tone(7, path.join(dir, 'loud.mp4'))

const dbl = (i) => `document.querySelectorAll('.card .thumb')[${i}]?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 2200)); return true`
const key = (k, shift = false) => `window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(k)}, shiftKey: ${shift}, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 300)); return true`
const read = `const b = document.querySelector('.player [aria-label="Normalize volume"]'); const r = document.querySelector('[data-testid="norm-readout"]'); const vid = document.querySelector('.player video'); return { pressed: b?.getAttribute('aria-pressed'), readout: r?.textContent ?? null, phase: r?.dataset.phase ?? null, muted: vid?.muted, paused: vid?.paused, ctx: (window.__ctxs ?? []).map((c) => c.state), stored: localStorage.getItem('mm-player-normalize') }`
const waitReady = `for (let i = 0; i < 40; i++) { const r = document.querySelector('[data-testid="norm-readout"]'); if (r && r.dataset.phase !== 'measuring') break; await new Promise((x) => setTimeout(x, 250)) } return true`
let app
try {
  app = await startFresh({ port: 9378 })
  const file = await app.makeProject({ name: 'mp3e', panels: [
    { rect: { x: 0, y: 0, w: 0.5, h: 1 }, media: path.join(dir, 'quiet.mp4'), mediaInfo: { width: 320, height: 180, naturalDuration: 6 } },
    { rect: { x: 0.5, y: 0, w: 0.5, h: 1 }, media: path.join(dir, 'loud.mp4'), mediaInfo: { width: 320, height: 180, naturalDuration: 6 } }
  ] })
  await app.open(file)
  await wait(2500)
  await app.ev(`window.__ctxs = []; const A = window.AudioContext; window.AudioContext = class extends A { constructor(...a) { super(...a); window.__ctxs.push(this) } }; return true`)
  await app.ev(dbl(0))
  const s0 = await app.ev(read)
  rec('off by default: no readout, no AudioContext', s0.pressed === 'false' && s0.readout === null && s0.ctx.length === 0, s0)
  await app.ev(key('N', true))
  await app.ev(waitReady)
  const s1= await app.ev(read)
  rec('quiet file: toggled on, gain boosted (positive dB readout), context running', s1.pressed === 'true' && /^\+/.test(s1.readout ?? '') && s1.ctx.length === 1, s1)
  await app.shot(path.join(shotsDir, '164-mp3e-quiet.png'))
  await app.ev(key('PageDown'))
  await app.ev(waitReady)
  const s2 = await app.ev(read)
  rec('loud file: gain cut (negative dB readout); previous context closed', /^−/.test(s2.readout ?? '') && s2.ctx.filter((c) => c === 'closed').length >= 1, s2)
  await app.shot(path.join(shotsDir, '164-mp3e-loud.png'))
  await app.ev(key('N', true))
  const s3= await app.ev(read)
  rec('off again: readout gone, remembered as off', s3.pressed === 'false' && s3.readout === null && s3.stored === '0', s3)
  await app.ev(key('N', true))
  await app.ev(waitReady)
  await app.ev(key('Escape'))
  await wait(800)
  const s4 = await app.ev(`return { player: !!document.querySelector('.player'), ctx: (window.__ctxs ?? []).map((c) => c.state) }`)
  rec('closing the player closes every AudioContext', !s4.player && s4.ctx.length > 0 && s4.ctx.every((c) => c === 'closed'), s4)
} catch (e) {
  rec('script error', false, String(e?.stack ?? e))
} finally {
  await app?.stop()
  writeFileSync(path.join(shotsDir, '164-mp3e-results.json'), JSON.stringify(results, null, 1))
  console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`)
  process.exit(0)
}
