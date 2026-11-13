// check: oneoff owner=hw-scarlett-wasapi-sweep retire-after=never
// HW-SCARLETT-2: automated WASAPI sweep against the real Focusrite Scarlett Solo via mm-audio-service.
// usage: node --import ./test/ts-hooks.mjs planning/app/checks/hw-scarlett-wasapi-sweep.mjs <a2|a6> [secs] [backend] [buffers,comma]
// Query/open/close only; never changes drivers or Focusrite Control. Output metrics JSON -> planning/hw-results/.
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Minimal standalone framing (u32 LE length incl. type byte, type byte 0 = JSON) so plain `node` (hw.ps1 check) can run this.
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
const parseJsonPayload = (p) => { try { return { ok: true, value: JSON.parse(Buffer.from(p).toString('utf8')) } } catch { return { ok: false } } }
const validateIncoming = (v) => (v && typeof v === 'object' && typeof v.type === 'string' ? { ok: true, value: v } : { ok: false })

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const exe = path.join(root, 'native', 'audio-service', 'build', 'Release', 'mm-audio-service.exe')
const mode = process.argv[2] || 'a2'
const secs = Number(process.argv[3] || (mode === 'a6' ? 600 : mode === 'a7' ? 3600 : mode === 'probe' ? 8 : 60))
// 2c: the engine tone auto-stops after 3 s (Main.cpp setTone/toneStarted), so re-arm it every 2 s and log per-channel input levels
const toneMode = mode === 'probe' || mode === 'a7'
const onlyBackend = process.argv[4] || ''
const onlyBuffers = (process.argv[5] || '').split(',').filter(Boolean).map(Number)
const rate = 44100
const inputChannel = Number(process.env.MM_RT_INPUT || 2) // a5: 1-based input the loopback cable feeds (Output R -> Input 2)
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
          const p = parseJsonPayload(f.payload); if (!p.ok) continue
          const m = validateIncoming(p.value); if (!m.ok || m.value.type === 'event') continue
          this.waiting.get(m.value.id)?.(m.value.ok ? { ok: true, result: m.value.result } : { ok: false, error: m.value.error })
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

