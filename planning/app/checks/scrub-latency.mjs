// check: oneoff owner=scrub-latency retire-after=never
// In-app scrub latency: <video> proxy vs MMFC frame cache (RESEARCH-in-app-scrub-latency-frame-cache, 3514kb).
// Run: npm run cache:bench -- --part scrub [--mode video|mmfc|both] [--sizes 540,1080] [--rounds 3] [--seconds 8] [--port 9385] [--tag t]
// HARNESS ONLY, no product code: the isolated app (lib/fresh.mjs: MONTAGE_USER_DATA under %TEMP%\mm-h1, MM_TEST_HOOKS=1) gets a
// fixed <video> or <canvas> laid over its window through CDP; nothing is registered with the app or saved.
// Media: a 1920x1080 30 fps testsrc2 + temporal noise 6 (as cache:bench) FFV1 reference, then
//   video  the H.264 proxy with the exact src/main/proxies.ts make() args (proxyScale + libx264 veryfast fastdecode crf26 g12 vfr
//          faststart threads 2); PROXY_SHORT is 540 for the 540p row and 1080 for the 1080p row (same args, no downscale).
//   mmfc   the 3514k MMFC prototype container (zstd-1 per frame + frame index + crc32), yuv420p and rgba, same scale.
// Timing, both paths, measured in the app window with performance.now():
//   video  `currentTime =` -> requestVideoFrameCallback (the rendering step that shows the new frame); `seeked` also recorded.
//   mmfc   request -> fetch from a harness-only 127.0.0.1 HTTP server in THIS Node process (reads + crc + zstd-decompresses the
//          frame per request, nothing cached) -> draw (yuv420p: new VideoFrame(I420) + drawImage; rgba: putImageData) ->
//          first requestAnimationFrame after the draw (the rendering step that commits the canvas).
//          The app CSP (connect-src 'self') blocks the loopback fetch, so this harness session sets Page.setBypassCSP and reloads
//          the window first (harness only). A product cache would use Electron IPC instead of loopback HTTP.
// Patterns per size, `rounds` rounds each: forward step (+1 frame, 30 steps), backward step (-1 frame, 30 steps), random seek
// (12 seeded positions), backward drag (2 s = 60 updates at 30 updates/s, a new target every 33.3 ms without waiting; per update:
// shown or skipped, latency of the shown ones). Frame accuracy: the frame shown is checked against the target.
// Results: planning/reports/scrub-latency-video.json, scrub-latency-mmfc.json (+ .md). Temp media in %TEMP%\mm-scrub-latency.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { closeSync, existsSync, mkdirSync, openSync, readSync, renameSync, statSync, writeFileSync, writeSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { startFresh, wait } from './lib/fresh.mjs'

const root = process.cwd()
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d }
const MODE = arg('mode', 'both')
const SIZES = arg('sizes', '540,1080').split(',').map(Number)
const ROUNDS = Number(arg('rounds', '3'))
const fps = 30
const SECONDS = Number(arg('seconds', '8'))
const FRAMES = SECONDS * fps
const port = Number(arg('port', '9385'))
const tag = arg('tag', null)
const FF = [path.join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), path.join(root, 'dist', 'win-unpacked', 'resources', 'ffmpeg', 'ffmpeg.exe')].find(existsSync)
if (!FF) { console.error('No self-built ffmpeg found (vendor/ffmpeg or dist).'); process.exit(1) }
if (typeof zlib.zstdCompressSync !== 'function') { console.error(`Node ${process.version} has no zlib zstd.`); process.exit(1) }
const tmp = path.join(os.tmpdir(), 'mm-scrub-latency')
mkdirSync(tmp, { recursive: true })

const run = (args, stdout = 'ignore') => {
  const p = spawn(FF, ['-hide_banner', '-nostdin', '-y', ...args], { stdio: ['ignore', stdout, 'pipe'], windowsHide: true })
  let err = ''
  p.stderr.on('data', (d) => { err = (err + d).slice(-4000) })
  return { p, done: new Promise((res) => p.on('close', (code) => res({ code, err }))) }
}
const must = async (r, what) => { const x = await r.done; if (x.code !== 0) throw new Error(`${what}: ${x.err.trim().split(/\r?\n/).slice(-2).join(' | ')}`) }
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.floor(s.length / 2)].toFixed(1) : null }
const p95 = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)].toFixed(1) : null }

