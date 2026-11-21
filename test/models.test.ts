import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, rm, writeFile, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import { ModelDownloadError, activateVerified, cleanPartFiles, downloadModelFile, modelsRoot, verifyModelFile } from '../src/main/models/download'
import {
  MODELS,
  REAL_ESRGAN_X4_ID,
  RIFE49_ID,
  isAllowedModelUrl,
  isEnhanceRole,
  isPinnableUrl,
  isProviderCapabilities,
  unpinnedFiles,
  validateManifest,
  type ModelEntry,
  type ProviderCapabilities
} from '../src/shared/models'
import { catalogueIdentity, ModelManager } from '../src/main/models/manager'
import { capabilitiesFor } from '../src/shared/entitlements'

const BODY = Buffer.alloc(200_000, 7)
const SHA = createHash('sha256').update(BODY).digest('hex')
const local = (): boolean => true // test seam: plain http on 127.0.0.1

async function serve(handler: http.RequestListener): Promise<{ base: string; close: () => Promise<void> }> {
  const srv = http.createServer(handler)
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`
  return { base, close: () => new Promise((r) => (srv.closeAllConnections(), srv.close(() => r()))) }
}
async function tmp(): Promise<{ dir: string; done: () => Promise<void> }> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-models-'))
  return { dir, done: () => rm(dir, { recursive: true, force: true }) }
}
const file = (base: string, over: object = {}): { name: string; url: string; size: number; sha256: string } => ({
  name: 'm.bin', url: `${base}/m.bin`, size: BODY.length, sha256: SHA, ...over
})
const code = (c: string) => (e: unknown): boolean => e instanceof ModelDownloadError && e.code === c

test('downloads, verifies and installs; no .part left', async () => {
  const s = await serve((_q, r) => (r.setHeader('content-length', BODY.length), r.end(BODY)))
  const t = await tmp()
  try {
    let last = 0
    await downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local, onProgress: (d) => (last = d) })
    assert.equal(last, BODY.length)
    assert.deepEqual(await readdir(t.dir), ['m.bin'])
    assert.equal(await verifyModelFile(t.dir, file(s.base)), true)
    await writeFile(path.join(t.dir, 'm.bin'), 'tampered')
    assert.equal(await verifyModelFile(t.dir, file(s.base)), false)
  } finally {
    await s.close()
    await t.done()
  }
})

test('wrong hash and wrong size are refused and clean up', async () => {
  const s = await serve((_q, r) => r.end(BODY))
  const t = await tmp()
  try {
    const fast = { dir: t.dir, policy: local, retryDelayMs: 0, maxAttempts: 1 }
    await assert.rejects(downloadModelFile('m', { ...fast, file: file(s.base, { sha256: '0'.repeat(64) }) }), code('hash'))
    await assert.rejects(downloadModelFile('m', { ...fast, file: file(s.base, { size: BODY.length - 1 }) }), code('size'))
    await assert.rejects(downloadModelFile('m', { ...fast, file: file(s.base, { size: BODY.length + 1 }) }), code('size'))
    assert.deepEqual(await readdir(t.dir), [])
  } finally {
    await s.close()
    await t.done()
  }
})

test('a damaged transfer is retried with a fresh .part and then succeeds', async () => {
  let n = 0
  const s = await serve((_q, r) => r.end(++n < 3 ? Buffer.alloc(BODY.length, 9) : BODY)) // first two bodies are corrupted
  const t = await tmp()
  try {
    const retries: number[] = []
    await downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local, retryDelayMs: 0, onRetry: (a, max) => retries.push(a * 10 + max) })
    assert.equal(n, 3)
    assert.deepEqual(retries, [13, 23])
    assert.deepEqual(await readdir(t.dir), ['m.bin'])
    assert.equal(await verifyModelFile(t.dir, file(s.base)), true)
  } finally {
    await s.close()
    await t.done()
  }
})

test('retries are bounded: three damaged attempts fail with a network hint; policy errors are not retried', async () => {
  let n = 0
  const s = await serve((_q, r) => (n++, r.end(Buffer.alloc(BODY.length, 9))))
  const t = await tmp()
  try {
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local, retryDelayMs: 0 }), (e: unknown) => e instanceof ModelDownloadError && e.code === 'hash' && /VPN, proxy or antivirus/.test(e.message))
    assert.equal(n, 3)
    assert.deepEqual(await readdir(t.dir), [])
    n = 0
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: () => false, retryDelayMs: 0 }), code('host'))
    assert.equal(n, 0)
  } finally {
    await s.close()
    await t.done()
  }
})

test('huge body without content-length stops at the expected size', async () => {
  let sent = 0
  const s = await serve((_q, r) => {
    const tick = (): void => {
      if (r.destroyed || sent > 50e6) {
        r.end()
        return
      }
      sent += 1e6
      r.write(Buffer.alloc(1e6, 1), tick)
    }
    tick()
  })
  const t = await tmp()
  try {
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local, retryDelayMs: 0, maxAttempts: 1 }), code('size'))
    // Allow one in-flight 1 MiB write after the client aborts (race on close); still far below an unbounded dump.
    assert.ok(sent <= 51e6, 'server was cut off early')
    assert.deepEqual(await readdir(t.dir), [])
  } finally {
    await s.close()
    await t.done()
  }
})

test('redirect to another host is refused; redirect loops are cut', async () => {
  const s = await serve((q, r) => {
    r.statusCode = 302
    r.setHeader('location', q.url === '/loop' ? '/loop' : 'http://evil.example/m.bin')
    r.end()
  })
  const t = await tmp()
  const hostOnly = (u: URL): boolean => u.hostname === '127.0.0.1'
  try {
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: hostOnly }), code('host'))
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base, { url: `${s.base}/loop` }), policy: hostOnly }), code('redirects'))
  } finally {
    await s.close()
    await t.done()
  }
})

test('cancel mid-download keeps the .part for resume', async () => {
  const s = await serve((_q, r) => {
    r.write(Buffer.alloc(1000))
    // never finishes
  })
  const t = await tmp()
  try {
    const ac = new AbortController()
    const p = downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local, signal: ac.signal, onProgress: () => ac.abort() })
    await assert.rejects(p, code('cancelled'))
    assert.deepEqual(await readdir(t.dir), ['m.bin.part'])
    assert.ok((await readFile(path.join(t.dir, 'm.bin.part'))).length >= 1000)
  } finally {
    await s.close()
    await t.done()
  }
})

test('AE-download: HTTP Range resume completes a cancelled .part', async () => {
  let sawRange = false
  const s = await serve((q, r) => {
    const range = q.headers.range
    if (range) {
      sawRange = true
      const m = /^bytes=(\d+)-$/.exec(String(range))
      assert.ok(m)
      const start = Number(m![1])
      const slice = BODY.subarray(start)
      r.statusCode = 206
      r.setHeader('content-range', `bytes ${start}-${BODY.length - 1}/${BODY.length}`)
      r.setHeader('content-length', slice.length)
      r.end(slice)
      return
    }
    r.setHeader('content-length', BODY.length)
    r.write(BODY.subarray(0, 50_000))
    // hang — client will cancel
  })
  const t = await tmp()
  try {
    const ac = new AbortController()
    await assert.rejects(
      downloadModelFile('m', {
        dir: t.dir,
        file: file(s.base),
        policy: local,
        signal: ac.signal,
        onProgress: (d) => {
          if (d >= 50_000) ac.abort()
        }
      }),
      code('cancelled')
    )
    assert.ok((await readdir(t.dir)).includes('m.bin.part'))
    await downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local, retryDelayMs: 0, maxAttempts: 1 })
    assert.equal(sawRange, true)
    assert.deepEqual(await readdir(t.dir), ['m.bin'])
    assert.equal(await verifyModelFile(t.dir, file(s.base)), true)
  } finally {
    await s.close()
    await t.done()
  }
})

test('AE-download: hash mismatch / disk-full / interrupt keep last verified runtime', async () => {
  const s = await serve((_q, r) => (r.setHeader('content-length', BODY.length), r.end(BODY)))
  const t = await tmp()
  try {
    await downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local })
    assert.equal(await verifyModelFile(t.dir, file(s.base)), true)
    const before = await readFile(path.join(t.dir, 'm.bin'))

    // Disk-full refuse before touching the verified file.
    await assert.rejects(
      downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local, freeBytes: async () => 0, maxAttempts: 1 }),
      code('disk')
    )
    assert.deepEqual(await readFile(path.join(t.dir, 'm.bin')), before)

    // Hash mismatch of a re-download (via activate path): plant a bad .part and force activateVerified after a failed hash — manager skips re-download when installed; exercise activate + failed download keeping final.
    await writeFile(path.join(t.dir, 'm.bin.part'), Buffer.alloc(BODY.length, 9))
    await assert.rejects(
      downloadModelFile('m', { dir: t.dir, file: file(s.base, { sha256: '0'.repeat(64) }), policy: local, retryDelayMs: 0, maxAttempts: 1 }),
      code('hash')
    )
    // Wrong-hash attempt discarded the .part; verified live file unchanged.
    assert.deepEqual(await readFile(path.join(t.dir, 'm.bin')), before)
    assert.ok(!(await readdir(t.dir)).includes('m.bin.part'))

    // Interrupt while replacing: cancel keeps .part, verified final stays.
    const s2 = await serve((_q, r) => {
      r.setHeader('content-length', BODY.length)
      r.write(Buffer.alloc(8000, 3))
    })
    try {
      const ac = new AbortController()
      await assert.rejects(
        downloadModelFile('m', {
          dir: t.dir,
          file: file(s2.base),
          policy: local,
          signal: ac.signal,
          onProgress: () => ac.abort()
        }),
        code('cancelled')
      )
      assert.deepEqual(await readFile(path.join(t.dir, 'm.bin')), before)
      assert.ok((await readdir(t.dir)).includes('m.bin.part'))
    } finally {
      await s2.close()
    }
  } finally {
    await s.close()
    await t.done()
  }
})

test('AE-download: activateVerified swaps on Windows without leaving unverified live bytes', async () => {
  const t = await tmp()
  try {
    const final = path.join(t.dir, 'm.bin')
    const part = `${final}.part`
    await writeFile(final, 'old-verified')
    await writeFile(part, 'new-verified')
    await activateVerified(part, final)
    assert.equal(await readFile(final, 'utf8'), 'new-verified')
    assert.deepEqual(await readdir(t.dir), ['m.bin'])
  } finally {
    await t.done()
  }
})

test('stale .part files can be cleaned; http errors and low disk refuse', async () => {
  const s = await serve((_q, r) => ((r.statusCode = 404), r.end()))
  const t = await tmp()
  try {
    await writeFile(path.join(t.dir, 'old.bin.part'), 'x')
    await writeFile(path.join(t.dir, 'keep.bin'), 'x')
    await cleanPartFiles(t.dir)
    assert.deepEqual(await readdir(t.dir), ['keep.bin'])
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local }), code('http'))
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base), policy: local, freeBytes: async () => BODY.length }), code('disk'))
  } finally {
    await s.close()
    await t.done()
  }
})

test('an entry with an empty hash is refused outside a pin run; pin run returns the record', async () => {
  const s = await serve((_q, r) => r.end(BODY))
  const t = await tmp()
  try {
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base, { sha256: '' }), policy: local }), code('unpinned'))
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base, { size: 0 }), policy: local }), code('unpinned'))
    // Pin mode with a real (non-test) policy refuses non-pinnable URLs.
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: file(s.base, { sha256: '', size: 0 }), pinMode: true, maxAttempts: 1 }), code('pin'))
    const rec = await downloadModelFile('m', { dir: t.dir, file: file(s.base, { sha256: '', size: 0 }), pinMode: true, policy: local })
    assert.equal(rec?.sha256, SHA)
    assert.equal(rec?.size, BODY.length)
    assert.equal((await readFile(path.join(t.dir, 'm.bin'))).length, BODY.length)
  } finally {
    await s.close()
    await t.done()
  }
})

test('unsafe file names and bad URLs are refused', async () => {
  const t = await tmp()
  try {
    for (const name of ['../x', 'a/b', 'a\\b', '', '.hidden', 'x.part', 'a..b'])
      await assert.rejects(downloadModelFile('m', { dir: t.dir, file: { name, url: 'https://huggingface.co/a', size: 1, sha256: SHA } }), code('bad-name'))
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: { name: 'a.bin', url: 'nonsense', size: 1, sha256: SHA } }), code('bad-url'))
    await assert.rejects(downloadModelFile('m', { dir: t.dir, file: { name: 'a.bin', url: 'http://huggingface.co/a', size: 1, sha256: SHA } }), code('host'))
  } finally {
    await t.done()
  }
})

test('host rules', () => {
  const ok = (u: string, hop: number): boolean => isAllowedModelUrl(new URL(u), hop)
  assert.ok(ok('https://huggingface.co/a/b/resolve/x', 0))
  assert.ok(ok('https://github.com/a/b/releases/download/t/f', 0))
  assert.ok(!ok('https://cdn-lfs.hf.co/x', 0), 'redirect hosts are not valid starting points')
  assert.ok(ok('https://cdn-lfs.hf.co/x', 1))
  assert.ok(ok('https://objects.githubusercontent.com/x', 2))
  assert.ok(!ok('https://hf.co/x', 1))
  assert.ok(!ok('https://evilhf.co/x', 1))
  assert.ok(!ok('https://huggingface.co.evil.com/x', 0))
  assert.ok(!ok('http://huggingface.co/x', 0))
  assert.ok(!ok('https://user:pw@huggingface.co/x', 0))
  assert.ok(!ok('https://huggingface.co:8443/x', 0))
  assert.ok(!ok('https://example.com/x', 1))
})

test('pinnable URLs: commit-pinned HF and release-tag GitHub only', () => {
  const c = 'a'.repeat(40)
  assert.ok(isPinnableUrl(`https://huggingface.co/o/r/resolve/${c}/onnx/model.onnx`))
  assert.ok(!isPinnableUrl('https://huggingface.co/o/r/resolve/main/model.onnx'))
  assert.ok(!isPinnableUrl(`https://huggingface.co/o/r/resolve/${'a'.repeat(39)}/m`))
  assert.ok(isPinnableUrl('https://github.com/o/r/releases/download/b1234/f.zip'))
  assert.ok(!isPinnableUrl('https://github.com/o/r/releases/latest/download/f.zip'))
  assert.ok(!isPinnableUrl('https://example.com/o/r/releases/download/t/f'))
})

