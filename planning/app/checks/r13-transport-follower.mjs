// check: oneoff owner=R13-transport-follower retire-after=never
// R13-transport-follower cp2: in the Music Video studio the video preview follows the audio service's clock.
// Isolated data, audio service on the realtime NULL device (no sound, no hardware), Advanced view of the Music Video studio.
// 1. Flag off (window override false): playing the music does not start the picture.
// 2. Flag on (default): music Play starts the picture; for 4 s of play, on every displayed frame, |picture - master| stays within
//    25 ms after a 1 s warm-up and the state shows rate 1 (the trim is not a user speed). The master per frame is computed
//    after the run with the run's smallest report delivery delay (raw arrival times carry up to 50 ms of IPC jitter).
// 3. Locate +6 s while playing: the picture follows within 100 ms (a seek, not a slew).
// 4. Stop: the picture pauses at the master's stop position (within one frame).
// Run: node planning/app/checks/r13-transport-follower.mjs   (after `npm run build`)
import path from 'node:path'
import os from 'node:os'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { startFresh, wait, shotsDir } from './lib/fresh.mjs'
await import('../../../test/ts-hooks.mjs')
const { starterMusicSection } = await import('../../../src/shared/music/starter.ts')

const size = '1366x768'
const results = []
const check = (name, pass, detail) => { results.push({ name, pass: !!pass }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(detail ?? '').slice(0, 700)) }
const app = await startFresh({ port: 9563, env: { MM_FLAG_MUSIC_STUDIO: '1', MM_TEST_WINDOW_SIZE: size } })
async function poll(body, timeout = 15000) { for (const end = Date.now() + timeout; Date.now() < end;) { const r = await app.ev(body).catch(() => null); if (r) return r; await wait(250) } return null }

// Page-side probe: records reports and, on each animation frame, the picture position against the extrapolated master.
const PROBE = `
  const sr = 48000; const P = window.__mmPreview;
  const st = window.__r13 = { last: null, at: 0, frames: [], n: 0, on: false };
  st.reps = [];
  st.off?.(); st.off = window.api.audio.playback.onTransportState((s) => { st.last = s; st.at = performance.now(); st.n++; if (st.on && s.playing) st.reps.push({ at: st.at, rt: (s.reportTimeNs ?? s.hostTimeNs) / 1e6, ht: s.hostTimeNs / 1e6, pos: s.samplePosition }) });
  const tick = () => {
    if (!st.on) return; requestAnimationFrame(tick);
    const s = st.last, now = performance.now(); if (!s) return;
    const lead = ((s.reportTimeNs ?? s.hostTimeNs) - s.hostTimeNs) / 1e9 + (now - st.at) / 1000;
    const master = (s.samplePosition + (s.playing ? lead * sr : 0) - s.outputLatencySamples) / sr;
    const ps = P.getState();
    st.frames.push({ t: now, master, pic: P.now(), playing: ps.playing, rate: ps.rate, clockRate: P.rate, src: s.clockSource });
  };
  st.start = () => { st.frames = []; st.reps = []; st.on = true; requestAnimationFrame(tick) };
  // Delivery jitter (arrival - report time, spread) and the master clock's own linearity (position vs host time, spread).
  st.diag = () => { const r = st.reps; if (r.length < 3) return null; const sp = (a) => Math.max(...a) - Math.min(...a);
    const del = r.map((x) => x.at - x.rt); const lin = r.map((x) => x.pos / 48 - x.ht); const gaps = r.slice(1).map((x, i) => x.at - r[i].at);
    const p = st.frames.filter((x) => x.playing); const pl = p.slice(1).map((x, i) => (x.pic - p[i].pic) * 1000 - (x.t - p[i].t) * p[i].clockRate);
    return { reports: r.length, deliverySpreadMs: sp(del), masterLinearitySpreadMs: sp(lin), gapMs: [Math.min(...gaps), Math.max(...gaps)], previewStepErrMs: pl.length ? [Math.min(...pl), Math.max(...pl)] : null } };
  st.stop = () => { st.on = false };
  return true`
const transport = (a) => app.ev(`return await window.api.audio.playback.transport(${JSON.stringify(a)})`)