// ---------- media ----------
// src/main/proxies.ts proxyScale(false) with PROXY_SHORT = S.
const proxyScale = (S) => { const side = (dim) => `trunc(min(${S}\\,${dim})/2)*2`; return `scale=w=if(gt(ih\\,iw)\\,${side('iw')}\\,-2):h=if(gt(ih\\,iw)\\,-2\\,${side('ih')}):flags=bilinear` }
const ref = path.join(tmp, `ref-${SECONDS}s.mkv`)
if (!existsSync(ref)) await must(run(['-f', 'lavfi', '-i', `testsrc2=size=1920x1080:rate=${fps}:duration=${SECONDS}`, '-vf', 'noise=alls=6:allf=t,format=yuv420p', '-c:v', 'ffv1', '-level', '3', '-slices', '16', ref]), 'reference')
const h264 = (S) => path.join(tmp, `proxy-h264-${S}p-${SECONDS}s.mp4`)
const mmfc = (S, pix) => path.join(tmp, `mmfc-${S}p-${pix}-${SECONDS}s.mmfc`)
const dims = (S) => [Math.round((S * 16) / 9 / 2) * 2, S]

async function makeH264(S) {
  const out = h264(S)
  if (existsSync(out)) return
  const part = `${out}.part.mp4`
  await must(run(['-i', ref, '-an', '-sn', '-dn', '-vf', `${proxyScale(S)},format=yuv420p,setsar=1`,
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'fastdecode', '-crf', '26', '-g', '12', '-keyint_min', '12', '-sc_threshold', '0',
    '-fps_mode', 'vfr', '-movflags', '+faststart', '-threads', '2', part]), `h264 ${S}p`)
  renameSync(part, out)
}

// MMFC0001 as written by cache-bench.mjs: [magic 8][manifest len u32][manifest][frames][index: u64 off,u32 len,u32 crc per frame][index off u64][magic 8]
const MAGIC = Buffer.from('MMFC0001')
async function makeMmfc(S, pix) {
  const out = mmfc(S, pix)
  if (existsSync(out)) return
  const [W, H] = dims(S), fb = pix === 'rgba' ? W * H * 4 : (W * H * 3) / 2
  const r = run(['-i', ref, '-vf', `${proxyScale(S)},format=${pix}`, '-f', 'rawvideo', '-pix_fmt', pix, '-'], 'pipe')
  const part = `${out}.part`, fd = openSync(part, 'w')
  const manifest = Buffer.from(JSON.stringify({ v: 1, w: W, h: H, pix, fps, frames: FRAMES, codec: 'zstd-1', crc: 'crc32', timing: { base: `1/${fps}` }, colour: { primaries: 'bt709', transfer: 'bt709', range: 'tv' } }))
  const head = Buffer.alloc(12); MAGIC.copy(head); head.writeUInt32LE(manifest.length, 8)
  writeSync(fd, head); writeSync(fd, manifest)
  let off = 12 + manifest.length, n = 0, pending = Buffer.alloc(0)
  const index = Buffer.alloc(FRAMES * 16)
  for await (const chunk of r.p.stdout) {
    pending = pending.length ? Buffer.concat([pending, chunk]) : chunk
    while (pending.length >= fb && n < FRAMES) {
      const c = zlib.zstdCompressSync(pending.subarray(0, fb), { params: { [zlib.constants.ZSTD_c_compressionLevel]: 1 } })
      writeSync(fd, c)
      index.writeBigUInt64LE(BigInt(off), n * 16); index.writeUInt32LE(c.length, n * 16 + 8); index.writeUInt32LE(zlib.crc32(c), n * 16 + 12)
      off += c.length; n++
      pending = pending.subarray(fb)
    }
  }
  await must(r, `mmfc raw ${S}p ${pix}`)
  if (n !== FRAMES) throw new Error(`mmfc ${S}p ${pix}: ${n} frames, want ${FRAMES}`)
  const tail = Buffer.alloc(16); tail.writeBigUInt64LE(BigInt(off), 0); MAGIC.copy(tail, 8)
  writeSync(fd, index); writeSync(fd, tail); closeSync(fd)
  renameSync(part, out)
}
function mmfcOpen(file) {
  const fd = openSync(file, 'r'), st = statSync(file), tail = Buffer.alloc(16)
  readSync(fd, tail, 0, 16, st.size - 16)
  if (!tail.subarray(8).equals(MAGIC)) throw new Error(`bad MMFC tail: ${file}`)
  const head = Buffer.alloc(12); readSync(fd, head, 0, 12, 0)
  const man = Buffer.alloc(head.readUInt32LE(8)); readSync(fd, man, 0, man.length, 12)
  const manifest = JSON.parse(man.toString())
  const index = Buffer.alloc(manifest.frames * 16); readSync(fd, index, 0, index.length, Number(tail.readBigUInt64LE(0)))
  return { fd, manifest, index, bytes: st.size }
}

