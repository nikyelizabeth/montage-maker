// check: oneoff owner=3715c1-hw-insert-ping retire-after=never
// 3715c1: real round-trip ping for a hardware insert on the Focusrite Scarlett Solo 3rd gen (owner-attended, loopback cable
// Output R -> Input 2) + a real-time bounce null/alignment test of the measured delay compensation.
// usage (via hw.ps1): node planning/app/checks/hw-insert-ping-scarlett.mjs [pings=10] [backend=wasapi-shared] [buffer=441]
// Query/open/close only; never changes drivers, gain, INST or Focusrite Control. The monitor section is muted (gain 0) during the
// bounce so the speaker pair carries nothing but the insert send (no loop through the cable). Output JSON -> planning/hw-results/.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const FRAME_JSON = 0
const encodeJson = (msg) => { const p = Buffer.from(JSON.stringify(msg)); const b = Buffer.alloc(5 + p.length); b.writeUInt32LE(p.length + 1, 0); b[4] = FRAME_JSON; p.copy(b, 5); return b }
class FrameReader {
  constructor() { this.buf = Buffer.alloc(0) }
  push(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]); const frames = []
    while (this.buf.length >= 4) { const len = this.buf.readUInt32LE(0); if (len < 1 || this.buf.length < 4 + len) break; frames.push({ type: this.buf[4], payload: this.buf.subarray(5, 4 + len) }); this.buf = this.buf.subarray(4 + len) }
    return frames
  }
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const exe = path.join(root, 'native', 'audio-service', 'build', 'Release', 'mm-audio-service.exe')
const pings = Number(process.argv[2] || 10)
const backend = process.argv[3] || 'wasapi-shared'
const wantBuffer = Number(process.argv[4] || 0)
const rate = 44100
const SEND_OUT = 2 // Output R (1-based)
const RETURN_IN = 2 // Input 2 (1-based)
const BOUNCES = Number(process.argv[5] || 3) // real-time bounces of the null/alignment test
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
if (!fs.existsSync(exe)) { console.error('missing binary', exe); process.exit(2) }

