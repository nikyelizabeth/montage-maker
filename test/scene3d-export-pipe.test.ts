import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm, stat, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { threeDFrames, threeDInputArgs, threeDSteps } from '../src/main/overlay3d'
import { runFfmpeg } from '../src/main/ffmpeg'
import { feedFrames } from '../src/shared/scene3d/frameFeed'
import { placeLayers } from '../src/shared/montage/layers'
import type { Scene3D } from '../src/shared/scene3d'

const tx = (p: [number, number, number] = [0, 0, 0]) => ({ position: p, rotation: [0, 0, 0] as [number, number, number], scale: [1, 1, 1] as [number, number, number] })
const scene: Scene3D = {
  layers: [{ id: 'a', transform: tx(), meshId: 'q', material: { baseColor: [1, 0.2, 0.2, 1], metallic: 0, roughness: 1, emissive: [0, 0, 0], occlusion: 1, alphaMode: 'opaque', alphaCutoff: 0.5, doubleSided: true } }],
  meshes: { q: { positions: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], indices: [0, 1, 2, 0, 2, 3] } },
  camera: { transform: tx([0, 0, 4]), fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 50 },
  lights: [{ id: 'sun', kind: 'parallel', color: [1, 1, 1], intensity: Math.PI, transform: tx(), range: 0, spotAngleDeg: 45, spotBlend: 0.2, castShadow: false }],
  tracks: {}
}
const W = 96
const H = 48
const F = 24

test('a 3D layer is placed without media, shape or preset', () => {
  const a = { layers: [{ id: 'L', target: 'frame', start: 0, duration: 1, x: 0, y: 0, w: 1, h: 1, threeD: scene }], scenes: [], duration: 1 } as never
  assert.equal(placeLayers({ layerMedia: [], render: { fps: F, resolution: `${W}x${H}` }, media: [] } as never, a).length, 1)
})

test('pipe frames equal the shared feed (parity); count and size are right', async () => {
  const got: Uint8Array[] = []
  for await (const f of threeDFrames(scene, 48, 24, F, 5)) got.push(f)
  const want = [...feedFrames(scene, 0, 5, { width: 48, height: 24, fps: F })]
  assert.equal(got.length, 5)
  got.forEach((g, i) => {
    assert.equal(g.length, 48 * 24 * 4)
    assert.deepEqual(Buffer.from(g), Buffer.from(want[i]))
  })
})

test('cancel ends the sequence without a partial frame', async () => {
  const ac = new AbortController()
  const got: Uint8Array[] = []
  for await (const f of threeDFrames(scene, 48, 24, F, 10, ac.signal)) {
    got.push(f)
    if (got.length === 2) ac.abort()
  }
  assert.equal(got.length, 2)
})

test('real FFmpeg: stdin 3D frames composite into the right frame count; cancel leaves no files', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-s3d-pipe-'))
  try {
    const out = path.join(dir, 'out.raw')
    const args = (o: string): string[] => [
      '-f', 'lavfi', '-i', `color=c=blue:s=${W}x${H}:r=${F}`,
      ...threeDInputArgs(48, 24, F),
      '-filter_complex', `[1:v]${threeDSteps(6).join(',')}[ol];[0:v][ol]overlay=x=0:y=0:eof_action=pass:format=auto[v]`,
      '-map', '[v]', '-frames:v', '6', '-pix_fmt', 'rgba', '-f', 'rawvideo', o
    ]
    await runFfmpeg(args(out), { input: threeDFrames(scene, 48, 24, F, 6) })
    assert.equal((await stat(out)).size, 6 * W * H * 4)
    // Something was drawn over the blue background: the red quad inside the layer's box.
    const bytes = await readFile(out)
    let drawn = 0
    for (let i = 0; i < W * H * 4; i += 4) if (bytes[i] > 40) drawn++
    assert.ok(drawn > 0, 'the 3D layer changed some pixels')
    // Outside the layer's box (right half) the picture is untouched (still blue, within colour rounding).
    for (let x = 48; x < W; x++) assert.ok(bytes[(10 * W + x) * 4] < 10 && bytes[(10 * W + x) * 4 + 2] > 245)
    // A cancelled run rejects and leaves nothing else in the work folder.
    const ac = new AbortController()
    ac.abort()
    await assert.rejects(runFfmpeg(args(path.join(dir, 'out2.raw')), { signal: ac.signal, input: threeDFrames(scene, 48, 24, F, 6, ac.signal) }))
    assert.deepEqual((await readdir(dir)).filter((f) => f !== 'out.raw'), [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
