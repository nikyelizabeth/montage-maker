import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { LlamaError, LlamaServer, buildLlamaArgs, buildLlamaEnv, defaultWatchdog, pickVariant, type ChildLike, type Prepared } from '../src/main/ai/llamaServer'
import { MAX_ZIP_FILE_BYTES, MAX_ZIP_TOTAL_BYTES, ZipExtractError, extractZip, verifyExtracted } from '../src/main/ai/zipExtract'
import { MODELS, validateManifest, type ModelEntry } from '../src/shared/models'

// ---- argument and environment builder ----

test('arguments: loopback only, key never in argv, nothing that serves or saves files', () => {
  const key = 'k'.repeat(48)
  const args = buildLlamaArgs({ modelPath: 'C:\\m\\model.gguf', port: 50123, variant: 'vulkan' })
  assert.deepEqual(args.slice(0, 4), ['--host', '127.0.0.1', '--port', '50123'])
  assert.ok(args.includes('--no-webui') && args.includes('--log-disable'))
  assert.ok(!args.join(' ').includes(key))
  for (const bad of ['--api-key', '--path', '--slot-save-path', '--host 0.0.0.0', '--chat-template-file', '--api-key-file']) assert.ok(!args.join(' ').includes(bad), bad)
  assert.equal(args[args.indexOf('-ngl') + 1], '99')
  assert.equal(buildLlamaArgs({ modelPath: 'm', port: 50123, variant: 'cpu' })[args.indexOf('-ngl') + 1], '0')
  assert.throws(() => buildLlamaArgs({ modelPath: 'm', port: 80, variant: 'cpu' }))
  assert.throws(() => buildLlamaArgs({ modelPath: 'm', port: 70000, variant: 'cpu' }))
})

test('environment: only system folders and the key; nothing from the app environment', () => {
  const env = buildLlamaEnv({ SystemRoot: 'C:\\Windows', TEMP: 'C:\\T', MM_SECRET: 'x', APPDATA: 'C:\\a', PATH: 'C:\\evil' }, 'KEY', 'C:\\llama\\b1')
  assert.deepEqual(Object.keys(env).sort(), ['LLAMA_API_KEY', 'PATH', 'SystemRoot', 'TEMP', 'TMP', 'windir'])
  assert.equal(env['LLAMA_API_KEY'], 'KEY')
  assert.ok(!JSON.stringify(env).includes('evil') && !JSON.stringify(env).includes('MM_SECRET'))
  assert.ok(String(env['PATH']).startsWith('C:\\llama\\b1;'))
})

// ---- zip extraction guard ----

interface ZE {
  name: string
  data?: Buffer
  deflate?: boolean
  madeBy?: number
  external?: number
  flags?: number
  usize?: number
}

function makeZip(entries: ZE[], opts: { count?: number } = {}): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let off = 0
  for (const e of entries) {
    const data = e.data ?? Buffer.from('data of ' + e.name)
    const comp = e.deflate === false ? data : deflateRawSync(data)
    const method = e.deflate === false ? 0 : 8
    const name = Buffer.from(e.name)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(method, 8)
    lh.writeUInt32LE(comp.length, 18)
    lh.writeUInt32LE(data.length, 22)
    lh.writeUInt16LE(name.length, 26)
    locals.push(lh, name, comp)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(e.madeBy ?? 20, 4)
    ch.writeUInt16LE(e.flags ?? 0, 8)
    ch.writeUInt16LE(method, 10)
    ch.writeUInt32LE(comp.length, 20)
    ch.writeUInt32LE(e.usize ?? data.length, 24)
    ch.writeUInt16LE(name.length, 28)
    ch.writeUInt32LE(e.external ?? 0, 38)
    ch.writeUInt32LE(off, 42)
    central.push(ch, name)
    off += lh.length + name.length + comp.length
  }
  const cd = Buffer.concat(central)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(opts.count ?? entries.length, 8)
  eocd.writeUInt16LE(opts.count ?? entries.length, 10)
  eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(off, 16)
  return Buffer.concat([...locals, cd, eocd])
}

