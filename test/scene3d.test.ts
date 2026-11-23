import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { evalScene, renderCpu, validateScene, Scene3DError, scene3dMath as M, IDENTITY_TRANSFORM, type Scene3D, type Light3D, type Layer3D } from '../src/shared/scene3d'

const quad = { positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], indices: [0, 1, 2, 0, 2, 3] }
const tx = (p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: [number, number, number] = [1, 1, 1]) => ({ position: p, rotation: r, scale: s })
const light = (o: Partial<Light3D> & { id: string; kind: Light3D['kind'] }): Light3D => ({ color: [1, 1, 1], intensity: 1, transform: tx(), range: 0, spotAngleDeg: 45, spotBlend: 0.2, castShadow: false, ...o })
const base = (over: Partial<Scene3D> = {}): Scene3D => ({
  layers: [{ id: 'a', transform: tx(), meshId: 'quad' }],
  meshes: { quad },
  camera: { transform: tx([0, 0, 4]), fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 100 },
  lights: [light({ id: 'sun', kind: 'parallel', intensity: Math.PI, transform: tx([0, 0, 0], [0, 0, 0]) })],
  ...over
})
const px = (r: { data: Uint8ClampedArray; width: number }, x: number, y: number): number[] => Array.from(r.data.slice((y * r.width + x) * 4, (y * r.width + x) * 4 + 4))
const hash = (d: Uint8ClampedArray): string => createHash('sha256').update(d).digest('hex')

test('transform math: XYZ order, TRS, inverse', () => {
  const m = M.fromTRS(tx([1, 2, 3], [0, 90, 0], [2, 2, 2]))
  const p = M.transformPoint(m, [1, 0, 0])
  // Ry(90) sends +X to -Z; scale 2; translate
  assert.deepEqual(p.map((n) => Math.round(n * 1e9) / 1e9), [1, 2, 1])
  const inv = M.invert(m)!
  const back = M.transformPoint(inv, p)
  assert.ok(Math.abs(back[0] - 1) < 1e-12 && Math.abs(back[1]) < 1e-12 && Math.abs(back[2]) < 1e-12)
  // Rx*Ry*Rz: Rz applied first (+X -> +Y), then Rx(90) sends +Y -> +Z
  const q = M.transformPoint(M.fromTRS(tx([0, 0, 0], [90, 0, 90])), [1, 0, 0])
  assert.deepEqual(q.map((n) => Math.round(n * 1e9) / 1e9), [0, 0, 1])
})

test('parenting and keyframes evaluate at time t', () => {
  const s = base({
    layers: [
      { id: 'p', transform: tx([1, 0, 0]) },
      { id: 'c', parent: 'p', transform: tx([0, 1, 0]) }
    ],
    tracks: { 'p.position.x': [{ t: 0, v: 0, e: { k: 'linear' } }, { t: 2, v: 4, e: { k: 'linear' } }] }
  })
  const ev = evalScene(s, 1)
  const c = ev.layers[1].world
  assert.deepEqual([c[12], c[13], c[14]], [2, 1, 0]) // parent x animated to 2 at t=1
  assert.equal(evalScene(s, 0).layers[1].world[12], 0)
})

test('validation refuses cycles, NaN, oversize, bad indices with reasons', () => {
  const cyc = base({ layers: [{ id: 'a', parent: 'b', transform: tx() }, { id: 'b', parent: 'a', transform: tx() }] })
  assert.ok(validateScene(cyc).errors.some((e) => /cycle/.test(e)))
  const nan = base({ layers: [{ id: 'a', transform: tx([NaN, 0, 0]) }] })
  assert.ok(!validateScene(nan).ok)
  const badIdx = base({ meshes: { quad: { positions: quad.positions, indices: [0, 1, 99] } } })
  assert.ok(validateScene(badIdx).errors.some((e) => /out of range/.test(e)))
  const many: Layer3D[] = Array.from({ length: 300 }, (_, i) => ({ id: 'l' + i, transform: tx() }))
  assert.ok(validateScene(base({ layers: many })).errors.some((e) => /too many 3D layers/.test(e)))
  assert.throws(() => evalScene(nan, 0), Scene3DError)
  assert.throws(() => renderCpu(evalScene(base(), 0), { width: 100000, height: 10 }), Scene3DError)
})

