import assert from 'node:assert/strict'
import { test } from 'node:test'
import { byteRange, fetchable, isPrivateAddress, parseHls } from '../src/shared/extract'
import {
  COMPAT_CHANGES,
  COMPAT_RULES,
  FAILURE_CODES,
  HARD_GUARDS,
  alternateRef,
  describeFailure,
  parseCompat,
  retryDelay,
  retryable,
  rulesFor,
  sniffMedia,
  statusCode,
  tolerantPlaylist,
  typeDecision
} from '../src/shared/extractCompat'

test('Standard is the default and unknown values never select Enhanced', () => {
  assert.equal(parseCompat(undefined), 'standard')
  assert.equal(parseCompat('ENHANCED'), 'standard')
  assert.equal(parseCompat('enhanced'), 'enhanced')
  assert.deepEqual(rulesFor('x'), COMPAT_RULES.standard)
})

test('both modes have exactly the same rule keys, and none of them is a safety guard', () => {
  assert.deepEqual(Object.keys(COMPAT_RULES.standard).sort(), Object.keys(COMPAT_RULES.enhanced).sort())
  for (const k of Object.keys(COMPAT_RULES.enhanced)) assert.ok(!/tls|cert|private|local|credential|drm|encrypt|cookie|live/i.test(k), k)
  assert.ok(HARD_GUARDS.length >= 5 && COMPAT_CHANGES.length >= 4)
  // Enhanced is more patient, never stricter.
  const s = COMPAT_RULES.standard
  const e = COMPAT_RULES.enhanced
  assert.ok(e.hlsDepth > s.hlsDepth && e.retries > s.retries && e.headerMs > s.headerMs && e.stallMs > s.stallMs)
})

test('the safety guards are identical in both modes (they take no mode)', () => {
  assert.equal(fetchable.length, 1)
  assert.equal(isPrivateAddress.length, 1)
  for (const u of ['http://localhost/a.mp4', 'http://127.0.0.1/a', 'http://169.254.169.254/latest', 'https://u:p@example.com/a.mp4', 'file:///c:/a.mp4', 'http://[::1]/a']) assert.equal(fetchable(u).ok, false, u)
  // DRM, live streams and unknown encryption are refused whatever the reading rules.
  for (const rules of [undefined, COMPAT_RULES.standard, COMPAT_RULES.enhanced]) {
    const drm = (t: string): string | undefined => {
      const p = parseHls(t, 'https://x.com/i.m3u8', rules)
      return p.type === 'refused' ? p.code : p.type
    }
    assert.equal(drm('#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI="k"\n#EXTINF:4,\na.ts\n#EXT-X-ENDLIST'), 'drm')
    assert.equal(drm('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="k",KEYFORMAT="com.apple.streamingkeydelivery"\n#EXTINF:4,\na.ts\n#EXT-X-ENDLIST'), 'drm')
    assert.equal(drm('#EXTM3U\n#EXT-X-SESSION-KEY:METHOD=AES-128,URI="k"\n#EXT-X-STREAM-INF:BANDWIDTH=1\nv.m3u8'), 'drm')
    assert.equal(drm('#EXTM3U\n#EXTINF:4,\na.ts\n'), 'live')
  }
  // The type rule never accepts web pages or data in either mode.
  for (const m of ['text/html', 'application/xhtml+xml', 'application/json', 'text/xml']) for (const r of [COMPAT_RULES.standard, COMPAT_RULES.enhanced]) assert.equal(typeDecision(m, r), 'refuse', m)
})

test('content types: Standard needs a media type, Enhanced reads on and checks the first bytes', () => {
  assert.equal(typeDecision('video/mp4', COMPAT_RULES.standard), 'accept')
  assert.equal(typeDecision('application/octet-stream', COMPAT_RULES.standard), 'accept')
  assert.equal(typeDecision('application/mp4', COMPAT_RULES.standard), 'refuse')
  assert.equal(typeDecision('application/mp4', COMPAT_RULES.enhanced), 'sniff')
  assert.equal(typeDecision('text/plain; charset=utf-8', COMPAT_RULES.enhanced), 'sniff')
  const mp4 = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d])
  assert.equal(sniffMedia(mp4), 'mp4')
  assert.equal(sniffMedia(new TextEncoder().encode('<!DOCTYPE html><html>')), null)
  assert.equal(sniffMedia(new TextEncoder().encode('{"error":"expired"}')), null)
  assert.equal(sniffMedia(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0])), 'matroska')
  assert.equal(sniffMedia(new TextEncoder().encode('GIF89a')), 'gif')
  const ts = new Uint8Array(200)
  ts[0] = 0x47
  ts[188] = 0x47
  assert.equal(sniffMedia(ts), 'mpeg-ts')
})

