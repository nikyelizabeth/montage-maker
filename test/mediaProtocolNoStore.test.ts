import assert from 'node:assert/strict'
import { test } from 'node:test'
import { decryptedHeaders, serveReader, serveFile } from '../src/main/mediaProtocol'

const PLAIN = Buffer.from('PLAINTEXT-MARKER-0123456789'.repeat(100))
const reader = () => ({ size: PLAIN.length, read: async (s: number, e: number) => PLAIN.subarray(s, e + 1), close: async () => {} })

test('decrypted media responses are never cacheable (whole, range and unsatisfiable)', async () => {
  for (const range of [undefined, 'bytes=0-9', 'bytes=999999-']) {
    const req = new Request('media://x/a.mp4', range ? { headers: { range } } : undefined)
    const res = serveReader(req, reader(), 'clip.mp4')
    assert.equal(res.headers.get('cache-control'), 'no-store', `range ${range ?? 'none'}`)
    await res.arrayBuffer().catch(() => {})
  }
  const empty = serveReader(new Request('media://x/a'), { ...reader(), size: 0 }, 'x.jpg')
  assert.equal(empty.headers.get('cache-control'), 'no-store')
  assert.equal(decryptedHeaders('image/jpeg')['cache-control'], 'no-store')
})

test('plain files keep normal caching (only decrypted bytes are no-store)', async () => {
  const res = await serveFile(new Request('media://x/a'), process.execPath)
  assert.equal(res.headers.get('cache-control'), null)
  await res.body?.cancel()
})
