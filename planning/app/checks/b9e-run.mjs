// check: oneoff owner=b9e-run retire-after=never
// DAW-B9e in-app checks: Music Studio responsive at 1280x720, 1920x1080 and DPR 1.5 (docked), plays, workspace switch keeps work.
// Run after `npm run build`:  node planning/app/checks/b9e-run.mjs
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { writeFileSync, mkdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = path.join(os.tmpdir(), 'mm-b9e')
mkdirSync(dir, { recursive: true })
const wav = path.join(dir, 'tone.wav')
{
  const sr = 48000
  const frames = sr * 8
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

// Each size is its own app start: MM_TEST_WINDOW_SIZE / MM_TEST_DPR are honoured only by unpackaged isolated test runs (src/shared/testHooks.ts).
const CONFIGS = [['1280x720', 1], ['1920x1080', 1], ['1280x720', 1.5]]
const results = []
for (const [size, dpr] of CONFIGS) results.push(await runOne(size, dpr))
console.log(JSON.stringify(results, null, 1))

async function runOne(size, dpr) {
const out = { size, dpr }
const app = await startFresh({ port: 9377, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_PICK_AUDIO: wav, MM_TEST_WINDOW_SIZE: size, MM_TEST_DPR: String(dpr) } })
const layout = (label) => app.ev(`
  const q = (s) => document.querySelector(s)
  const vis = (s) => { const e = q(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), inView: b.width > 0 && b.height > 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1 } }
  return { label: ${JSON.stringify(label)}, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, hScroll: document.documentElement.scrollWidth > innerWidth + 1, vScroll: document.documentElement.scrollHeight > innerHeight + 1,
    transport: vis('[data-testid="transport"]'), arrangement: vis('[data-testid="arrangement"]'), mixer: vis('[data-testid="mixer"]'), inspector: vis('[data-testid="music-inspector"]'),
    clips: document.querySelectorAll('[data-testid="music-clip"]').length, strips: document.querySelectorAll('[data-testid="mixer-strip"]').length }`)
const state = () => app.ev(`return { clips: [...document.querySelectorAll('[data-testid="music-clip"]')].map((c) => [c.dataset.start, c.dataset.length]), tracks: document.querySelectorAll('[data-testid="arr-header"]').length, strips: document.querySelectorAll('[data-testid="mixer-strip"]').length, playhead: Number(document.querySelector('[data-testid="arr-playhead"]')?.dataset.sample ?? -1) }`)
try {
  await wait(1500)
  await app.ev(`document.querySelector('[data-hub="new-music"]').click(); await new Promise((r) => setTimeout(r, 800)); return true`)
  await app.ev(`document.querySelector('[data-testid="nm-create"]').click(); await new Promise((r) => setTimeout(r, 2500)); return true`)
  for (let i = 0; i < 2; i++) await app.ev(`document.querySelector('[data-testid="music-add-audio"]').click(); await new Promise((r) => setTimeout(r, 3500)); return true`)

  const tag = `${size}-dpr${dpr}`
  out.layout = await layout(tag)
  out.state = await state()
  await app.shot(path.join(shotsDir, `165-b9-${tag}.png`))
  if (size !== '1280x720' || dpr !== 1) return await finish()

  // play: playhead moves, master meter reacts
  await app.ev(`document.querySelector('[data-testid="transport-play"]').click(); await new Promise((r) => setTimeout(r, 300)); return true`)
  const a = await state()
  await wait(1500)
  const b = await state()
  out.play = { before: a.playhead, after: b.playhead, moved: b.playhead > a.playhead }
  await app.shot(path.join(shotsDir, '165-b9-playing.png'))

  // switch to Video and back while playing: transport keeps playing, nothing discarded
  const pre = await state()
  // At narrow widths the studio switch is a menu ("Video ▾") instead of a radio group: use whichever is shown.
  const switchTo = (m, label) => app.ev(`
    const w = (ms) => new Promise((r) => setTimeout(r, ms))
    let b = document.querySelector('[data-studio="${m}"]')
    if (!b) {
      document.querySelector('[aria-label="Studio"]').click()
      await w(300)
      b = [...document.querySelectorAll('[role="menuitemradio"], [role="menuitem"]')].find((e) => e.textContent.trim().startsWith(${JSON.stringify(label)}))
    }
    b.click(); await w(1300); return true`)
  await switchTo('video', 'Video')
  out.video = await app.ev(`return { musicWorkspace: !!document.querySelector('[data-testid="music-workspace"]'), videoActive: document.querySelector('[data-studio="video"]')?.getAttribute('aria-checked') ?? document.querySelector('[aria-label="Studio"]')?.textContent }`)
  await app.shot(path.join(shotsDir, '165-b9-video.png'))
  await switchTo('music', 'Music')
  const post = await state()
  const post2 = await (async () => { await wait(800); return state() })()
  out.switch = { pre, post, sameClips: JSON.stringify(pre.clips) === JSON.stringify(post.clips), sameTracks: pre.tracks === post.tracks && pre.strips === post.strips, stillPlaying: post2.playhead !== post.playhead }
  await app.shot(path.join(shotsDir, '165-b9-back.png'))
  await app.ev(`document.querySelector('[data-testid="transport-stop"]').click(); return true`)
} catch (e) {
  out.error = String(e)
}
return await finish()
async function finish() {
  await app.stop()
  return out
}
}
