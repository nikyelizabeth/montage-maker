#!/usr/bin/env node
// HW-SCARLETT-1: ask mm-audio-service listDevices for Focusrite rates/buffers (engine view).
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { FRAME_JSON, FrameReader, encodeJson, parseJsonPayload, validateIncoming } from '../../../src/shared/audioProtocol.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const exe = path.join(root, 'native', 'audio-service', 'build', 'Release', 'mm-audio-service.exe')
const needle = (process.argv[2] || 'Focusrite').toLowerCase()
const backends = ['wasapi-shared', 'wasapi-exclusive']

if (!fs.existsSync(exe)) {
  console.error('missing binary', exe)
  process.exit(2)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

class Client {
  constructor() {
    this.name = `\\\\.\\pipe\\mm-audio-${randomBytes(12).toString('hex')}`
    this.reader = new FrameReader()
    this.waiting = new Map()
    this.nextId = 1
  }
  async start() {
    this.child = spawn(exe, ['--headless', '--pipe', this.name], { stdio: 'ignore', windowsHide: true })
    this.child.on('exit', (c) => { this.exitCode = c })
    for (let i = 0; i < 400; i++) {
      const sock = await new Promise((res) => {
        const s = net.connect(this.name)
        s.once('connect', () => res(s))
        s.once('error', () => { s.destroy(); res(null) })
      })
      if (sock) {
        this.sock = sock
        sock.on('error', () => {})
        sock.on('data', (b) => {
          for (const f of this.reader.push(b)) {
            if (f.type !== FRAME_JSON) continue
            const p = parseJsonPayload(f.payload)
            if (!p.ok) continue
            const m = validateIncoming(p.value)
            if (!m.ok || m.value.type === 'event') continue
            this.waiting.get(m.value.id)?.(m.value.ok ? { ok: true, result: m.value.result } : { ok: false, error: m.value.error })
          }
        })
        return
      }
      await sleep(25)
    }
    throw new Error('could not connect')
  }
  req(msg, ms = 15000) {
    const id = this.nextId++
    return new Promise((res) => {
      const t = setTimeout(() => res({ ok: false, error: 'timeout' }), ms)
      this.waiting.set(id, (r) => { clearTimeout(t); res(r) })
      this.sock.write(encodeJson({ ...msg, id }))
    })
  }
  async close() {
    try { await this.req({ type: 'shutdown' }, 2000) } catch { /* ignore */ }
    try { this.sock?.destroy() } catch { /* ignore */ }
    if (this.exitCode === undefined) {
      await sleep(500)
      try { this.child?.kill() } catch { /* ignore */ }
    }
  }
}

const match = (d) => String(d?.name || d?.id || '').toLowerCase().includes(needle)

const c = new Client()
try {
  await c.start()
  const hello = await c.req({ type: 'hello', version: 7 })
  if (!hello.ok) throw new Error(`hello failed: ${hello.error}`)
  const out = { probe: 'engine-buffers', needle, backends: {} }
  for (const backend of backends) {
    const r = await c.req({ type: 'listDevices', backend }, 30000)
    if (!r.ok) {
      out.backends[backend] = { ok: false, error: r.error }
      continue
    }
    const outputs = (r.result?.outputs || []).filter(match)
    const inputs = (r.result?.inputs || []).filter(match)
    out.backends[backend] = { ok: true, outputs, inputs }
  }
  process.stdout.write(JSON.stringify(out) + '\n')
} finally {
  await c.close()
}
