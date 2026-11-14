// check: oneoff owner=claude-sampler-relink retire-after=never
// DAW-D11b cp2. Run with: powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/claude-sampler-relink.mjs
// Real app, Music Studio on: a project whose sampler zone points at a sample that is not in the project shows "Relink…";
// relinking (MM_TEST_PICK_SAMPLE) registers the file as a source and links the zone in one undoable edit; save/reopen keeps it;
// Mix as WAV uses the relinked zone (non-silent peak).
import { startFresh, shotsDir, wait } from './lib/fresh.mjs'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')
const tmp = process.env.TEMP ?? '.'
const stamp = Date.now()
const wav = path.join(tmp, `mm-sampler-relink-${stamp}.wav`)
const sample = path.join(tmp, `mm-sampler-relink-src-${stamp}.wav`)
{
  const rate = 48000, n = rate, buf = Buffer.alloc(44 + n * 2)
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 261.63 * i / rate) * 0.25 * 32767), 44 + i * 2)
  writeFileSync(sample, buf)
}
const app = await startFresh({ port: 9391, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: '1280x800', MM_TEST_SAVE_WAV: wav, MM_TEST_PICK_SAMPLE: sample } })
const results = []
function check(name, pass, detail) { results.push({ name, pass: !!pass, detail }); console.log(pass ? 'PASS' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)) }
const sampler = async () => (await wait(1000), await app.ev(`return await window.api.getSession()`)).project.music.tracks.find((t) => t.id === 'inst1')?.instrument?.sampler
const sourcesLen = async () => await app.ev(`return (await window.api.getSession()).project.music.sources?.length ?? 0`)
try {
  const file = await app.makeProject({ name: 'sampler-relink', panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const start = starterMusicSection({})
  const pitches = [60, 62, 64, 65]
  const music = {
    ...start,
    tracks: [...start.tracks, { id: 'inst1', type: 'midi', name: 'Sampler', gainDb: 0, pan: 0, mute: false, solo: false, instrument: { preset: 'builtin.init', sampler: { voices: 8, zones: [{ media: 'ghost-source-id', rootNote: 60 }] } } }],
    midi: { formatVersion: 1, clips: [{ id: 'clip1', trackId: 'inst1', startTick: 0, lengthTicks: 1920, events: [],
      notes: pitches.map((pitch, i) => ({ id: 'n' + i, tick: i * 480, duration: 440, channel: 0, pitch, velocity: 100 })) }] }
  }
  const project = JSON.parse(readFileSync(file, 'utf8')); project.music = music
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await app.ev(`let b = document.querySelector('[data-studio="music"]'); if (!b) { document.querySelector('button[aria-label="Studio"]')?.click(); await new Promise((r) => setTimeout(r, 300)); b = [...document.querySelectorAll('[role^="menuitem"]')].find((i) => i.textContent.trim() === 'Music Studio'); } for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) b?.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, button: 0 })); await new Promise((r) => setTimeout(r, 300)); return !!b`)
  await wait(1500)
  check('the absent zone offers Relink', await app.ev(`return !!document.querySelector('[data-testid="sampler-relink-0"]')`))
  await app.ev(`document.querySelector('[data-testid="sampler-editor"]')?.scrollIntoView({ block: 'center' }); return true`)
  await wait(500)
  await app.shot(path.join(shotsDir, 'sampler-relink-missing.png'))
  await app.shot(path.join(process.cwd(), 'docs', 'help', 'music', 'images', 'sampler-relink.png'))
  check('no sources before relink', (await sourcesLen()) === 0)

  await app.ev(`document.querySelector('[data-testid="sampler-relink-0"]')?.click(); return true`)
  await wait(2500)
  let sm = await sampler()
  const src = await app.ev(`return (await window.api.getSession()).project.music.sources ?? []`)
  check('relink registers the file as a project source', src.length === 1, src)
  check('the zone now points at the registered source', src.length === 1 && sm?.zones?.[0]?.media === src[0].id && sm.zones.length === 1, sm)
  check('Relink is gone once the sample is present', !(await app.ev(`return !!document.querySelector('[data-testid="sampler-relink-0"]')`)))
  check('range/root were kept', sm?.zones?.[0]?.rootNote === 60 && sm?.voices === 8, sm)

  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })); return true`)
  await wait(700)
  sm = await sampler()
  check('Ctrl+Z restores the absent link in one step', sm?.zones?.[0]?.media === 'ghost-source-id', sm)
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, bubbles: true })); return true`)
  await wait(700)
  sm = await sampler()
  check('Ctrl+Y relinks again', sm?.zones?.[0]?.media === src[0].id, sm)

  const before = JSON.stringify(await sampler())
  await app.ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true })); return true`)
  await wait(1500)
  await app.open(file, { music: true })
  await wait(1500)
  check('save and reopen keep the relinked sampler', JSON.stringify(await sampler()) === before && (await sourcesLen()) === 1, { before, after: JSON.stringify(await sampler()) })

  const session = await app.ev(`return await window.api.getSession()`)
  const req = { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }
  const refs = Object.fromEntries((session.project.music.sources ?? []).map((s) => [s.id, s.ref]))
  const r = await app.ev(`return await window.api.audio.render.start(${JSON.stringify(session.project.music)}, ${JSON.stringify(refs)}, ${JSON.stringify(req)})`, 60000)
  check('Mix as WAV is accepted', r?.ok === true, r)
  let job = null
  for (let i = 0; i < 120 && r?.ok; i++) {
    await wait(500)
    job = (await app.ev(`return await window.api.jobs.list()`)).find((j) => j.id === r.id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  check('the render job finished', job?.status === 'done', job && { status: job.status, error: job.error })
  const size = existsSync(wav) ? statSync(wav).size : 0
  let peak = 0
  if (size > 44) { const buf = readFileSync(wav); for (let i = 44; i + 2 < buf.length; i += 3) { const v = Math.abs(buf.readIntLE(i, 3)); if (v > peak) peak = v } }
  check('the WAV uses the relinked sample (non-silent)', peak > 1000, { size, peak })
} catch (error) {
  check('check ran to completion', false, String(error))
  await app.shot(path.join(shotsDir, 'sampler-relink-failure.png')).catch(() => {})
} finally { await app.stop() }
console.log(`${results.filter((x) => x.pass).length}/${results.length} passed`)
process.exit(results.every((x) => x.pass) ? 0 : 1)