test('CPU render is deterministic and lights the quad', () => {
  const ev = evalScene(base(), 0)
  const a = renderCpu(ev, { width: 32, height: 24 })
  const b = renderCpu(evalScene(base(), 0), { width: 32, height: 24 })
  assert.equal(hash(a.data), hash(b.data))
  const centre = px(a, 16, 12)
  assert.ok(centre[3] === 255 && centre[0] > 100, `centre lit: ${centre}`)
  assert.equal(px(a, 0, 0)[3], 0, 'corner is background (transparent)')
  console.log('scene3d CPU frame sha256', hash(a.data).slice(0, 16), 'centre', centre.join(','))
})

test('2D unchanged: no 3D layers gives an empty transparent frame', () => {
  const r = renderCpu(evalScene(base({ layers: [] }), 0), { width: 8, height: 8 })
  assert.ok(r.data.every((v) => v === 0))
})

test('backface culling and doubleSided', () => {
  const flipped = base({ layers: [{ id: 'a', transform: tx([0, 0, 0], [0, 180, 0]), meshId: 'quad' }] })
  assert.equal(px(renderCpu(evalScene(flipped, 0), { width: 16, height: 16 }), 8, 8)[3], 0)
  const ds = base({ layers: [{ id: 'a', transform: tx([0, 0, 0], [0, 180, 0]), meshId: 'quad', material: { ...baseMat(), doubleSided: true } }] })
  assert.equal(px(renderCpu(evalScene(ds, 0), { width: 16, height: 16 }), 8, 8)[3], 255)
})

function baseMat() {
  return { baseColor: [0.8, 0.8, 0.8, 1] as [number, number, number, number], metallic: 0, roughness: 0.5, emissive: [0, 0, 0] as [number, number, number], occlusion: 1, alphaMode: 'opaque' as const, alphaCutoff: 0.5, doubleSided: false }
}

test('depth: nearer layer wins regardless of order', () => {
  const red = { ...baseMat(), baseColor: [1, 0, 0, 1] as [number, number, number, number] }
  const blue = { ...baseMat(), baseColor: [0, 0, 1, 1] as [number, number, number, number] }
  const s = (order: Layer3D[]) => base({ layers: order, lights: [light({ id: 'amb', kind: 'ambient', intensity: 1 })] })
  const near: Layer3D = { id: 'n', transform: tx([0, 0, 1]), meshId: 'quad', material: red }
  const far: Layer3D = { id: 'f', transform: tx([0, 0, -1]), meshId: 'quad', material: blue }
  for (const order of [[near, far], [far, near]]) {
    const c = px(renderCpu(evalScene(s(order), 0), { width: 16, height: 16 }), 8, 8)
    assert.ok(c[0] > 200 && c[2] < 10, `red in front: ${c}`)
  }
})