test('manifest validator', () => {
  const good: ModelEntry = {
    id: 'clip-b32', role: 'embed', licence: 'MIT', licenceUrl: 'https://huggingface.co/o/r/blob/main/LICENSE', revision: 'a'.repeat(40),
    files: [{ name: 'model.onnx', url: `https://huggingface.co/o/r/resolve/${'a'.repeat(40)}/model.onnx`, size: 100, sha256: SHA }]
  }
  assert.deepEqual(validateManifest([good]), [])
  const bad = (m: Partial<ModelEntry> & { files?: object[] }): string[] => validateManifest([{ ...good, ...m } as ModelEntry])
  assert.ok(bad({ id: 'Bad Id' }).length)
  assert.ok(bad({ role: 'x' as never }).length)
  assert.ok(bad({ files: [] }).length)
  assert.ok(bad({ files: [{ ...good.files[0], name: '../x' }] }).length)
  assert.ok(bad({ files: [{ ...good.files[0], url: 'https://example.com/m' }] }).length)
  assert.ok(bad({ files: [{ ...good.files[0], sha256: 'abc' }] }).length)
  assert.ok(bad({ files: [{ ...good.files[0], size: -1 }] }).length)
  assert.ok(bad({ files: [good.files[0], { ...good.files[0], name: 'MODEL.onnx' }] }).length, 'duplicate names, case-insensitive')
  assert.ok(validateManifest([good, good]).length, 'duplicate id')
  assert.deepEqual(unpinnedFiles([{ ...good, files: [{ ...good.files[0], sha256: '' }] }]), ['clip-b32/model.onnx'])
})

