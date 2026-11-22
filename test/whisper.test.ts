import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import http from 'node:http'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { extractZip, ZipExtractError } from '../src/main/ai/zipExtract'
import { createWhisperPrepare, parseWhisperJson, WhisperHost } from '../src/main/ai/whisperTranscriber'
import { activateVerified } from '../src/main/models/download'
import { ModelManager } from '../src/main/models/manager'
import {
  MODELS,
  validateManifest,
  WHISPER_CLI_EXE,
  WHISPER_EXTRACT,
  WHISPER_EXTRACT_PREFIX,
  WHISPER_MODEL_ID,
  WHISPER_MODEL_PIN,
  WHISPER_RUNTIME_ID,
  WHISPER_RUNTIME_PIN,
  WHISPER_TAG
} from '../src/shared/models'
import { currentTranscriber, registerTranscriber } from '../src/shared/mediaIndex'

async function withTmp<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = path.join(os.tmpdir(), `mm-whisper-test-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`)
  await mkdir(dir, { recursive: true })
  try {
    return await fn(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
    registerTranscriber(null)
  }
}

/** Minimal stored (method 0) zip. */
function makeZip(entries: Array<{ name: string; data?: Buffer }>): Buffer {
  const files = entries.map((e) => {
    const data = e.data ?? Buffer.from(`data of ${e.name}`)
    return { name: e.name, data, csize: data.length, method: 0 as const }
  })
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  for (const f of files) {
    const nameBuf = Buffer.from(f.name, 'utf8')
    const local = Buffer.alloc(30 + nameBuf.length + f.data.length)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(f.method, 8)
    local.writeUInt16LE(nameBuf.length, 26)
    local.writeUInt32LE(f.csize, 18)
    local.writeUInt32LE(f.data.length, 22)
    nameBuf.copy(local, 30)
    f.data.copy(local, 30 + nameBuf.length)
    locals.push(local)
    const central = Buffer.alloc(46 + nameBuf.length)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(f.method, 10)
    central.writeUInt16LE(nameBuf.length, 28)
    central.writeUInt32LE(f.csize, 20)
    central.writeUInt32LE(f.data.length, 24)
    central.writeUInt32LE(offset, 42)
    nameBuf.copy(central, 46)
    centrals.push(central)
    offset += local.length
  }
  const cd = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(files.length, 8)
  eocd.writeUInt16LE(files.length, 10)
  eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, eocd])
}

function localServer(body: Buffer): Promise<{ base: string; close: () => Promise<void> }> {
  return new Promise((resolve) => {
    const s = http.createServer((_req, res) => {
      res.writeHead(200, { 'content-length': body.length })
      res.end(body)
    })
    s.listen(0, '127.0.0.1', () => {
      const addr = s.address()
      if (!addr || typeof addr === 'string') throw new Error('no port')
      resolve({
        base: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((r) => {
            s.close(() => r())
          })
      })
    })
  })
}

test('K9 pins: whisper runtime + model are pinned and validate', () => {
  assert.equal(validateManifest(MODELS).length, 0)
  const rt = MODELS.find((e) => e.id === WHISPER_RUNTIME_ID)
  const model = MODELS.find((e) => e.id === WHISPER_MODEL_ID)
  assert.ok(rt && rt.role === 'stt-runtime')
  assert.ok(model && model.role === 'stt')
  assert.equal(rt!.revision, WHISPER_TAG)
  assert.equal(rt!.files[0]!.size, WHISPER_RUNTIME_PIN.size)
  assert.equal(rt!.files[0]!.sha256, WHISPER_RUNTIME_PIN.sha256)
  assert.equal(rt!.extractPrefix, WHISPER_EXTRACT_PREFIX)
  assert.ok(rt!.extract!.includes(WHISPER_CLI_EXE))
  assert.equal(rt!.extract!.length, WHISPER_EXTRACT.length)
  assert.equal(model!.files[0]!.size, WHISPER_MODEL_PIN.size)
  assert.equal(model!.files[0]!.sha256, WHISPER_MODEL_PIN.sha256)
})

test('zipExtract stripPrefix Release/: flat names unpack', async () => {
  await withTmp(async (dir) => {
    const z = path.join(dir, 'w.zip')
    await writeFile(
      z,
      makeZip([
        { name: 'Release/whisper-cli.exe', data: Buffer.alloc(100, 1) },
        { name: 'Release/whisper.dll', data: Buffer.alloc(50, 2) },
        { name: 'Release/' }
      ])
    )
    const dest = path.join(dir, 'out')
    const { hashes } = await extractZip(z, dest, ['whisper-cli.exe', 'whisper.dll'], ['whisper-cli.exe'], {
      stripPrefix: 'Release/'
    })
    assert.deepEqual((await readdir(dest)).sort(), ['whisper-cli.exe', 'whisper.dll'])
    assert.ok(hashes['whisper-cli.exe'])
  })
})

test('zipExtract stripPrefix refuses entries outside prefix', async () => {
  await withTmp(async (dir) => {
    const z = path.join(dir, 'w.zip')
    await writeFile(z, makeZip([{ name: 'Other/whisper-cli.exe' }]))
    await assert.rejects(
      extractZip(z, path.join(dir, 'out'), ['whisper-cli.exe'], [], { stripPrefix: 'Release/' }),
      (e: unknown) => e instanceof ZipExtractError && e.code === 'name'
    )
  })
})

test('parseWhisperJson reads language + offsets', () => {
  const parsed = parseWhisperJson(
    JSON.stringify({
      result: { language: 'en' },
      transcription: [
        { offsets: { from: 0, to: 1500 }, text: ' Hello' },
        { offsets: { from: 1600, to: 2400 }, text: ' world' }
      ]
    })
  )
  assert.equal(parsed.lang, 'en')
  assert.equal(parsed.segments.length, 2)
  assert.equal(parsed.segments[0]!.start, 0)
  assert.equal(parsed.segments[0]!.end, 1.5)
  assert.equal(parsed.segments[0]!.text, 'Hello')
})

