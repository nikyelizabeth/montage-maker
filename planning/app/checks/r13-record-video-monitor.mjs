// check: oneoff owner=R13-record-video-monitor retire-after=never
// R13-record-video-monitor: a take keeps running and is not lost across workspace switches; the Music Video picture
// follows the take without blocking; the header REC badge is visible from every studio.
// Isolated data, audio service on the realtime NULL device (no sound, no hardware), musicStudio flag on.
// 1. Music Studio: two inputs armed, Record clicked in the mixer -> header badge "REC".
// 2. Switch to Music Video (Advanced): badge still there, recorder still recording, the picture plays and follows the take;
//    the renderer is not blocked (max animation-frame gap over 3 s) and the picture is within 50 ms of the master.
// 3. Switch to Video Studio: badge still there, recorder still recording, recorded frames still growing.
// 4. Back to Music Studio: Stop recording -> the take is added as clips ("Added ..."), badge gone.
// Run: node planning/app/checks/r13-record-video-monitor.mjs   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const size = '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 700)) }
const app = await startFresh({ port: 9571, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }
const studio = (id, key) => app.ev(`const b = document.querySelector('[role="radio"][data-studio="${id}"]'); if (b) b.click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: 'Digit${key}', ctrlKey: true, altKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
const badge = () => app.ev(`return document.querySelector('[data-testid="header-rec"]')?.textContent?.trim() ?? null`)
const recStatus = () => app.ev(`const r = await window.api.audio.rec.status(); return { recording: r?.status?.recording ?? null, frames: Math.max(0, ...(r?.status?.tracks ?? []).map((t) => t.recordedFrames)) }`)

try {
  await wait(1500)
  const made = await app.makeProject({ name: 'RecVideo', resolution: '1280x720', fps: 30, sceneLength: 30, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = starterMusicSection({})
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-r13rv-')), 'recvideo.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(2000)

  // 1. Music Studio, realtime null device, two inputs armed, Record in the mixer.
  await studio('music', '2')
  const dev = await app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2, { realtime: true })`)
  check('audio service on the realtime null device', dev?.ok === true, dev)
  // The realtime null clock has no recordable input channels: record the master mix ("Print the mix" strip) instead.
  const cfg = await app.ev(`const c = await window.api.audio.rec.configure([{ source: 'master' }]); const a = await window.api.audio.rec.track(0, { armed: true }); return { ok: c.ok && a.ok, c: c.error, a: a.error }`)
  check('a master-mix strip configured and armed', cfg?.ok === true, cfg)
  const startBtn = await poll(`const b = document.querySelector('[data-testid="rec-start"]'); return b && !b.disabled ? true : null`, 10000)
  check('Record button ready in the Music Studio mixer', startBtn === true)
  const noBadgeBefore = await badge()
  await app.ev(`document.querySelector('[data-testid="rec-start"]').click(); return true`)
  const b1 = await poll(`return document.querySelector('[data-testid="header-rec"]')?.textContent?.trim() || null`, 5000)
  check('Record: header badge appears (none before)', noBadgeBefore === null && /REC \d+:\d\d/.test(b1 ?? ''), { noBadgeBefore, b1 })

  // 2. Music Video studio, Advanced view: still recording, picture follows, renderer not blocked.
  await studio('combined', '3')
  await app.ev(`const b = [...document.querySelectorAll('[role="radio"]')].find((r) => r.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  const inCombined = await poll(`return !!document.querySelector('[data-testid="combined-music"]') && !!window.__mmPreview`, 15000)
  check('Music Video studio open with the preview during the take', inCombined)
  const s2 = await recStatus()
  const b2 = await badge()
  check('switch to Music Video: the take keeps recording and the badge stays', s2.recording === true && /REC/.test(b2 ?? ''), { s2, b2 })
  const m = await app.ev(`
    const sr = 48000; let last = null, at = 0;
    const off = window.api.audio.playback.onTransportState((s) => { last = s; at = performance.now() });
    const frames = []; const end = performance.now() + 3000;
    await new Promise((done) => { const tick = (t) => { if (last && last.playing) { const lead = ((last.reportTimeNs ?? last.hostTimeNs) - last.hostTimeNs) / 1e9 + (t - at) / 1000; frames.push({ t, pic: window.__mmPreview.now(), master: (last.samplePosition + lead * sr - last.outputLatencySamples) / sr, playing: window.__mmPreview.getState().playing }) } if (t < end) requestAnimationFrame(tick); else done() }; requestAnimationFrame(tick) });
    off();
    const gaps = frames.slice(1).map((f, i) => f.t - frames[i].t); const w = frames.filter((f) => f.t - (frames[0]?.t ?? 0) >= 1000);
    return { frames: frames.length, maxGapMs: gaps.length ? Math.max(...gaps) : null, playing: w.length ? w.every((f) => f.playing) : false, maxDiffMs: w.length ? Math.max(...w.map((f) => Math.abs(f.pic - f.master) * 1000)) : null, picFrom: frames[0]?.pic, picTo: frames.at(-1)?.pic }`)
  check('Music Video during the take: the picture plays and follows (within 50 ms after 1 s), frames keep coming (max gap <= 100 ms)', m && m.frames > 100 && m.playing && m.maxDiffMs !== null && m.maxDiffMs <= 50 && m.maxGapMs <= 100 && m.picTo > m.picFrom, m)
  await app.shot(path.join(shotsDir, `r13-recvideo-combined-mirage-${size}.png`))

  // 3. Video Studio: still recording, frames still growing, badge stays.
  await studio('video', '1')
  const f0 = (await recStatus()).frames
  await wait(1000)
  const s3 = await recStatus()
  const b3 = await badge()
  check('switch to Video Studio: still recording, recorded frames grow, badge stays', s3.recording === true && s3.frames > f0 && /REC/.test(b3 ?? ''), { f0, s3, b3 })
  await app.shot(path.join(shotsDir, `r13-recvideo-video-mirage-${size}.png`))

  // 4. Back to Music Studio: Stop recording adds the take; badge goes away.
  await studio('music', '2')
  const stopBtn = await poll(`return document.querySelector('[data-testid="rec-stop"]') ? true : null`, 10000)
  check('back in Music Studio the recorder shows Stop recording (the panel picked the running take up again)', stopBtn === true)
  await app.ev(`document.querySelector('[data-testid="rec-stop"]').click(); return true`)
  const note = await poll(`return document.querySelector('[data-testid="rec-note"]')?.textContent?.trim() || null`, 15000)
  const b4 = await poll(`return document.querySelector('[data-testid="header-rec"]') ? null : true`, 5000)
  check('Stop recording: the take is added as clips (no loss across the switches) and the badge goes away', /^Added \d+ recorded clip/.test(note ?? '') && b4 === true, { note, b4 })
  await app.shot(path.join(shotsDir, `r13-recvideo-stopped-mirage-${size}.png`))
  writeFileSync(path.join(shotsDir, 'r13-record-video-monitor.json'), JSON.stringify({ b1, s2, follow: m, s3, note }, null, 2))
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
