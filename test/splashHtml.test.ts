import test from 'node:test'
import assert from 'node:assert/strict'
import { splashHtml, splashRemainingMs, SPLASH_MIN_MS, SPLASH_SIZE } from '../src/main/splashHtml'

test('splash minimum is 2 s and the remaining wait counts down to zero', () => {
  assert.equal(SPLASH_MIN_MS, 2000)
  assert.equal(splashRemainingMs(1000, 1000), 2000)
  assert.equal(splashRemainingMs(1000, 1500), 1500)
  assert.equal(splashRemainingMs(1000, 3000), 0)
  assert.equal(splashRemainingMs(1000, 9000), 0)
  assert.equal(splashRemainingMs(5000, 4000), 2000, 'a clock step backwards never waits longer than the minimum')
})

test('splash page is script-free, escapes the name and falls back on a bad colour', () => {
  const h = splashHtml('A<b>"x', 'red;}</style><script>')
  assert.doesNotMatch(h, /<script/i)
  assert.doesNotMatch(h, /<b>/)
  assert.doesNotMatch(h, /red;/)
  assert.match(h, /background:#0B0C10/)
  assert.match(h, /default-src 'none'/)
  assert.match(splashHtml('Montage', '#101010'), /background:#101010/)
})

test('splash matches approved brand lockup: mark, wordmark, bar, reflection bands', () => {
  const h = splashHtml('Montage Mirage', '#0B0C10', { version: '1.6.9', channelLabel: 'Development build', status: 'Starting…' })
  assert.match(h, /MONTAGE/)
  assert.match(h, /MIRAGE/)
  assert.match(h, /#FF4F9A/)
  assert.match(h, /#9B7BFF/)
  assert.match(h, /radial-gradient/)
  assert.match(h, /M5 36 L19 6 L32 27 L45 6 L59 36/)
  assert.match(h, /matrix\(1 0 0 -1\.1 0 84\.6\)/)
  assert.match(h, /clip-path="url\(#c6\)"/)
  assert.match(h, /Starting… · 1\.6\.9 · Development build/)
  assert.match(h, /animateTransform/)
  assert.match(h, /prefers-reduced-motion:reduce/)
  assert.equal(SPLASH_SIZE.width, 440)
  assert.equal(SPLASH_SIZE.height, 270)
})

test('reducedMotion omits SMIL sweep and forces static final frame', () => {
  const h = splashHtml('Montage Mirage', '#0B0C10', { reducedMotion: true, version: '1.6.8' })
  assert.doesNotMatch(h, /animateTransform/)
  assert.match(h, /class="rm"/)
  assert.match(h, /\.draw\{stroke-dashoffset:0\}/)
  assert.match(h, /1\.6\.8/)
})

test('status and version are escaped and truncated; no network / no user-looking paths injected', () => {
  const h = splashHtml('Montage', '#0B0C10', {
    status: 'Opening <project>',
    version: '1.0<script>',
    channelLabel: 'Dev & preview'
  })
  assert.doesNotMatch(h, /<script/i)
  assert.doesNotMatch(h, /Opening <project>/)
  assert.match(h, /Opening &lt;project&gt;/)
  assert.doesNotMatch(h, /googleapis|fonts\.google|http:|https:/i)
  assert.doesNotMatch(h, /javascript:/i)
})
