import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createServer as tlsServer, type TLSSocket } from 'node:tls'
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { amfEncode, openRtmp } from '../src/main/rtmpPublisher'

/** BC-stream-core-b cp1: RTMPS over a LOCAL TLS loopback with a throwaway self-signed cert (never a real service). */

function findOpenssl(): string | null {
  const cands = ['openssl', 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe', 'C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe']
  for (const c of cands) {
    try { if (spawnSync(c, ['version'], { encoding: 'utf8', env: { ...process.env, OPENSSL_CONF: '' } }).status === 0) return c } catch { /* next */ }
  }
  return null
}

function makeCert(bin: string): { key: string; cert: string } {
  const dir = mkdtempSync(join(tmpdir(), 'mm-tls-'))
  const k = join(dir, 'k.pem')
  const c = join(dir, 'c.pem')
  // Own minimal config: a stray OPENSSL_CONF on the machine must not decide the result.
  const cnf = join(dir, 'o.cnf')
  writeFileSync(cnf, '[req]\ndistinguished_name=dn\nprompt=no\nx509_extensions=v3\n[dn]\nCN=127.0.0.1\n[v3]\nsubjectAltName=IP:127.0.0.1\n')
  const r = spawnSync(bin, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', k, '-out', c, '-days', '1', '-config', cnf], { encoding: 'utf8', env: { ...process.env, OPENSSL_CONF: cnf } })
  if (r.status !== 0 || !existsSync(c)) throw new Error(`openssl failed: ${r.stderr}`)
  return { key: readFileSync(k, 'utf8'), cert: readFileSync(c, 'utf8') }
}

/** Server message as a single chunk (payload < 128 bytes so the default chunk size applies). */
function msg(csid: number, sid: number, vals: Parameters<typeof amfEncode>[0]): Buffer {
  const p = amfEncode(vals)
  const h = Buffer.alloc(12)
  h[0] = csid; h.writeUIntBE(0, 1, 3); h.writeUIntBE(p.length, 4, 3); h[7] = 20; h.writeUInt32LE(sid, 8)
  return Buffer.concat([h, p])
}

const SSL = findOpenssl()

function fakeRtmpsServer(cert: { key: string; cert: string }): Promise<{ port: number; seen: string[]; close: () => void }> {
  const seen: string[] = []
  const socks = new Set<TLSSocket>()
  const server = tlsServer({ key: cert.key, cert: cert.cert }, (s) => {
    socks.add(s)
    s.on('error', () => undefined)
    let acc: Buffer = Buffer.alloc(0)
    let hs = false
    const done = new Set<string>()
    s.on('data', (d: Buffer) => {
      acc = Buffer.concat([acc, d])
      if (!hs) {
        if (acc.length < 1 + 1536) return
        hs = true
        const c1 = acc.subarray(1, 1537)
        s.write(Buffer.concat([Buffer.from([3]), Buffer.alloc(1536, 7), c1]))
        seen.push('handshake')
      }
      const once = (name: string, marker: string, reply: Buffer): void => {
        if (!done.has(name) && acc.includes(Buffer.from(marker, 'latin1'))) { done.add(name); seen.push(name); s.write(reply) }
      }
      once('connect', '\x00\x07connect', msg(3, 0, ['_result', 1, {}, {}]))
      once('createStream', '\x00\x0ccreateStream', msg(3, 0, ['_result', 4, null, 1]))
      once('publish', '\x00\x07publish', msg(5, 1, ['onStatus', 0, null, { level: 'status', code: 'NetStream.Publish.Start' }]))
    })
  })
  return new Promise((res) => {
    server.listen(0, '127.0.0.1', () => {
      res({ port: (server.address() as { port: number }).port, seen, close: () => { for (const s of socks) s.destroy(); server.close() } })
    })
  })
}

test('RTMPS loopback: handshake + connect + publish succeed with the pinned cert; verification stays on', { skip: !SSL && 'openssl not available', timeout: 30000 }, async () => {
  const cert = makeCert(SSL as string)
  const srv = await fakeRtmpsServer(cert)
  try {
    const session = await openRtmp({ url: `rtmps://127.0.0.1:${srv.port}/live`, key: 'abcd-1234', ca: cert.cert, timeoutMs: 8000 })
    assert.equal(session.sendTag(9, 0, Buffer.from([1, 2, 3])), true)
    assert.deepEqual(srv.seen, ['handshake', 'connect', 'createStream', 'publish'])
    session.close()
    await session.closed
  } finally { srv.close() }
})

test('RTMPS loopback: an untrusted (self-signed) certificate is refused', { skip: !SSL && 'openssl not available', timeout: 30000 }, async () => {
  const cert = makeCert(SSL as string)
  const srv = await fakeRtmpsServer(cert)
  try {
    await assert.rejects(openRtmp({ url: `rtmps://127.0.0.1:${srv.port}/live`, key: 'abcd-1234', timeoutMs: 8000 }))
    assert.equal(srv.seen.includes('connect'), false)
  } finally { srv.close() }
})