const doVideo = MODE === 'video' || MODE === 'both', doMmfc = MODE === 'mmfc' || MODE === 'both'
for (const S of SIZES) {
  if (doVideo) await makeH264(S)
  if (doMmfc) { await makeMmfc(S, 'yuv420p'); await makeMmfc(S, 'rgba') }
}

// ---------- harness-only frame server ----------
const handles = new Map()
const server = createServer((req, res) => {
  const m = /^\/f\/(\d+)-(rgba|yuv420p)\/(\d+)$/.exec(req.url ?? '')
  const h = m ? handles.get(`${m[1]}-${m[2]}`) : null
  const i = m ? Number(m[3]) : -1
  if (!h || i < 0 || i >= h.manifest.frames) { res.writeHead(404, { 'access-control-allow-origin': '*' }); res.end(); return }
  const t0 = process.hrtime.bigint()
  const off = Number(h.index.readBigUInt64LE(i * 16)), len = h.index.readUInt32LE(i * 16 + 8), crc = h.index.readUInt32LE(i * 16 + 12)
  const b = Buffer.alloc(len); readSync(h.fd, b, 0, len, off)
  if (zlib.crc32(b) !== crc) { res.writeHead(500, { 'access-control-allow-origin': '*' }); res.end('crc'); return }
  const d = zlib.zstdDecompressSync(b)
  const ms = Number(process.hrtime.bigint() - t0) / 1e6
  res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': d.length, 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-dec-ms, x-frame', 'x-dec-ms': ms.toFixed(2), 'x-frame': String(i) })
  res.end(d)
})

// ---------- one persistent CDP session on the app window ----------
async function session(appPort) {
  const targets = await (await fetch(`http://127.0.0.1:${appPort}/json`, { signal: AbortSignal.timeout(3000) })).json()
  const pages = targets.filter((t) => t.type === 'page' && t.url.startsWith('file:') && !t.url.includes('#text-worker'))
  const t = pages.find((x) => !/picker|#view|#popout|[?&]view=/i.test(x.url) && !/picker/i.test(x.title)) ?? pages[0]
  if (!t) throw new Error('no app window')
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  let id = 0
  const pending = new Map()
  const send = (method, params = {}) => new Promise((resolve) => { const k = ++id; pending.set(k, resolve); ws.send(JSON.stringify({ id: k, method, params })) })
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
    if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true })
  }
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('DevTools connection failed')) })
  const ev = async (body, ms = 60000) => {
    const r = await Promise.race([send('Runtime.evaluate', { expression: `(async () => {\n${body}\n})()`, awaitPromise: true, returnByValue: true }), new Promise((_, j) => setTimeout(() => j(new Error('evaluate timeout')), ms))])
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? r.result.exceptionDetails.text)
    return r.result?.result?.value
  }
  return { send, ev, close: () => ws.close() }
}

// ---------- plans ----------
function plans(r) {
  let s = 12345 + r
  const rnd = []
  for (let i = 0; i < 12; i++) { s = (s * 1103515245 + 12345) % 2147483648; rnd.push(s % FRAMES) }
  const fwd = 60 + 40 * r, back = 200 - 40 * r
  return {
    forward: { warm: fwd - 1, list: Array.from({ length: 30 }, (_, i) => fwd + i) },
    backward: { warm: back + 1, list: Array.from({ length: 30 }, (_, i) => back - i) },
    random: { warm: 0, list: rnd },
    drag: { warm: 221 - 10 * r, list: Array.from({ length: 60 }, (_, i) => 220 - 10 * r - i) }
  }
}

// Page code shared by both paths. __slShow(f) -> { f, ms, got, ... } for one step; __slDrag(list) -> { sets, shown }.
const PAGE_COMMON = `
const fps = ${fps};
window.__slOverlay = (el) => { for (const id of ['__slv', '__slc']) document.getElementById(id)?.remove(); el.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:540px;z-index:2147483647;background:#000'; document.body.appendChild(el) };
window.__slTick = async (T0, k) => { const target = T0 + (k * 1000) / fps; while (performance.now() < target) await new Promise((r) => setTimeout(r, 1)) };`