const isFocus = (d) => String(d?.name || d?.id || '').toLowerCase().includes('focusrite')
const c = new Client()
const outDir = path.join(root, 'planning', 'hw-results')
const outFile = path.join(outDir, `HW-SCARLETT-2-${mode}-${onlyBackend || 'all'}-${Date.now()}.json`)
const saveOut = () => { fs.mkdirSync(outDir, { recursive: true }); fs.writeFileSync(outFile, JSON.stringify(out, null, 1)) }
const out = { suite: `HW-SCARLETT-2-${mode}`, started: new Date().toISOString(), host: os.hostname(), secs, rate, cells: [] }
try {
  await c.start()
  const hello = await c.req({ type: 'hello', version: mode === 'a5' ? 10 : 7 })
  if (!hello.ok) throw new Error(`hello failed: ${hello.error}`)
  for (const backend of ['wasapi-shared', 'wasapi-exclusive']) {
    if (onlyBackend && onlyBackend !== backend) continue
    const l = await c.req({ type: 'listDevices', backend }, 30000)
    if (!l.ok) { out.cells.push({ backend, error: l.error }); continue }
    const o = (l.result?.outputs || []).find(isFocus)
    const i = (l.result?.inputs || []).find(isFocus)
    if (!o) { out.cells.push({ backend, error: 'Focusrite output not listed' }); continue }
    let buffers = (o.bufferSizes || o.buffers || []).filter((b) => b > 0)
    if (!buffers.length) buffers = backend === 'wasapi-shared' ? [441] : [132, 256, 512, 1024, 2048]
    if (onlyBuffers.length) buffers = buffers.filter((b) => onlyBuffers.includes(b))
    for (const bufferFrames of buffers) {
      const cell = { backend, bufferFrames, rate, outputId: o.id, inputId: i?.id }
      const open = await c.req({ type: 'openDevice', backend, outputId: o.id, inputId: i?.id, sampleRate: rate, bufferFrames }, 30000)
      cell.open = open.ok ? 'ok' : open.error
      if (open.ok && mode === 'a5') {
        // HW-SCARLETT-2d cp3: round trip (impulse out 1+2, record input <inputChannel>) over the Output R -> Input 2 cable
        cell.openResult = open.result
        cell.inputChannel = inputChannel
        const t0 = Date.now()
        const first = await c.req({ type: 'measureRoundTrip', inputChannel }, 30000)
        if (!first.ok) cell.error = first.error
        else {
          const total = Number(first.result.frames), rec = new Float32Array(total)
          let r = first.result
          for (;;) {
            const off = Number(r.offset), n = Number(r.count), bytes = Buffer.from(String(r.data), 'base64')
            rec.set(new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)), off)
            if (off + n >= total || n === 0) break
            const next = await c.req({ type: 'measureRoundTrip', offset: off + n }, 30000)
            if (!next.ok) { cell.error = next.error; break }
            r = next.result
          }
          const m = 64, imp = new Float32Array(m)
          for (let k = 0; k < m; k++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * k) / (m - 1)); imp[k] = 0.5 * w * (((k * 2654435761) >>> 0) % 3 === 0 ? -1 : 1) } // = makeImpulse(64)
          let eImp = 0; for (let k = 0; k < m; k++) eImp += imp[k] * imp[k]
          let best = 0, bestScore = 0, second = 0, peak = 0
          const scores = new Float64Array(Math.max(0, total - m + 1))
          for (let k = 0; k < total; k++) peak = Math.max(peak, Math.abs(rec[k]))
          for (let lag = 0; lag < scores.length; lag++) { let dot = 0, ew = 0; for (let k = 0; k < m; k++) { dot += imp[k] * rec[lag + k]; ew += rec[lag + k] * rec[lag + k] } scores[lag] = ew > 1e-12 ? dot / Math.sqrt(eImp * ew) : 0; if (scores[lag] > bestScore) { bestScore = scores[lag]; best = lag } }
          for (let lag = 0; lag < scores.length; lag++) if (Math.abs(lag - best) > m && scores[lag] > second) second = scores[lag]
          const found = bestScore >= 0.5 && second <= bestScore * 0.8
          cell.roundTrip = { found, latencySamples: found ? best : null, latencyMs: found ? +(best / rate * 1000).toFixed(2) : null, confidence: +bestScore.toFixed(3), secondBest: +second.toFixed(3), recordedPeak: +peak.toFixed(4), frames: total, tookMs: Date.now() - t0 }
        }
        await c.req({ type: 'closeDevice' })
      } else if (open.ok && mode === 'period') {
        // HW-SCARLETT-2e cp1: real callback cadence from the engine block counter (frames per callback = rate * dt / blocks)
        cell.openResult = open.result
        cell.listedBufferSizes = (o.bufferSizes || o.buffers || [])
        const s0 = await c.req({ type: 'getEngineState' }, 5000)
        const t0 = Date.now()
        await sleep(secs * 1000)
        const s1 = await c.req({ type: 'getEngineState' }, 5000)
        const dt = (Date.now() - t0) / 1000
        if (s0.ok && s1.ok) {
          const blocks = Number(s1.result.blocks) - Number(s0.result.blocks)
          cell.cadence = { seconds: +dt.toFixed(2), blocks, callbacksPerSec: +(blocks / dt).toFixed(2), framesPerCallback: blocks > 0 ? +((rate * dt) / blocks).toFixed(1) : null, intervalMs: blocks > 0 ? +((dt * 1000) / blocks).toFixed(2) : null, xruns: s1.result.xruns, callbackOverruns: s1.result.callbackOverruns }
        } else cell.error = s0.ok ? s1.error : s0.error
        await c.req({ type: 'closeDevice' })
      } else if (open.ok) {
        cell.openResult = open.result
        await c.req({ type: 'testTone', on: true })
        // record path: both inputs as one stereo track (in-memory queue only; nothing written to disk)
        const rc = await c.req({ type: 'recConfigure', tracks: [[0, 1]] })
        if (rc.ok) { await c.req({ type: 'recTrack', track: 0, armed: true, gain: 1 }); const rs = await c.req({ type: 'recStart' }); cell.recStart = rs.ok ? 'ok' : rs.error } else cell.recConfigure = rc.error
        const samples = []
        let pulled = 0, dropped = 0, gaps = 0, expected = null
        const t0 = Date.now()
        let lastState = 0, lastTone = 0
        const ch = [{ peak: 0, minWin: Infinity, wins: 0, low: 0 }, { peak: 0, minWin: Infinity, wins: 0, low: 0 }]
        const timeline = []
        let winPk = [0, 0], winStart = Date.now()
        while (Date.now() - t0 < secs * 1000) {
          await sleep(40)
          if (toneMode && Date.now() - lastTone >= 2000) { lastTone = Date.now(); await c.req({ type: 'testTone', on: true }) }
          if (cell.recStart === 'ok') {
            // recPull accepts at most 4096 frames (and the service hands out <= 4000 stereo frames): drain the queue each round, like the app does every ~40 ms
            for (let k = 0; k < 20; k++) {
              const p = await c.req({ type: 'recPull', track: 0, frames: 4096 }, 5000)
              if (!p.ok) break
              if (toneMode && p.result.frames && p.result.channels === 2) { const b = Buffer.from(p.result.data, 'base64'); const f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); for (let q = 0; q < f.length; q++) { const a = Math.abs(f[q]); if (a > winPk[q & 1]) winPk[q & 1] = a } }
              pulled += p.result.frames || 0; dropped = p.result.dropped || dropped
              if (expected !== null && p.result.frames && p.result.offset !== expected) gaps++
              if (p.result.frames) expected = p.result.offset + p.result.frames
              if (!p.result.remaining) break
            }
          }
          if (toneMode && Date.now() - winStart >= 5000) { // 5 s windows: the tone is re-armed every 2 s, so a healthy loopback shows a peak in every window
            for (let k = 0; k < 2; k++) { ch[k].peak = Math.max(ch[k].peak, winPk[k]); ch[k].minWin = Math.min(ch[k].minWin, winPk[k]); ch[k].wins++; if (winPk[k] < 0.01) ch[k].low++ }
            if (timeline.length < 800) timeline.push([Math.round((Date.now() - t0) / 1000), +winPk[0].toFixed(4), +winPk[1].toFixed(4)])
            winPk = [0, 0]; winStart = Date.now()
          }
          if (Date.now() - lastState >= 1000) {
            lastState = Date.now()
            const es = await c.req({ type: 'getEngineState' }, 5000)
            if (es.ok) samples.push({ t: Math.round((Date.now() - t0) / 1000), xruns: es.result.xruns, overruns: es.result.callbackOverruns, cpu: es.result.cpuLoad, peak: es.result.cpuPeak })
          }
        }
        const lat = await c.req({ type: 'getLatency' })
        const rstat = cell.recStart === 'ok' ? await c.req({ type: 'recStatus' }) : null
        if (cell.recStart === 'ok') await c.req({ type: 'recStop' })
        await c.req({ type: 'testTone', on: false })
        const last = samples[samples.length - 1] || {}
        cell.result = { seconds: secs, xruns: last.xruns, callbackOverruns: last.overruns, cpuMax: Math.max(0, ...samples.map((s) => s.cpu || 0)), cpuPeakMax: Math.max(0, ...samples.map((s) => s.peak || 0)), recFramesPulled: pulled, recExpectedFrames: secs * rate, recDropped: dropped, recGaps: gaps, latency: lat.ok ? lat.result : lat.error, recStatus: rstat?.ok ? rstat.result : undefined }
        if (toneMode) { const db = (v) => (v > 0 ? +(20 * Math.log10(v)).toFixed(1) : null); cell.result.inputs = ch.map((x, k) => ({ input: k + 1, peak: +x.peak.toFixed(5), peakDbfs: db(x.peak), minWindowPeakDbfs: db(x.minWin), windows: x.wins, silentWindows: x.low })); cell.result.timeline = timeline; console.log('inputs', JSON.stringify(cell.result.inputs)) }
        await c.req({ type: 'closeDevice' })
      }
      out.cells.push(cell)
      console.log(JSON.stringify(cell))
      saveOut() // incremental: a killed long run keeps every finished cell
    }
  }
} catch (e) {
  out.error = String(e?.message || e)
} finally {
  await c.close()
}
out.finished = new Date().toISOString()
saveOut()
console.log('wrote', outFile)
