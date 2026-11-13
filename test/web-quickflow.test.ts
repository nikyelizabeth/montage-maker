import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { clampSeconds, clipAtFrame, planFrames } from '../web/src/quickPlan'

test('quick plan: frames per clip and lookup', () => {
  const clips = [
    { id: 'a', name: 'a', seconds: 2 },
    { id: 'b', name: 'b', seconds: 1 },
  ]
  const { perClip, total } = planFrames(clips, 30)
  assert.deepEqual(perClip, [60, 30])
  assert.equal(total, 90)
  assert.equal(clipAtFrame(perClip, 0), 0)
  assert.equal(clipAtFrame(perClip, 59), 0)
  assert.equal(clipAtFrame(perClip, 60), 1)
  assert.equal(clipAtFrame(perClip, 90), -1)
  assert.equal(clampSeconds(0), 0.5)
  assert.equal(clampSeconds(99), 30)
  assert.equal(clampSeconds(NaN), 2)
})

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
/** Solid-colour RGB PNG fixture. */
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

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const haveEdge = existsSync(EDGE) || !!process.env.MM_WEB_BROWSER_PATH

test(
  'quick flow runs headless in the installed browser: sealed media, no foreign network, playable MP4',
  { skip: haveEdge ? false : 'no installed Edge/Chrome', timeout: 180_000 },
  async () => {
    const { chromium } = await import('playwright-core')
    const { createServer } = await import('vite')
    const server = await createServer({ configFile: false, root: resolve('web'), logLevel: 'error', server: { host: '127.0.0.1', port: 0, strictPort: false } })
    await server.listen()
    const addr = server.httpServer!.address() as { port: number }
    const origin = `http://127.0.0.1:${addr.port}`
    const browser = await chromium.launch({ channel: 'msedge', headless: true }).catch(() => chromium.launch({ channel: 'chrome', headless: true }))
    try {
      const page = await browser.newPage()
      const foreign: string[] = []
      page.on('request', (r) => {
        const u = r.url()
        if (!u.startsWith(origin) && !u.startsWith('blob:') && !u.startsWith('data:')) foreign.push(u)
      })
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(String(e)))
      await page.goto(origin)
      await page.setInputFiles('#pick', [
        { name: 'red.png', mimeType: 'image/png', buffer: png(320, 180, [220, 30, 30]) },
        { name: 'blue.png', mimeType: 'image/png', buffer: png(180, 320, [30, 30, 220]) },
      ])
      await page.waitForFunction(() => (window as unknown as { __mirage: { sealedFiles: number } }).__mirage.sealedFiles === 2)

      const sealed = await page.evaluate(async () => {
        const root = await navigator.storage.getDirectory()
        const out: { name: string; magic: string; size: number }[] = []
        for await (const [name, h] of (root as unknown as { entries(): AsyncIterable<[string, FileSystemFileHandle]> }).entries()) {
          if (!name.endsWith('.mmenc')) continue
          const f = await h.getFile()
          out.push({ name, magic: new TextDecoder().decode(new Uint8Array(await f.slice(0, 6).arrayBuffer())), size: f.size })
        }
        return out
      })
      assert.ok(sealed.length >= 2, 'media files are stored as .mmenc')
      assert.ok(sealed.every((s) => s.magic === 'MMENC2'), 'stored media carries the MMENC2 header')

      await page.click('#export')
      await page.waitForFunction(() => {
        const m = (window as unknown as { __mirage: { exportBytes: number; error: string } }).__mirage
        return m.exportBytes > 0 || m.error !== ''
      }, undefined, { timeout: 120_000 })
      const probe = await page.evaluate(() => (window as unknown as { __mirage: Record<string, unknown> }).__mirage)
      assert.equal(probe.error, '', 'export error: ' + probe.error)
      assert.ok((probe.exportBytes as number) > 1000)

      const media = await page.evaluate(async (url) => {
        const blob = await (await fetch(url)).blob()
        const v = document.createElement('video')
        v.muted = true
        v.src = URL.createObjectURL(blob)
        await new Promise<void>((res, rej) => { v.onloadedmetadata = () => res(); v.onerror = () => rej(new Error('video decode failed')) })
        return { duration: v.duration, w: v.videoWidth, h: v.videoHeight, type: blob.type }
      }, probe.exportUrl as string)
      console.log(`web quick flow: export ${probe.exportBytes} bytes in ${probe.exportMs} ms, ${JSON.stringify(media)}`)
      assert.equal(media.w, 1280)
      assert.equal(media.h, 720)
      assert.ok(Math.abs(media.duration - 4) < 0.2, 'two 2 s clips make about 4 s, got ' + media.duration)

      assert.deepEqual(probe.guardBlocked, [], 'net guard blocked nothing in normal use')
      assert.deepEqual(foreign, [], 'no request left the origin')
      assert.deepEqual(errors, [])
    } finally {
      await browser.close()
      await server.close()
    }
  },
)
