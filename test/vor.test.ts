import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { COMPOSITE } from '../src/shared/montage/blendOps'
import { FILTER_HELP } from '../src/shared/montage/filters'
import { TRANSITION_LABELS, txSettings } from '../src/shared/montage/txmath'
import { SCENE3D_OPERATIONS, OPERATIONS, backendFor, operation, skippableOnPlayback } from '../src/shared/vor/registry'
import type { TransitionKind } from '../src/shared/types'

const fixtures = JSON.parse(readFileSync('docs/benchmarks/parity-fixtures.json', 'utf8')).fixtures as Record<string, { harness: string; need?: string; filter?: string }>
// planning/ is gitignored: the script check only runs where the script exists.
const parityScriptFile = 'planning/app/checks/arch3-parity.mjs'
const parityScript = existsSync(parityScriptFile) ? readFileSync(parityScriptFile, 'utf8') : null

test('ids are unique and versioned', () => {
  assert.equal(new Set(OPERATIONS.map((o) => o.id)).size, OPERATIONS.length)
  for (const o of OPERATIONS) assert.ok(Number.isInteger(o.version) && o.version >= 1, o.id)
})

test('every filter, blend mode and transition in the product is registered', () => {
  for (const f of Object.keys(FILTER_HELP).filter((k) => k !== 'none')) assert.ok(operation(`look.${f}`), `look.${f}`)
  for (const b of Object.keys(COMPOSITE)) assert.ok(operation(`blend.${b}`), `blend.${b}`)
  for (const t of Object.keys(TRANSITION_LABELS).filter((k) => k !== 'cut')) assert.ok(operation(`transition.${t}`), `transition.${t}`)
  for (const id of ['composite.opacity', 'transform.affine', 'geometry.crop', 'text.render', 'key.luma', 'mask.vector']) assert.ok(operation(id), id)
  // looks + blends (COMPOSITE) + transitions (non-cut) + opacity/transform/crop/text + key.luma + mask.vector
  assert.equal(OPERATIONS.length, 11 + Object.keys(COMPOSITE).length + 9 + 6)
})

test('transition params match the settings each kind uses', () => {
  for (const kind of Object.keys(TRANSITION_LABELS).filter((k) => k !== 'cut') as TransitionKind[]) {
    const ids = new Set(operation(`transition.${kind}`)!.params.map((p) => p.id))
    const s = txSettings(kind)
    assert.equal(ids.has('color'), s.color, kind)
    assert.equal(ids.has('direction'), s.direction, kind)
    assert.equal(ids.has('intensity'), s.intensity, kind)
    assert.equal(ids.has('softness'), s.softness, kind)
  }
})

test('referenced implementation files and symbols exist', () => {
  for (const o of OPERATIONS) {
    assert.ok(o.impls.some((i) => i.backend.startsWith('preview')), `${o.id} preview impl`)
    assert.ok(o.impls.some((i) => i.backend === 'ffmpeg'), `${o.id} export impl`)
    for (const i of o.impls) {
      assert.ok(existsSync(i.file), `${o.id}: ${i.file}`)
      assert.ok(readFileSync(i.file, 'utf8').includes(i.symbol), `${o.id}: ${i.symbol} in ${i.file}`)
    }
  }
})

test('parameters are well formed and every parameter can be a constant', () => {
  for (const o of OPERATIONS) {
    for (const p of o.params) {
      assert.ok(p.drivers.includes('constant'), `${o.id}.${p.id}`)
      if (p.min !== undefined && p.max !== undefined && typeof p.default === 'number') {
        assert.ok(p.min <= p.max && p.default >= p.min && p.default <= p.max, `${o.id}.${p.id} range`)
      }
      if (p.unit === 'enum') assert.ok(p.options?.includes(String(p.default)), `${o.id}.${p.id} default in options`)
    }
  }
})

test('hardware accessibility: cost, CPU path, preview variant, no GPU requirement', () => {
  for (const o of OPERATIONS) {
    assert.ok(o.cost.weight > 0 && ['trivial', 'light', 'moderate', 'heavy'].includes(o.cost.class), o.id)
    assert.ok(o.cpuPath === 'ffmpeg' || o.cpuPath === 'canvas2d' || o.cpuPath === 'explicit-fallback', o.id)
    const ff = backendFor(o, 'ffmpeg')
    assert.equal(ff.level, 'native', `${o.id}: export runs on the CPU via FFmpeg`)
    assert.equal(backendFor(o, 'cpu').level, 'unsupported') // no separate CPU backend yet; FFmpeg is the CPU path
    if (o.cost.class === 'heavy') assert.ok(skippableOnPlayback(o), `${o.id}: heavy ops may be skipped on playback`)
    if (o.previewVariant.skippable === false) assert.ok(o.previewVariant.note, `${o.id}: say why it is never skipped`)
  }
})

test('out-of-core class is declared and consistent', () => {
  for (const o of OPERATIONS) {
    const c = o.outOfCore
    if (c.class === 'neighbourhood') assert.ok(c.haloPx === 'strength-scaled' || c.haloPx > 0, o.id)
    if (c.class === 'whole-frame-only') assert.ok(c.limit.length > 0, o.id)
    if (c.class === 'temporal-window') assert.ok(c.frames >= 2, o.id)
  }
  assert.equal(operation('look.contrastSharpen')!.outOfCore.class, 'neighbourhood')
  assert.equal(operation('geometry.crop')!.outOfCore.class, 'geometric-roi')
})

test('every registered operation has a parity fixture, and nothing extra is listed', () => {
  for (const o of OPERATIONS) {
    assert.ok(fixtures[o.parity.id], `${o.id}: fixture ${o.parity.id}`)
    assert.equal(o.parity.id, o.id)
  }
  const ids = new Set(OPERATIONS.map((o) => o.id))
  for (const id of Object.keys(fixtures)) assert.ok(ids.has(id), `fixture ${id} has no operation`)
  for (const [id, f] of Object.entries(fixtures)) {
    assert.ok(f.harness === 'ready' || (f.harness === 'needs-harness' && f.need), id)
    if (f.harness === 'ready' && f.filter) assert.equal(id, `look.${f.filter}`)
  }
})

test('the ARCH-3 parity script reads the registry fixtures', () => {
  if (parityScript !== null) assert.ok(parityScript.includes('parity-fixtures.json'))
})

test('3D pass ops are declared with real files/symbols and a tolerance note, and stay out of OPERATIONS until GPU parity lands', () => {
  assert.deepEqual(SCENE3D_OPERATIONS.map((o) => o.id), ['scene3d.rasterise', 'scene3d.eval'])
  for (const o of SCENE3D_OPERATIONS) {
    assert.equal(o.group, 'scene3d')
    assert.ok(o.version >= 1 && o.parity.id === o.id)
    assert.ok(!operation(o.id), `${o.id} must not be in OPERATIONS yet`)
    assert.equal(backendFor(o, 'cpu').level, 'native', `${o.id} cpu path`)
    for (const i of o.impls) {
      assert.ok(existsSync(i.file), `${o.id}: ${i.file}`)
      assert.ok(readFileSync(i.file, 'utf8').includes(i.symbol), `${o.id}: ${i.symbol}`)
    }
    for (const p of o.params) assert.ok(p.drivers.includes('constant'), `${o.id}.${p.id}`)
  }
  assert.ok(SCENE3D_OPERATIONS[0].tolerance.knownDifference)
})
