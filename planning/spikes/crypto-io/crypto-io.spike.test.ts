// Throwaway spike (not product code): measures ways to feed FFmpeg from MMENC2 files without a plaintext copy.
// Run: node --import ./test/ts-hooks.mjs --test planning/spikes/crypto-io/crypto-io.spike.test.ts
// Uses only %TEMP%\mm-crypto-io-spike and the vendored ffmpeg. Prints one JSON line per measurement ("SPIKE ...").
import { test } from 'node:test'
import { execFile, spawn } from 'node:child_process'
import { createServer, type Server } from 'node:http'
import { mkdir, rm, stat, readdir } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ChunkedWriter, EncryptedReader, decryptFile, encryptFile } from '../../../src/main/chunked'

const FF = path.resolve('vendor/ffmpeg/ffmpeg.exe')
const dir = path.join(tmpdir(), 'mm-crypto-io-spike')
const domain = Buffer.alloc(16, 7)
let domainKey = randomBytes(32)
const keyFor = (d: Buffer): Buffer | null => (d.equals(domain) ? domainKey : null)
const say = (o: Record<string, unknown>): void => console.log('SPIKE ' + JSON.stringify(o))

const run = (args: string[], timeout = 240_000): Promise<{ ms: number; code: number; err: string }> =>
  new Promise((resolve) => {
    const t0 = performance.now()
    execFile(FF, ['-hide_banner', '-v', 'error', '-y', ...args], { timeout, maxBuffer: 1 << 24 }, (e, _o, se) =>
      resolve({ ms: Math.round(performance.now() - t0), code: e ? ((e as { code?: number }).code ?? 1) : 0, err: String(se).slice(0, 160) })
    )
  })