class Client {
  constructor() { this.name = `\\\\.\\pipe\\mm-audio-${randomBytes(12).toString('hex')}`; this.reader = new FrameReader(); this.waiting = new Map(); this.nextId = 1 }
  async start() {
    this.child = spawn(exe, ['--headless', '--pipe', this.name], { stdio: 'ignore', windowsHide: true })
    this.child.on('exit', (c) => { this.exitCode = c })
    for (let i = 0; i < 400; i++) {
      const sock = await new Promise((res) => { const s = net.connect(this.name); s.once('connect', () => res(s)); s.once('error', () => { s.destroy(); res(null) }) })
      if (sock) {
        this.sock = sock; sock.on('error', () => {})
        sock.on('data', (b) => { for (const f of this.reader.push(b)) {
          if (f.type !== FRAME_JSON) continue
          let v; try { v = JSON.parse(Buffer.from(f.payload).toString('utf8')) } catch { continue }
          if (!v || typeof v !== 'object' || v.type === 'event') continue
          this.waiting.get(v.id)?.(v.ok ? { ok: true, result: v.result } : { ok: false, error: v.error })
        } })
        return
      }
      await sleep(25)
    }
    throw new Error('could not connect')
  }
  req(msg, ms = 20000) {
    const id = this.nextId++
    return new Promise((res) => { const t = setTimeout(() => res({ ok: false, error: 'timeout' }), ms); this.waiting.set(id, (r) => { clearTimeout(t); res(r) }); this.sock.write(encodeJson({ ...msg, id })) })
  }
  async close() {
    try { await this.req({ type: 'shutdown' }, 2000) } catch { /* ignore */ }
    try { this.sock?.destroy() } catch { /* ignore */ }
    if (this.exitCode === undefined) { await sleep(500); try { this.child?.kill() } catch { /* ignore */ } }
  }
}
const f32 = (b64) => { const b = Buffer.from(String(b64), 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }

// = src/shared/audioRoundTrip makeImpulse(64) + the same normalised correlation as hw-scarlett-wasapi-sweep.mjs (a5)
const M = 64, imp = new Float32Array(M)
for (let k = 0; k < M; k++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * k) / (M - 1)); imp[k] = 0.5 * w * (((k * 2654435761) >>> 0) % 3 === 0 ? -1 : 1) }
let eImp = 0; for (let k = 0; k < M; k++) eImp += imp[k] * imp[k]
function analysePing(rec) {
  let best = 0, bestScore = 0, second = 0, peak = 0
  const n = Math.max(0, rec.length - M + 1), scores = new Float64Array(n)
  for (let k = 0; k < rec.length; k++) peak = Math.max(peak, Math.abs(rec[k]))
  for (let lag = 0; lag < n; lag++) { let dot = 0, ew = 0; for (let k = 0; k < M; k++) { dot += imp[k] * rec[lag + k]; ew += rec[lag + k] * rec[lag + k] } scores[lag] = ew > 1e-12 ? dot / Math.sqrt(eImp * ew) : 0; if (scores[lag] > bestScore) { bestScore = scores[lag]; best = lag } }
  for (let lag = 0; lag < n; lag++) if (Math.abs(lag - best) > M && scores[lag] > second) second = scores[lag]
  const found = bestScore >= 0.5 && second <= bestScore * 0.8
  return { found, samples: found ? best : null, confidence: +bestScore.toFixed(3), secondBest: +second.toFixed(3), recordedPeak: +peak.toFixed(4), frames: rec.length }
}
async function ping(c) {
  const t0 = Date.now()
  const first = await c.req({ type: 'measureRoundTrip', outputChannel: SEND_OUT, inputChannel: RETURN_IN }, 30000)
  if (!first.ok) return { error: first.error }
  const total = Number(first.result.frames), rec = new Float32Array(total)
  let r = first.result
  for (;;) {
    const off = Number(r.offset), n = Number(r.count)
    rec.set(f32(r.data), off)
    if (off + n >= total || n === 0) break
    const next = await c.req({ type: 'measureRoundTrip', offset: off + n }, 30000)
    if (!next.ok) return { error: next.error }
    r = next.result
  }
  return { ...analysePing(rec), sampleRate: Number(first.result.sampleRate), tookMs: Date.now() - t0 }
}

