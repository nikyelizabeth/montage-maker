// check: regression
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, symlinkSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// Main-process modules import electron and worker bundles: the stub hooks must be on before they load.
process.env['MM_STUB_USERDATA'] ??= mkdtempSync(path.join(tmpdir(), 'mm-access-user-'))
// FFmpeg is resolved from <cwd>\vendor\ffmpeg. That folder may hold a build without mmenc:, so point a temp
// working folder's vendor\ffmpeg at the patched public-safe build (same patch set) for this process.
const patched = path.join(process.cwd(), 'vendor', 'ffmpeg-public-safe')
if (existsSync(path.join(patched, 'ffmpeg.exe'))) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'mm-access-cwd-'))
  mkdirSync(path.join(cwd, 'vendor'))
  symlinkSync(patched, path.join(cwd, 'vendor', 'ffmpeg'), 'junction')
  process.chdir(cwd)
}
const { setDataDir } = await import('../src/main/platform')
const { keyring } = await import('../src/main/keyring')
const { encryptChunked } = await import('../src/main/chunked')
const { FFMPEG, runFfmpegBuffer } = await import('../src/main/ffmpeg')
const { mmencLiveCount, mmencUsable } = await import('../src/main/mmencInput')
const { LibraryStore } = await import('../src/main/library/store')
const { configureLibrary, currentLibrary } = await import('../src/main/library/service')
const { closeReaders, streams } = await import('../src/main/library/access')

// End to end through library/access.ts: a real keyring domain, a real Library store and an encrypted item,
// read by a real FFmpeg through mmenc:. A lock mid-job must kill the child, fail the job and leave nothing plain.
const usable = existsSync(FFMPEG) && (await mmencUsable(FFMPEG))
const skip = usable ? false : 'the FFmpeg in use has no working mmenc: protocol (npm run build:ffmpeg)'

function wav(seconds: number): Buffer {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-f', 'lavfi', '-i', `sine=frequency=440:duration=${seconds}`, '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1'], { maxBuffer: 1 << 26 })
  assert.equal(r.status, 0)
  return r.stdout
}

/** Every file under `dir` that contains `needle` (a plaintext marker). */
function leaks(dir: string, needle: Buffer): string[] {
  const hits: string[] = []
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const p = path.join(d, name)
      const st = statSync(p)
      if (st.isDirectory()) walk(p)
      else if (st.size <= 64 * 1024 * 1024 && readFileSync(p).includes(needle)) hits.push(p)
    }
  }
  if (existsSync(dir)) walk(dir)
  return hits
}

test('protected item through access.ts: runFfmpegBuffer works over mmenc: with no stream; a lock mid-job kills the child and leaves nothing', { skip }, async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-access-'))
  setDataDir(path.join(dir, 'data'))
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  configureLibrary(() => path.join(dir, 'lib'))
  try {
    const { record } = await keyring.create('library', 'pw')
    const domain = record.id
    const store = await LibraryStore.create(path.join(dir, 'lib'), 'mixed')
    store.manifest.sharedDomain = domain
    store.manifest.domains.push({ id: domain, label: 'Protected folder 1', visibleName: false, record })
    await store.saveManifest()
    const keyFor = (d: Buffer | string): ReturnType<typeof keyring.handleFor> => keyring.handleFor(d, 'area')
    const ix = await store.loadIndex(domain, (d) => keyFor(d))
    const object = LibraryStore.newObjectName()
    const plain = wav(20)
    const h = keyFor(domain)!
    await mkdir(path.dirname(store.objectPath(object)), { recursive: true })
    await writeFile(store.objectPath(object), encryptChunked(h, Buffer.from(domain, 'hex'), plain))
    const id = '33333333-3333-4333-8333-333333333333'
    ix.assets.push({
      id,
      kind: 'audio',
      storage: { type: 'object', object, encrypted: true },
      originalName: 'secret.wav',
      size: plain.length,
      mtimeMs: 1,
      folderId: null,
      favorite: false,
      tags: [],
      importedAt: '2026-01-01T00:00:00.000Z',
      prep: 'ready',
      version: 1,
      origin: 'import'
    })
    await store.saveIndex(domain, (d) => keyFor(d))
    // The service's own store (what access.ts resolves against) loads the area's index, as unlocking does.
    const current = (await currentLibrary())!
    await current.loadIndex(domain, (d) => keyFor(d))
    const ref = `mmlib:${id}.wav`
    const marker = plain.subarray(2000, 2064)

    // 1. A normal run decodes the item (mmenc:), the stream registry is never used, the result matches the plain decode.
    const want = spawnSync(FFMPEG, ['-hide_banner', '-nostdin', '-i', '-', '-t', '1', '-f', 's16le', 'pipe:1'], { input: plain, maxBuffer: 1 << 26 }).stdout
    const got = await runFfmpegBuffer(['-i', ref, '-t', '1', '-f', 's16le', 'pipe:1'])
    assert.ok(got.length > 0)
    assert.ok(got.equals(want), 'same samples as decoding the plain file')
    assert.equal(streams.active, 0, 'no loopback stream was opened')
    assert.equal(mmencLiveCount(), 0)

    // 2. A lock mid-job (the real lock path: closeReaders) stops the child promptly and the job fails.
    const job = runFfmpegBuffer(['-re', '-i', ref, '-f', 's16le', 'pipe:1']).then(
      () => 'ok',
      (e: Error) => e.message
    )
    await new Promise((r) => setTimeout(r, 1500))
    assert.equal(mmencLiveCount(), 1, 'the running job holds one lease')
    const t0 = Date.now()
    await closeReaders([domain])
    const result = await job
    assert.ok(Date.now() - t0 < 6000, 'stopped promptly, not after the 20 s input')
    assert.notEqual(result, 'ok', 'the job failed instead of returning partial output')
    assert.equal(mmencLiveCount(), 0)
    assert.equal(streams.active, 0)

    // 3. After the lock a new run is refused (no key, no process output).
    keyring.lock([domain])
    await assert.rejects(runFfmpegBuffer(['-i', ref, '-t', '1', '-f', 's16le', 'pipe:1']), /locked|Unlock|protected/i)

    // 4. No plain audio anywhere under the test's folders or the temp work folder.
    assert.deepEqual(leaks(dir, marker), [])
    assert.deepEqual(leaks(path.join(tmpdir(), 'montage-maker-work'), marker), [])
  } finally {
    keyring.lockAll()
    keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})
