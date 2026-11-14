import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { resolve } from 'node:path'
import type { Browser } from 'playwright-core'
import { cleanup, e2eSkip, launchBrowser, TEST_TIMEOUT_MS } from './e2e'

function crc32(buf: Buffer): number {
  let c = ~0
  for (const b of buf) {
    c ^= b
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(w: number, h: number, rgb: [number, number, number]): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  const row = Buffer.alloc(1 + w * 3)
  for (let x = 0; x < w; x++) row.set(rgb, 1 + x * 3)
  const raw = Buffer.concat(Array.from({ length: h }, () => row))
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

/** Mono PCM WAV, `seconds` of a 440 Hz tone at 48 kHz. */
function wavTone(seconds: number): Buffer {
  const rate = 48_000
  const n = Math.floor(rate * seconds)
  const data = Buffer.alloc(n * 2)
  for (let i = 0; i < n; i++) {
    const s = Math.sin((2 * Math.PI * 440 * i) / rate)
    data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(s * 16000))), i * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

test(
  'video + photo + music Quick journey exports a playable MP4 with correct duration',
  { skip: e2eSkip(), timeout: TEST_TIMEOUT_MS },
  async () => {
    const { createServer } = await import('vite')
    const react = (await import('@vitejs/plugin-react')).default
    const server = await createServer({
      configFile: false,
      root: resolve('web'),
      logLevel: 'error',
      plugins: [react()],
      define: { __MM_CHANNEL__: '"dev"', __MM_VERSION__: '""', __MM_BUILD_PROFILE__: '"private"' },
      server: { host: '127.0.0.1', port: 0, strictPort: false, fs: { allow: [resolve('.')] } },
    })
    let browser: Browser | undefined
    try {
      await server.listen()
      const origin = `http://127.0.0.1:${(server.httpServer!.address() as { port: number }).port}`
      browser = await launchBrowser()
      const page = await browser.newPage()
      const foreign: string[] = []
      page.on('request', (r) => {
        const u = r.url()
        if (!u.startsWith(origin) && !u.startsWith('blob:') && !u.startsWith('data:')) foreign.push(u)
      })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(String(e)))

      await page.goto(origin + '/quick.html')
      await page.waitForFunction(
        () => (window as unknown as { __mirage: { mounted: boolean; error: string } }).__mirage.mounted
          || (window as unknown as { __mirage: { error: string } }).__mirage.error !== '',
        undefined,
        { timeout: 60_000 },
      )
      await page.waitForTimeout(800)
      assert.equal(await page.evaluate(() => (window as unknown as { __mirage: { error: string } }).__mirage.error), '')

      // Build a 2 s solid-green avc1 MP4 in-page (same encoder path as export) for VideoDecoder demux.
      const clip = await page.evaluate(async () => (window as unknown as { __mirage: { makeClipMp4: (s?: number) => Promise<number[]> } }).__mirage.makeClipMp4(2))
      assert.ok(clip.length > 500, 'fixture mp4 encoded')

      // Step 1 Add media: video clip + photo
      await page.setInputFiles('#pick', [
        { name: 'clip.mp4', mimeType: 'video/mp4', buffer: Buffer.from(clip) },
        { name: 'photo.png', mimeType: 'image/png', buffer: png(320, 180, [220, 30, 30]) },
      ])
      await page.waitForFunction(() => (window as unknown as { __mirage: { sealedFiles: number } }).__mirage.sealedFiles >= 2, undefined, { timeout: 120_000 })
      const afterMedia = await page.evaluate(() => (window as unknown as { __mirage: ProbeLike }).__mirage)
      console.log('journey media:', JSON.stringify({
        sealedFiles: afterMedia.sealedFiles,
        sealedVideo: afterMedia.sealedVideo,
        decodePaths: afterMedia.decodePaths,
        error: afterMedia.error,
      }))
      assert.equal(afterMedia.error, '', 'media error: ' + afterMedia.error)
      assert.ok(afterMedia.sealedVideo >= 1, 'video sealed')
      assert.ok(afterMedia.decodePaths.includes('videodecoder') || afterMedia.decodePaths.includes('htmlvideo'), 'decode path recorded')

      // Step 3 Music
      await page.setInputFiles('#pick-music', [
        { name: 'tone.wav', mimeType: 'audio/wav', buffer: wavTone(3) },
      ])
      await page.waitForFunction(() => (window as unknown as { __mirage: { sealedAudio: number } }).__mirage.sealedAudio >= 1)

      // Walk Layout / Music / Preview / Export step buttons
      await page.click('#web-walk-steps')
      await page.waitForTimeout(300)
      await page.click('#web-preview-play')
      await page.waitForTimeout(400)
      await page.click('#web-preview-pause')

      const mid = await page.evaluate(() => (window as unknown as { __mirage: ProbeLike }).__mirage)
      assert.ok(mid.previewPainted, 'preview painted')
      assert.ok(mid.stepsVisited.length >= 3, 'steps visited ' + JSON.stringify(mid.stepsVisited))

      // Export
      await page.click('#web-export')
      await page.waitForFunction(() => {
        const m = (window as unknown as { __mirage: { exportBytes: number; error: string } }).__mirage
        return m.exportBytes > 0 || m.error !== ''
      }, undefined, { timeout: 180_000 })
      const probe = await page.evaluate(() => (window as unknown as { __mirage: ProbeLike }).__mirage)
      assert.equal(probe.error, '', 'export error: ' + probe.error)
      assert.ok((probe.exportBytes as number) > 1000)

      const media = await page.evaluate(async (url) => {
        const blob = await (await fetch(url)).blob()
        const v = document.createElement('video')
        v.muted = true
        v.src = URL.createObjectURL(blob)
        await new Promise<void>((res, rej) => { v.onloadedmetadata = () => res(); v.onerror = () => rej(new Error('video decode failed')) })
        return { duration: v.duration, w: v.videoWidth, h: v.videoHeight }
      }, probe.exportUrl as string)

      // 2 s video + default photoDuration 3 s ≈ 5 s
      console.log(`journey export: ${probe.exportBytes} bytes in ${probe.exportMs} ms, ${JSON.stringify(media)}, decode=${JSON.stringify(probe.decodePaths)}`)
      assert.equal(media.w, 1280)
      assert.ok(media.duration > 4.5 && media.duration < 5.6, 'expected ~5 s, got ' + media.duration)
      assert.deepEqual(probe.guardBlocked, [])
      assert.deepEqual(errors, [])
      assert.deepEqual(foreign, [])

      const shell = await page.locator('#web-app-shell').count()
      assert.equal(shell, 1, 'app shell present')
      const brand = await page.locator('.web-wordmark').textContent()
      assert.match(brand || '', /MONTAGE MIRAGE/)
    } finally {
      await cleanup(browser, server)
    }
  },
)

interface ProbeLike {
  sealedFiles: number
  sealedVideo: number
  sealedAudio: number
  decodePaths: string[]
  error: string
  exportBytes: number
  exportMs: number
  exportUrl: string
  previewPainted: boolean
  stepsVisited: number[]
  guardBlocked: string[]
}