try {
  await wait(1500)
  const made = await app.makeProject({ name: 'Follow', resolution: '1280x720', fps: 30, sceneLength: 20, panels: [{ rect: { x: 0, y: 0, w: 1, h: 1 }, media: 'images/photo01.png' }] })
  const project = JSON.parse(readFileSync(made, 'utf8'))
  project.music = starterMusicSection({})
  const file = path.join(mkdtempSync(path.join(os.tmpdir(), 'mm-r13f-')), 'follow.montage.json')
  writeFileSync(file, JSON.stringify(project))
  await app.open(file, { music: true })
  await wait(2000)
  // Music Video studio: its tab, else Ctrl+Alt+3.
  await app.ev(`const b = document.querySelector('[role="radio"][data-studio="combined"]'); if (b) b.click(); else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '3', code: 'Digit3', ctrlKey: true, altKey: true, bubbles: true })); await new Promise((r) => setTimeout(r, 1500)); return true`)
  // The linked music lanes live in the Advanced view.
  await app.ev(`const b = [...document.querySelectorAll('[role="radio"]')].find((r) => r.textContent.trim() === 'Advanced'); b?.click(); await new Promise((r) => setTimeout(r, 1500)); return !!b`)
  const inCombined = await poll(`return !!document.querySelector('[data-testid="combined-music"]') && !!window.__mmPreview`, 15000)
  if (!inCombined) await app.shot(path.join(shotsDir, `r13-follow-debug-${size}.png`))
  check('Music Video studio open with the preview and the music lanes', inCombined, await app.ev(`return { radios: [...document.querySelectorAll('[role="radio"]')].map((r) => (r.dataset.studio ?? '') + ':' + r.getAttribute('aria-checked') + ':' + r.textContent.trim()).slice(0, 12), pill: document.querySelector('.studio-pill')?.textContent?.trim() ?? null, combined: !!document.querySelector('[data-testid="combined-music"]'), timeline: !!document.querySelector('[data-testid="combined-timeline"]'), preview: !!window.__mmPreview, text: document.body.innerText.slice(0, 200) }`))
  const dev = await app.ev(`await window.api.audio.close(); return await window.api.audio.debugNull(2, { realtime: true })`)
  check('audio service on the realtime null device', dev?.ok === true, dev)
  await app.ev(PROBE)
  await app.ev(`window.__mmTransportFollow = false; return true`)
  await transport({ action: 'locate', position: 0 })
  await app.ev(`window.__mmPreview.seek(0); return true`)

  // 1. Flag off: the picture is not started by the music.
  await transport({ action: 'play' })
  await wait(1500)
  const dark = await app.ev(`return { playing: window.__mmPreview.getState().playing, reports: window.__r13.n, src: window.__r13.last?.clockSource ?? null }`)
  check('flag off: music plays (null clock reports) but the picture stays paused', dark && dark.reports > 10 && dark.src === 'null' && dark.playing === false, dark)
  await transport({ action: 'stop' })
  await wait(600)
  await transport({ action: 'locate', position: 0 })
  await wait(400)

  // 2. Flag on (the shipped default; the window override is removed): Play starts the picture; it follows the master.
  await app.ev(`delete window.__mmTransportFollow; window.__r13.start(); return true`)
  await transport({ action: 'play' })
  const started = await poll(`return window.__mmPreview.getState().playing ? true : null`, 3000)
  check('flag on: music Play starts the picture (no preview Play pressed)', started === true)
  await wait(4000)
  await app.shot(path.join(shotsDir, `r13-follow-playing-mirage-${size}.png`))
  console.log('DIAG', JSON.stringify(await app.ev(`return window.__r13.diag()`)))
  // The master at a frame: from the last report the frame could have seen, with service time mapped to the renderer clock
  // through the run's smallest delivery delay (the frames' own raw-arrival reading carries up to 50 ms of IPC jitter).
  const a = await app.ev(`const st = window.__r13; const r = st.reps; const minOff = Math.min(...r.map((x) => x.at - x.rt));
    const masterAt = (t) => { const svc = t - minOff; let k = -1; for (let i = 0; i < r.length; i++) if (r[i].ht <= svc) k = i; if (k < 0) return null; return (r[k].pos + (svc - r[k].ht) * 48) / 48000 };
    const f = st.frames.filter((x) => x.playing); const t0 = f[0]?.t ?? 0; const w = f.filter((x) => x.t - t0 >= 1000 && masterAt(x.t) !== null);
    const d = w.map((x) => (x.pic - masterAt(x.t)) * 1000); const abs = d.map(Math.abs);
    const rawMax = Math.max(...w.map((x) => Math.abs(x.pic - x.master) * 1000));
    return { frames: w.length, maxMs: Math.max(...abs), meanMs: abs.reduce((s, v) => s + v, 0) / (abs.length || 1), rawArrivalMaxMs: rawMax, shownRates: [...new Set(w.map((x) => x.rate))], clockRates: [Math.min(...w.map((x) => x.clockRate)), Math.max(...w.map((x) => x.clockRate))], src: w[0]?.src }`)
  check('4 s of play: picture within 25 ms of the null-device master on every displayed frame after 1 s', a && a.frames > 100 && a.maxMs <= 25 && a.src === 'null', a)
  check('the speed trim stays within 1 +- 5 % and the state shows rate 1', a && a.clockRates[0] >= 0.95 - 1e-9 && a.clockRates[1] <= 1.05 + 1e-9 && a.shownRates.length === 1 && a.shownRates[0] === 1, a)

  // 3. Locate +6 s while playing: one seek, within 100 ms.
  const before = await app.ev(`return window.__r13.frames.at(-1)?.master ?? 0`)
  const target = Math.round((before + 6) * 48000)
  await app.ev(`window.__r13.start(); return true`)
  await transport({ action: 'locate', position: target })
  await wait(1200)
  const j = await app.ev(`const st = window.__r13; const r = st.reps; const minOff = Math.min(...r.map((x) => x.at - x.rt));
    const masterAt = (t) => { const svc = t - minOff; let k = -1; for (let i = 0; i < r.length; i++) if (r[i].ht <= svc) k = i; if (k < 0) return null; return (r[k].pos + (svc - r[k].ht) * 48) / 48000 };
    const f = st.frames.filter((x) => masterAt(x.t) !== null); const jumpAt = f.find((x) => x.master > ${before + 5})?.t; if (!jumpAt) return { jumped: false, n: f.length };
    const ok = f.find((x) => x.t >= jumpAt && Math.abs(x.pic - x.master) <= 0.04); const after = f.filter((x) => x.t >= jumpAt + 200);
    const worst = Math.max(...after.map((x) => Math.abs(x.pic - masterAt(x.t)) * 1000));
    return { jumped: true, recoverMs: ok ? Math.round(ok.t - jumpAt) : null, afterFrames: after.length, worstAfterMs: worst, endPic: f.at(-1).pic }`)
  check('locate +6 s while playing: the picture is there within 100 ms and then stays within 25 ms', j?.jumped && j.recoverMs !== null && j.recoverMs <= 100 && j.afterFrames > 50 && j.worstAfterMs <= 25, j)

  // 4. Stop: picture pauses at the master's stop position.
  await transport({ action: 'stop' })
  const paused = await poll(`return window.__mmPreview.getState().playing ? null : true`, 3000)
  await wait(400)
  const s = await app.ev(`window.__r13.stop(); const s = window.__r13.last; return { paused: !window.__mmPreview.getState().playing, pic: window.__mmPreview.now(), master: (s.samplePosition - s.outputLatencySamples) / 48000, playingReport: s.playing }`)
  check('stop: the picture pauses at the master stop position (within one frame)', paused && s && s.paused && s.playingReport === false && Math.abs(s.pic - s.master) <= 1 / 30 + 1e-6, s)
  await app.shot(path.join(shotsDir, `r13-follow-stopped-mirage-${size}.png`))
  writeFileSync(path.join(shotsDir, 'r13-transport-follower.json'), JSON.stringify({ dark, play: a, locate: j, stop: s }, null, 2))
} catch (e) { check('no exception', false, String(e?.stack ?? e)) }
await app.stop()

const failed = results.filter((r) => !r.pass).length
console.log(`${results.length - failed}/${results.length} ${failed ? 'FAILED' : 'ALL PASS'}`)
process.exit(failed ? 1 : 0)