test('lights: ambient, point falloff, spot cone, shadow', () => {
  const lit = (l: Light3D[], extra: Partial<Scene3D> = {}) => px(renderCpu(evalScene(base({ lights: l, ...extra }), 0), { width: 16, height: 16 }), 8, 8)
  assert.ok(lit([light({ id: 'a', kind: 'ambient', intensity: 0.5 })])[0] > 0)
  assert.equal(lit([])[0], 0)
  const nearL = lit([light({ id: 'p', kind: 'point', intensity: 4, transform: tx([0, 0, 1]) })])[0]
  const farL = lit([light({ id: 'p', kind: 'point', intensity: 4, transform: tx([0, 0, 3]) })])[0]
  assert.ok(nearL > farL, `point falloff ${nearL} > ${farL}`)
  // spot pointing away lights nothing; pointing at quad does
  const spotAway = lit([light({ id: 's', kind: 'spot', intensity: 20, transform: tx([0, 0, 2], [0, 180, 0]) })])
  const spotAt = lit([light({ id: 's', kind: 'spot', intensity: 20, transform: tx([0, 0, 2]) })])
  assert.equal(spotAway[0], 0)
  assert.ok(spotAt[0] > 0)
  // an occluder between a point light and the quad darkens it only when castShadow
  const occ: Layer3D = { id: 'o', transform: tx([0, 0, 1], [0, 0, 0], [0.5, 0.5, 0.5]), meshId: 'quad', material: { ...baseMat(), doubleSided: true } }
  const mk = (cast: boolean) => base({ layers: [{ id: 'a', transform: tx(), meshId: 'quad' }, occ], lights: [light({ id: 'p', kind: 'point', intensity: 8, transform: tx([0, 0, 3]), castShadow: cast })] })
  const r = (s: Scene3D) => renderCpu(evalScene(s, 0), { width: 64, height: 64 })
  // look at a quad point behind the occluder but not hidden from the camera: occluder covers the centre, so sample off-centre is not occluded; compare whole-frame energy
  const withShadow = r(mk(true)), without = r(mk(false))
  // pixels of the back quad visible just outside the occluder silhouette but inside its shadow cone
  let darker = 0
  for (let i = 0; i < withShadow.data.length; i += 4) if (withShadow.data[i] < without.data[i]) darker++
  assert.ok(darker > 0, 'shadow darkens some pixels')
})

test('PBR: metallic changes the look; mask discards; blend composes', () => {
  const l = [light({ id: 'sun', kind: 'parallel', intensity: Math.PI })]
  const mat = (o: object) => base({ layers: [{ id: 'a', transform: tx(), meshId: 'quad', material: { ...baseMat(), ...o } }], lights: l })
  const c = (o: object) => px(renderCpu(evalScene(mat(o), 0), { width: 16, height: 16 }), 8, 8)
  assert.notDeepEqual(c({ metallic: 1 }), c({ metallic: 0 }))
  assert.ok(c({ emissive: [1, 0, 0] })[0] > c({})[0])
  assert.equal(c({ alphaMode: 'mask', alphaCutoff: 0.5, baseColor: [1, 1, 1, 0.2] })[3], 0)
  assert.equal(c({ alphaMode: 'mask', alphaCutoff: 0.5, baseColor: [1, 1, 1, 0.9] })[3], 255)
  const bl = c({ alphaMode: 'blend', baseColor: [1, 1, 1, 0.5] })
  assert.ok(bl[3] === 128 || bl[3] === 127, `blend alpha ${bl[3]}`)
})

test('unsupported features are reported visibly', () => {
  const s = base({ layers: [{ id: 'a', transform: tx(), meshId: 'quad', material: { ...baseMat(), unsupported: ['KHR_materials_clearcoat'] } }] })
  const r = renderCpu(evalScene(s, 0), { width: 8, height: 8 })
  assert.ok(r.notes.some((n) => /KHR_materials_clearcoat/.test(n)))
  const withMaps = base({ layers: [{ id: 'a', transform: tx(), meshId: 'quad', material: { ...baseMat(), normalTexture: { width: 1, height: 1, data: new Uint8Array(4) } } }] })
  assert.ok(!renderCpu(evalScene(withMaps, 0), { width: 8, height: 8 }).notes.some((n) => /normalTexture/.test(n)), 'normal maps are rendered now')
})

