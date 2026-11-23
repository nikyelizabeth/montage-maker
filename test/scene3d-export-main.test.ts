import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm, readdir } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { decodeImageSharp, stageModelAsScene, stageModelImport } from '../src/main/scene3dImport'
import { registerProtectedAccess } from '../src/main/protectedPaths'
import { IMPORT_LIMITS } from '../src/shared/scene3d/import'

const bin = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]).buffer)
const gltf = (binUri: string, imgUri?: string): string =>
  JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0 }],
    images: imgUri ? [{ uri: imgUri }] : [],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' }
    ],
    bufferViews: [
      { buffer: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 24 }
    ],
    buffers: [{ byteLength: 60, uri: binUri }]
  })

const png = (w = 4, h = 2): Promise<Buffer> => sharp({ create: { width: w, height: h, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } }).png().toBuffer()

test('external .bin + PNG selected by the user import; textures decode', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-s3d-'))
  try {
    const bin2 = Buffer.concat([bin, Buffer.alloc(8)]).subarray(0, 60)
    await writeFile(path.join(dir, 'm.gltf'), gltf('m.bin', 'tex.png'))
    await writeFile(path.join(dir, 'm.bin'), bin2)
    await writeFile(path.join(dir, 'tex.png'), await png())
    const r = await stageModelImport(path.join(dir, 'm.gltf'), [path.join(dir, 'm.bin'), path.join(dir, 'tex.png')])
    assert.equal(r.layers.length, 1)
    assert.equal(r.textureCount, 1)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a sibling the user did not select is not served', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-s3d-'))
  try {
    await writeFile(path.join(dir, 'm.gltf'), gltf('m.bin'))
    await writeFile(path.join(dir, 'm.bin'), bin)
    await assert.rejects(stageModelImport(path.join(dir, 'm.gltf'), []), /was not provided/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('selected files outside the model folder and traversal URIs are refused', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-s3d-'))
  const outside = await mkdtemp(path.join(os.tmpdir(), 'mm-s3d-out-'))
  try {
    await writeFile(path.join(outside, 'm.bin'), bin)
    await writeFile(path.join(dir, 'm.gltf'), gltf('../x/m.bin'))
    await assert.rejects(stageModelImport(path.join(dir, 'm.gltf'), [path.join(outside, 'm.bin')]), /Refused resource/)
    await writeFile(path.join(dir, 'n.gltf'), gltf('m.bin'))
    await assert.rejects(stageModelImport(path.join(dir, 'n.gltf'), [path.join(outside, 'm.bin')]), /was not provided/)
  } finally {
    await rm(dir, { recursive: true, force: true })
    await rm(outside, { recursive: true, force: true })
  }
})

// Run fn with a private, empty temp root so parallel test files (which share the OS temp dir) cannot
// create entries that look like a leak. Anything the code under test writes to tmpdir() still shows up.
async function withPrivateTemp(fn: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-s3d-root-'))
  const saved = { TEMP: process.env.TEMP, TMP: process.env.TMP, TMPDIR: process.env.TMPDIR }
  process.env.TEMP = process.env.TMP = process.env.TMPDIR = root
  try {
    assert.equal(path.resolve(os.tmpdir()), path.resolve(root))
    await fn(root)
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]
      else process.env[k] = v
    }
    await rm(root, { recursive: true, force: true })
  }
}

test('protected model is read through the media-access path; nothing is written to disk', () => withPrivateTemp(async (root) => {
  const text = gltf(`data:application/octet-stream;base64,${bin.subarray(0, 60).toString('base64')}`)
  const bytes = Buffer.from(text)
  let reads = 0
  registerProtectedAccess({
    local: async () => {
      throw new Error('a decrypted file copy must not be requested')
    },
    buffer: async () => {
      reads++
      return bytes
    },
    stat: async () => ({ size: bytes.length, mtimeMs: 1 })
  })
  const r = await stageModelImport('mmlib:11111111-1111-4111-8111-111111111111.gltf')
  assert.equal(reads, 1) // read once, both import passes reuse the same in-memory bytes
  assert.equal(r.layers.length, 1)
  assert.deepEqual(await readdir(root), [])
}))

test('stageModelAsScene: protected model becomes a threeD scene with notes, no plain file; wrong extension refused', () => withPrivateTemp(async (root) => {
  const bytes = Buffer.from(gltf(`data:application/octet-stream;base64,${bin.subarray(0, 60).toString('base64')}`))
  registerProtectedAccess({
    local: async () => {
      throw new Error('a decrypted file copy must not be requested')
    },
    buffer: async () => bytes,
    stat: async () => ({ size: bytes.length, mtimeMs: 1 })
  })
  const { scene, notes } = await stageModelAsScene('mmlib:22222222-2222-4222-8222-222222222222.gltf')
  assert.equal(scene.layers.length, 1)
  assert.ok(scene.meshes[scene.layers[0].meshId!])
  assert.equal(scene.lights.length, 1)
  assert.ok(Array.isArray(notes))
  assert.deepEqual(await readdir(root), [])
  await assert.rejects(stageModelAsScene('mmlib:22222222-2222-4222-8222-222222222222.fbx'), /not a .glb/)
  assert.deepEqual(await readdir(root), [])
}))

test('decodeImageSharp: PNG ok, oversize dimension and non-image refused, limit enforced', async () => {
  const t = await decodeImageSharp(await png(3, 5), 'image/png')
  assert.equal(t?.width, 3)
  assert.equal(t?.height, 5)
  assert.equal(t?.data.length, 3 * 5 * 4)
  assert.equal(await decodeImageSharp(Buffer.from('not an image'), 'image/png'), null)
  assert.equal(await decodeImageSharp(await png(), 'image/webp'), null)
  await assert.rejects(decodeImageSharp(new Uint8Array(IMPORT_LIMITS.maxImageBytes + 1), 'image/png'), /larger than the import limit/)
  const wide = await sharp({ create: { width: 8193, height: 1, channels: 3, background: '#000' } }).png().toBuffer()
  assert.equal(await decodeImageSharp(wide, 'image/png'), null)
})