async function withTmp<T>(fn: (dir: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-llama-'))
  try {
    return await fn(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

const ALLOWED = ['llama-server.exe', 'ggml.dll', 'LICENSE']

async function expectZipError(zip: Buffer, code: string, required: string[] = []): Promise<void> {
  await withTmp(async (dir) => {
    const z = path.join(dir, 'r.zip')
    await writeFile(z, zip)
    const dest = path.join(dir, 'out')
    await assert.rejects(extractZip(z, dest, ALLOWED, required), (e: unknown) => e instanceof ZipExtractError && e.code === code, code)
    assert.deepEqual((await readdir(dir)).sort(), ['r.zip'], 'nothing was written')
  })
}

test('extraction: listed files are unpacked (stored and deflated) and verified', async () => {
  await withTmp(async (dir) => {
    const z = path.join(dir, 'r.zip')
    await writeFile(z, makeZip([{ name: 'llama-server.exe', data: Buffer.alloc(5000, 7) }, { name: 'ggml.dll', deflate: false }]))
    const dest = path.join(dir, 'out')
    const { hashes } = await extractZip(z, dest, ALLOWED, ['llama-server.exe'])
    assert.equal((await readFile(path.join(dest, 'llama-server.exe'))).length, 5000)
    assert.equal((await readFile(path.join(dest, 'ggml.dll'))).toString(), 'data of ggml.dll')
    assert.ok(await verifyExtracted(dest, hashes))
    await writeFile(path.join(dest, 'ggml.dll'), 'tampered')
    assert.equal(await verifyExtracted(dest, hashes), false, 'changed file')
    await writeFile(path.join(dest, 'ggml.dll'), 'data of ggml.dll')
    await writeFile(path.join(dest, 'extra.dll'), 'x')
    assert.equal(await verifyExtracted(dest, hashes), false, 'extra file')
    // A second extraction replaces the folder.
    await extractZip(z, dest, ALLOWED)
    assert.deepEqual((await readdir(dest)).sort(), ['ggml.dll', 'llama-server.exe'])
  })
})

test('extraction guard: traversal, absolute and drive paths, folders, backslashes', async () => {
  for (const name of ['../llama-server.exe', 'a/../ggml.dll', '/etc/x', 'C:evil.dll', '..\\x.dll', 'sub/ggml.dll', 'sub/', '.hidden', 'ggml.dll.']) {
    await expectZipError(makeZip([{ name }]), name.includes('/') || name.includes('\\') || name.includes(':') || name.startsWith('.') ? 'name' : 'unlisted')
  }
})

test('extraction guard: unlisted file, duplicate, missing required file', async () => {
  await expectZipError(makeZip([{ name: 'llama-server.exe' }, { name: 'payload.dll' }]), 'unlisted')
  await expectZipError(makeZip([{ name: 'llama-server.exe' }, { name: 'LLAMA-SERVER.EXE' }]), 'unlisted') // case differs: not on the list
  await expectZipError(makeZip([{ name: 'ggml.dll' }]), 'missing', ['llama-server.exe'])
})

test('extraction guard: symlinks, reparse points, encryption, bad compression, ZIP64', async () => {
  await expectZipError(makeZip([{ name: 'ggml.dll', madeBy: (3 << 8) | 20, external: (0xa1ff << 16) >>> 0 }]), 'link')
  await expectZipError(makeZip([{ name: 'ggml.dll', external: 0x400 }]), 'link')
  await expectZipError(makeZip([{ name: 'ggml.dll', flags: 1 }]), 'method')
  await expectZipError(makeZip([{ name: 'ggml.dll' }], { count: 0xffff }), 'format')
  await expectZipError(Buffer.from('not a zip at all, long enough to look for a record in it...'), 'format')
})

test('extraction guard: a size that differs from the header is refused (declared small, real large)', async () => {
  await expectZipError(makeZip([{ name: 'ggml.dll', data: Buffer.alloc(10000, 1), usize: 10 }]), 'size')
  await expectZipError(makeZip([{ name: 'ggml.dll', data: Buffer.alloc(10, 1), usize: 10000 }]), 'size')
})

test('extraction guard: entry-count cap, per-file cap and total uncompressed cap (zip bomb)', async () => {
  // Declared in the headers, so nothing is inflated: the caps refuse before any data is decoded.
  await expectZipError(makeZip([{ name: 'ggml.dll' }], { count: 201 }), 'format')
  await expectZipError(makeZip([{ name: 'ggml.dll', usize: MAX_ZIP_FILE_BYTES + 1 }]), 'size')
  const big = 500 * 1024 ** 2
  assert.ok(big <= MAX_ZIP_FILE_BYTES && big * 4 > MAX_ZIP_TOTAL_BYTES)
  const names = ['a.dll', 'b.dll', 'c.dll', 'd.dll']
  await withTmp(async (dir) => {
    const z = path.join(dir, 'r.zip')
    await writeFile(z, makeZip(names.map((name) => ({ name, usize: big }))))
    await assert.rejects(extractZip(z, path.join(dir, 'out'), names), (e: unknown) => e instanceof ZipExtractError && e.code === 'size' && /too much/.test(e.message))
    assert.deepEqual((await readdir(dir)).sort(), ['r.zip'], 'nothing was written')
  })
})

// ---- server with a fake child ----

class FakeChild extends EventEmitter implements ChildLike {
  pid = 4242
  killed = 0
  autoExit = true
  kill(): boolean {
    this.killed++
    if (this.autoExit) setImmediate(() => this.emit('exit'))
    return true
  }
}

const PREP: Prepared = { exe: 'C:\\llama\\llama-server.exe', dir: 'C:\\llama', modelPath: 'C:\\m\\model.gguf', variant: 'cpu' }

function make(over: Partial<ConstructorParameters<typeof LlamaServer>[0]> = {}) {
  const children: FakeChild[] = []
  const calls: Array<{ args: string[]; env: NodeJS.ProcessEnv; cwd: string }> = []
  const events: string[] = []
  let healthy = true
  const srv = new LlamaServer({
    prepare: async () => PREP,
    spawn: (_exe, args, opts) => {
      const c = new FakeChild()
      children.push(c)
      calls.push({ args, env: opts.env, cwd: opts.cwd })
      return c
    },
    freePort: async () => 50555,
    health: async () => healthy,
    onEvent: (k) => events.push(k),
    pollMs: 5,
    ...over
  })
  return { srv, children, calls, events, setHealthy: (v: boolean) => (healthy = v) }
}

test('server: starts once for concurrent callers, key only in the environment, endpoint on loopback', async () => {
  const { srv, children, calls, events } = make()
  const [a, b] = await Promise.all([srv.start(), srv.start()])
  assert.equal(children.length, 1)
  assert.equal(a.key, b.key)
  assert.equal(a.baseUrl, 'http://127.0.0.1:50555')
  assert.equal(calls[0]!.env['LLAMA_API_KEY'], a.key)
  assert.ok(!calls[0]!.args.join(' ').includes(a.key))
  assert.equal(calls[0]!.cwd, PREP.dir)
  assert.equal((await srv.start()).key, a.key, 'running: same endpoint')
  assert.equal(children.length, 1)
  // LA-discovery hook: endpoint getter never starts; exposes loopback base only while running.
  assert.equal(srv.endpoint?.baseUrl, a.baseUrl)
  assert.equal(srv.endpoint?.key, a.key)
  await srv.stop()
  assert.equal(srv.endpoint, null)
  assert.deepEqual(events, ['assistant-start', 'assistant-end'])
})

test('server: kill on lock/decoy/quit (stop) kills the child and a later start spawns a new one with a new key', async () => {
  const { srv, children } = make()
  const first = await srv.start()
  await srv.stop()
  assert.equal(children[0]!.killed, 1)
  assert.equal(srv.running, false)
  const second = await srv.start()
  assert.equal(children.length, 2)
  assert.notEqual(second.key, first.key)
  await srv.stop()
})

test('server: blocked (decoy or locked) refuses to start; a lock during prepare stops the start', async () => {
  let blocked = true
  const { srv, children } = make({ blocked: () => blocked })
  await assert.rejects(srv.start(), (e: unknown) => e instanceof LlamaError && e.code === 'blocked')
  blocked = false
  let release!: () => void
  const gate = new Promise<void>((r) => (release = r))
  const slow = make({ prepare: async () => (await gate, PREP) })
  const p = slow.srv.start()
  await slow.srv.stop() // lock arrives while verifying
  release()
  await assert.rejects(p, (e: unknown) => e instanceof LlamaError && e.code === 'stopped')
  assert.equal(slow.children.length, 0, 'nothing was spawned')
  assert.equal(children.length, 0)
})

test('server: a lock while the port is being chosen spawns nothing', async () => {
  let release!: () => void
  const gate = new Promise<void>((r) => (release = r))
  const { srv, children } = make({ freePort: async () => (await gate, 50556) })
  const p = srv.start()
  const settled = assert.rejects(p, (e: unknown) => e instanceof LlamaError && e.code === 'stopped')
  await new Promise((r) => setTimeout(r, 10))
  await srv.stop()
  release()
  await settled
  assert.equal(children.length, 0, 'nothing was spawned')
  assert.equal(srv.running, false)
})

test('server: lock while the model loads kills the child', async () => {
  const { srv, children, setHealthy } = make()
  setHealthy(false)
  const p = srv.start()
  const settled = assert.rejects(p, (e: unknown) => e instanceof LlamaError && e.code === 'stopped') // handler attached before stop() rejects it
  await new Promise((r) => setTimeout(r, 30))
  await srv.stop()
  await settled
  assert.equal(children[0]!.killed, 1)
})

test('server: exits by itself after the idle time; touch() keeps it alive', async () => {
  const { srv, children } = make({ idleMs: 80 })
  await srv.start()
  await new Promise((r) => setTimeout(r, 50))
  srv.touch()
  await new Promise((r) => setTimeout(r, 50))
  assert.ok(srv.running, 'touch extended the idle time')
  await new Promise((r) => setTimeout(r, 150))
  assert.equal(srv.running, false)
  assert.equal(children[0]!.killed, 1)
})

test('server: child that exits while starting, and a model that never becomes ready', async () => {
  const early = make()
  early.setHealthy(false)
  const q = early.srv.start()
  await new Promise((r) => setTimeout(r, 20))
  early.children[0]!.emit('exit')
  await assert.rejects(q, (e: unknown) => e instanceof LlamaError && e.code === 'exited')
  assert.equal(early.srv.running, false)
  const slow = make({ startTimeoutMs: 40 })
  slow.setHealthy(false)
  await assert.rejects(slow.srv.start(), (e: unknown) => e instanceof LlamaError && e.code === 'timeout')
  assert.equal(slow.children[0]!.killed, 1, 'timed-out child is killed')
})

test('server: a failed check (prepare) is reported and nothing is spawned', async () => {
  const { srv, children } = make({ prepare: async () => { throw new Error('failed its check') } })
  await assert.rejects(srv.start(), (e: unknown) => e instanceof LlamaError && e.code === 'prepare' && /failed its check/.test(e.message))
  assert.equal(children.length, 0)
})

// ---- parent-exit watchdog (real processes) ----

test('watchdog kills the child when the parent is gone', async () => {
  const parent = spawn(process.execPath, ['-e', 'process.exit(0)'], { stdio: 'ignore' })
  const deadPid = parent.pid!
  await new Promise((r) => parent.once('exit', r))
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
  const exited = new Promise<void>((r) => child.once('exit', () => r()))
  const wd = defaultWatchdog(child.pid!, deadPid, 100)
  const timeout = setTimeout(() => child.kill(), 8000)
  await exited
  clearTimeout(timeout)
  assert.ok(child.signalCode !== null || child.exitCode !== null)
  wd.kill()
})

test('watchdog leaves the child alone while the parent lives, and stops with the child', async () => {
  const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' })
  const wd = defaultWatchdog(child.pid!, process.pid, 100)
  await new Promise((r) => setTimeout(r, 600))
  assert.equal(child.exitCode, null)
  assert.equal(child.signalCode, null)
  const wdExit = new Promise<void>((r) => wd.once('exit', () => r()))
  child.kill()
  await wdExit
})

// ---- manifest ----

test('manifest: llama entries are valid, pinned to a release tag, and carry an extract list', () => {
  assert.deepEqual(validateManifest(MODELS), [])
  const rt = MODELS.filter((m) => m.role === 'llm-runtime')
  assert.deepEqual(rt.map((m) => m.id).sort(), ['llama-b6000-cpu', 'llama-b6000-vulkan'])
  for (const m of rt) {
    assert.match(m.files[0]!.url, /^https:\/\/github\.com\/ggml-org\/llama\.cpp\/releases\/download\/b6000\//)
    assert.ok(m.extract!.includes('llama-server.exe'))
  }
  assert.ok(MODELS.some((m) => m.role === 'llm' && m.licence === 'Apache-2.0'))
  const bad = (e: Partial<ModelEntry>): string[] => validateManifest([{ ...rt[0]!, ...e } as ModelEntry])
  assert.ok(bad({ extract: undefined }).length, 'runtime needs a list')
  assert.ok(bad({ extract: ['../x.dll'] }).length)
  assert.ok(validateManifest([{ ...MODELS.find((m) => m.role === 'embed')!, extract: ['a.dll'] }]).length, 'list only for llm-runtime')
})

test('variant: Vulkan when installed, else CPU, else none', () => {
  assert.equal(pickVariant(() => true), 'vulkan')
  assert.equal(pickVariant((id) => id.endsWith('-cpu')), 'cpu')
  assert.equal(pickVariant(() => false), null)
})
