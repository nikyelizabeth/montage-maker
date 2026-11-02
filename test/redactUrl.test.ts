import assert from 'node:assert/strict'
import { test } from 'node:test'
import { redactUrl, redactedPageAddress } from '../src/shared/redactUrl'
import { sourceFromPage, sourceText } from '../src/shared/library'
import { redact } from '../src/shared/extract'

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk'
const TOK = 'AbC123xYz987QwErTy456UiOp'
const HEX = '0123456789abcdef0123456789abcdef'

test('signed tokens in paths are hidden', () => {
  const cases: [string, string, string[]][] = [
    [`https://cdn.example.com/hls/${TOK}/seg1.ts`, 'cdn.example.com/hls/…/seg1.ts', [TOK]],
    [`https://cdn.example.com/s/${JWT}/video.mp4`, 'cdn.example.com/s/…/video.mp4', [JWT.slice(0, 20)]],
    [`https://v.example.com/v/${HEX}/play.m3u8`, 'v.example.com/v/…/play.m3u8', [HEX]],
    ['https://d111111abcdef8.cloudfront.net/vid/~exp=1700000000~acl=/vid/*~hmac=abcdef0123/clip.mp4', 'd111111abcdef8.cloudfront.net/vid/…/vid/…/clip.mp4', ['hmac', 'abcdef0123']],
    ['https://a.example.com/dl/token/short1/file.mp4', 'a.example.com/dl/token/…/file.mp4', ['short1']],
    ['https://a.example.com/get/3f2504e0-4f89-11d3-9a0c-0305e82c3301/movie.mkv', 'a.example.com/get/…/movie.mkv', ['3f2504e0']],
    [`https://a.example.com/x/${HEX}/${TOK}/seg.ts?sig=1#f`, 'a.example.com/x/…/seg.ts', [HEX, TOK, 'sig']],
    [`https://user:pw@a.example.com/media/${TOK}.mp4`, 'a.example.com/media/….mp4', ['pw', TOK]]
  ]
  for (const [url, want, secrets] of cases) {
    const got = redactUrl(url)
    assert.equal(got, want, url)
    for (const s of secrets) assert.ok(!got.includes(s) && !redact(url).includes(s), s)
  }
})

test('ordinary readable addresses stay readable', () => {
  assert.equal(redactUrl('https://example.com/videos/my-clip.mp4'), 'example.com/videos/my-clip.mp4')
  assert.equal(redactUrl('https://example.com:8080/watch/season-2-episode-14-final-cut'), 'example.com:8080/watch/season-2-episode-14-final-cut')
  assert.equal(redactUrl('https://example.com/a/very-long-descriptive-title-of-the-holiday-video'), 'example.com/a/very-long-descriptive-title-of-the-holiday-video')
  assert.equal(redactUrl('https://example.com/2026/11/clip_001.mov?x=1'), 'example.com/2026/11/clip_001.mov')
  assert.equal(redactUrl('https://example.com/'), 'example.com/')
  assert.equal(redactUrl('not an address'), 'the address')
})

test('provenance stores the redacted page, and editing a stored value keeps it stable', () => {
  const src = sourceFromPage(`https://site.example.com/watch/${TOK}/clip?token=1`, 'T')
  assert.equal(src?.page, 'https://site.example.com/watch/…/clip')
  assert.ok(!JSON.stringify(src).includes(TOK))
  const again = sourceFromPage(src!.page, 'T')
  assert.equal(again?.page, src!.page)
  assert.equal(redactedPageAddress('ftp://x.com/a'), null)
  assert.ok(!sourceText({ page: `https://site.example.com/w/${HEX}/c`, at: 'x' }).includes(HEX))
})

test('path parameters, name=value segments and control characters are removed', () => {
  assert.equal(redactUrl('https://a.example.com/v/clip.mp4;jsessionid=ABCDEF123456'), 'a.example.com/v/clip.mp4')
  assert.equal(redactUrl('https://a.example.com/dl/sess=ABCDEFGH12/clip.mp4'), 'a.example.com/dl/…/clip.mp4')
  assert.equal(redactUrl('https://a.example.com/a%0Ab/c.mp4'), 'a.example.com/a b/c.mp4')
})