const PAGE_VIDEO = (url) => `${PAGE_COMMON}
const v = document.createElement('video'); v.id = '__slv'; v.muted = true; v.preload = 'auto'; v.src = ${JSON.stringify(url)};
window.__slOverlay(v);
await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('video error ' + (v.error && v.error.code))); setTimeout(() => rej(new Error('video load timeout')), 15000) });
window.__slShow = (f) => new Promise((res) => {
  const t0 = performance.now(); let seeked = null;
  const onSeeked = () => { seeked = performance.now() - t0 };
  v.addEventListener('seeked', onSeeked, { once: true });
  const to = setTimeout(() => { v.removeEventListener('seeked', onSeeked); res({ f, timeout: true, seekedMs: seeked }) }, 3000);
  v.requestVideoFrameCallback((now, m) => { clearTimeout(to); res({ f, ms: performance.now() - t0, seekedMs: seeked, got: Math.round(m.mediaTime * fps) }) });
  v.currentTime = (f + 0.5) / fps;
});
window.__slDrag = async (list) => {
  const sets = [], shown = []; let on = true;
  const cb = (now, m) => { shown.push({ t: performance.now(), f: Math.round(m.mediaTime * fps) }); if (on) v.requestVideoFrameCallback(cb) };
  v.requestVideoFrameCallback(cb);
  const T0 = performance.now();
  for (let k = 0; k < list.length; k++) { await window.__slTick(T0, k); sets.push({ k, f: list[k], t: performance.now() }); v.currentTime = (list[k] + 0.5) / fps }
  await new Promise((r) => setTimeout(r, 2000)); on = false;
  return { sets, shown };
};
return { w: v.videoWidth, h: v.videoHeight, duration: v.duration, ua: navigator.userAgent };`

const PAGE_MMFC = (base, W, H, pix) => `${PAGE_COMMON}
const W = ${W}, H = ${H}, pix = ${JSON.stringify(pix)}, base = ${JSON.stringify(base)};
const c = document.createElement('canvas'); c.id = '__slc'; c.width = W; c.height = H; window.__slOverlay(c);
const ctx = c.getContext('2d', { alpha: false });
const draw = (b) => {
  if (pix === 'yuv420p') { const vf = new VideoFrame(new Uint8Array(b), { format: 'I420', codedWidth: W, codedHeight: H, timestamp: 0 }); ctx.drawImage(vf, 0, 0); vf.close() }
  else ctx.putImageData(new ImageData(new Uint8ClampedArray(b), W, H), 0, 0);
};
const raf = () => new Promise((r) => requestAnimationFrame(() => r(performance.now())));
let drawn = -1;
window.__slShow = async (f) => {
  const t0 = performance.now();
  const r = await fetch(base + f, { cache: 'no-store' }); if (!r.ok) return { f, error: 'http ' + r.status };
  const b = await r.arrayBuffer(); const t1 = performance.now();
  draw(b); const t2 = performance.now();
  const t3 = await raf();
  return { f, ms: t3 - t0, fetchMs: t1 - t0, drawMs: t2 - t1, decMs: Number(r.headers.get('x-dec-ms')), got: Number(r.headers.get('x-frame')) };
};
window.__slDrag = async (list) => {
  const sets = [], shown = [], jobs = []; let last = -1;
  const T0 = performance.now();
  for (let k = 0; k < list.length; k++) {
    await window.__slTick(T0, k); const t = performance.now(); sets.push({ k, f: list[k], t });
    jobs.push((async () => {
      const r = await fetch(base + list[k], { cache: 'no-store' }); const b = await r.arrayBuffer();
      if (k <= last) return; // a newer target is already on screen: this one is skipped
      last = k; draw(b); const tt = await raf();
      if (last === k) shown.push({ t: tt, f: Number(r.headers.get('x-frame')) }); // else overdrawn before it was committed
    })());
  }
  await Promise.all(jobs);
  return { sets, shown };
};
const probe = await fetch(base + 0, { cache: 'no-store' }).then((r) => r.status).catch((e) => String(e));
return { w: W, h: H, pix, probe, videoFrame: typeof VideoFrame, ua: navigator.userAgent };`