test('tolerant playlist reading only in Enhanced', () => {
  const messy = '\uFEFF\r\n\r\n#EXTM3U\r\n#EXTINF:4,\r\n  seg\\one.ts  \r\n#EXT-X-ENDLIST\r\n'
  assert.equal(parseHls(messy, 'https://x.com/v/i.m3u8').type, 'refused')
  const p = parseHls(messy, 'https://x.com/v/i.m3u8', COMPAT_RULES.enhanced)
  assert.equal(p.type, 'media')
  if (p.type === 'media') assert.equal(p.segments[0]!.url, 'https://x.com/v/seg/one.ts')
  assert.equal(tolerantPlaylist('\n\n#EXTM3U\n\n#EXTINF:1,\n'), '#EXTM3U\n\n#EXTINF:1,\n'.replace('\n\n#EXTINF', '\n\n#EXTINF'))
  assert.equal(alternateRef(' "a b\\c.ts" '), 'a%20b/c.ts')
})

test('HLS byte ranges', () => {
  assert.deepEqual(byteRange('100@0', -1), { start: 0, end: 99 })
  assert.deepEqual(byteRange('50', 99), { start: 100, end: 149 })
  assert.equal(byteRange('x', 0), null)
  assert.equal(byteRange('0@5', 0), null)
  const t = '#EXTM3U\n#EXT-X-MAP:URI="m.mp4",BYTERANGE="720@0"\n#EXTINF:4,\n#EXT-X-BYTERANGE:1000@720\nmedia.mp4\n#EXTINF:4,\n#EXT-X-BYTERANGE:500\nmedia.mp4\n#EXTINF:4,\n#EXT-X-BYTERANGE:10@5000\nmedia.mp4\n#EXT-X-ENDLIST\n'
  const p = parseHls(t, 'https://x.com/i.m3u8')
  assert.equal(p.type, 'media')
  if (p.type === 'media') {
    assert.deepEqual(p.segments.map((s) => s.range), [{ start: 720, end: 1719 }, { start: 1720, end: 2219 }, { start: 5000, end: 5009 }])
    assert.deepEqual(p.segments[0]!.mapRange, { start: 0, end: 719 })
  }
  assert.equal(parseHls('#EXTM3U\n#EXTINF:4,\n#EXT-X-BYTERANGE:zz\na.ts\n#EXT-X-ENDLIST', 'https://x.com/i.m3u8').type, 'refused')
})

test('every failure has a specific explanation and a next step', () => {
  for (const code of FAILURE_CODES) {
    for (const mode of ['standard', 'enhanced'] as const) {
      const d = describeFailure(code, mode, 418)
      assert.ok(d.text.length > 10 && d.hint.length > 10, code)
      assert.ok(d.message.startsWith(d.text) && d.message.includes(d.hint), code)
      assert.ok(!/https?:|\?|token|sig=/i.test(d.message.replace(/\?\s*$/, '')) || code === 'unknown', `${code}: ${d.message}`)
      // Enhanced is only suggested while Standard is on, and only for failures it could change.
      assert.equal(d.enhancedMayHelp, mode === 'standard' && d.enhanced)
      assert.equal(d.message.includes('Enhanced Compatibility in the Browser settings'), d.enhancedMayHelp)
    }
  }
  for (const never of ['drm', 'live', 'local-address', 'http-auth', 'html', 'dash'] as const) assert.equal(describeFailure(never, 'standard').enhancedMayHelp, false, never)
  for (const may of ['type', 'timeout', 'hls-nested', 'truncated', 'hls-invalid'] as const) assert.equal(describeFailure(may, 'standard').enhancedMayHelp, true, may)
  assert.match(describeFailure('http-other', 'standard', 418).text, /418/)
})

test('HTTP statuses map to codes and retries are bounded', () => {
  assert.equal(statusCode(403), 'http-auth')
  assert.equal(statusCode(404), 'http-gone')
  assert.equal(statusCode(429), 'http-rate')
  assert.equal(statusCode(503), 'http-server')
  assert.equal(statusCode(416), 'http-other')
  assert.ok(retryable('timeout') && retryable('http-server') && !retryable('http-auth') && !retryable('drm') && !retryable('local-address'))
  assert.deepEqual([1, 2, 3, 10].map(retryDelay), [1000, 2000, 4000, 8000])
})