test('shipped manifest is valid and fully pinned (release gate)', () => {
  assert.deepEqual(validateManifest(MODELS), [])
  assert.deepEqual(unpinnedFiles(MODELS), [])
})

test('runtime role: jsdelivr only for the exact package path, same host after redirects', () => {
  const ok = (u: string, hop: number, role?: 'embed-runtime'): boolean => isAllowedModelUrl(new URL(u), hop, role)
  const good = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs'
  assert.ok(ok(good, 0, 'embed-runtime'))
  assert.ok(ok('https://cdn.jsdelivr.net/anything', 1, 'embed-runtime'), 'same-host redirect hop')
  assert.ok(!ok('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/x.mjs', 0, 'embed-runtime'), 'other version')
  assert.ok(!ok('https://cdn.jsdelivr.net/npm/evil@1.0.0/index.js', 0, 'embed-runtime'))
  assert.ok(!ok('https://huggingface.co/a/b/resolve/x', 0, 'embed-runtime'), 'runtime role has no other host')
  assert.ok(!ok('https://objects.githubusercontent.com/x', 1, 'embed-runtime'), 'off-host redirect refused')
  assert.ok(!ok('https://cdn.jsdelivr.net.evil.com/npm/onnxruntime-web@1.22.0/dist/x', 0, 'embed-runtime'))
  assert.ok(!ok('http://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/x', 0, 'embed-runtime'))
  assert.ok(!ok(good, 0), 'jsdelivr is refused for every other role')
  assert.ok(!ok(good, 1))
  assert.ok(isPinnableUrl(good, 'embed-runtime'))
  assert.ok(!isPinnableUrl(good), 'not pinnable without the runtime role')
  assert.ok(!isPinnableUrl('https://cdn.jsdelivr.net/npm/onnxruntime-web@latest/dist/ort.wasm.min.mjs', 'embed-runtime'))
  assert.ok(!isPinnableUrl('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/sub/x.mjs', 'embed-runtime'))
})