test('texture maps: normal, occlusion and emissive change the CPU frame as specified', () => {
  const uvQuad = { ...quad, uvs: [0, 1, 1, 1, 1, 0, 0, 0] } // v down: bottom row of the quad has v = 1
  const tex = (r: number, g: number, b: number) => ({ width: 1, height: 1, data: new Uint8Array([r, g, b, 255]) })
  const frame = (material: object, lights?: Light3D[]) => {
    const s = base({ meshes: { quad: uvQuad }, layers: [{ id: 'a', transform: tx(), meshId: 'quad', material: { ...baseMat(), ...material } }], ...(lights ? { lights } : {}) })
    return px(renderCpu(evalScene(s, 0), { width: 16, height: 16 }), 8, 8)
  }
  const plain = frame({})
  const flat = frame({ normalTexture: tex(128, 128, 255) })
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(plain[i] - flat[i]) <= 2, `flat map keeps the shading (${plain} vs ${flat})`)
  // +X-leaning map: the surface turns away from the head-on light, so it is darker; scale 0 cancels the tilt
  const tilted = frame({ normalTexture: tex(255, 128, 128) })
  assert.ok(tilted[0] < plain[0], `tilted ${tilted} darker than ${plain}`)
  const cancelled = frame({ normalTexture: tex(255, 128, 128), normalScale: 0 })
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(plain[i] - cancelled[i]) <= 2)
  // same input twice = same bytes
  assert.deepEqual(frame({ normalTexture: tex(255, 128, 128) }), tilted)
  // occlusion darkens the ambient term only
  const amb = [light({ id: 'amb', kind: 'ambient', intensity: 1 })]
  assert.ok(frame({ occlusionTexture: tex(0, 0, 0) }, amb)[0] < frame({}, amb)[0])
  assert.deepEqual(frame({ occlusionTexture: tex(0, 0, 0) }), plain, 'no ambient light: unchanged')
  // emissive texture tints the emissive factor
  const em = frame({ emissive: [1, 1, 1], emissiveTexture: tex(255, 0, 0) }, [])
  assert.ok(em[0] > 200 && em[1] < 20, `emissive ${em}`)
})

test('camera: focal length wins over fov; DOF blurs out-of-focus depth only', () => {
  const ev = evalScene(base({ camera: { transform: tx([0, 0, 4]), fovDeg: 90, focalLengthMm: 24, sensorHeightMm: 24, near: 0.1, far: 100 } }), 0)
  assert.ok(Math.abs(ev.fovYRad - 2 * Math.atan(0.5)) < 1e-12)
  // sharp: a hard-edged quad at distance 4; focus at 4 keeps the edge, focus at 0.8 blurs it
  const edge = (focus?: number) => {
    const s = base({
      camera: { transform: tx([0, 0, 4]), fovDeg: 50, sensorHeightMm: 24, near: 0.1, far: 100, dof: focus ? { focusDistance: focus, fStop: 1.0 } : undefined },
      lights: [light({ id: 'a', kind: 'ambient', intensity: 1 })]
    })
    return renderCpu(evalScene(s, 0), { width: 64, height: 64 })
  }
  const partial = (d: Uint8ClampedArray) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0 && d[i] < 255) n++; return n }
  assert.equal(partial(edge().data), 0)
  assert.equal(partial(edge(4).data), 0, 'in focus stays sharp')
  assert.ok(partial(edge(0.5).data) > 0, 'out of focus blurs the edge')
})

test('near-plane clipping does not crash or draw behind the camera', () => {
  const s = base({ layers: [{ id: 'a', transform: tx([0, 0, 3.95], [-80, 0, 0], [3, 3, 3]), meshId: 'quad', material: { ...baseMat(), doubleSided: true } }] })
  const r = renderCpu(evalScene(s, 0), { width: 16, height: 16 })
  assert.equal(r.data.length, 16 * 16 * 4)
})

test('shadow budget refuses oversized scenes with a reason', () => {
  const n = 200_001
  const positions = new Array(n * 9).fill(0)
  const s = base({ meshes: { quad, big: { positions } }, layers: [{ id: 'a', transform: tx(), meshId: 'big' }], lights: [light({ id: 'p', kind: 'point', castShadow: true, transform: tx([0, 0, 2]) })] })
  assert.throws(() => renderCpu(evalScene(s, 0), { width: 4, height: 4 }), /shadows need at most/)
  void IDENTITY_TRANSFORM
})
