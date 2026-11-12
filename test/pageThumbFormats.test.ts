/**
 * FIX-browser-page-media-previews-formats: signature detection, labels, size caps, OOP decode contract.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyThumbBytes,
  containerLabel,
  describeMedia,
  detectImageFormat,
  formatLabelOf,
  gifHeaderSize,
  imageHeaderSize,
  imageMime,
  isDecodable,
  jpegHeaderSize,
  pngHeaderSize,
  previewNote,
  THUMB_DECODE_MS,
  THUMB_MAX_BYTES,
  THUMB_MAX_SIDE,
  webpHeaderSize,
  type ImageFormat,
  type MediaItem
} from '../src/shared/pageMedia'

const item = (o: Partial<MediaItem>): MediaItem => ({
  id: o.id ?? 'x',
  kind: o.kind ?? 'image',
  url: o.url ?? 'https://s.test/a.jpg',
  title: o.title ?? 'a',
  source: o.source ?? 'page',
  certainty: o.certainty ?? 'likely',
  note: o.note ?? '',
  width: o.width ?? 1920,
  height: o.height ?? 1080,
  duration: o.duration ?? null,
  size: o.size ?? null,
  mime: o.mime ?? '',
  thumb: o.thumb ?? '',
  group: o.group ?? 'g',
  small: o.small ?? false,
  format: o.format,
  noThumb: o.noThumb
})

/** Minimal valid PNG 1×1. */
const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00, 0x00, 0x00, 0x03, 0x00, 0x01, 0x00, 0x05, 0xfe, 0xd4, 0xef, 0x00, 0x00, 0x00, 0x00, 0x49,
  0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82
])
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xd9])
const GIF = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x21, 0xf9, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44, 0x01, 0x00, 0x3b])
const BMP = Uint8Array.from([
  0x42, 0x4d, 0x3a, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x36, 0x00, 0x00, 0x00, 0x28, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00, 0x18, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff, 0xff, 0xff, 0x00
])
const WEBP = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20, 0x18, 0x00, 0x00, 0x00, 0x30, 0x01, 0x00, 0x9d, 0x01, 0x2a, 0x01, 0x00, 0x01, 0x00, 0x02, 0x00,
  0x34, 0x25, 0xa4, 0x00, 0x03, 0x70, 0x00, 0xfe, 0xfb, 0xfd, 0x50, 0x00
])
const AVIF = Uint8Array.from([
  0x00, 0x00, 0x00, 0x1c, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66, 0x00, 0x00, 0x00, 0x00, 0x61, 0x76, 0x69, 0x66, 0x6d, 0x69, 0x66, 0x31, 0x6d, 0x69, 0x61, 0x66
])
const SVG = new TextEncoder().encode(
  '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>window.__evil=1</script><rect width="10" height="10" fill="red"/></svg>'
)
const SVG_XML = new TextEncoder().encode('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"><script>throw 1</script></svg>')

test('signature detection for each preview format', () => {
  const cases: [Uint8Array, ImageFormat][] = [
    [PNG, 'PNG'],
    [JPEG, 'JPEG'],
    [GIF, 'GIF'],
    [BMP, 'BMP'],
    [WEBP, 'WebP'],
    [AVIF, 'AVIF'],
    [SVG, 'SVG'],
    [SVG_XML, 'SVG']
  ]
  for (const [bytes, want] of cases) {
    assert.equal(detectImageFormat(bytes), want, want)
    assert.equal(isDecodable(bytes), true, want)
    assert.deepEqual(classifyThumbBytes(bytes), { format: want }, want)
    assert.ok(imageMime(want).startsWith('image/'), want)
  }
  assert.equal(detectImageFormat(Uint8Array.from([0x00, 0x01, 0x02, 0x03])), null)
  assert.deepEqual(classifyThumbBytes(Uint8Array.from([0x00, 0x01, 0x02, 0x03])), { why: 'format' })
})

test('mismatched URL extension does not decide the picture type (signature wins in labels)', () => {
  const webpNamedJpg = item({ url: 'https://cdn.test/photo.jpg', format: 'WebP', width: 800, height: 600 })
  assert.equal(formatLabelOf(webpNamedJpg), 'WebP')
  assert.match(describeMedia(webpNamedJpg), /800 × 600 · WebP/)
  assert.doesNotMatch(describeMedia(webpNamedJpg), /\.jpg|JPEG/)
})

test('describeMedia shows resolution × format; video shows container (not poster picture type)', () => {
  assert.match(describeMedia(item({ format: 'JPEG', width: 1920, height: 1080 })), /1920 × 1080 · JPEG/)
  assert.match(describeMedia(item({ kind: 'video', url: 'https://a.test/v.mp4', width: 1280, height: 720 })), /1280 × 720 · MP4/)
  assert.match(describeMedia(item({ kind: 'video', url: 'https://a.test/v.mp4', format: 'PNG', width: 1280, height: 720 })), /1280 × 720 · MP4/)
  assert.match(describeMedia(item({ kind: 'gif', url: 'https://a.test/a.gif', width: 100, height: 100 })), /GIF/)
  assert.equal(containerLabel('https://a.test/x.webm'), 'WEBM')
  assert.equal(containerLabel('https://a.test/x', 'video/mp4'), 'MP4')
})

