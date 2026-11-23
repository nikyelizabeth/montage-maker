import test from 'node:test'
import assert from 'node:assert/strict'
import { importModel, parseGltf, parseObj, ImportError, isSafeRelativeUri, FBX_REFUSE_MESSAGE } from '../src/shared/scene3d/import'

function triGltf(extra: Record<string, unknown> = {}, uri?: string): string {
  const f = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])
  const b64 = Buffer.from(f.buffer).toString('base64')
  return JSON.stringify({
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: 'tri', mesh: 0, translation: [1, 2, 3] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1], metallicFactor: 0.25 }, doubleSided: true }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
    bufferViews: [{ buffer: 0, byteLength: 36 }],
    buffers: [{ byteLength: 36, uri: uri ?? `data:application/octet-stream;base64,${b64}` }],
    ...extra
  })
}

test('glTF with embedded buffer imports mesh, material and node transform', () => {
  const m = parseGltf(triGltf())
  assert.equal(m.layers.length, 1)
  assert.deepEqual(m.layers[0].transform.position, [1, 2, 3])
  const mesh = m.meshes[m.layers[0].meshId!]
  assert.deepEqual(mesh.positions, [0, 0, 0, 1, 0, 0, 0, 1, 0])
  assert.equal(m.layers[0].material?.metallic, 0.25)
  assert.equal(m.layers[0].material?.doubleSided, true)
})

test('GLB container with BIN chunk', () => {
  const json = JSON.parse(triGltf())
  json.buffers = [{ byteLength: 36 }]
  let js = Buffer.from(JSON.stringify(json))
  js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)])
  const bin = Buffer.from(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer)
  const total = 12 + 8 + js.length + 8 + bin.length
  const h = Buffer.alloc(12)
  h.writeUInt32LE(0x46546c67, 0)
  h.writeUInt32LE(2, 4)
  h.writeUInt32LE(total, 8)
  const c1 = Buffer.alloc(8)
  c1.writeUInt32LE(js.length, 0)
  c1.writeUInt32LE(0x4e4f534a, 4)
  const c2 = Buffer.alloc(8)
  c2.writeUInt32LE(bin.length, 0)
  c2.writeUInt32LE(0x004e4942, 4)
  const glb = new Uint8Array(Buffer.concat([h, c1, js, c2, bin]))
  const m = importModel('x.glb', glb)
  assert.equal(Object.keys(m.meshes).length, 1)
})

test('quaternion and matrix node transforms agree', () => {
  const s = Math.SQRT1_2
  const q = parseGltf(triGltf({ nodes: [{ mesh: 0, rotation: [0, 0, s, s] }] })).layers[0].transform.rotation
  assert.ok(Math.abs(q[2] - 90) < 1e-6 && Math.abs(q[0]) < 1e-6 && Math.abs(q[1]) < 1e-6)
  // Rz(90) column-major
  const mm = parseGltf(triGltf({ nodes: [{ mesh: 0, matrix: [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 5, 0, 0, 1] }] })).layers[0].transform
  assert.ok(Math.abs(mm.rotation[2] - 90) < 1e-6)
  assert.deepEqual(mm.position, [5, 0, 0])
})

test('external URIs: network, absolute, parent-escape refused; relative goes through resolver only', () => {
  for (const bad of ['http://x/y.bin', 'file:///c:/a.bin', '../a.bin', 'C:\\a.bin', '/etc/a.bin', 'a/../../b.bin', '%2e%2e/a.bin'])
    assert.throws(() => parseGltf(triGltf({}, bad)), (e: unknown) => e instanceof ImportError && e.code === 'unsafe-uri', bad)
  const bytes = new Uint8Array(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer)
  let asked = ''
  const m = parseGltf(triGltf({}, 'mesh.bin'), { resolveResource: (p) => ((asked = p), bytes) })
  assert.equal(asked, 'mesh.bin')
  assert.equal(m.layers.length, 1)
  assert.throws(() => parseGltf(triGltf({}, 'mesh.bin')), /not provided/)
  assert.equal(isSafeRelativeUri('textures/a.png'), true)
})

test('limits: oversize, draco and meshopt, bad indices, cycles are refused with reasons', () => {
  assert.throws(() => importModel('a.glb', new Uint8Array(65 * 1024 * 1024)), (e: unknown) => (e as ImportError).code === 'too-large')
  assert.throws(() => parseGltf(triGltf({ extensionsRequired: ['KHR_draco_mesh_compression'] })), /compressed model not supported/)
  assert.throws(() => parseGltf(triGltf({ extensionsRequired: ['EXT_meshopt_compression'] })), /compressed model not supported/)
  const cyc = triGltf({ nodes: [{ children: [1] }, { children: [0] }], scenes: [{ nodes: [0] }] })
  assert.throws(() => parseGltf(cyc), /cycle/)
  assert.throws(() => parseGltf(triGltf({ accessors: [{ bufferView: 0, componentType: 5126, count: 99, type: 'VEC3' }] })), /past its bufferView/)
  assert.throws(() => parseGltf('{"asset":{"version":"1.0"}}'), /glTF 2/)
})

test('unsupported features are reported, not dropped', () => {
  const m = parseGltf(triGltf({ animations: [{}], materials: [{ pbrMetallicRoughness: { metallicRoughnessTexture: { index: 0 } } }] }))
  assert.ok(m.notes.some((n) => /animations/.test(n)))
  assert.ok(m.layers[0].material?.unsupported?.includes('metallicRoughnessTexture'))
})

const OBJ = `# quad with material
mtllib m.mtl
v 0 0 0
v 1 0 0
v 1 1 0
v 0 1 0
vt 0 0
vt 1 0
vt 1 1
vt 0 1
vn 0 0 1
usemtl red
f 1/1/1 2/2/1 3/3/1 4/4/1
`

test('OBJ+MTL: quad fan-triangulated, material applied, v flipped', () => {
  const m = parseObj(OBJ, 'newmtl red\nKd 1 0 0\nd 0.5\nNs 100\nmap_Kd a.png\n')
  const layer = m.layers[0]
  const mesh = m.meshes[layer.meshId!]
  assert.equal(mesh.indices!.length, 6)
  assert.deepEqual(layer.material!.baseColor, [1, 0, 0, 0.5])
  assert.equal(layer.material!.alphaMode, 'blend')
  assert.equal(mesh.uvs![1], 1) // vt v=0 -> 1
  assert.ok(m.notes.some((n) => /map_Kd/.test(n)))
})

test('OBJ: negative indices, mtllib only via safe resolver, bad index refused', () => {
  const neg = 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf -3 -2 -1\n'
  assert.equal(parseObj(neg).meshes['obj0'].indices!.length, 3)
  assert.throws(() => parseObj('v 0 0 0\nf 1 2 3\n'), /out of range/)
  const m = parseObj('mtllib ../../secret.mtl\n' + neg, undefined, { resolveResource: () => assert.fail('must not be asked') })
  assert.ok(m.notes.some((n) => /refused/.test(n)))
  assert.throws(() => parseObj('v 0 0 NaN\n'), /non-numeric/)
})

test('FBX is refused with the honest message, by extension and by magic', () => {
  for (const [name, bytes] of [
    ['a.fbx', new Uint8Array(8)],
    ['a.obj', new TextEncoder().encode('Kaydara FBX Binary  \0')]
  ] as const)
    assert.throws(() => importModel(name, bytes), (e: unknown) => e instanceof ImportError && e.code === 'fbx' && e.message === FBX_REFUSE_MESSAGE)
  assert.throws(() => importModel('a.stl', new Uint8Array(4)), /Unsupported model format/)
})
