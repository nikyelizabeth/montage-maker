// check: oneoff owner=codec-headroom retire-after=never
// Item 39: audio-engine headroom while previewing (RESEARCH-codec-sources-noprop-dll-headroom, 3514ec2 CP3).
// Run: npm run codec:interop -- --headroom [--seconds 60] [--port 9381] [--tag <name>]
// Isolated app (lib/fresh.mjs: MONTAGE_USER_DATA under %TEMP%\mm-h1, MM_TEST_HOOKS=1), audio engine on the realtime null
// clock (window.api.audio.debugNull(2, { realtime: true }), as combined-e2e-journey step 11). For each case the transport
// plays N seconds and the engine counters from the play/stop replies are read (callbackOverruns, lateCommands, missingFrames,
// cpuPeak) plus device xruns from transport reports. Renderer load per case:
//   none          : no video (baseline)
//   h264-proxy    : a 720p x264 file made with the exact proxies.ts make() args, looped in a <video> inside the app window
//                   (the decode the editor preview does today); dropped frames from getVideoPlaybackQuality()
//   utvideo-dec   : Chromium cannot play UT Video (codec:interop §8), so a UT Video 720p proxy can only be previewed through
//                   an FFmpeg decode: FFmpeg decodes it at realtime (-re) to null next to the app (what a frame server would add)
//   dnxhr-dec     : the same for a DNxHR SQ 720p proxy
// Renderer jank: requestAnimationFrame gaps > 50 ms in the app window during the run.
// Nothing in the product changes; proxies are made in a temp folder and never registered with the app.
// 3514ec3 CP3: --song <tracks> (default 8; 0 = empty graph as in 3514ec2) loads a real song into the engine before each case: N
// stereo 48 kHz WAV stems (made by FFmpeg in the temp folder), one audio track each with EQ + compressor (+ reverb on every other
// track), synced through window.api.audio.playback.sync exactly as the Music Studio does (section + mediaKey -> path refs).
// --real-device <id or part of the name, e.g. Focusrite> [--real-backend wasapi-shared] [--real-buffer 512] opens a real output
// through audio.devices + audio.open (as combined-e2e-journey openAudio) instead of the null clock. Run it through planning/hw.ps1
// (check planning/app/checks/codec-headroom.mjs ...) so the hardware lock is held, and in QUIET mode for a quiet result.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { startFresh, wait } from './lib/fresh.mjs'

