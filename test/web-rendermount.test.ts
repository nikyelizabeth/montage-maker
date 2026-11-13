import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { resolve } from 'node:path'
import type { Browser } from 'playwright-core'
import { cleanup, e2eSkip, launchBrowser, TEST_TIMEOUT_MS } from './web/e2e'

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

test(
  'the real renderer QuickView mounts in headless Edge with the window.api shim',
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
      await page.waitForFunction(() => (window as unknown as { __mirage: { mounted: boolean; error: string } }).__mirage.mounted || (window as unknown as { __mirage: { error: string } }).__mirage.error !== '', undefined, { timeout: 60_000 })
      await page.waitForTimeout(1500)
      const text = await page.evaluate(() => document.body.innerText)
      const unsupported = await page.evaluate(() => Array.from((window as unknown as { __mirage: { unsupported: Set<string> } }).__mirage.unsupported))
      console.log('render mount: unsupported api calls =', JSON.stringify(unsupported))
      console.log('render mount: text =', JSON.stringify(text.slice(0, 300)))
      assert.ok(/Add media|Media|Layout/i.test(text), 'Quick steps are visible')

      // Add two pictures through the real Media step, export through the web adapters.
      await page.setInputFiles('#pick', [
        { name: 'red.png', mimeType: 'image/png', buffer: png(320, 180, [220, 30, 30]) },
        { name: 'blue.png', mimeType: 'image/png', buffer: png(180, 320, [30, 30, 220]) },
      ])
      await page.waitForFunction(() => (window as unknown as { __mirage: { sealedFiles: number } }).__mirage.sealedFiles === 2)
      await page.waitForFunction(() => document.body.innerText.includes('red.png'))
      await page.click('#web-export')
      await page.waitForFunction(() => {
        const m = (window as unknown as { __mirage: { exportBytes: number; error: string } }).__mirage
        return m.exportBytes > 0 || m.error !== ''
      }, undefined, { timeout: 120_000 })
      const probe = await page.evaluate(() => (window as unknown as { __mirage: Record<string, unknown> }).__mirage)
      assert.equal(probe.error, '', 'export error: ' + probe.error)
      const media = await page.evaluate(async (url) => {
        const blob = await (await fetch(url)).blob()
        const v = document.createElement('video')
        v.muted = true
        v.src = URL.createObjectURL(blob)
        await new Promise<void>((res, rej) => { v.onloadedmetadata = () => res(); v.onerror = () => rej(new Error('video decode failed')) })
        return { duration: v.duration, w: v.videoWidth, h: v.videoHeight }
      }, probe.exportUrl as string)
      console.log(`render mount export: ${probe.exportBytes} bytes in ${probe.exportMs} ms, ${JSON.stringify(media)}`)
      assert.equal(media.w, 1280)
      assert.ok(media.duration > 1, 'playable, duration ' + media.duration)
      assert.deepEqual(probe.guardBlocked, [])
      assert.deepEqual(errors, [])
      assert.deepEqual(foreign, [])
    } finally {
      await cleanup(browser, server)
    }
  },
)
