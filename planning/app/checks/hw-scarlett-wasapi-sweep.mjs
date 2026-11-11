#!/usr/bin/env node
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
const secs = Number(process.argv[3] || (mode === 'a6' ? 600 : 60))
const onlyBackend = process.argv[4] || ''
const onlyBuffers = (process.argv[5] || '').split(',').filter(Boolean).map(Number)
const rate = 44100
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
const out = { suite: `HW-SCARLETT-2-${mode}`, started: new Date().toISOString(), host: os.hostname(), secs, rate, cells: [] }
try {
  await c.start()
  const hello = await c.req({ type: 'hello', version: 7 })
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
      if (open.ok) {
        cell.openResult = open.result
        await c.req({ type: 'testTone', on: true })
        // record path: both inputs as one stereo track (in-memory queue only; nothing written to disk)
        const rc = await c.req({ type: 'recConfigure', tracks: [[0, 1]] })
        if (rc.ok) { await c.req({ type: 'recTrack', track: 0, armed: true, gain: 1 }); const rs = await c.req({ type: 'recStart' }); cell.recStart = rs.ok ? 'ok' : rs.error } else cell.recConfigure = rc.error
        const samples = []
        let pulled = 0, dropped = 0, gaps = 0, expected = null
        const t0 = Date.now()
        while (Date.now() - t0 < secs * 1000) {
          await sleep(1000)
          const es = await c.req({ type: 'getEngineState' }, 5000)
          if (es.ok) samples.push({ t: Math.round((Date.now() - t0) / 1000), xruns: es.result.xruns, overruns: es.result.callbackOverruns, cpu: es.result.cpuLoad, peak: es.result.cpuPeak })
          if (cell.recStart === 'ok') {
            const p = await c.req({ type: 'recPull', track: 0, frames: 48000 }, 5000)
            if (p.ok) { pulled += p.result.frames || 0; dropped = p.result.dropped || dropped; if (expected !== null && p.result.frames && p.result.offset !== expected) gaps++; if (p.result.frames) expected = p.result.offset + p.result.frames }
          }
        }
        const lat = await c.req({ type: 'getLatency' })
        const rstat = cell.recStart === 'ok' ? await c.req({ type: 'recStatus' }) : null
        if (cell.recStart === 'ok') await c.req({ type: 'recStop' })
        await c.req({ type: 'testTone', on: false })
        const last = samples[samples.length - 1] || {}
        cell.result = { seconds: secs, xruns: last.xruns, callbackOverruns: last.overruns, cpuMax: Math.max(0, ...samples.map((s) => s.cpu || 0)), cpuPeakMax: Math.max(0, ...samples.map((s) => s.peak || 0)), recFramesPulled: pulled, recExpectedFrames: secs * rate, recDropped: dropped, recGaps: gaps, latency: lat.ok ? lat.result : lat.error, recStatus: rstat?.ok ? rstat.result : undefined }
        await c.req({ type: 'closeDevice' })
      }
      out.cells.push(cell)
      console.log(JSON.stringify(cell))
    }
  }
} catch (e) {
  out.error = String(e?.message || e)
} finally {
  await c.close()
}
out.finished = new Date().toISOString()
const dir = path.join(root, 'planning', 'hw-results')
fs.mkdirSync(dir, { recursive: true })
const file = path.join(dir, `HW-SCARLETT-2-${mode}-${onlyBackend || 'all'}-${Date.now()}.json`)
fs.writeFileSync(file, JSON.stringify(out, null, 1))
console.log('wrote', file)