const root = process.cwd()
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const SECONDS = Number(arg('seconds', '60'))
const tag = arg('tag', 'headroom')
const port = Number(arg('port', '9381'))
const FF = [path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), path.join(root, 'dist', 'win-unpacked', 'resources', 'ffmpeg', 'ffmpeg.exe')].find(existsSync)
if (!FF) { console.error('No self-built ffmpeg found.'); process.exit(1) }
const dir = path.join(os.tmpdir(), 'mm-codec-headroom')
mkdirSync(dir, { recursive: true })
const ff = (args) => spawnSync(FF, ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8', timeout: 300000, windowsHide: true })
const must = (r, what) => { if (r.status !== 0) { console.error(`${what} FAILED: ${(r.stderr || '').trim().split(/\r?\n/).slice(-2).join(' | ')}`); process.exit(1) } }

// ---------- media (720p = the proxy size; SECONDS long; moving content so every frame decodes) ----------
const src = ['-f', 'lavfi', '-i', `testsrc2=size=1280x720:rate=30:duration=${SECONDS}`]
const h264 = path.join(dir, `proxy-x264-${SECONDS}s.mp4`)
const utv = path.join(dir, `proxy-utvideo-${SECONDS}s.mkv`)
const dnx = path.join(dir, `proxy-dnxhr-sq-${SECONDS}s.mov`)
if (!existsSync(h264)) must(ff([...src, '-vf', 'format=yuv420p,setsar=1', '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', '26', '-g', '12', '-keyint_min', '12', '-sc_threshold', '0', '-movflags', '+faststart', '-threads', '2', h264]), 'x264 proxy')
if (!existsSync(utv)) must(ff([...src, '-c:v', 'utvideo', '-pix_fmt', 'yuv422p', utv]), 'utvideo proxy')
if (!existsSync(dnx)) must(ff([...src, '-c:v', 'dnxhd', '-profile:v', 'dnxhr_sq', '-pix_fmt', 'yuv422p', dnx]), 'dnxhr proxy')

// ---------- song (3514ec3 CP3) ----------
const TRACKS = Number(arg('song', '8'))
const REAL_DEVICE = arg('real-device', '')
const REAL_BACKEND = arg('real-backend', 'wasapi-shared')
const REAL_BUFFER = Number(arg('real-buffer', '512'))
const SONG_SECONDS = SECONDS + 10
const RATE = 48000
const stems = []
for (let i = 0; i < TRACKS; i++) {
  const f = 110 * (1 + i * 0.5)
  const stem = path.join(dir, `stem-${i + 1}-${SONG_SECONDS}s.wav`)
  // Moving content (tone + noise, different per channel/track) so every block is real work, never silence.
  if (!existsSync(stem)) must(ff(['-f', 'lavfi', '-i', `aevalsrc=0.15*sin(2*PI*${f}*t)*(0.6+0.4*sin(2*PI*${0.5 + i * 0.1}*t))+0.03*(random(${i * 2})-0.5)|0.15*sin(2*PI*${f * 1.5}*t)+0.03*(random(${i * 2 + 1})-0.5):s=${RATE}:d=${SONG_SECONDS}`, '-c:a', 'pcm_s16le', stem]), `stem ${i + 1}`)
  stems.push(stem)
}
const ins = (id, type, mix, params) => ({ id, type, bypass: false, mix, params })
const section = {
  version: 1, sampleRate: RATE, tempoMap: [{ tick: 0, bpm: 120 }], timeSigMap: [{ bar: 1, num: 4, den: 4 }], master: { gainDb: -6 }, markers: [],
  sources: stems.map((p, i) => ({ id: `s${i + 1}`, ref: p, name: path.basename(p), duration: SONG_SECONDS, channels: 2, sampleRate: RATE })),
  tracks: stems.map((_, i) => ({
    id: `t${i + 1}`, type: 'audio', name: `Stem ${i + 1}`, gainDb: -6, pan: 0, mute: false, solo: false,
    clips: [{ id: `c${i + 1}`, media: { kind: 'music', id: `s${i + 1}` }, sourceStart: 0, length: SONG_SECONDS * RATE, start: 0, anchor: 'absolute', gainDb: 0, fadeIn: 0, fadeOut: 0 }],
    inserts: [
      ins(`eq${i + 1}`, 'eq', 1, [100, 2, 0.7, 400, -2, 1, 2500, 1.5, 1, 8000, 1, 0.7]),
      ins(`cp${i + 1}`, 'compressor', 1, [-18, 3, 10, 120, 6, 0]),
      ...(i % 2 === 0 ? [ins(`rv${i + 1}`, 'reverb', 0.25, [0.5, 0.5, 1])] : [])
    ]
  }))
}
const refs = Object.fromEntries(stems.map((p, i) => [`music:s${i + 1}`, p]))
const openAudioJs = REAL_DEVICE
  ? `await window.api.audio.close().catch(() => null)
    const want = ${JSON.stringify(REAL_DEVICE)}, backend = ${JSON.stringify(REAL_BACKEND)}
    const l = await window.api.audio.devices(backend, true)
    const outs = l?.value?.outputs ?? []
    const d = outs.find((x) => x.id === want) ?? outs.find((x) => String(x.name ?? '').toLowerCase().includes(want.toLowerCase()))
    if (!d) return { ok: false, error: 'real device not found', backend, outputs: outs.map((x) => ({ id: x.id, name: x.name })) }
    const r = await window.api.audio.open({ backend, outputId: d.id, sampleRate: ${RATE}, bufferFrames: ${REAL_BUFFER} })
    return { ...(r ?? {}), realDevice: { id: d.id, name: d.name, backend, bufferFrames: ${REAL_BUFFER} } }`
  : `await window.api.audio.close().catch(() => null); return await window.api.audio.debugNull(2, { realtime: true })`

// ---------- app ----------
const app = await startFresh({ port })
const results = []
try {
  for (let i = 0; i < 60; i++) { if (await app.ev('return !!window.api?.audio?.debugNull', 3000).catch(() => false)) break; await wait(1000) }
  const counters = (r) => { const x = r?.result ?? {}; return { callbackOverruns: x.callbackOverruns ?? null, lateCommands: x.lateCommands ?? null, missingFrames: x.missingFrames ?? null, xruns: x.xruns ?? null, blocks: x.blocks ?? null, cpuPeak: x.cpuPeak ?? null } }
  // RESEARCH-mirage-media-cache-and-intermediate: --cases a,b,... adds multi-panel loads:
  //   h264-16video : 16 looping <video> elements of the x264 proxy at 240x135 each (today's multi-panel preview path)
  //   utvideo-16dec: 16 FFmpeg UT Video decoders at realtime next to the app (what a 16-panel frame-server cache would add)
  const CASES = (arg('cases', 'none,h264-proxy,utvideo-dec,dnxhr-dec')).split(',')
  for (const kase of CASES) {
    const open = await app.ev(openAudioJs, 20000).catch((e) => ({ error: String(e) }))
    await wait(1500)
    const synced = TRACKS > 0 ? await app.ev(`const r = await window.api.audio.playback.sync(${JSON.stringify(section)}, ${JSON.stringify(refs)}); return { ok: r?.ok ?? null, error: r?.error ?? null, loaded: r?.loaded?.length ?? null, missing: r?.missing?.length ?? null, failed: r?.failed?.length ?? null }`, 120000).catch((e) => ({ ok: false, error: String(e) })) : null
    if (synced) await wait(2000)
    await app.ev(`return await window.api.audio.playback.transport({ action: 'locate', position: 0 })`).catch(() => null)
    await app.ev(`window.__hrOff?.(); window.__hrTs = []; window.__hrOff = window.api.audio.playback.onTransportState((s) => { window.__hrTs.push(s); if (window.__hrTs.length > 4000) window.__hrTs.shift() }); await window.api.audio.playback.setReports(20); return true`).catch(() => null)
    // renderer jank probe + optional <video>
    await app.ev(`
      window.__hrJank = { n: 0, gaps: 0, worst: 0 }; let last = performance.now(); window.__hrRun = true
      const tick = (t) => { const g = t - last; last = t; window.__hrJank.n++; if (g > 50) window.__hrJank.gaps++; if (g > window.__hrJank.worst) window.__hrJank.worst = g; if (window.__hrRun) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
      ${kase === 'h264-proxy' ? `const v = document.createElement('video'); v.id = '__hrVideo'; v.muted = true; v.loop = true; v.src = ${JSON.stringify('file:///' + h264.replace(/\\/g, '/'))}
      v.style.cssText = 'position:fixed;right:0;bottom:0;width:640px;height:360px;z-index:99999'; document.body.appendChild(v); await v.play()` : ''}
      ${kase === 'h264-16video' ? `for (let i = 0; i < 16; i++) { const v = document.createElement('video'); v.className = '__hrVideo16'; if (i === 0) v.id = '__hrVideo'; v.muted = true; v.loop = true; v.src = ${JSON.stringify('file:///' + h264.replace(/\\/g, '/'))}
        v.style.cssText = 'position:fixed;left:' + (i % 4) * 240 + 'px;top:' + Math.floor(i / 4) * 135 + 'px;width:240px;height:135px;z-index:99999'; document.body.appendChild(v); v.currentTime = i * 0.25; await v.play() }` : ''}
      return true`, 20000).catch((e) => ({ error: String(e) }))
    let child = null
    const kids = kase === 'utvideo-16dec' ? Array.from({ length: 16 }, () => spawn(FF, ['-hide_banner', '-nostdin', '-re', '-stream_loop', '-1', '-i', utv, '-f', 'null', '-'], { stdio: 'ignore', windowsHide: true })) : []
    if (kase === 'utvideo-dec' || kase === 'dnxhr-dec') child = spawn(FF, ['-hide_banner', '-nostdin', '-re', '-stream_loop', '-1', '-i', kase === 'utvideo-dec' ? utv : dnx, '-f', 'null', '-'], { stdio: 'ignore', windowsHide: true })
    await wait(1000)
    const started = await app.ev(`return await window.api.audio.playback.transport({ action: 'play' })`).catch((e) => ({ error: String(e) }))
    await wait(1000)
    const t0 = await app.ev(`const s = (window.__hrTs ?? []).at(-1); return s ? { samplePosition: s.samplePosition ?? null, xruns: s.xruns ?? null } : null`).catch(() => null)
    await wait(SECONDS * 1000)
    const t1 = await app.ev(`const s = (window.__hrTs ?? []).at(-1); return s ? { samplePosition: s.samplePosition ?? null, xruns: s.xruns ?? null } : null`).catch(() => null)
    const stopped = await app.ev(`return await window.api.audio.playback.transport({ action: 'stop' })`).catch((e) => ({ error: String(e) }))
    const r = await app.ev(`window.__hrRun = false; const v = document.getElementById('__hrVideo'); let q = null
      const many = [...document.querySelectorAll('.__hrVideo16')]
      if (many.length) { q = many.reduce((a, x) => { const p = x.getVideoPlaybackQuality(); return { total: a.total + p.totalVideoFrames, dropped: a.dropped + p.droppedVideoFrames, err: a.err ?? (x.error ? x.error.code : null) } }, { total: 0, dropped: 0, err: null }); many.forEach((x) => { x.pause(); x.remove() }) }
      else if (v) { const p = v.getVideoPlaybackQuality(); q = { total: p.totalVideoFrames, dropped: p.droppedVideoFrames, err: v.error ? v.error.code : null }; v.pause(); v.remove() }
      return { jank: window.__hrJank, video: q }`).catch((e) => ({ error: String(e) }))
    if (child) spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    for (const k of kids) spawnSync('taskkill', ['/PID', String(k.pid), '/T', '/F'], { stdio: 'ignore' })
    const c0 = counters(started), c1 = counters(stopped)
    const delta = Object.fromEntries(Object.keys(c0).filter((k) => k !== 'cpuPeak').map((k) => [k, c0[k] !== null && c1[k] !== null ? c1[k] - c0[k] : null]))
    const advanced = t0?.samplePosition != null && t1?.samplePosition != null ? Math.round((t1.samplePosition - t0.samplePosition) / 48) / 1000 : null
    const row = { kase, open: open?.ok ?? open, realDevice: open?.realDevice ?? null, synced, advancedSeconds: advanced, xrunsDelta: t0?.xruns != null && t1?.xruns != null ? t1.xruns - t0.xruns : null, delta, cpuPeak: c1.cpuPeak, jank: r?.jank ?? null, video: r?.video ?? null, err: started?.error ?? stopped?.error ?? r?.error ?? null }
    console.log(JSON.stringify(row))
    results.push(row)
    await app.ev(`window.__hrOff?.(); return await window.api.audio.close()`).catch(() => null)
  }
} finally { await app.stop() }

const meta = { generated: new Date().toISOString(), tag, seconds: SECONDS, ffmpeg: path.relative(root, FF), clock: REAL_DEVICE ? `real device "${REAL_DEVICE}" (${REAL_BACKEND}, ${REAL_BUFFER} frames)` : 'null clock, realtime (debugNull 2)', song: TRACKS > 0 ? `${TRACKS} stereo WAV stems x ${SONG_SECONDS} s, EQ + compressor per track, reverb on ${Math.ceil(TRACKS / 2)}` : 'empty graph', quiet: existsSync(path.join(root, 'planning', 'QUIET')), cpus: os.cpus().length, cpu: os.cpus()[0]?.model }
let md = `# codec headroom ${tag}\n\n${JSON.stringify(meta)}\n\n| Case | Played (s) | callbackOverruns | lateCommands | missingFrames | xruns | cpuPeak | rAF gaps > 50 ms (frames) | worst rAF gap ms | <video> frames / dropped |\n|---|---|---|---|---|---|---|---|---|---|\n`
for (const r of results) md += `| ${r.kase} | ${r.advancedSeconds ?? 'n/a'} | ${r.delta.callbackOverruns ?? 'n/a'} | ${r.delta.lateCommands ?? 'n/a'} | ${r.delta.missingFrames ?? 'n/a'} | ${r.xrunsDelta ?? 'n/a'} | ${r.cpuPeak ?? 'n/a'} | ${r.jank ? `${r.jank.gaps} (${r.jank.n})` : 'n/a'} | ${r.jank ? Math.round(r.jank.worst) : 'n/a'} | ${r.video ? `${r.video.total} / ${r.video.dropped}${r.video.err ? ' err ' + r.video.err : ''}` : '-'} |${r.err ? ' ' + r.err : ''}${r.synced && r.synced.ok !== true ? ` sync: ${r.synced.error}` : ''}${r.open !== true ? ` open: ${JSON.stringify(r.open).slice(0, 200)}` : ''}\n`
writeFileSync(path.join(root, 'planning', 'reports', `codec-${tag}.md`), md)
writeFileSync(path.join(root, 'planning', 'reports', `codec-${tag}.json`), JSON.stringify({ meta, results }, null, 1))
console.log(md)
