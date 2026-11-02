import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  addNetwork,
  classifyResponse,
  cleanMediaUrl,
  filterMedia,
  groupMedia,
  mediaId,
  mergeMedia,
  parseScan,
  sizeFromHeaders,
  MAX_NET_ITEMS,
  MAX_THUMBS
} from '../src/shared/pageMedia'

const T = 'data:image/jpeg;base64,/9j/4AAQ'

test('scan replies from a page are read defensively', () => {
  const raw = JSON.stringify({
    items: [
      { kind: 'video', url: 'https://a.com/v.mp4#t=5', title: ' My   clip ', width: 1280, height: 720, duration: 61.5, thumb: T, el: 0 },
      { kind: 'video', url: 'https://a.com/v-480p.mp4', el: 0 },
      { kind: 'image', url: 'https://a.com/i.png', width: 16, height: 16 },
      { kind: 'video', url: 'blob:https://a.com/1234' },
      { kind: 'video', url: 'javascript:alert(1)' },
      { kind: 'video', url: 'file:///C:/x.mp4' },
      { kind: 'video', url: 'https://u:p@a.com/x.mp4' },
      { kind: 'evil', url: 'https://a.com/x' },
      { kind: 'image', url: 'https://a.com/j.png', thumb: 'data:text/html;base64,AAAA' },
      null,
      'x'
    ]
  })
  const items = parseScan(raw)
  assert.equal(items.length, 5)
  assert.equal(items[0]!.url, 'https://a.com/v.mp4')
  assert.equal(items[0]!.title, 'My clip')
  assert.equal(items[0]!.thumb, T)
  assert.equal(items[0]!.group, items[1]!.group)
  assert.equal(items[2]!.small, true)
  assert.equal(items[2]!.id, mediaId('https://a.com/i.png'))
  assert.equal(items[4]!.thumb, "")
  const blob = parseScan(JSON.stringify({ items: [{ kind: 'video', url: 'blob:https://a.com/1' }] }))[0]!
  assert.equal(blob.certainty, 'unsupported')
  assert.deepEqual(parseScan('not json'), [])
  assert.deepEqual(parseScan(42), [])
  assert.deepEqual(parseScan('{"items":5}'), [])
})

test('thumbnails are capped', () => {
  const many = Array.from({ length: 60 }, (_, i) => ({ kind: 'image', url: `https://a.com/${i}.png`, thumb: T }))
  const got = parseScan(JSON.stringify({ items: many }))
  assert.equal(got.filter((m) => m.thumb).length, MAX_THUMBS)
})

test('media responses are recognised by type, not downloaded', () => {
  const v = classifyResponse({ url: 'https://c.com/a/clip.mp4?x=1', contentType: 'video/mp4', contentLength: 5_000_000, status: 200 })!
  assert.equal(v.kind, 'video')
  assert.equal(v.size, 5_000_000)
  assert.equal(classifyResponse({ url: 'https://c.com/p.m3u8', contentType: 'application/vnd.apple.mpegurl', status: 200 })!.kind, 'stream')
  assert.equal(classifyResponse({ url: 'https://c.com/seg1.ts', contentType: 'video/mp2t', status: 200 }), null)
  assert.equal(classifyResponse({ url: 'https://c.com/a.mp3', contentType: 'audio/mpeg', status: 404 }), null)
  assert.equal(classifyResponse({ url: 'https://c.com/page', contentType: 'text/html', status: 200 }), null)
  assert.equal(classifyResponse({ url: 'https://c.com/tiny.mp4', contentType: 'video/mp4', contentLength: 100, status: 200 }), null)
  assert.equal(classifyResponse({ url: 'https://c.com/blob', resourceType: 'media', contentType: '', status: 206 })!.kind, 'video')
  assert.equal(classifyResponse({ url: 'ftp://c.com/a.mp4', contentType: 'video/mp4' }), null)
  assert.equal(classifyResponse({ url: 'https://c.com/x.gif', contentType: 'image/gif', status: 200 })!.kind, 'gif')
})

test('sizes come from Content-Range when partial', () => {
  assert.equal(sizeFromHeaders({ 'Content-Range': ['bytes 0-99/5000'], 'content-length': ['100'] }), 5000)
  assert.equal(sizeFromHeaders({ 'content-length': ['42'] }), 42)
  assert.equal(sizeFromHeaders({}), null)
})

test('network list: same address once, capped; merging combines what each knows', () => {
  let net = [] as ReturnType<typeof addNetwork>
  const a = classifyResponse({ url: 'https://c.com/a.mp4', contentType: 'video/mp4', contentLength: 9000, status: 200 })!
  net = addNetwork(net, a)
  net = addNetwork(net, { ...a, size: 90000 })
  assert.equal(net.length, 1)
  assert.equal(net[0]!.size, 90000)
  for (let i = 0; i < MAX_NET_ITEMS + 20; i++) net = addNetwork(net, classifyResponse({ url: `https://c.com/${i}.mp4`, contentType: 'video/mp4', contentLength: 9000, status: 200 })!)
  assert.equal(net.length, MAX_NET_ITEMS)
  const scan = parseScan(JSON.stringify({ items: [{ kind: 'video', url: 'https://c.com/a.mp4', width: 640, height: 360, duration: 10, thumb: T }] }))
  const merged = mergeMedia(scan, [a, ...net.slice(-1)])
  assert.equal(merged.length, 2)
  assert.equal(merged[0]!.width, 640)
  assert.equal(merged[0]!.size, 9000)
  assert.equal(merged[0]!.source, 'page')
})

test('filters and grouping', () => {
  const items = parseScan(
    JSON.stringify({
      items: [
        { kind: 'video', url: 'https://a.com/m/show_480p.mp4', width: 640, height: 480 },
        { kind: 'video', url: 'https://a.com/m/show_1080p.mp4', width: 1920, height: 1080 },
        { kind: 'audio', url: 'https://a.com/s.mp3' },
        { kind: 'image', url: 'https://a.com/big.jpg', width: 800, height: 600 },
        { kind: 'image', url: 'https://a.com/px.gif', width: 1, height: 1 }
      ]
    })
  )
  assert.equal(filterMedia(items, { kind: 'all', hideSmall: true }).length, 4)
  assert.equal(filterMedia(items, { kind: 'all', hideSmall: false }).length, 5)
  assert.equal(filterMedia(items, { kind: 'video', hideSmall: true }).length, 2)
  assert.equal(filterMedia(items, { kind: 'image', hideSmall: true }).length, 1)
  const groups = groupMedia(items)
  assert.equal(groups.length, 4)
  assert.equal(groups[0]!.items[0]!.width, 1920)
})

test('media addresses: only web and blob, no credentials', () => {
  assert.equal(cleanMediaUrl('https://a.com/x#frag'), 'https://a.com/x')
  for (const bad of ['data:image/png;base64,AA', 'file:///x', 'media://x', 'https://u@a.com/', '', 42, 'x'.repeat(3000)]) assert.equal(cleanMediaUrl(bad), null)
})
