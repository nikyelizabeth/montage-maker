// check: regression
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// Main-process modules import electron and worker bundles: the stub hooks must be on before they load.
process.env['MM_STUB_USERDATA'] ??= mkdtempSync(path.join(tmpdir(), 'mm-m3d-user-'))
const { setDataDir } = await import('../src/main/platform')
const { keyring } = await import('../src/main/keyring')
const { LibraryStore } = await import('../src/main/library/store')
const { configureLibrary, currentLibrary, startImport } = await import('../src/main/library/service')
const { classify } = await import('../src/main/scan')
const { classifyPath } = await import('../src/shared/filter')
const { stageOverlayModel } = await import('../src/main/scene3dImport')
const { modelLayer, modelNotice } = await import('../src/shared/montage/modelLayers')
type Progress = Parameters<Parameters<typeof startImport>[5]>[0]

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

test('3D model files are classified as the model3d kind (scanner and filter agree)', () => {
  for (const f of ['a.glb', 'b.GLTF', 'c.obj']) {
    assert.equal(classify(f), 'model3d', f)
    assert.equal(classifyPath(f), 'model3d', f)
  }
  assert.equal(classify('d.fbx'), null) // FBX is out of scope
  assert.equal(classify('e.png'), 'image')
})

test('placing a model: overlay probe stages the scene; the layer carries threeD and the notes reach the notice', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-m3d-layer-'))
  try {
    await writeFile(path.join(dir, 'tri.obj'), 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n')
    await writeFile(path.join(dir, 'bad.glb'), Buffer.from('not a model'))
    const picked = [path.join(dir, 'tri.obj'), path.join(dir, 'bad.glb')]
    assert.equal(await stageOverlayModel(picked[1], picked), null, 'a corrupt model fails cleanly')
    // The reason is handed back, never swallowed (the FBX message itself is asserted in the 3d-ui harness check).
    const why: string[] = []
    await stageOverlayModel(picked[1], picked, (msg) => why.push(msg))
    assert.equal(why.length, 1)
    assert.ok(why[0].length > 0)
    const m = (await stageOverlayModel(picked[0], picked))!
    assert.equal(m.name, 'tri.obj')
    const layer = modelLayer(m, 'L1', { start: 1, duration: 5 })
    assert.equal(layer.threeD, m.scene)
    assert.ok(layer.threeD!.layers.length >= 1)
    assert.equal(layer.sourceId, undefined)
    assert.equal(layer.target, 'frame')
    // Notes reach the notice (the renderer shows this string as a toast).
    assert.equal(modelNotice([{ ...m, notes: ['Skipped 2 unsupported materials.'] }]), 'Skipped 2 unsupported materials.')
    assert.equal(modelNotice([{ ...m, name: 'a.glb', notes: ['x'] }, { ...m, name: 'b.obj', notes: ['y'] }]), 'a.glb: x b.obj: y')
    assert.equal(modelNotice([{ ...m, notes: [] }]), '')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a .glb imported into an encrypted Library is stored as a sealed object; no plain copy is written', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'mm-m3d-'))
  setDataDir(path.join(dir, 'data'))
  keyring.setKdf({ N: 1024, r: 8, p: 1 })
  configureLibrary(() => path.join(dir, 'lib'))
  try {
    const { record } = await keyring.create('library', 'pw')
    const domain = record.id
    const store = await LibraryStore.create(path.join(dir, 'lib'), 'encrypted')
    store.manifest.sharedDomain = domain
    store.manifest.domains.push({ id: domain, label: 'Everything', visibleName: false, record })
    await store.saveManifest()
    const keyFor = (d: Buffer | string): ReturnType<typeof keyring.handleFor> => keyring.handleFor(d, 'area')
    await store.loadIndex(domain, (d) => keyFor(d))
    await store.saveIndex(domain, (d) => keyFor(d))
    const current = (await currentLibrary())!
    await current.loadIndex(domain, (d) => keyFor(d))

    const marker = Buffer.from('MM-MODEL3D-PLAINTEXT-MARKER-0123456789')
    const src = path.join(dir, 'src')
    await mkdir(src, { recursive: true })
    await writeFile(path.join(src, 'chair.glb'), Buffer.concat([Buffer.from('glTF'), marker, Buffer.alloc(256, 7)]))

    let last: Progress | null = null
    const done = new Promise<void>((resolve) => {
      void startImport([src], 'copy', null, false, 'import', (p) => {
        last = p
        if (p.phase === 'done') resolve()
      })
    })
    await done
    const p = last as Progress | null
    assert.ok(p && !p.error, `import error: ${p?.error}`)
    assert.equal(p!.added, 1)
    assert.equal(p!.failed, 0)

    const ix = (await currentLibrary())!.index(domain)!
    assert.equal(ix.assets.length, 1)
    const a = ix.assets[0]
    assert.equal(a.kind, 'model3d')
    assert.equal(a.originalName, 'chair.glb')
    assert.equal(a.storage.type, 'object')
    assert.equal(a.storage.type === 'object' && a.storage.encrypted, true)

    // Nothing plain under the Library, the data folder or the temp work folder (the user's own source file stays put).
    assert.deepEqual(leaks(path.join(dir, 'lib'), marker), [])
    assert.deepEqual(leaks(path.join(dir, 'data'), marker), [])
    assert.deepEqual(leaks(path.join(tmpdir(), 'montage-maker-work'), marker), [])
  } finally {
    keyring.lockAll()
    keyring.setKdf(null)
    await rm(dir, { recursive: true, force: true })
  }
})
