import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addToJar, cookieHeader, jarFor, parseSetCookie } from '../src/shared/extractJar'

test('job jar: host-only and domain cookies, path, secure, expiry, foreign domain refused', () => {
  const now = 1_000_000
  let jar = addToJar([], parseSetCookie('a=1; Path=/hls; Secure', 'https://cdn.example.com/hls/m.m3u8', now)!, now)
  jar = addToJar(jar, parseSetCookie('b=2; Domain=.example.com', 'https://cdn.example.com/y', now)!, now)
  assert.equal(parseSetCookie('c=3; Domain=other.com', 'https://cdn.example.com/', now), null)
  assert.equal(parseSetCookie('c=3; Domain=com', 'https://example.com/', now), null)
  assert.deepEqual(jarFor(jar, 'https://cdn.example.com/hls/seg1.ts', now).map((c) => c.name), ['a', 'b'])
  assert.deepEqual(jarFor(jar, 'http://cdn.example.com/hls/seg1.ts', now).map((c) => c.name), ['b'])
  assert.deepEqual(jarFor(jar, 'https://img.example.com/hls/seg1.ts', now).map((c) => c.name), ['b'])
  assert.deepEqual(jarFor(jar, 'https://evil.com/hls/seg1.ts', now), [])
  assert.deepEqual(jarFor(jar, 'https://cdn.example.com/hlsx/seg1.ts', now).map((c) => c.name), ['b'])
  jar = addToJar(jar, parseSetCookie('b=; Max-Age=0; Domain=example.com', 'https://cdn.example.com/', now)!, now)
  assert.deepEqual(jarFor(jar, 'https://cdn.example.com/hls/seg1.ts', now).map((c) => c.name), ['a'])
  jar = addToJar(jar, parseSetCookie('t=1; Max-Age=10', 'https://cdn.example.com/hls/m', now)!, now)
  assert.deepEqual(jarFor(jar, 'https://cdn.example.com/hls/seg1.ts', now + 20_000).map((c) => c.name), ['a'])
})

test('cookie header: job cookies replace same-named browser cookies', () => {
  assert.equal(cookieHeader([{ name: 'sid', value: 'old' }, { name: 'k', value: 'v' }], [{ name: 'sid', value: 'new' }]), 'sid=new; k=v')
  assert.equal(cookieHeader([], []), '')
})