/** Loopback server: decrypts on the fly, Range-capable, one random token, counts bytes decrypted. */
function serve(file: string, token: string, stats: { bytes: number; requests: number; ranges: number }): Promise<{ srv: Server; url: string; reader: EncryptedReader }> {
  return EncryptedReader.open(file, keyFor).then(
    (reader) =>
      new Promise((resolve) => {
        const srv = createServer(async (req, res) => {
          if (req.url !== `/${token}`) return void res.writeHead(404).end()
          stats.requests++
          const size = reader.size
          const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
          let start = 0
          let end = size - 1
          if (m) {
            stats.ranges++
            if (m[1] !== '') start = Number(m[1])
            if (m[2] !== '') end = Math.min(size - 1, Number(m[2]))
            if (m[1] === '' && m[2] !== '') {
              start = Math.max(0, size - Number(m[2]))
              end = size - 1
            }
            res.writeHead(206, { 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, 'Content-Type': 'application/octet-stream' })
          } else res.writeHead(200, { 'Accept-Ranges': 'bytes', 'Content-Length': size, 'Content-Type': 'application/octet-stream' })
          if (req.method === 'HEAD') return void res.end()
          try {
            for (let at = start; at <= end && !res.destroyed; at += 1 << 20) {
              const data = await reader.read(at, Math.min(end, at + (1 << 20) - 1))
              stats.bytes += data.length
              if (!res.write(data)) await new Promise((r) => res.once('drain', r))
            }
            res.end()
          } catch {
            res.destroy() // key wiped / integrity: the stream just stops
          }
        })
        srv.listen(0, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${(srv.address() as { port: number }).port}/${token}`, reader }))
      })
  )
}

test('crypto-io spike', { timeout: 400_000 }, async () => {
  try {
    await body()
  } catch (e) {
    say({ step: 'ERROR', message: String((e as Error).stack).slice(0, 600) })
  }
})

async function body(): Promise<void> {
  await rm(dir, { recursive: true, force: true })
  await mkdir(dir, { recursive: true })
  const clips: Record<string, { plain: string; fast: string; enc: string; encFast: string; secs: number }> = {}
  for (const [name, size, secs] of [['hd', '1920x1080', 30], ['uhd', '3840x2160', 20]] as const) {
    const plain = path.join(dir, `${name}.mp4`) // moov at the end (ffmpeg default without faststart)
    const fast = path.join(dir, `${name}-fast.mp4`)
    const g = await run(['-f', 'lavfi', '-i', `testsrc2=s=${size}:r=30:d=${secs}`, '-f', 'lavfi', '-i', `sine=d=${secs}`, '-c:v', 'libx264', '-preset', 'veryfast', '-b:v', name === 'hd' ? '12M' : '45M', '-g', '60', '-c:a', 'aac', plain])
    await run(['-i', plain, '-c', 'copy', '-movflags', '+faststart', fast])
    const enc = path.join(dir, `${name}.mmenc`)
    const encFast = path.join(dir, `${name}-fast.mmenc`)
    await encryptFile(domainKey, domain, plain, enc)
    await encryptFile(domainKey, domain, fast, encFast)
    clips[name] = { plain, fast, enc, encFast, secs }
    say({ step: 'clip', name, gen: g.code, mb: Math.round((await stat(plain)).size / 1e6) })
  }

  for (const [name, c] of Object.entries(clips)) {
    await rm(c.enc, { force: true })
    await rm(c.encFast, { force: true })
    await encryptFile(domainKey, domain, c.plain, c.enc)
    await encryptFile(domainKey, domain, c.fast, c.encFast)
    // 0. Today: decrypt whole file to a temp copy, then ffmpeg reads the copy.
    const copy = path.join(dir, `${name}-staged.mp4`)
    const t0 = performance.now()
    await decryptFile(c.enc, copy, keyFor)
    const dec = Math.round(performance.now() - t0)
    const base = await run(['-i', copy, '-an', '-f', 'null', '-'])
    say({ step: 'A-today-temp-copy', name, decryptMs: dec, ffmpegMs: base.ms, totalMs: dec + base.ms })
    await rm(copy, { force: true })

    // B. Loopback HTTP (Range).
    for (const [label, file] of [['moov-at-end', c.enc], ['faststart', c.encFast]] as const) {
      const st = { bytes: 0, requests: 0, ranges: 0 }
      const s = await serve(file, randomBytes(24).toString('hex'), st)
      const full = await run(['-i', s.url, '-an', '-f', 'null', '-'])
      say({ step: 'B-http-full-decode', name, label, ms: full.ms, code: full.code, err: full.err, requests: st.requests, ranges: st.ranges, mbServed: Math.round(st.bytes / 1e6) })
      const st2 = { bytes: 0, requests: 0, ranges: 0 }
      s.srv.close()
      await s.reader.close()
      const s2 = await serve(file, randomBytes(24).toString('hex'), st2)
      const seek = await run(['-ss', String(c.secs - 3), '-i', s2.url, '-t', '1', '-an', '-f', 'null', '-'])
      say({ step: 'B-http-seek-near-end', name, label, ms: seek.ms, code: seek.code, requests: st2.requests, ranges: st2.ranges, mbServed: Math.round(st2.bytes / 1e6) })
      s2.srv.close()
      await s2.reader.close()
    }

    // B'. Wrong token and key wipe mid-job.
    const st3 = { bytes: 0, requests: 0, ranges: 0 }
    const tok = randomBytes(24).toString('hex')
    const s3 = await serve(c.encFast, tok, st3)
    const bad = await run(['-i', s3.url.replace(tok, 'wrong'), '-f', 'null', '-'], 30_000)
    // Finding 1: wiping the area key does NOT stop an already-open reader (it holds a derived per-file key),
    // so a lock must close every open reader. Both cases are measured.
    const lockA = setTimeout(() => domainKey.fill(0), 150)
    const wipeOnly = await run(['-i', s3.url, '-an', '-f', 'null', '-'], 60_000)
    clearTimeout(lockA)
    s3.srv.close()
    await s3.reader.close().catch(() => {})
    domainKey = randomBytes(32) // the old key is wiped; re-encrypt the clips under a fresh one
    await rm(c.enc, { force: true })
    await rm(c.encFast, { force: true })
    await encryptFile(domainKey, domain, c.plain, c.enc)
    await encryptFile(domainKey, domain, c.fast, c.encFast)
    const st5 = { bytes: 0, requests: 0, ranges: 0 }
    const s5 = await serve(c.encFast, randomBytes(24).toString('hex'), st5)
    const lockB = setTimeout(() => void s5.reader.close(), 150) // what a revoking lock does
    const revoked = await run(['-i', s5.url, '-an', '-f', 'null', '-'], 60_000)
    clearTimeout(lockB)
    say({ step: 'B-http-wrong-token-and-lock-midjob', name, wrongTokenExit: bad.code, wipeKeyOnlyExit: wipeOnly.code, wipeKeyOnlyMbServed: Math.round(st3.bytes / 1e6), closeReaderExit: revoked.code, closeReaderMs: revoked.ms, closeReaderMbServed: Math.round(st5.bytes / 1e6) })
    s5.srv.close()

    // C. Pipe (stdin): non-seekable.
    for (const [label, file] of [['moov-at-end', c.enc], ['faststart', c.encFast]] as const) {
      const r = await EncryptedReader.open(file, keyFor)
      const t1 = performance.now()
      const p = spawn(FF, ['-hide_banner', '-v', 'error', '-i', 'pipe:0', '-an', '-f', 'null', '-'])
      let err = ''
      p.stderr.on('data', (d) => (err += d))
      p.stdin.on('error', () => {})
      const done = new Promise<number>((res) => p.on('close', (code) => res(code ?? 1)))
      for (let at = 0; at < r.size; at += 1 << 20) {
        const data = await r.read(at, Math.min(r.size, at + (1 << 20)) - 1)
        if (!p.stdin.write(data)) await new Promise((x) => p.stdin.once('drain', x))
        if (p.stdin.destroyed) break
      }
      p.stdin.end()
      const code = await done
      say({ step: 'C-pipe', name, label, ms: Math.round(performance.now() - t1), code, err: err.slice(0, 120) })
      await r.close()
    }

    // Output side: ffmpeg writes a seekable-free fragmented MP4 to pipe:1 -> ChunkedWriter (no plain file ever).
    const out = path.join(dir, `${name}-out.mmenc`)
    const w = await ChunkedWriter.create(domainKey, domain, out)
    const t2 = performance.now()
    const enc = spawn(FF, ['-hide_banner', '-v', 'error', '-i', c.fast, '-t', '8', '-c', 'copy', '-movflags', 'frag_keyframe+empty_moov+default_base_moof', '-f', 'mp4', 'pipe:1'])
    let n = 0
    enc.stdout.on('data', (d: Buffer) => {
      n += d.length
      enc.stdout.pause()
      void w.write(d).then(() => enc.stdout.resume())
    })
    await new Promise((r) => enc.on('close', r))
    await w.finish()
    say({ step: 'OUT-pipe-fragmented-mp4-to-ChunkedWriter', name, ms: Math.round(performance.now() - t2), plainBytesStreamed: n, encMb: Math.round((await stat(out)).size / 1e6) })
    // Verify the encrypted result decrypts to something ffmpeg can read (via HTTP, i.e. still no plaintext file).
    const st4 = { bytes: 0, requests: 0, ranges: 0 }
    const s4 = await serve(out, randomBytes(24).toString('hex'), st4)
    const v = await run(['-i', s4.url, '-f', 'null', '-'])
    say({ step: 'OUT-verify-readback-via-http', name, code: v.code, err: v.err })
    s4.srv.close()
    await s4.reader.close()
  }

  // Plain-file listing check: what plaintext media exists in the spike folder besides the clips we made ourselves?
  say({ step: 'files', list: (await readdir(dir)).sort() })
  createReadStream // keep import used for tree-shaking linters
}