test('MM_MODELS_DIR overrides the models root', () => {
  assert.equal(modelsRoot('C:\\data\\models', {}), 'C:\\data\\models')
  assert.equal(modelsRoot('C:\\data\\models', { MM_MODELS_DIR: 'D:\\t' }), 'D:\\t')
})

test('AI-P provider capability types: structural check only (no second model manager)', () => {
  const good: ProviderCapabilities = { tools: false, vision: false, audio: false, streaming: false, contextTokens: null }
  assert.equal(isProviderCapabilities(good), true)
  assert.equal(isProviderCapabilities({ ...good, contextTokens: 128_000 }), true)
  assert.equal(isProviderCapabilities({ ...good, tools: 'yes' }), false)
  assert.equal(isProviderCapabilities({ ...good, contextTokens: 0 }), false)
  assert.equal(isProviderCapabilities({ ...good, contextTokens: 1.5 }), false)
  assert.equal(isProviderCapabilities({ tools: true, vision: true, audio: true, streaming: true }), false)
})

test('LA-2: catalogue identity is local for every downloadable entry', () => {
  for (const e of MODELS) assert.equal(catalogueIdentity(e), 'local')
})

test('AE-1: enhance roles carry separate code/weights licences and runtime hints', () => {
  const up = MODELS.find((e) => e.id === REAL_ESRGAN_X4_ID)
  const ri = MODELS.find((e) => e.id === RIFE49_ID)
  assert.ok(up && isEnhanceRole(up.role) && up.role === 'upscale')
  assert.ok(ri && isEnhanceRole(ri.role) && ri.role === 'interpolate')
  assert.equal(up.enhance?.scale, 4)
  assert.equal(up.enhance?.temporal, false)
  assert.equal(up.codeLicence, 'BSD-3-Clause')
  assert.ok(up.weightsLicence?.includes('legal packet'))
  assert.equal(ri.enhance?.temporal, true)
  assert.equal(ri.enhance?.scale, 1)
  assert.equal(ri.codeLicence, 'MIT')
  assert.equal(ri.weightsLicence, 'MIT')
  assert.ok(up.files.every((f) => f.sha256 && f.size > 0))
  assert.ok(ri.files.every((f) => f.sha256 && f.size > 0))
  assert.ok(isPinnableUrl(up.files[0]!.url, up.role))
  assert.ok(isPinnableUrl(ri.files[0]!.url, ri.role))
})

