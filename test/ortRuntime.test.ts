import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { OrtRuntimeError, createOrtSession, loadOrtRuntime, ortThreads, type OrtModule } from '../src/main/index/ortRuntime'
import type { ModelEntry } from '../src/shared/models'

const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')
const MAIN = Buffer.from('export default {}')
const WASM = Buffer.from([0, 97, 115, 109, 1, 0, 0, 0])

const entry = (over: Partial<ModelEntry> = {}): ModelEntry => ({
  id: 'ort-test', role: 'embed-runtime', licence: 'MIT', licenceUrl: 'https://example.com/l', revision: 'r',
  files: [
    { name: 'ort.wasm.min.mjs', url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs', size: MAIN.length, sha256: sha(MAIN) },
    { name: 'ort-wasm-simd-threaded.wasm', url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort-wasm-simd-threaded.wasm', size: WASM.length, sha256: sha(WASM) }
  ],
  ...over
})

async function setup(): Promise<{ root: string; done: () => Promise<void> }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-ort-'))
  await mkdir(path.join(root, 'ort-test'))
  await writeFile(path.join(root, 'ort-test', 'ort.wasm.min.mjs'), MAIN)
  await writeFile(path.join(root, 'ort-test', 'ort-wasm-simd-threaded.wasm'), WASM)
  return { root, done: () => rm(root, { recursive: true, force: true }) }
}
const fakeOrt = (): OrtModule => ({
  env: { wasm: {} },
  InferenceSession: { create: async () => ({ inputNames: ['x'], outputNames: ['y'], run: async () => ({}) }) }
})
const code = (c: string) => (e: unknown): boolean => e instanceof OrtRuntimeError && e.code === c

test('thread count: half the CPUs, at least 1, capped', () => {
  assert.equal(ortThreads(1), 1)
  assert.equal(ortThreads(2), 1)
  assert.equal(ortThreads(8), 4)
  assert.equal(ortThreads(64), 4)
  assert.equal(ortThreads(64, 8), 8)
  assert.equal(ortThreads(NaN), 1)
})

test('verified files are imported from their folder; paths and threads are configured', async () => {
  const s = await setup()
  try {
    let url = ''
    const ort = fakeOrt()
    const got = await loadOrtRuntime({ root: s.root, entry: entry(), threads: 3, importer: async (u) => ((url = u), { default: ort }) })
    assert.equal(got, ort)
    assert.ok(url.startsWith('file:///') && url.endsWith('/ort-test/ort.wasm.min.mjs'))
    assert.equal(ort.env.wasm.numThreads, 3)
    assert.equal(ort.env.wasm.proxy, false)
    const paths = ort.env.wasm.wasmPaths as { mjs: string; wasm: string }
    assert.ok(paths.mjs.startsWith('file:///') && paths.mjs.endsWith('/ort-test/ort-wasm-simd-threaded.mjs'))
    assert.ok(paths.wasm.endsWith('/ort-test/ort-wasm-simd-threaded.wasm'))
    assert.deepEqual(Buffer.from(ort.env.wasm.wasmBinary!), WASM, 'verified WASM bytes are handed over directly')
    const one = fakeOrt()
    await loadOrtRuntime({ root: s.root, entry: entry(), importer: async () => ({ default: one }) })
    assert.equal(one.env.wasm.numThreads, 1, 'default is one thread (see loader comment)')
    const session = await createOrtSession(got, new Uint8Array([1, 2]))
    assert.deepEqual(session.inputNames, ['x'])
  } finally {
    await s.done()
  }
})

test('a changed or missing file refuses the load before any import', async () => {
  const s = await setup()
  let imported = false
  const importer = async (): Promise<unknown> => ((imported = true), { default: fakeOrt() })
  try {
    await writeFile(path.join(s.root, 'ort-test', 'ort.wasm.min.mjs'), Buffer.from('export default {} // x'))
    await assert.rejects(loadOrtRuntime({ root: s.root, entry: entry(), importer }), code('hash'))
    await writeFile(path.join(s.root, 'ort-test', 'ort.wasm.min.mjs'), MAIN)
    await writeFile(path.join(s.root, 'ort-test', 'ort-wasm-simd-threaded.wasm'), Buffer.from([0, 97, 115, 109, 1, 0, 0, 1]))
    await assert.rejects(loadOrtRuntime({ root: s.root, entry: entry(), importer }), code('hash'))
    await rm(path.join(s.root, 'ort-test', 'ort-wasm-simd-threaded.wasm'))
    await assert.rejects(loadOrtRuntime({ root: s.root, entry: entry(), importer }), code('hash'))
    assert.equal(imported, false)
  } finally {
    await s.done()
  }
})

test('unpinned entries, other roles and odd module shapes are refused', async () => {
  const s = await setup()
  try {
    const importer = async (): Promise<unknown> => ({ nope: 1 })
    const e = entry()
    await assert.rejects(loadOrtRuntime({ root: s.root, entry: { ...e, files: [{ ...e.files[0], sha256: '' }, e.files[1]] }, importer }), code('unpinned'))
    await assert.rejects(loadOrtRuntime({ root: s.root, entry: { ...e, role: 'embed' }, importer }), code('missing'))
    await assert.rejects(loadOrtRuntime({ root: s.root, entry: e, importer }), code('import'))
    await assert.rejects(loadOrtRuntime({ root: s.root, entry: e, importer: async () => { throw new Error('boom') } }), code('import'))
    // the shipped entry is unpinned until the first download is recorded
    await assert.rejects(loadOrtRuntime({ root: s.root, importer }), (err: unknown) => err instanceof OrtRuntimeError && ['unpinned', 'hash'].includes(err.code))
  } finally {
    await s.done()
  }
})

test('session failure is reported with a code', async () => {
  const ort = fakeOrt()
  ort.InferenceSession.create = async () => { throw new Error('bad model') }
  await assert.rejects(createOrtSession(ort, new Uint8Array(1)), code('session'))
})
