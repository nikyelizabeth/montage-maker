/**
 * Minimal RTMP / RTMPS publish client (BC-stream-core). Main process, Electron-free, Node `net`/`tls` only (no dependency).
 * Exists so the stream key is spoken on the wire and never appears in a child process's argv: ffmpeg only encodes FLV to
 * stdout; this file connects, publishes and forwards FLV tags. It implements just the publisher side: handshake, chunk
 * stream (out + in), AMF0 connect / releaseStream / FCPublish / createStream / publish, window acknowledgements.
 * Connects only when `openRtmp` is called (the sink calls it only after an explicit Go Live). Memory is bounded: a socket
 * whose write queue passes `RTMP_MAX_QUEUED` is closed (the sink then reconnects) instead of buffering without limit.
 */
import { connect as netConnect, isIP, type Socket } from 'node:net'
import { connect as tlsConnect } from 'node:tls'
import { randomBytes } from 'node:crypto'

export const RTMP_MAX_QUEUED = 2 * 1024 * 1024
const OUT_CHUNK = 4096
const HS = 1536

// ---------- AMF0 ----------
type Amf = number | boolean | string | null | { [k: string]: Amf }

export function amfEncode(vals: readonly Amf[]): Buffer {
  const parts: Buffer[] = []
  const str = (s: string): Buffer => { const b = Buffer.from(s, 'utf8'); const h = Buffer.alloc(2); h.writeUInt16BE(b.length); return Buffer.concat([h, b]) }
  const one = (v: Amf): void => {
    if (v === null) parts.push(Buffer.from([0x05]))
    else if (typeof v === 'number') { const b = Buffer.alloc(9); b[0] = 0; b.writeDoubleBE(v, 1); parts.push(b) }
    else if (typeof v === 'boolean') parts.push(Buffer.from([0x01, v ? 1 : 0]))
    else if (typeof v === 'string') parts.push(Buffer.from([0x02]), str(v))
    else {
      parts.push(Buffer.from([0x03]))
      for (const [k, x] of Object.entries(v)) { parts.push(str(k)); one(x) }
      parts.push(Buffer.from([0x00, 0x00, 0x09]))
    }
  }
  for (const v of vals) one(v)
  return Buffer.concat(parts)
}

/** Decodes AMF0 values we care about (number, bool, string, object, null/undefined, ecma-array); stops at anything else. */
export function amfDecode(b: Buffer): Amf[] {
  const out: Amf[] = []
  let at = 0
  const readStr = (): string => { const n = b.readUInt16BE(at); at += 2; const s = b.toString('utf8', at, at + n); at += n; return s }
  const readObj = (): { [k: string]: Amf } => {
    const o: { [k: string]: Amf } = {}
    while (at + 3 <= b.length) {
      if (b[at] === 0 && b[at + 1] === 0 && b[at + 2] === 9) { at += 3; break }
      const k = readStr()
      o[k] = readVal()
    }
    return o
  }
  const readVal = (): Amf => {
    const t = b[at++]
    if (t === 0) { const v = b.readDoubleBE(at); at += 8; return v }
    if (t === 1) return b[at++] !== 0
    if (t === 2) return readStr()
    if (t === 3) return readObj()
    if (t === 8) { at += 4; return readObj() }
    if (t === 5 || t === 6) return null
    throw new Error('amf')
  }
  try { while (at < b.length) out.push(readVal()) } catch { /* partial: keep what decoded */ }
  return out
}

// ---------- publisher ----------
export interface RtmpSession {
  /** Forward one FLV tag (8 audio, 9 video, 18 script) with its millisecond timestamp. */
  sendTag(type: 8 | 9 | 18, ts: number, data: Buffer): boolean
  close(): void
  /** Resolves when the connection ends (either side), with a short reason. */
  closed: Promise<string>
}