const outDir = path.join(root, 'planning', 'hw-results')
const outFile = path.join(outDir, `HW-INSERT-PING-3715c1-${backend}-${Date.now()}.json`)
const out = { suite: '3715c1-hw-insert-ping', started: new Date().toISOString(), host: os.hostname(), backend, rate, sendOutput: SEND_OUT, returnInput: RETURN_IN, pings: [], verdict: {} }
const save = () => { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(outFile, JSON.stringify(out, null, 1)) }
const c = new Client()
try {
  await c.start()
  const hello = await c.req({ type: 'hello', version: 42 })
  if (!hello.ok) throw new Error(`hello failed: ${hello.error}`)
  out.hello = hello.result
  const l = await c.req({ type: 'listDevices', backend }, 30000)
  if (!l.ok) throw new Error(`listDevices: ${l.error}`)
  const isFocus = (d) => String(d?.name || d?.id || '').toLowerCase().includes('focusrite')
  const o = (l.result?.outputs || []).find(isFocus), i = (l.result?.inputs || []).find(isFocus)
  if (!o || !i) throw new Error('Focusrite output/input not listed')
  const listed = (o.bufferSizes || o.buffers || []).filter((b) => b > 0)
  const bufferFrames = wantBuffer || listed[0] || 441
  out.device = { outputId: o.id, inputId: i.id, listedBuffers: listed, bufferFrames }
  const open = await c.req({ type: 'openDevice', backend, outputId: o.id, inputId: i.id, sampleRate: rate, bufferFrames }, 30000)
  if (!open.ok) throw new Error(`openDevice: ${open.error}`)
  out.openResult = open.result
  await sleep(1000) // let the stream settle before the first ping

  // 1) ping x N on the insert's send output / return input
  for (let k = 0; k < pings; k++) { const p = await ping(c); out.pings.push(p); console.log('ping', k + 1, JSON.stringify(p)); save(); await sleep(300) }
  const got = out.pings.filter((p) => p.found).map((p) => p.samples)
  const sorted = [...got].sort((a, b) => a - b)
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : null
  out.verdict.ping = { found: got.length, of: pings, min: sorted[0] ?? null, max: sorted[sorted.length - 1] ?? null, median, spread: sorted.length ? sorted[sorted.length - 1] - sorted[0] : null, medianMs: median === null ? null : +(median / rate * 1000).toFixed(3) }
  console.log('ping verdict', JSON.stringify(out.verdict.ping))
  if (median === null) throw new Error('no ping found the impulse')

  // 2) real-time bounce: hw track (centre pan, mono hardware insert send out 2 / return in 2, round trip = median) + dry track
  //    (hard left, same clicks). R = return only; L - R = dry only (PDC-delayed by the insert's reported latency).
  const clicks = []; let pos = 22050; for (const gap of [5003, 7321, 6113, 8929, 5507, 7741, 6619, 9103, 5839, 7057]) { clicks.push(pos); pos += gap }
  const total = pos + 22050
  const clips = clicks.map((s) => ({ start: s, length: 64, source: { kind: 'click', amp: 0.25 } }))
  const graph = { master: 1, tracks: [
    { id: 'hw', gain: 1, pan: 0, clips, inserts: [{ kind: 17, bypass: false, mix: 1, params: [SEND_OUT, RETURN_IN, median, 0, 0, 1] }] },
    { id: 'dry', gain: 1, pan: -1, clips }
  ] }
  const sg = await c.req({ type: 'setGraph', graph }); if (!sg.ok) throw new Error(`setGraph: ${sg.error}`)
  const pdc = await c.req({ type: 'getPdc' })
  const ms = await c.req({ type: 'monitorSection', gain: 0 })
  if (!ms.ok) throw new Error(`monitorSection: ${ms.error}`)
  out.bounces = []
  for (let pass = 1; pass <= BOUNCES; pass++) {
  out.bounce = { pass, clicks, total, insertParams: graph.tracks[0].inserts[0].params, pdc: pdc.ok ? pdc.result : pdc.error, monitorMute: 'ok' }
  out.bounces.push(out.bounce)
  await c.req({ type: 'transport', action: 'locate', position: 0 })
  await sleep(300)
  const arm = await c.req({ type: 'bounceArm', startSample: 0, lengthSamples: total }); if (!arm.ok) throw new Error(`bounceArm: ${arm.error}`)
  const play = await c.req({ type: 'transport', action: 'play' }); if (!play.ok) throw new Error(`play: ${play.error}`)
  const L = new Float32Array(total), R = new Float32Array(total)
  let got2 = 0, broken = false
  const t0 = Date.now()
  while (got2 < total && Date.now() - t0 < (total / rate) * 1000 + 15000) {
    await sleep(50)
    let done = false, err = null
    for (let k = 0; k < 64; k++) { // bounceRead hands out at most 4096 frames (OfflineRender::kPullFrames): drain the ring
      const rd = await c.req({ type: 'bounceRead', frames: 4096 })
      if (!rd.ok) { err = rd.error; break }
      const v = f32(rd.result.data)
      for (let q = 0; q + 1 < v.length && got2 < total; q += 2) { L[got2] = v[q]; R[got2] = v[q + 1]; got2++ }
      if (rd.result.broken) { broken = true; break }
      if (rd.result.done) { done = true; break }
      if (!rd.result.frames) break
    }
    if (err) { out.bounce.readError = err; break }
    if (broken || done) break
  }
  await c.req({ type: 'transport', action: 'stop' })
  await c.req({ type: 'bounceArm', startSample: 0, lengthSamples: 0 })
  const es = await c.req({ type: 'getEngineState' }, 5000)
  out.bounce.captured = got2; out.bounce.broken = broken; out.bounce.engine = es.ok ? { xruns: es.result.xruns, callbackOverruns: es.result.callbackOverruns } : es.error

  // analysis: dry clicks (exact single samples) vs the return (band-limited response of the same clicks)
  const dry = new Float32Array(total); let dPeak = 0, rPeak = 0
  for (let k = 0; k < total; k++) { dry[k] = L[k] - R[k]; dPeak = Math.max(dPeak, Math.abs(dry[k])); rPeak = Math.max(rPeak, Math.abs(R[k])) }
  const dryAt = []; for (let k = 0; k < total; k++) if (Math.abs(dry[k]) > dPeak * 0.5) dryAt.push(k)
  const offsets = dryAt.map((p, k) => (clicks[k] !== undefined ? p - clicks[k] : null))
  const W = 1000
  const corr = (lag) => { let s = 0; for (const p of dryAt) { const q = p + lag; if (q >= 0 && q < total) s += dry[p] * R[q] } return s }
  let bestLag = 0, best = 0; const cs = {}
  for (let lag = -W; lag <= W; lag++) { const v = corr(lag); cs[lag] = v; if (Math.abs(v) > Math.abs(best)) { best = v; bestLag = lag } }
  const a = cs[bestLag - 1] ?? 0, b = cs[bestLag], c2 = cs[bestLag + 1] ?? 0, den = a - 2 * b + c2
  const frac = den !== 0 ? 0.5 * (a - c2) / den : 0
  const perClick = dryAt.map((p) => { let bl = 0, bv = 0; for (let lag = -W; lag <= W; lag++) { const q = p + lag; if (q < 0 || q >= total) continue; if (Math.abs(R[q]) > Math.abs(bv)) { bv = R[q]; bl = lag } } return bl })
  out.bounce.analysis = {
    dryPeak: +dPeak.toFixed(5), returnPeak: +rPeak.toFixed(5), returnPeakDbfs: rPeak > 0 ? +(20 * Math.log10(rPeak)).toFixed(1) : null,
    dryClicksFound: dryAt.length, dryClickOffsets: offsets,
    alignmentLagSamples: bestLag, alignmentLagFractional: +(bestLag + frac).toFixed(3), polarity: best >= 0 ? 'same' : 'inverted',
    perClickReturnPeakLag: perClick
  }
  // null: each return window (aligned at its dry click) minus the mean aligned return response; a click that came back early or
  // late by even one sample leaves a large residual, an exactly aligned return nulls down to the converter noise
  const Wn = 256, mean = new Float64Array(2 * Wn)
  for (const p of dryAt) for (let k = -Wn; k < Wn; k++) mean[k + Wn] += (R[p + k] ?? 0) / dryAt.length
  let eRet = 0, eRes = 0
  for (const p of dryAt) for (let k = -Wn; k < Wn; k++) { const v = R[p + k] ?? 0; eRet += v * v; const d = v - mean[k + Wn]; eRes += d * d }
  out.bounce.analysis.nullResidualDb = eRet > 0 ? +(10 * Math.log10(Math.max(eRes, 1e-30) / eRet)).toFixed(1) : null
  const lagOk = Math.abs(bestLag + frac) <= 1
  const clicksOk = dryAt.length === clicks.length && new Set(offsets).size === 1
  const perClickOk = perClick.length === clicks.length && perClick.every((l) => Math.abs(l - bestLag) <= 1)
  out.bounce.verdict = { pass: lagOk && perClickOk && clicksOk && !broken && got2 === total, lagWithin1: lagOk, everyClickWithin1: perClickOk, dryClicksConsistent: clicksOk, complete: got2 === total && !broken }
  console.log('bounce', pass, JSON.stringify(out.bounce.analysis), JSON.stringify(out.bounce.verdict))
  save()
  }
  await c.req({ type: 'monitorSection', gain: 1 })
  out.verdict.bounce = { passes: out.bounces.filter((b) => b.verdict?.pass).length, of: BOUNCES }
  await c.req({ type: 'closeDevice' })
} catch (e) {
  out.error = String(e?.message || e)
  console.error('error', out.error)
} finally {
  await c.close()
}
out.finished = new Date().toISOString()
save()
console.log('wrote', outFile)
