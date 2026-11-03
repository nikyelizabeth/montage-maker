import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchable, fileNameFor, isPrivateAddress, looksLikeHtml, opFor, parseHls, parseOptions, pickVariant, redact, refererFor, resumeStartOk, safeBase, segmentIv } from '../src/shared/extract'

test('private addresses and names are refused', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.1', '169.254.169.254', '172.20.0.1', '::1', 'fe80::1', 'fd00::1', '100.64.0.1']) assert.equal(isPrivateAddress(ip), true, ip)
  for (const ip of ['8.8.8.8', '172.32.0.1', '93.184.216.34']) assert.equal(isPrivateAddress(ip), false, ip)
  for (const u of ['http://localhost/a.mp4', 'http://192.168.1.5/a.mp4', 'https://printer.local/x', 'http://intranet/x', 'file:///c:/a.mp4', 'https://u:p@example.com/a.mp4', 'ftp://example.com/a']) assert.equal(fetchable(u).ok, false, u)
  assert.equal(fetchable('https://example.com/a.mp4?token=1').ok, true)
})

test('addresses are redacted and referers stay on the site', () => {
  assert.equal(redact('https://cdn.example.com/v/a.mp4?token=SECRET'), 'cdn.example.com/v/a.mp4')
  assert.ok(!redact('https://x.com/a?sig=SECRET').includes('SECRET'))
  assert.equal(refererFor('https://www.example.com/page?x=1', 'https://cdn.example.com/a.mp4'), 'https://www.example.com/page')
  assert.equal(refererFor('https://www.example.com/page', 'https://other.org/a.mp4'), null)
})

test('file names are safe and get an extension', () => {
  assert.equal(fileNameFor({ url: 'https://a.com/v/clip.mp4?x=1', title: 't', mime: 'video/mp4', kind: 'video' }), 'clip.mp4')
  assert.equal(fileNameFor({ url: 'https://a.com/download', title: 'My: video?', mime: 'video/webm', kind: 'video' }), 'My video.webm')
  assert.equal(fileNameFor({ url: 'https://a.com/x', title: 't', mime: '', disposition: 'attachment; filename="..\\..\\evil.mp4"', kind: 'video' }).includes('\\'), false)
  assert.equal(safeBase('con'), '_con')
  assert.equal(safeBase('a/b\\c'), 'a b c')
})

test('html is not media', () => {
  assert.equal(looksLikeHtml(new TextEncoder().encode('  <!DOCTYPE html><html>')), true)
  assert.equal(looksLikeHtml(new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112])), false)
})

test('options are checked', () => {
  const o = parseOptions({ keepFile: false, library: { folderId: 'f1' }, convert: 'gif', audio: 'bogus' }, 'convert')
  assert.deepEqual(o, { keepFile: false, library: { folderId: 'f1', keepFile: false }, convert: 'gif', audio: 'm4a', from: null, to: null, precise: true })
  assert.equal(parseOptions({ convert: 'gif' }, 'download').convert, null)
  assert.equal(parseOptions('x', 'convert').convert, 'mp4')
})

test('resume only when the server confirms the start', () => {
  assert.equal(resumeStartOk(206, 'bytes 100-199/200', 100), true)
  assert.equal(resumeStartOk(206, 'bytes 0-199/200', 100), false)
  assert.equal(resumeStartOk(200, null, 100), false)
})

test('HLS playlists', () => {
  const media = '#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:5\n#EXTINF:4,\na.ts\n#EXTINF:4,\nhttps://other.com/b.ts\n#EXT-X-ENDLIST\n'
  const p = parseHls(media, 'https://x.com/v/index.m3u8')
  assert.equal(p.type, 'media')
  if (p.type === 'media') {
    assert.equal(p.segments[0]!.url, 'https://x.com/v/a.ts')
    assert.equal(p.segments[1]!.seq, 6)
  }
  const master = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1000,RESOLUTION=640x360\nlow.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=3000,RESOLUTION=1280x720\nhi.m3u8\n'
  const m = parseHls(master, 'https://x.com/m.m3u8')
  assert.equal(m.type === 'master' && pickVariant(m.variants), 'https://x.com/hi.m3u8')
  assert.equal(parseHls('#EXTM3U\n#EXTINF:4,\na.ts\n', 'https://x.com/i.m3u8').type, 'refused')
  assert.equal(parseHls('#EXTM3U\n#EXT-X-KEY:METHOD=SAMPLE-AES,URI="k"\n#EXTINF:4,\na.ts\n#EXT-X-ENDLIST', 'https://x.com/i.m3u8').type, 'refused')
  assert.equal(parseHls('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="k",KEYFORMAT="com.apple.streamingkeydelivery"\n#EXTINF:4,\na.ts\n#EXT-X-ENDLIST', 'https://x.com/i.m3u8').type, 'refused')
  const aes = parseHls('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="k.bin",IV=0x1F\n#EXTINF:4,\na.ts\n#EXT-X-ENDLIST', 'https://x.com/i.m3u8')
  assert.equal(aes.type, 'media')
  if (aes.type === 'media') {
    assert.equal(aes.segments[0]!.key!.uri, 'https://x.com/k.bin')
    assert.equal(segmentIv(aes.segments[0]!.key!, 0)[15], 0x1f)
    assert.equal(segmentIv({ uri: '', iv: '' }, 258)[14], 1)
  }
})

test('Extract & Convert picks a preset per item', () => {
  assert.deepEqual(opFor('video', 'a.webm', 'mp4'), { op: 'videoToMp4' })
  assert.deepEqual(opFor('video', 'a.mp4', 'mp4'), { op: 'resizeVideo' })
  assert.deepEqual(opFor('gif', 'a.gif', 'mp4'), { op: 'gifToMp4' })
  assert.deepEqual(opFor('video', 'a.mp4', 'gif'), { op: 'videoToGif' })
  assert.deepEqual(opFor('audio', 'a.mp3', 'audio'), { op: 'extractAudio' })
  assert.ok('keep' in opFor('image', 'a.jpg', 'mp4'))
  assert.ok('keep' in opFor('audio', 'a.mp3', 'mp4'))
})

test('provenance keeps the page without credentials, query or fragment', async () => {
  const { sourceFromPage, sourceText } = await import('../src/shared/library')
  const s = sourceFromPage('https://user:pw@example.com/watch/clip?token=SECRET&sig=1#t=5', 'A\u0000 title\n with\tcontrols', '2026-11-02T00:00:00Z')
  assert.deepEqual(s, { page: 'https://example.com/watch/clip', title: 'A title with controls', at: '2026-11-02T00:00:00Z' })
  assert.ok(!JSON.stringify(s).includes('SECRET') && !JSON.stringify(s).includes('pw'))
  assert.equal(sourceFromPage('file:///c:/a.mp4', 't'), null)
  assert.equal(sourceFromPage('not a url', 't'), null)
  assert.equal(sourceFromPage('https://a.com/x', '  ')?.title, undefined)
  assert.equal(sourceText(s ?? undefined), 'Downloaded from https://example.com/watch/clip (A title with controls)')
})
