// check: measure
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { FFMPEG } from '../src/main/ffmpeg'
import { EncryptedReader, encryptChunked, fileKey } from '../src/main/chunked'
import { ProtectedStreamRegistry } from '../src/main/protectedStreams'

// Opt-in measurement (MM_MEASURE=1): `mmenc:` protocol vs the loopback HTTP stage, on moov-at-end clips.
// Prints one line per case; asserts only that both paths decode to the same bytes.
const root = process.cwd()
const BIN = ['vendor/ffmpeg-public-safe/ffmpeg.exe', 'vendor/ffmpeg/ffmpeg.exe']
  .map((p) => path.join(root, p))
  .find((p) => existsSync(p) && /\bmmenc\b/.test(spawnSync(p, ['-hide_banner', '-protocols'], { encoding: 'utf8' }).stdout ?? ''))
const skip = !process.env['MM_MEASURE'] && !existsSync(path.join(root, 'planning', 'MM_MEASURE')) ? 'set MM_MEASURE=1' : BIN ? false : 'no mmenc-capable FFmpeg'

function run(args: string[], key: Buffer | null): Promise<{ code: number | null; out: string; ms: number }> {
  return new Promise((resolve, reject) => {
    const t0 = process.hrtime.bigint()
    const p = spawn(BIN!, ['-hide_banner', '-nostdin', ...args], { stdio: ['ignore', 'pipe', 'pipe', 'pipe'], windowsHide: true })
    let out = ''
    p.stdout!.on('data', (d) => (out += d))
    p.stderr!.on('data', () => undefined)
    const k = p.stdio[3] as NodeJS.WritableStream
    k.on('error', () => undefined)
    if (key) k.end(key)
    else k.end()
    p.on('error', reject)
    p.on('close', (code) => resolve({ code, out, ms: Number(process.hrtime.bigint() - t0) / 1e6 }))
  })
}

const median = (a: number[]): number => [...a].sort((x, y) => x - y)[a.length >> 1]
const md5 = (input: string[], extra: string[] = []): string[] => [...extra.slice(0, 2), ...input, ...extra.slice(2), '-map', '0:v:0', '-c', 'copy', '-f', 'md5', '-']
const decodeNull = (input: string[], seek?: number): string[] => [...(seek === undefined ? [] : ['-ss', String(seek)]), ...input, '-map', '0:v:0', ...(seek === undefined ? [] : ['-frames:v', '1']), '-f', 'null', '-']

test('mmenc: vs HTTP stage throughput and seek on moov-at-end 4K and 1080p clips', { skip, timeout: 600000 }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mmenc-measure-'))
  const domainKey = randomBytes(32)
  const reg = new ProtectedStreamRegistry((f) => EncryptedReader.open(f, (d) => (d.length === 16 ? domainKey : null)))
  try {
    // Clips are made with the development FFmpeg (the public-safe build has no software H.264 encoder); decoding uses BIN.
    const enc = ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28']
    console.log(`mmenc-measure decoder=${path.relative(root, BIN!)}`)
    for (const [label, size] of [['1080p', '1920x1080'], ['4K', '3840x2160']] as const) {
      const plain = path.join(dir, `${label}.mp4`)
      const g = spawnSync(FFMPEG, ['-hide_banner', '-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=30:duration=20`, '-pix_fmt', 'yuv420p', ...enc, plain])
      assert.equal(g.status, 0, String(g.stderr))
      const plainBytes = readFileSync(plain)
      const domain = randomBytes(16)
      const encFile = path.join(dir, `${label}.mmenc`)
      writeFileSync(encFile, encryptChunked(domainKey, domain, plainBytes, 16))
      const key = fileKey(domainKey, readFileSync(encFile).subarray(24, 40))
      const mb = statSync(plain).size / 1048576

      const cases: Array<[string, (kind: 'plain' | 'mmenc' | 'http') => Promise<{ code: number | null; out: string; ms: number }>]> = []
      const input = async (kind: 'plain' | 'mmenc' | 'http'): Promise<{ args: string[]; key: Buffer | null; release: () => void }> => {
        if (kind === 'plain') return { args: ['-i', plain], key: null, release: () => undefined }
        if (kind === 'mmenc') return { args: ['-protocol_whitelist', 'mmenc,file', '-mmenc_keyfd', '3', '-i', `mmenc:${encFile}`], key, release: () => undefined }
        const lease = await reg.issue(encFile, 'd', '.mp4')
        return { args: ['-protocol_whitelist', 'http,tcp,file', '-i', lease.url], key: null, release: lease.release }
      }
      cases.push(['decode-all', async (k) => { const i = await input(k); try { return await run(decodeNull(i.args), i.key) } finally { i.release() } }])
      cases.push(['seek-mid', async (k) => { const i = await input(k); try { return await run(decodeNull(i.args, 10), i.key) } finally { i.release() } }])
      cases.push(['copy-md5', async (k) => { const i = await input(k); try { return await run(md5(i.args), i.key) } finally { i.release() } }])

      for (const [name, fn] of cases) {
        const res: Record<string, number> = {}
        let ref = ''
        for (const kind of ['plain', 'mmenc', 'http'] as const) {
          await fn(kind) // warm-up
          const times: number[] = []
          for (let i = 0; i < 5; i++) {
            const r = await fn(kind)
            assert.equal(r.code, 0, `${label} ${name} ${kind}`)
            if (name === 'copy-md5') {
              if (kind === 'plain') ref = r.out
              else assert.equal(r.out, ref, `${label} ${kind} bytes differ`)
            }
            times.push(r.ms)
          }
          res[kind] = median(times)
        }
        console.log(`mmenc-measure ${label} ${Math.round(mb)}MB ${name}: plain=${res['plain'].toFixed(0)}ms mmenc=${res['mmenc'].toFixed(0)}ms http=${res['http'].toFixed(0)}ms`)
      }
    }
  } finally {
    reg.revokeAll()
    rmSync(dir, { recursive: true, force: true })
  }
})
