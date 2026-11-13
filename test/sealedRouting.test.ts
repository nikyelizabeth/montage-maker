import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { readdirSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { EncryptedReader } from '../src/main/chunked'
import { FFMPEG, probeMedia } from '../src/main/ffmpeg'
import { ProtectedStreamRegistry } from '../src/main/protectedStreams'
import { isSealedFile, sealedRouting, type SealedTarget } from '../src/main/sealedOutput'

// The export path (render.ts) routes through sealedRouting; render.ts itself imports Electron and cannot be loaded here.
const KEY = randomBytes(32)
const DOMAIN = randomBytes(16).toString('hex')
let root = ''
let stage = ''
let work = ''
let src = ''
const registry = new ProtectedStreamRegistry((f) => EncryptedReader.open(f, () => KEY))

const target = (lockAfter?: number): SealedTarget => {
  let reads = 0
  return {
    domain: DOMAIN,
    key: () => (lockAfter !== undefined && ++reads > lockAfter ? null : KEY),
    readable: async (file, fn) => {
      const lease = await registry.issue(file, DOMAIN, path.extname(file))
      try {
        return await fn(lease.url)
      } finally {
        lease.release()
      }
    }
  }
}
const plainCalls: string[][] = []
const routing = (t: SealedTarget) =>
  sealedRouting(t, stage, work, async (a) => {
    plainCalls.push(a)
  })
const args = (out: string): string[] => ['-i', src, '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', '-movflags', '+faststart', out]

before(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'mm-sealroute-'))
  stage = path.join(root, 'staging')
  work = path.join(root, 'work')
  await mkdir(stage)
  await mkdir(work)
  src = path.join(root, 'in.mkv')
  const r = spawnSync(FFMPEG, ['-hide_banner', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=25:duration=2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-y', src])
  assert.equal(r.status, 0, String(r.stderr))
})
after(async () => {
  registry.revokeAll()
  await rm(root, { recursive: true, force: true })
})

test('a file next to the output is sealed and reads back; scratch in the work folder stays on the plain runner', async () => {
  const r = routing(target())
  const out = path.join(stage, 'final.part.mp4')
  await r.run(args(out))
  assert.ok(await isSealedFile(out))
  const info = await r.read(out, (u) => probeMedia(u))
  assert.ok((info.duration ?? 0) > 1.5 && info.hasVideo && info.hasAudio)
  assert.deepEqual(plainCalls, [])
  await r.run(args(path.join(work, 'scratch.mp4')))
  assert.equal(plainCalls.length, 1)
  assert.deepEqual(readdirSync(work), [])
})

test('export path: a long filter graph still seals (graph goes in a file that is removed again)', async () => {
  const r = routing(target())
  const out = path.join(stage, 'long.part.mkv')
  const pad = Array.from({ length: 3000 }, () => 'null').join(',')
  await r.run(['-i', src, '-filter_complex', `[0:v]${pad}[v]`, '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'ultrafast', out])
  assert.ok(await isSealedFile(out))
  assert.deepEqual(readdirSync(work), [])
})

test('export path: cancel leaves no output and no .part', async () => {
  const out = path.join(stage, 'cancel.part.mp4')
  const ac = new AbortController()
  setTimeout(() => ac.abort(), 20)
  await assert.rejects(routing(target()).run(args(out), { signal: ac.signal }))
  assert.deepEqual(readdirSync(stage).filter((f) => f.startsWith('cancel')), [])
})

test('export path: a lock during the run fails it and leaves no output', async () => {
  await assert.rejects(routing(target(1)).run(args(path.join(stage, 'lock.part.mp4'))), /locked/)
  assert.deepEqual(readdirSync(stage).filter((f) => f.startsWith('lock')), [])
})

test('export path: already locked before the run writes nothing', async () => {
  await assert.rejects(routing(target(0)).run(args(path.join(stage, 'pre.part.mp4'))), /locked/)
  assert.deepEqual(readdirSync(stage).filter((f) => f.startsWith('pre')), [])
})