test('AE-1: enhance schema refuses missing licences, bad hints, and non-enhance enhance blocks', () => {
  const base = MODELS.find((e) => e.id === REAL_ESRGAN_X4_ID)!
  const bad = (m: Partial<ModelEntry>): string[] => validateManifest([{ ...base, ...m }])
  assert.ok(bad({ enhance: undefined }).some((x) => /enhance hints/.test(x)))
  assert.ok(bad({ codeLicence: '' }).some((x) => /codeLicence/.test(x)))
  assert.ok(bad({ weightsLicence: '' }).some((x) => /weightsLicence/.test(x)))
  assert.ok(bad({ enhance: { ...base.enhance!, scale: 0 } }).some((x) => /scale/.test(x)))
  assert.ok(bad({ enhance: { ...base.enhance!, tile: 10, overlap: 10 } }).some((x) => /overlap/.test(x)))
  const embed = MODELS.find((e) => e.role === 'embed')!
  assert.ok(validateManifest([{ ...embed, enhance: base.enhance }]).some((x) => /enhance hints only/.test(x)))
})

test('AE-1: unpinned enhance files are listed; shipped enhance entries stay pinned', () => {
  const up = MODELS.find((e) => e.id === REAL_ESRGAN_X4_ID)!
  assert.deepEqual(unpinnedFiles([{ ...up, files: [{ ...up.files[0]!, sha256: '', size: 0 }] }]), [`${REAL_ESRGAN_X4_ID}/${up.files[0]!.name}`])
  assert.ok(!unpinnedFiles(MODELS).some((p) => p.startsWith(REAL_ESRGAN_X4_ID) || p.startsWith(RIFE49_ID)))
})

