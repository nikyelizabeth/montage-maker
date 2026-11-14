// check: oneoff owner=codex-sample-browser-audition retire-after=never
// DAW-D13c4 cp1. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-sample-browser-audition.mjs
// Real app, Music Studio on, one plain Library audio sample (1 s tone). Picking the row shows its waveform; Play starts the audio element,
// Stop (and unpicking) pauses it, so nothing keeps playing in the background.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const wav = path.join(process.env.TEMP ?? '.', `mm-audition-${Date.now()}.wav`)
{
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 480 * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(wav, buf)
}
const app = await startFresh({ port: 9395, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_ENABLE_LOCK: '1', MM_TEST_WINDOW_SIZE: '1280x800' } })
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const has = (t) => app.ev(`return !!document.querySelector('[data-testid="${t}"]')`)
const click = async (t) => { await app.ev(`const el=document.querySelector('[data-testid="${t}"]');if(!el)throw Error('missing ${t}');el.click();return true`); await wait(500) }
const playing = (id) => app.ev(`const a=document.querySelector('[data-testid="sample-audio-${id}"]'); return a ? !a.paused : null`)
try {
  const file = await app.makeProject({ name: 'sample-audition', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const project = JSON.parse(readFileSync(file, 'utf8'))
  project.music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: [48, 52, 55, 60].map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { (document.querySelector('button[aria-label="Studio"]') ?? [...document.querySelectorAll('button')].find((x) => /switch Studio\\)$/.test(x.getAttribute('aria-label') ?? '')))?.click(); await new Promise((r) => setTimeout(r, 300)); b = document.querySelector('[data-studio="music"]') ?? [...document.querySelectorAll('[role^="menuitem"]')].find((i) => /Music/.test(i.textContent) && !/Combined/.test(i.textContent)); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  await app.makeLibrary(['images/photo01.png'])
  const made = await app.ev(`try { await window.api.library.import([${JSON.stringify(wav)}], 'copy', null, false, 'keep'); await new Promise((r) => setTimeout(r, 4000)); const s = await window.api.library.snapshot(); return { audio: s.assets.filter((a) => a.kind === 'audio').map((a) => a.id) } } catch (e) { return { error: String(e.message ?? e) } }`, 60000)
  const id = made.audio?.[0]
  check('one audio sample is in the Library', !made.error && made.audio?.length === 1, made)
  if (!id) throw new Error('no audio item')
  check('no audition shows before a row is picked', !(await has(`sample-audition-${id}`)))
  await app.ev(`document.querySelector('[data-testid="sample-row-${id}"] button')?.click(); return true`)
  await wait(400)
  if (!(await has(`sample-audition-${id}`))) console.log('DIAG', await app.ev(`return document.body.innerText.slice(0, 400) + ' || ' + (document.querySelector('[data-testid="sample-row-${id}"]')?.outerHTML?.slice(0, 600) ?? 'no row')`))
  check('picking a row shows the audition', await has(`sample-audition-${id}`))
  let state = ''
  for (let n = 0; n < 30; n++) { state = await app.ev(`return document.querySelector('[data-testid="sample-wave-${id}"]')?.dataset.state ?? ''`); if (state !== 'loading') break; await wait(500) }
  check('the waveform is drawn', state === 'ready', state)
  await app.shot(path.join(shotsDir, 'sample-audition.png'))
  await click(`sample-audition-play-${id}`)
  check('Play starts the audio element', (await playing(id)) === true)
  await click(`sample-audition-play-${id}`)
  check('Stop pauses it', (await playing(id)) === false)
  const left = await app.ev(`return [...document.querySelectorAll('audio')].filter((a) => !a.paused).length`)
  check('no audio element is left playing after Stop', left === 0, left)
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sample-audition-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