test('unsupported format message does not list format names', () => {
  const note = previewNote(item({ noThumb: 'format', thumb: '' }))
  assert.equal(note, 'No preview for this format')
  assert.doesNotMatch(note, /PNG|JPEG|WebP|only/)
})

test('size caps: 20 MB input, 16k side, 3 s decode budget; oversize refused before decode', () => {
  assert.equal(THUMB_MAX_BYTES, 20 * 1024 * 1024)
  assert.equal(THUMB_MAX_SIDE, 16_384)
  assert.equal(THUMB_DECODE_MS, 3_000)
  const hugePng = new Uint8Array(24)
  hugePng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x40, 0x01, 0x00, 0x00, 0x40, 0x01])
  const size = imageHeaderSize(hugePng, 'PNG')
  assert.ok(size)
  assert.ok(size!.width > THUMB_MAX_SIDE)
  assert.deepEqual(classifyThumbBytes(hugePng), { why: 'failed' })
})

test('GIF and BMP header sizes parse', () => {
  assert.deepEqual(imageHeaderSize(GIF, 'GIF'), { width: 1, height: 1 })
  assert.deepEqual(imageHeaderSize(BMP, 'BMP'), { width: 1, height: 1 })
  assert.deepEqual(imageHeaderSize(PNG, 'PNG'), { width: 1, height: 1 })
})

test('per-format header helpers match imageHeaderSize (PNG/GIF/BMP/JPEG/WebP)', () => {
  assert.deepEqual(pngHeaderSize(PNG), imageHeaderSize(PNG, 'PNG'))
  assert.deepEqual(gifHeaderSize(GIF), imageHeaderSize(GIF, 'GIF'))
  assert.deepEqual(imageHeaderSize(BMP, 'BMP'), { width: 1, height: 1 })
  assert.equal(pngHeaderSize(Uint8Array.from([0, 1, 2])), null)
  assert.equal(gifHeaderSize(Uint8Array.from([0x47, 0x49, 0x46])), null)

  // Minimal JPEG with APP0 skipped then SOF0 2×3 (height then width, big-endian).
  const jpegSof = Uint8Array.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x02, 0x00, 0x03, 0x01, 0x11, 0x00, 0xff, 0xd9
  ])
  assert.deepEqual(jpegHeaderSize(jpegSof), { width: 3, height: 2 })
  assert.deepEqual(imageHeaderSize(jpegSof, 'JPEG'), { width: 3, height: 2 })
  assert.equal(jpegHeaderSize(JPEG), null, 'JFIF-only head has no SOF')
  assert.equal(imageHeaderSize(JPEG, 'JPEG'), null)

  assert.deepEqual(webpHeaderSize(WEBP), { width: 1, height: 1 })
  assert.deepEqual(imageHeaderSize(WEBP, 'WebP'), { width: 1, height: 1 })
  // VP8X: canvas size is stored as width-1 / height-1 (little-endian 24-bit) at bytes 24–29.
  const webpVp8x = Uint8Array.from([
    0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58, 0x0a, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x09, 0x00, 0x00, 0x13, 0x00, 0x00
  ])
  assert.deepEqual(webpHeaderSize(webpVp8x), { width: 10, height: 20 })
  assert.deepEqual(imageHeaderSize(webpVp8x, 'WebP'), { width: 10, height: 20 })
  assert.equal(imageHeaderSize(SVG, 'SVG'), null, 'SVG has no header size here')
  assert.equal(imageHeaderSize(AVIF, 'AVIF'), null, 'AVIF size not parsed from ftyp alone')
})

test('SVG with <script> is still classified as SVG (scripts disabled in sandboxed decoder)', () => {
  assert.equal(detectImageFormat(SVG), 'SVG')
  assert.match(new TextDecoder().decode(SVG), /<script>/)
  const decode = readFileSync(fileURLToPath(new URL('../src/main/pageThumbDecode.ts', import.meta.url)), 'utf8')
  assert.match(decode, /javascript:\s*false/)
})

test('OOP decode contract: pageThumb injects decoder; never createFromBuffer on fetched bytes; sandbox + no network', () => {
  const thumb = readFileSync(fileURLToPath(new URL('../src/main/pageThumb.ts', import.meta.url)), 'utf8')
  assert.match(thumb, /decode:\s*ThumbDecoder\s*=\s*sandboxedDecode/)
  assert.match(thumb, /classifyThumbBytes\(bytes\)/)
  assert.match(thumb, /await decode\(bytes,\s*format\)/)
  assert.match(thumb, /createFromBuffer\(decoded\.png\)/)
  assert.doesNotMatch(thumb, /createFromBuffer\(bytes\)/)
  assert.doesNotMatch(thumb, /writeFile|createWriteStream/)

  const decode = readFileSync(fileURLToPath(new URL('../src/main/pageThumbDecode.ts', import.meta.url)), 'utf8')
  assert.match(decode, /javascript:\s*false/)
  assert.match(decode, /createAppWindow\(\s*'worker'/)
  assert.match(decode, /onBeforeRequest/)
  assert.match(decode, /cancel:\s*true/)
  assert.match(decode, /sandbox:\s*true/)
  assert.match(decode, /nodeIntegration:\s*false/)
  assert.match(decode, /contextIsolation:\s*true/)
  assert.match(decode, /offscreen:\s*true/)
  assert.match(decode, /THUMB_DECODE_MS/)
  assert.doesNotMatch(decode, /writeFile|createWriteStream/)
})