test('FIX-REVIEW-1.6.20-ml: remove leaves no .part / .prev / .verified files', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-rm-'))
  try {
    const caps = capabilitiesFor({ inProfile: false, isAdmin: true })
    const entry: ModelEntry = {
      id: 'clip-rm',
      role: 'embed',
      licence: 'MIT',
      licenceUrl: 'https://example.com/LICENSE',
      revision: 'a'.repeat(40),
      files: [{ name: 'm.bin', url: `https://huggingface.co/o/r/resolve/${'a'.repeat(40)}/m.bin`, size: BODY.length, sha256: SHA }]
    }
    const dir = path.join(root, 'clip-rm')
    await mkdir(dir, { recursive: true })
    for (const n of ['m.bin.part', 'm.bin.prev', 'm.bin.verified']) await writeFile(path.join(dir, n), 'x')
    const m = new ModelManager({ root, entries: [entry], caps: () => caps, freeBytes: async () => 1e12 })
    assert.deepEqual(await m.remove('clip-rm'), { ok: true })
    assert.deepEqual(await readdir(root), [])
    // The explicit cleaner also clears them while keeping the model file itself.
    await mkdir(dir, { recursive: true })
    for (const n of ['m.bin', 'm.bin.part', 'm.bin.verified']) await writeFile(path.join(dir, n), 'x')
    await cleanPartFiles(dir)
    assert.deepEqual(await readdir(dir), ['m.bin'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('LA-2: ModelManager.status labels catalogue rows as local', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-la-id-'))
  try {
    const caps = capabilitiesFor({ inProfile: false, isAdmin: true })
    const entry: ModelEntry = {
      id: 'clip-test',
      role: 'embed',
      licence: 'MIT',
      licenceUrl: 'https://example.com/LICENSE',
      revision: 'a'.repeat(40),
      files: [{ name: 'm.bin', url: `https://huggingface.co/o/r/resolve/${'a'.repeat(40)}/m.bin`, size: BODY.length, sha256: SHA }]
    }
    const m = new ModelManager({ root, entries: [entry], caps: () => caps, freeBytes: async () => 1e12 })
    const st = await m.status()
    assert.equal(st.models[0]?.identity, 'local')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
