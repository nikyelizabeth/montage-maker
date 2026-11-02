import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { test } from 'node:test'
import { pinnedLookup, portAllowed, startPinProxy } from '../src/main/extractProxy'
import { isPrivateAddress } from '../src/shared/extract'

const listen = (s: http.Server | net.Server): Promise<number> => new Promise((r) => s.listen(0, '127.0.0.1', () => r((s.address() as net.AddressInfo).port)))
const lookupOnce = (l: ReturnType<typeof pinnedLookup>, host: string): Promise<{ err: Error | null; list?: { address: string }[] }> =>
  new Promise((r) => (l as unknown as (h: string, o: object, cb: (e: Error | null, a?: { address: string }[]) => void) => void)(host, { all: true }, (err, list) => r({ err, list })))

test('addresses: IPv6 forms that carry IPv4, fake-ip range and unreadable text', () => {
  for (const ip of ['::', '::1', 'fe80::1%eth0', 'fec0::1', 'fd00::1', '::ffff:7f00:1', '::ffff:10.0.0.1', '::10.0.0.1', '64:ff9b::a00:1', '64:ff9b:1::1', '2002:c0a8:101::1', '192.0.0.8', '100.64.0.1', 'ff02::1', 'g::1', '1.2.3'])
    assert.equal(isPrivateAddress(ip), true, ip)
  for (const ip of ['8.8.8.8', '198.18.0.5', '198.19.255.1', '2606:4700::1111', '::ffff:8.8.8.8', '64:ff9b::808:808', '2002:808:808::1'])
    assert.equal(isPrivateAddress(ip), false, ip)
})

test('pinned lookup: a name that answers public first and private later is refused the second time, mixed answers are refused', async () => {
  let n = 0
  const l = pinnedLookup(async () => (n++ === 0 ? ['93.184.216.34'] : ['127.0.0.1']), () => false)
  assert.deepEqual((await lookupOnce(l, 'rebind.example')).list?.map((a) => a.address), ['93.184.216.34'])
  assert.ok((await lookupOnce(l, 'rebind.example')).err)
  const mixed = pinnedLookup(async () => ['93.184.216.34', '10.0.0.5'], () => false)
  assert.ok((await lookupOnce(mixed, 'mixed.example')).err)
  const literal = pinnedLookup(async () => [], () => false)
  assert.ok((await lookupOnce(literal, '[::1]')).err)
  assert.ok((await lookupOnce(literal, '169.254.169.254')).err)
})

test('ports', () => {
  assert.equal(portAllowed(443) && portAllowed(80) && portAllowed(8080), true)
  assert.equal(portAllowed(22) || portAllowed(25) || portAllowed(0) || portAllowed(NaN), false)
})

const raw = (port: number, text: string): Promise<string> =>
  new Promise((resolve) => {
    const s = net.connect(port, '127.0.0.1', () => s.write(text))
    let out = ''
    s.on('data', (d) => (out += d))
    s.on('close', () => resolve(out))
    setTimeout(() => s.destroy(), 1500)
  })

test('proxy refuses local targets and bad requests; the origin is never contacted', async () => {
  let hits = 0
  const origin = http.createServer((_q, r) => (hits++, r.end('x')))
  const oport = await listen(origin)
  const refused: string[] = []
  const proxy = await startPinProxy({ resolve: async (h) => (h === 'rebound.example' ? ['127.0.0.1'] : ['93.184.216.34', '127.0.0.1']), onRefused: (h) => refused.push(h) })
  try {
    assert.match(await raw(proxy.port, `GET http://rebound.example:${oport}/a HTTP/1.1\r\nHost: x\r\n\r\n`), /^HTTP\/1.1 403/)
    assert.match(await raw(proxy.port, `GET http://127.0.0.1:${oport}/a HTTP/1.1\r\nHost: x\r\n\r\n`), /^HTTP\/1.1 403/)
    assert.match(await raw(proxy.port, `CONNECT 127.0.0.1:${oport} HTTP/1.1\r\nHost: x\r\n\r\n`), /^HTTP\/1.1 403/)
    assert.match(await raw(proxy.port, `CONNECT [::1]:${oport} HTTP/1.1\r\n\r\n`), /^HTTP\/1.1 403/)
    assert.match(await raw(proxy.port, `CONNECT mixed.example:${oport} HTTP/1.1\r\n\r\n`), /^HTTP\/1.1 403/)
    assert.match(await raw(proxy.port, `CONNECT rebound.example:22 HTTP/1.1\r\n\r\n`), /^HTTP\/1.1 403/)
    assert.match(await raw(proxy.port, `GET /origin-form HTTP/1.1\r\nHost: x\r\n\r\n`), /^HTTP\/1.1 400/)
    assert.match(await raw(proxy.port, `POST http://rebound.example:${oport}/ HTTP/1.1\r\nHost: x\r\nContent-Length: 0\r\n\r\n`), /^HTTP\/1.1 405/)
    assert.equal(hits, 0)
    assert.ok(refused.includes(`rebound.example:${oport}`))
  } finally {
    proxy.close()
    origin.close()
  }
})

test('proxy (test mode): plain http keeps Host, Range and cookies; CONNECT tunnels bytes; hop headers are not forwarded', async () => {
  const seen: http.IncomingHttpHeaders[] = []
  const origin = http.createServer((q, r) => {
    seen.push(q.headers)
    r.writeHead(206, { 'Content-Range': 'bytes 5-9/10' })
    r.end('world')
  })
  const oport = await listen(origin)
  const echo = net.createServer((s) => s.on('data', (d) => s.write(`echo:${d}`)))
  const eport = await listen(echo)
  const proxy = await startPinProxy({ resolve: async () => ['127.0.0.1'], allowPrivate: () => true })
  try {
    const out = await raw(proxy.port, `GET http://media.example:${oport}/v/a.mp4?x=1 HTTP/1.1\r\nHost: media.example:${oport}\r\nRange: bytes=5-\r\nCookie: sid=1\r\nProxy-Authorization: secret\r\nConnection: close\r\n\r\n`)
    assert.match(out, /^HTTP\/1.1 206/)
    assert.ok(out.includes('world'))
    assert.equal(seen[0]!['host'], `media.example:${oport}`)
    assert.equal(seen[0]!['range'], 'bytes=5-')
    assert.equal(seen[0]!['cookie'], 'sid=1')
    assert.equal(seen[0]!['proxy-authorization'], undefined)
    const t = await new Promise<string>((resolve) => {
      const s = net.connect(proxy.port, '127.0.0.1', () => s.write(`CONNECT tunnel.example:${eport} HTTP/1.1\r\n\r\n`))
      let buf = ''
      s.on('data', (d) => {
        buf += d
        if (buf.includes('\r\n\r\n') && !buf.includes('echo:')) s.write('ping')
        if (buf.includes('echo:ping')) (s.destroy(), resolve(buf))
      })
      setTimeout(() => (s.destroy(), resolve(buf)), 2000)
    })
    assert.match(t, /^HTTP\/1.1 200/)
    assert.match(t, /echo:ping$/)
  } finally {
    proxy.close()
    origin.close()
    echo.close()
  }
})

test('addresses: IPv4-translated and ISATAP forms', () => {
  for (const ip of ['::ffff:0:10.0.0.1', '::5efe:192.168.1.1']) assert.equal(isPrivateAddress(ip), true, ip)
  assert.equal(isPrivateAddress('::ffff:0:8.8.8.8'), false)
})
