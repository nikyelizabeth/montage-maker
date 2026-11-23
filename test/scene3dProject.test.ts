import assert from 'node:assert/strict'
import { test } from 'node:test'
import { generateArrangement } from '../src/shared/montage/generate'
import { KNOWN_FEATURES, newerFileReason, normalizeProject, withRequires } from '../src/shared/montage/migrate'
import { cleanKeyframeMap } from '../src/shared/montage/keyframes'
import { KF_ALLOWED } from '../src/shared/montage/keyframes'
import type { Layer } from '../src/shared/montage/model'
import { normalizePanels } from '../src/shared/project'
import { COMPOSITING_3D_FEATURE } from '../src/shared/scene3d/project'
import { IDENTITY_TRANSFORM, type Scene3D } from '../src/shared/scene3d'
import { DEFAULT_AUTO_LAYOUT, DEFAULT_RENDER_SETTINGS, type MediaItem, type Project } from '../src/shared/types'

const item = (i: number): MediaItem => ({ id: `m${i}`, path: `C:/lib/${i}`, name: `${i}`, kind: 'image', naturalDuration: null, width: 1000, height: 800, durationOverride: 2, filter: 'inherit', panels: [], assetId: `a${i}` })
function base(): Project {
  const render = { ...DEFAULT_RENDER_SETTINGS, fps: 30, autoLayout: { ...DEFAULT_AUTO_LAYOUT, enabled: true, minPanels: 2, maxPanels: 2, sceneLength: 4 } }
  const r = { media: [item(0), item(1), item(2), item(3)], audio: [], render, panels: normalizePanels([], render.layout), seed: 3 }
  return { version: 4, ...r, arrangement: generateArrangement(r) } as Project
}
const scene: Scene3D = {
  layers: [{ id: 'cube', transform: IDENTITY_TRANSFORM(), meshId: 'm' }],
  meshes: { m: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0] } },
  camera: { transform: { position: [0, 0, 3], rotation: [0, 0, 0], scale: [1, 1, 1] }, fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 100 },
  lights: [],
  tracks: { 'cube.rotation.y': [{ t: 0, v: 0, e: { k: 'linear' } }, { t: 2, v: 90, e: { k: 'linear' } }] }
}
const overlay = (extra: Partial<Layer>): Layer => ({ id: 'L3', name: '3D', target: 'frame', start: 0, duration: 2, x: 0, y: 0, w: 1, h: 1, ...extra })

test('3D fields: an old project is byte-unchanged by open -> normalize -> save', () => {
  const p = base()
  const once = withRequires(normalizeProject(JSON.parse(JSON.stringify(p))))
  const twice = withRequires(normalizeProject(JSON.parse(JSON.stringify(once))))
  assert.equal(JSON.stringify(twice), JSON.stringify(once))
  assert.ok(!(once.requires ?? []).includes(COMPOSITING_3D_FEATURE))
  assert.ok(!JSON.stringify(once).includes('threeD'))
})

test('3D fields: a 3D layer round-trips whole and stamps compositing3d', () => {
  const p = base()
  p.arrangement = { ...p.arrangement, layers: [overlay({ threeD: scene, kf: { rotX: [{ t: 0, v: 10, e: { k: 'linear' } }] } })] }
  const saved = withRequires(normalizeProject(JSON.parse(JSON.stringify(p))))
  assert.ok(saved.requires?.includes(COMPOSITING_3D_FEATURE))
  const layer = saved.arrangement.layers?.[0]
  assert.deepEqual(layer?.threeD, scene)
  assert.equal(layer?.kf?.rotX?.[0].v, 10)
  const again = withRequires(normalizeProject(JSON.parse(JSON.stringify(saved))))
  assert.equal(JSON.stringify(again), JSON.stringify(saved))
})

test('3D fields: a 3D keyframe channel alone stamps the flag, also inside a sequence', () => {
  const p = base()
  const kfLayer = overlay({ kf: { camFov: [{ t: 0, v: 40, e: { k: 'linear' } }] } })
  p.sequences = [{ id: 's2', name: 'S2', arrangement: { ...p.arrangement, layers: [kfLayer] } }] as Project['sequences']
  assert.ok(withRequires(p).requires?.includes(COMPOSITING_3D_FEATURE))
})

test('3D channels survive keyframe cleaning for layers only', () => {
  const raw = { posZ: [{ t: 0, v: 5000, e: { k: 'linear' } }], rotY: [{ t: 1, v: 20, e: { k: 'linear' } }] }
  const clean = cleanKeyframeMap(raw, KF_ALLOWED.layer)
  assert.equal(clean?.posZ?.[0].v, 1000) // clamped, kept
  assert.equal(clean?.rotY?.[0].v, 20)
  assert.equal(cleanKeyframeMap(raw, KF_ALLOWED.text), undefined)
})

test('compositing3d is a known feature (this build may save such files)', () => {
  assert.ok(KNOWN_FEATURES.includes(COMPOSITING_3D_FEATURE))
  assert.equal(newerFileReason({ version: 4, requires: [COMPOSITING_3D_FEATURE] }), null)
})
