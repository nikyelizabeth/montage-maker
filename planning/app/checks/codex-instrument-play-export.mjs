// check: oneoff owner=codex-instrument-play-export retire-after=never
// DAW-D8c 7d-iv. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/codex-instrument-play-export.mjs
// Real app, Music Studio on: a project with an instrument track and MIDI notes is opened, shown (screenshots for the help page),
// exported with Mix as WAV through the in-service instrument path (not refused), and played once with Play/Stop.
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const wav = path.join(process.env.TEMP ?? '.', `mm-instrument-export-${Date.now()}.wav`)
const app = await startFresh({ port: 9387, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800', MM_TEST_SAVE_WAV: wav } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
try {
  const file = await app.makeProject({ name: 'instrument-demo', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const pitches = [60, 64, 67, 72, 67, 64, 60, 55]
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Lead', gainDb: 0, pan: 0, mute: false, solo: false }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 3840, events: [],
      notes: pitches.map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 96 })) }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  check('Music Studio shows the piano roll for the MIDI clip', await app.ev(`return !!document.querySelector('[data-testid="piano-roll"]')`))
  check('the piano roll text no longer says there is no sound', await app.ev(`return !/no sound/i.test(document.querySelector('[data-testid="piano-roll"]')?.textContent ?? '')`))
  check('the mixer strip no longer says playback is unavailable', await app.ev(`return !/playback is unavailable/i.test(document.querySelector('[data-testid="mixer"]')?.textContent ?? '')`))
  check('no "unsupported MIDI" notice for an instrument project', await app.ev(`return !/MIDI[^.]*(unsupported|not supported|makes no sound)/i.test(document.querySelector('[data-testid="music-feature-notice"]')?.textContent ?? '')`), await app.ev(`return document.querySelector('[data-testid="music-feature-notice"]')?.textContent ?? null`))
  await app.shot(path.join(shotsDir, 'instrument-arrangement.png'))
  await app.ev(`document.querySelector('[data-testid="piano-roll"]')?.scrollIntoView({ block: 'center' }); return true`)
  await wait(800)
  const roll = await app.ev(`return document.querySelectorAll('[data-testid="piano-note"]').length`)
  check('piano roll shows the notes', roll >= 1, roll)
  if (roll >= 1) {
    await app.shot(path.join(shotsDir, 'instrument-piano-roll.png'))
    await app.shot(path.join(process.cwd(), 'docs', 'help', 'music', 'images', 'instrument-piano-roll.png')) // the help page's real screenshot
  }

  const session = await app.ev(`return await window.api.getSession()`)
  const req = { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }
  const r = await app.ev(`return await window.api.audio.render.start(${JSON.stringify(session.project.music)}, {}, ${JSON.stringify(req)})`, 60000)
  check('Mix as WAV is accepted for an instrument project', r?.ok === true, r)
  let job = null
  for (let i = 0; i < 120 && r?.ok; i++) {
    await wait(500)
    job = (await app.ev(`return await window.api.jobs.list()`)).find((j) => j.id === r.id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  check('the render job finished', job?.status === 'done', job && { status: job.status, error: job.error })
  const size = existsSync(wav) ? statSync(wav).size : 0
  check('the WAV exists and is not empty', size > 1000, size)
  if (size > 44) {
    const buf = readFileSync(wav)
    let peak = 0
    for (let i = 44; i + 2 < buf.length; i += 3) { const v = Math.abs(buf.readIntLE(i, 3)); if (v > peak) peak = v }
    check('the WAV contains sound (instrument audible, not silence)', peak > 1000, peak)
  }

  // one play/stop
  await app.ev(`document.querySelector('[data-testid="transport-play"]')?.click(); return true`)
  await wait(2500)
  const err = await app.ev(`return document.querySelector('[data-testid="transport-error"]')?.textContent ?? null`)
  check('Play shows no transport error', !err, err)
  await app.shot(path.join(shotsDir, 'instrument-playing.png'))
  await app.ev(`document.querySelector('[data-testid="transport-stop"]')?.click(); return true`)
  await wait(800)
  const err2 = await app.ev(`return document.querySelector('[data-testid="transport-error"]')?.textContent ?? null`)
  check('Stop shows no transport error', !err2, err2)
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'instrument-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