export interface OpenRtmpOptions {
  /** rtmp:// or rtmps:// server address WITHOUT the key. */
  url: string
  key: string
  timeoutMs?: number
  /** Extra trusted CA (PEM) for RTMPS. Test-only: verification stays on (`rejectUnauthorized` is never turned off). */
  ca?: string | Buffer
  /** Test seam. */
  socketFactory?: (host: string, port: number, tls: boolean) => Socket}

interface Msg { type: number; sid: number; ts: number; data: Buffer }

export function openRtmp(o: OpenRtmpOptions): Promise<RtmpSession> {
  const u = new URL(o.url)
  const secure = u.protocol === 'rtmps:'
  const host = u.hostname
  const port = u.port ? Number(u.port) : secure ? 443 : 1935
  const app = u.pathname.replace(/^\/+|\/+$/g, '')
  return new Promise<RtmpSession>((resolve, reject) => {
    const sock = o.socketFactory
      ? o.socketFactory(host, port, secure)
      : secure ? tlsConnect({ host, port, ...(isIP(host) ? {} : { servername: host }), ...(o.ca ? { ca: o.ca } : {}) }) : netConnect({ host, port })
    let settled = false
    let closeReason = ''
    let onClosed: (r: string) => void = () => undefined
    const closed = new Promise<string>((r) => { onClosed = r })
    const fail = (why: string): void => {
      if (!settled) { settled = true; clearTimeout(timer); reject(new Error(why)) }
      closeReason ||= why
      sock.destroy()
    }
    const timer = setTimeout(() => fail('The server did not answer in time.'), o.timeoutMs ?? 10000)
    sock.setNoDelay?.(true)
    sock.on('error', (e) => fail(`Connection error: ${(e as NodeJS.ErrnoException).code ?? 'failed'}`))
    sock.on('close', () => { if (!settled) fail('The server closed the connection.'); onClosed(closeReason || 'The connection ended.') })

    let inBuf: Buffer = Buffer.alloc(0)
    let hsDone = false
    let s1: Buffer | null = null
    let inChunk = 128
    let windowAck = 2500000
    let received = 0
    let lastAck = 0
    let streamId = 0
    let phase: 'connect' | 'stream' | 'publish' | 'live' = 'connect'
    const states = new Map<number, { ts: number; len: number; type: number; sid: number; buf: Buffer[]; got: number }>()

    const writeChunks = (csid: number, ts: number, type: number, sid: number, payload: Buffer, chunkSize: number): void => {
      const ext = ts >= 0xffffff
      const t24 = ext ? 0xffffff : ts
      const hdr = Buffer.alloc(1 + 11 + (ext ? 4 : 0))
      hdr[0] = csid & 0x3f
      hdr.writeUIntBE(t24, 1, 3); hdr.writeUIntBE(payload.length, 4, 3); hdr[7] = type; hdr.writeUInt32LE(sid, 8)
      if (ext) hdr.writeUInt32BE(ts >>> 0, 12)
      const parts: Buffer[] = [hdr]
      let off = 0
      const first = Math.min(chunkSize, payload.length)
      parts.push(payload.subarray(0, first)); off = first
      while (off < payload.length) {
        const c = Buffer.alloc(1 + (ext ? 4 : 0)); c[0] = 0xc0 | (csid & 0x3f)
        if (ext) c.writeUInt32BE(ts >>> 0, 1)
        parts.push(c, payload.subarray(off, off + chunkSize)); off += chunkSize
      }
      sock.write(Buffer.concat(parts))
    }
    const control = (type: number, body: Buffer): void => writeChunks(2, 0, type, 0, body, OUT_CHUNK)
    const cmd = (csid: number, sid: number, vals: Amf[]): void => writeChunks(csid, 0, 20, sid, amfEncode(vals), OUT_CHUNK)

    const startAfterHandshake = (): void => {
      const sc = Buffer.alloc(4); sc.writeUInt32BE(OUT_CHUNK); control(1, sc)
      cmd(3, 0, ['connect', 1, { app, type: 'nonprivate', flashVer: 'FMLE/3.0 (compatible; MontageMirage)', tcUrl: `${secure ? 'rtmps' : 'rtmp'}://${u.host}/${app}` }])
    }

    const onMessage = (m: Msg): void => {      if (m.type === 1 && m.data.length >= 4) { inChunk = Math.max(1, m.data.readUInt32BE(0) & 0x7fffffff); return }
      if (m.type === 5 && m.data.length >= 4) { windowAck = Math.max(1, m.data.readUInt32BE(0)); return }
      if (m.type !== 20) return
      const v = amfDecode(m.data)
      const name = v[0]
      if (name === '_error') { fail('The server refused the request.'); return }
      if (name === '_result' && phase === 'connect' && v[1] === 1) {
        phase = 'stream'
        cmd(3, 0, ['releaseStream', 2, null, o.key])
        cmd(3, 0, ['FCPublish', 3, null, o.key])
        cmd(3, 0, ['createStream', 4, null])
        return
      }
      if (name === '_result' && phase === 'stream' && v[1] === 4) {
        const id = v[3]
        if (typeof id !== 'number') { fail('The server did not open a stream.'); return }
        streamId = id
        phase = 'publish'
        cmd(4, streamId, ['publish', 5, null, o.key, 'live'])
        return
      }
      if (name === 'onStatus' && phase === 'publish') {
        const info = v[3]
        const code = info && typeof info === 'object' ? (info as { [k: string]: Amf })['code'] : undefined
        if (code === 'NetStream.Publish.Start') {
          phase = 'live'
          settled = true
          clearTimeout(timer)
          resolve({
            sendTag: (type, ts, data) => {
              if (phase !== 'live' || sock.destroyed) return false
              if (sock.writableLength > RTMP_MAX_QUEUED) { fail('The network is too slow for the stream.'); return false }
              const payload = type === 18 ? Buffer.concat([amfEncode(['@setDataFrame']), data]) : data
              writeChunks(type === 9 ? 6 : type === 8 ? 4 : 5, ts, type, streamId, payload, OUT_CHUNK)
              return true
            },
            close: () => { closeReason ||= 'Stopped.'; sock.destroy() },
            closed
          })
        } else if (typeof code === 'string' && /Failed|BadName|Rejected|Unauthorized|Reset/i.test(code)) {
          fail('The server refused the stream (check the address and key).')
        }
      } else if (name === 'onStatus' && phase === 'live') {
        const info = v[3]
        const code = info && typeof info === 'object' ? (info as { [k: string]: Amf })['code'] : undefined
        if (typeof code === 'string' && /Unpublish|Failed|Reset|Stop/i.test(code)) fail('The server ended the stream.')
      }
    }

    const parseChunks = (): void => {
      for (;;) {
        if (inBuf.length < 1) return
        const b0 = inBuf[0]!
        const fmt = b0 >> 6
        let csid = b0 & 0x3f
        let at = 1
        if (csid === 0) { if (inBuf.length < 2) return; csid = inBuf[1]! + 64; at = 2 }
        else if (csid === 1) { if (inBuf.length < 3) return; csid = inBuf[1]! + inBuf[2]! * 256 + 64; at = 3 }
        const need = fmt === 0 ? 11 : fmt === 1 ? 7 : fmt === 2 ? 3 : 0
        if (inBuf.length < at + need) return
        let st = states.get(csid)
        if (!st) { st = { ts: 0, len: 0, type: 0, sid: 0, buf: [], got: 0 }; states.set(csid, st) }
        let ts = st.ts
        if (fmt <= 2) ts = inBuf.readUIntBE(at, 3)
        let hAt = fmt <= 2 ? at + 3 : at
        let len = st.len, type = st.type, sid = st.sid
        if (fmt <= 1) { len = inBuf.readUIntBE(hAt, 3); type = inBuf[hAt + 3]!; hAt += 4 }
        if (fmt === 0) { sid = inBuf.readUInt32LE(hAt); hAt += 4 }
        if (ts === 0xffffff) { if (inBuf.length < hAt + 4) return; ts = inBuf.readUInt32BE(hAt); hAt += 4 }
        const take = Math.min(inChunk, len - st.got)
        if (inBuf.length < hAt + take) return
        if (st.got === 0 || fmt <= 2) { st.ts = ts; st.len = len; st.type = type; st.sid = sid }
        st.buf.push(inBuf.subarray(hAt, hAt + take))
        st.got += take
        inBuf = inBuf.subarray(hAt + take)
        if (st.got >= st.len) {
          const data = Buffer.concat(st.buf)
          st.buf = []; st.got = 0
          onMessage({ type: st.type, sid: st.sid, ts: st.ts, data })
          if (sock.destroyed) return
        }
      }
    }

    sock.on('connect', () => { /* net */ sendC0C1() })
    sock.on('secureConnect', () => { /* tls */ sendC0C1() })
    let sent = false
    const sendC0C1 = (): void => {
      if (sent) return
      sent = true
      const c1 = Buffer.alloc(HS); randomBytes(HS - 8).copy(c1, 8)
      sock.write(Buffer.concat([Buffer.from([3]), c1]))
    }
    sock.on('data', (d: Buffer) => {
      received += d.length
      inBuf = inBuf.length ? Buffer.concat([inBuf, d]) : d
      if (!hsDone) {
        if (!s1 && inBuf.length >= 1 + HS) {
          if (inBuf[0] !== 3) { fail('The server did not speak RTMP.'); return }
          s1 = Buffer.from(inBuf.subarray(1, 1 + HS))
          sock.write(s1) // C2 = S1 echo
        }
        if (inBuf.length >= 1 + HS + HS) { inBuf = inBuf.subarray(1 + HS + HS); hsDone = true; startAfterHandshake() } else return
      }
      parseChunks()
      if (received - lastAck > windowAck / 2 && !sock.destroyed) {
        lastAck = received
        const a = Buffer.alloc(4); a.writeUInt32BE(received >>> 0); control(3, a)
      }
    })
    // net.Socket created lazily may already be connected (test seam): kick the handshake.
    if (!secure && (sock as Socket & { connecting?: boolean }).connecting === false) sendC0C1()
  })
}

