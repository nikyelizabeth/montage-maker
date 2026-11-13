import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { decryptChunked as nodeDecrypt, encryptChunked as nodeEncrypt } from '../src/main/chunked'
import { IntegrityError, decryptChunked, encryptChunked, isChunked } from '../web/src/mmenc2'
import { installNetGuard, isAllowedUrl } from '../web/src/netGuard'

const KEY = randomBytes(32)
const DOMAIN = randomBytes(16)
const LOG2 = 10
const sizes = [0, 1, 1023, 1024, 1025, 5 * 1024 + 7]

test('web seal -> desktop open (byte-identical format)', async () => {
  for (const n of sizes) {
    const plain = randomBytes(n)
    const sealed = await encryptChunked(KEY, DOMAIN, plain, LOG2)
    assert.ok(isChunked(sealed))
    assert.deepEqual(Buffer.from(nodeDecrypt(KEY, Buffer.from(sealed))), plain, `size ${n}`)
  }
})

test('desktop seal -> web open', async () => {
  for (const n of sizes) {
    const plain = randomBytes(n)
    const sealed = nodeEncrypt(KEY, DOMAIN, plain, LOG2)
    assert.deepEqual(Buffer.from(await decryptChunked(KEY, sealed)), plain, `size ${n}`)
  }
})

test('web detects tamper, truncation at a chunk boundary and wrong key', async () => {
  const sealed = await encryptChunked(KEY, DOMAIN, randomBytes(3000), LOG2)
  const bad = sealed.slice()
  bad[60] ^= 1
  await assert.rejects(decryptChunked(KEY, bad), IntegrityError)
  await assert.rejects(decryptChunked(KEY, sealed.slice(0, 48 + 1040)), IntegrityError)
  await assert.rejects(decryptChunked(randomBytes(32), sealed), IntegrityError)
})

test('default 64 KiB chunks round trip across implementations', async () => {
  const plain = randomBytes(200_000)
  const web = await encryptChunked(KEY, DOMAIN, plain)
  assert.deepEqual(Buffer.from(nodeDecrypt(KEY, Buffer.from(web))), plain)
})

test('net guard allows same-origin and blob/data, refuses other origins', async () => {
  assert.ok(isAllowedUrl('/assets/app.js', 'http://localhost:5174'))
  assert.ok(isAllowedUrl('http://localhost:5174/x', 'http://localhost:5174'))
  assert.ok(isAllowedUrl('blob:http://localhost:5174/abc', 'http://localhost:5174'))
  assert.ok(!isAllowedUrl('https://example.com/upload', 'http://localhost:5174'))
  const calls: string[] = []
  const target = { location: { origin: 'http://localhost:5174' }, fetch: (async (u: string) => { calls.push(u); return {} as Response }) as unknown as typeof fetch }
  const log = installNetGuard(target)
  await target.fetch!('/a.js')
  await assert.rejects(target.fetch!('https://evil.example/x'), TypeError)
  assert.deepEqual(calls, ['/a.js'])
  assert.deepEqual(log.blocked, ['https://evil.example/x'])
})