test('WhisperHost sync registers and clear unregisters (lock)', async () => {
  await withTmp(async () => {
    const host = new WhisperHost({
      prepare: async () => ({ exe: 'x', dir: 'y', modelPath: 'z' })
    })
    assert.equal(await host.sync((id) => id === WHISPER_RUNTIME_ID || id === WHISPER_MODEL_ID), true)
    assert.ok(currentTranscriber()?.id.includes('whisper'))
    host.clear()
    assert.equal(currentTranscriber(), null)
    assert.equal(await host.sync(() => false), false)
    assert.equal(currentTranscriber(), null)
  })
})

test('ModelManager fixtures: tamper, offline host, cancel mid-download, retry', async () => {
  await withTmp(async (dir) => {
    const body = Buffer.alloc(128, 3)
    const sha = createHash('sha256').update(body).digest('hex')
    const s = await localServer(body)
    try {
      const file = {
        name: 'm.bin',
        url: `${s.base}/m.bin`,
        size: body.length,
        sha256: sha
      }
      const entry = {
        id: 't-stt',
        role: 'stt' as const,
        licence: 'MIT',
        licenceUrl: 'https://example.com/l',
        revision: 'a'.repeat(40),
        files: [file]
      }
      const local = (): boolean => true

      // Offline / host refuse
      const offline = new ModelManager({
        root: dir,
        entries: [entry],
        caps: () => ({ aiModels: true, assistant: false }),
        downloadOpts: { policy: () => false, retryDelayMs: 0, maxAttempts: 1 }
      })
      const off = await offline.download('t-stt')
      assert.equal(off.ok, false)

      // Happy download then tamper
      const mgr = new ModelManager({
        root: dir,
        entries: [entry],
        caps: () => ({ aiModels: true, assistant: false }),
        downloadOpts: { policy: local, retryDelayMs: 0, maxAttempts: 1, freeBytes: async () => 1e12 }
      })
      assert.equal((await mgr.download('t-stt')).ok, true)
      assert.equal(await mgr.isInstalled(entry), true)
      await writeFile(path.join(dir, entry.id, 'm.bin'), 'tampered')
      assert.equal(await mgr.isInstalled(entry), false)

      // Retry exhausted on pinned hash mismatch (bounded maxAttempts)
      const badSha = {
        ...entry,
        id: 'retry',
        files: [{ ...file, name: 'r.bin', sha256: '0'.repeat(64) }]
      }
      const retryMgr = new ModelManager({
        root: dir,
        entries: [badSha],
        caps: () => ({ aiModels: true, assistant: false }),
        downloadOpts: {
          policy: local,
          retryDelayMs: 0,
          maxAttempts: 2,
          freeBytes: async () => 1e12
        }
      })
      const bad = await retryMgr.download('retry')
      assert.equal(bad.ok, false)
      assert.match(bad.error ?? '', /hash|VPN|proxy|antivirus|match|damaged|Download/i)

      // Cancel mid-download: server never finishes until the client aborts (lock-style cancelAll)
      const hangBody = Buffer.alloc(64, 1)
      const hangSha = createHash('sha256').update(hangBody).digest('hex')
      let hangResolve: (() => void) | null = null
      const hangServer = await new Promise<{ base: string; close: () => Promise<void> }>((resolve) => {
        const srv = http.createServer((_req, res) => {
          res.writeHead(200, { 'content-length': 10_000_000 })
          res.write(Buffer.alloc(1024, 2))
          hangResolve = () => {
            try {
              res.end()
            } catch {
              /* ignore */
            }
          }
        })
        srv.listen(0, '127.0.0.1', () => {
          const addr = srv.address()
          if (!addr || typeof addr === 'string') throw new Error('no port')
          resolve({
            base: `http://127.0.0.1:${addr.port}`,
            close: () =>
              new Promise((r) => {
                hangResolve?.()
                srv.close(() => r())
              })
          })
        })
      })
      try {
        const slow = {
          id: 'slow',
          role: 'stt' as const,
          licence: 'MIT',
          licenceUrl: 'https://example.com/l',
          revision: 'b'.repeat(40),
          files: [{ name: 's.bin', url: `${hangServer.base}/s.bin`, size: 10_000_000, sha256: hangSha }]
        }
        const cancelMgr = new ModelManager({
          root: dir,
          entries: [slow],
          caps: () => ({ aiModels: true, assistant: false }),
          downloadOpts: { policy: local, retryDelayMs: 0, maxAttempts: 1, freeBytes: async () => 1e12 }
        })
        const p = cancelMgr.download('slow')
        await new Promise((r) => setTimeout(r, 30))
        cancelMgr.cancelAll()
        const cancelled = await p
        assert.equal(cancelled.ok, false)
        assert.equal(cancelled.cancelled === true || /cancel/i.test(cancelled.error ?? ''), true)
      } finally {
        await hangServer.close()
      }

      // activateVerified path still works after a clean plant
      const plant = path.join(dir, 'plant')
      await mkdir(plant, { recursive: true })
      const part = path.join(plant, 'x.bin.part')
      await writeFile(part, body)
      await activateVerified(part, path.join(plant, 'x.bin'))
    } finally {
      await s.close()
    }
  })
})

test('createWhisperPrepare refuses missing packs', async () => {
  await withTmp(async (dir) => {
    const prepare = createWhisperPrepare(dir, MODELS)
    await assert.rejects(prepare(), /failed its check|not part of this build|Download/i)
  })
})