/** Splits ffmpeg's FLV byte stream into tags. Bounded: a tag larger than `maxTag` aborts (returns false from `push`). */
export class FlvDemuxer {
  private buf: Buffer = Buffer.alloc(0)
  private headerDone = false
  private readonly onTag: (type: number, ts: number, data: Buffer) => void
  private readonly maxTag: number
  constructor(onTag: (type: number, ts: number, data: Buffer) => void, maxTag = 4 * 1024 * 1024) {
    this.onTag = onTag
    this.maxTag = maxTag
  }
  push(d: Buffer): boolean {
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d
    if (!this.headerDone) {
      if (this.buf.length < 13) return true
      if (this.buf.toString('latin1', 0, 3) !== 'FLV') return false
      const off = this.buf.readUInt32BE(5)
      if (this.buf.length < off + 4) return true
      this.buf = this.buf.subarray(off + 4)
      this.headerDone = true
    }
    for (;;) {
      if (this.buf.length < 11) return true
      const size = this.buf.readUIntBE(1, 3)
      if (size > this.maxTag) return false
      if (this.buf.length < 11 + size + 4) return true
      const type = this.buf[0]! & 0x1f
      const ts = (this.buf[7]! << 24 | this.buf.readUIntBE(4, 3)) >>> 0
      this.onTag(type, ts, Buffer.from(this.buf.subarray(11, 11 + size)))
      this.buf = this.buf.subarray(11 + size + 4)
    }
  }
}