// ---------- measurement ----------
async function measure(s, label) {
  const rows = { forward: [], backward: [], random: [], drag: [] }
  for (let r = 0; r < ROUNDS; r++) {
    const P = plans(r)
    for (const k of ['forward', 'backward', 'random']) {
      const got = await s.ev(`await window.__slShow(${P[k].warm}); await new Promise((r) => setTimeout(r, 300)); const out = []; for (const f of ${JSON.stringify(P[k].list)}) { out.push(await window.__slShow(f)); await new Promise((r) => setTimeout(r, 30)) } return out`, 180000)
      // A target equal to the frame already on screen presents no new frame (<video> never calls rVFC): marked, not a failure.
      got.forEach((x, i) => { x.repeat = x.f === (i ? P[k].list[i - 1] : P[k].warm) })
      rows[k].push(...got)
    }
    await s.ev(`await window.__slShow(${P.drag.warm}); await new Promise((r) => setTimeout(r, 300)); return true`)
    const d = await s.ev(`return await window.__slDrag(${JSON.stringify(P.drag.list)})`, 60000)
    rows.drag.push({ round: r, ...d })
  }
  const out = []
  for (const k of ['forward', 'backward', 'random']) {
    const xs = rows[k], ok = xs.filter((x) => x.ms != null)
    const row = { label, pattern: k, n: xs.length, median: median(ok.map((x) => x.ms)), p95: p95(ok.map((x) => x.ms)), max: ok.length ? +Math.max(...ok.map((x) => x.ms)).toFixed(1) : null, timeouts: xs.filter((x) => x.timeout).length, repeatTargets: xs.filter((x) => x.repeat).length, repeatTimeouts: xs.filter((x) => x.repeat && x.timeout).length, errors: xs.filter((x) => x.error).length, frameExact: ok.filter((x) => x.got === x.f).length }
    if (ok.some((x) => x.seekedMs != null)) { row.seekedMedian = median(ok.filter((x) => x.seekedMs != null).map((x) => x.seekedMs)); row.seekedP95 = p95(ok.filter((x) => x.seekedMs != null).map((x) => x.seekedMs)) }
    if (ok.some((x) => x.fetchMs != null)) Object.assign(row, { fetchMedian: median(ok.map((x) => x.fetchMs)), fetchP95: p95(ok.map((x) => x.fetchMs)), drawMedian: median(ok.map((x) => x.drawMs)), serverDecMedian: median(ok.map((x) => x.decMs)) })
    row.samples = xs.map((x) => (x.ms != null ? +x.ms.toFixed(1) : null))
    out.push(row)
  }
  // drag: an update counts as shown when its frame reached the screen; latency = update -> that rendering step.
  const lat = [], settle = []
  let updates = 0, shownN = 0, exactLast = 0
  for (const d of rows.drag) {
    updates += d.sets.length
    const seen = new Map()
    for (const sh of d.shown) { const st = d.sets.find((x) => x.f === sh.f && x.t <= sh.t); if (st && !seen.has(st.k)) seen.set(st.k, sh.t - st.t) }
    shownN += seen.size
    lat.push(...seen.values())
    const lastSet = d.sets.at(-1)
    if (seen.has(lastSet.k)) { exactLast++; settle.push(seen.get(lastSet.k)) }
  }
  out.push({ label, pattern: 'drag', n: updates, shown: shownN, shownPct: +((100 * shownN) / updates).toFixed(0), median: median(lat), p95: p95(lat), max: lat.length ? +Math.max(...lat).toFixed(1) : null, finalFrameShown: `${exactLast}/${rows.drag.length}`, finalSettleMedian: median(settle) })
  for (const r of out) console.log(JSON.stringify({ ...r, samples: undefined }))
  return out
}

