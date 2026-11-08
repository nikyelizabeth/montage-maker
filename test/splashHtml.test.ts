import test from 'node:test'
import assert from 'node:assert/strict'
import { splashHtml } from '../src/main/splashHtml'

test('splash page is script-free, escapes the name and falls back on a bad colour', () => {
  const h = splashHtml('A<b>"x', 'red;}</style><script>')
  assert.doesNotMatch(h, /<script/i)
  assert.doesNotMatch(h, /<b>/)
  assert.match(h, /background:#14161a/)
  assert.match(h, /default-src 'none'/)
  assert.match(splashHtml('Montage', '#101010'), /background:#101010/)
})