const meta = { generated: new Date().toISOString(), tool: 'npm run cache:bench -- --part scrub', seconds: SECONDS, frames: FRAMES, fps, rounds: ROUNDS, source: 'testsrc2 1920x1080 + noise=alls=6:allf=t, FFV1 reference', quiet: existsSync(path.join(root, 'planning', 'QUIET')), cpu: os.cpus()[0]?.model, threads: os.cpus().length, node: process.version, ffmpeg: path.relative(root, FF), display: '960x540 CSS overlay in the app window' }
const app = await startFresh({ port, args: ['--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] })
const video = [], cache = []
try {
  if (doVideo) {
    const s = await session(port)
    for (const S of SIZES) {
      const info = await s.ev(PAGE_VIDEO('file:///' + h264(S).replace(/\\/g, '/')), 30000)
      meta.ua = info.ua
      console.log(JSON.stringify({ video: S, info: { ...info, ua: undefined }, bytes: statSync(h264(S)).size }))
      for (const r of await measure(s, `<video> H.264 proxy args ${info.w}x${info.h}`)) video.push({ size: S, bytes: statSync(h264(S)).size, ...r })
    }
    await s.ev(`document.getElementById('__slv')?.remove(); return true`).catch(() => null)
    s.close()
    const out = { meta: { ...meta, path: '<video> currentTime -> requestVideoFrameCallback', proxyArgs: 'src/main/proxies.ts make(): proxyScale(PROXY_SHORT=size),format=yuv420p,setsar=1 libx264 veryfast fastdecode crf26 g12 keyint_min12 sc_threshold0 vfr +faststart threads2' }, results: video }
    writeFileSync(path.join(root, 'planning', 'reports', `scrub-latency-video${tag ? `-${tag}` : ''}.json`), JSON.stringify(out, null, 1))
  }
  if (doMmfc) {
    await new Promise((r) => server.listen(0, '127.0.0.1', r))
    const sport = server.address().port
    let s = await session(port)
    await s.send('Page.enable')
    await s.send('Page.setBypassCSP', { enabled: true })
    await s.send('Page.reload', {})
    let up = false
    for (let i = 0; i < 60 && !up; i++) { await wait(1000); up = (await s.ev(`return document.readyState === 'complete' && typeof window.api?.getSettings === 'function'`, 5000).catch(() => false)) === true }
    if (!up) throw new Error('app window did not come back after the CSP-bypass reload')
    await wait(3000)
    for (const S of SIZES) for (const pix of ['yuv420p', 'rgba']) {
      const h = mmfcOpen(mmfc(S, pix))
      handles.set(`${S}-${pix}`, h)
      const [W, H] = dims(S)
      const info = await s.ev(PAGE_MMFC(`http://127.0.0.1:${sport}/f/${S}-${pix}/`, W, H, pix), 30000)
      meta.ua = info.ua
      console.log(JSON.stringify({ mmfc: S, pix, info: { ...info, ua: undefined }, bytes: h.bytes }))
      if (info.probe !== 200) throw new Error(`frame server not reachable from the app window: ${info.probe}`)
      for (const r of await measure(s, `MMFC zstd-1 ${pix} ${W}x${H} (${pix === 'yuv420p' ? 'VideoFrame I420 + drawImage' : 'putImageData'})`)) cache.push({ size: S, pix, bytes: h.bytes, ...r })
      closeSync(h.fd); handles.delete(`${S}-${pix}`)
    }
    s.close()
    const out = { meta: { ...meta, path: 'loopback fetch (harness server: read + crc32 + zstd decompress per request) -> draw -> first rAF' }, results: cache }
    writeFileSync(path.join(root, 'planning', 'reports', `scrub-latency-mmfc${tag ? `-${tag}` : ''}.json`), JSON.stringify(out, null, 1))
  }
} finally {
  await app.stop()
  server.close()
}

let md = `# scrub latency${tag ? ` ${tag}` : ''}\n\n\`${JSON.stringify(meta)}\`\n\n| Path | Size | Pattern | n | median ms | p95 ms | max ms | exact frame | timeouts/skipped | extra |\n|---|---|---|---|---|---|---|---|---|---|\n`
for (const r of [...video, ...cache]) {
  const extra = r.pattern === 'drag' ? `final frame shown ${r.finalFrameShown}, settle median ${r.finalSettleMedian} ms` : r.fetchMedian != null ? `fetch ${r.fetchMedian}/${r.fetchP95} ms, server read+decompress ${r.serverDecMedian} ms, draw ${r.drawMedian} ms` : r.seekedMedian != null ? `seeked ${r.seekedMedian}/${r.seekedP95} ms` : ''
  md += `| ${r.label} | ${r.size}p | ${r.pattern} | ${r.n} | ${r.median} | ${r.p95} | ${r.max} | ${r.pattern === 'drag' ? '-' : `${r.frameExact}/${r.n}`} | ${r.pattern === 'drag' ? `${r.n - r.shown} skipped (${r.shownPct}% shown)` : `${r.timeouts + r.errors}${r.repeatTargets ? ` (${r.repeatTimeouts} of them on ${r.repeatTargets} repeat targets = same frame)` : ''}`} | ${extra} |\n`
}
writeFileSync(path.join(root, 'planning', 'reports', `scrub-latency${tag ? `-${tag}` : ''}.md`), md)
console.log(md)
