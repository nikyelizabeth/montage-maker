/**
 * COLOUR-lens / SF-11: profile schema, CPU warp, ffLens parity hook.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { builtinLensProfile, listBuiltinLensProfiles } from '../src/shared/colour/builtinLensProfiles'
import {
  cleanLensSpec,
  effectiveLensCoeffs,
  identityLens,
  isIdentityLens,
  lensCacheKey,
  lensSpecForSave,
  lensSpecFromProfile,
  parseUserLensProfile,
  type LensCoeffs
} from '../src/shared/colour/lensProfile'
import { applyLensRgba8, caPixelShift, mapPixel, vignetteGain } from '../src/shared/colour/lensWarp'
import { hasLens, lensOf, setClipLens } from '../src/shared/colour/clipLens'
import { ffLens } from '../src/shared/montage/filters'

describe('colourLens profile schema', () => {
  it('identity cleans and omits on save', () => {
    assert.equal(isIdentityLens(identityLens()), true)
    assert.equal(lensSpecForSave(identityLens()), undefined)
    assert.equal(lensCacheKey(null), '')
    const hostile = cleanLensSpec({ version: 99, strength: 'nope', coeffs: { k1: 99 } })
    assert.equal(hostile.version, 1)
    assert.ok(hostile.coeffs.k1 <= 2)
  })

  it('ships owned synthetic phone + action-cam profiles', () => {
    const list = listBuiltinLensProfiles()
    assert.ok(list.length >= 3)
    const phone = builtinLensProfile('mm.phone-wide-mild')
    assert.ok(phone)
    assert.equal(phone.kind, 'phone')
    assert.match(phone.licence, /First-party|Mirage/i)
    assert.ok(!isIdentityLens(lensSpecFromProfile(phone)))
    const action = builtinLensProfile('mm.action-cam-fisheye')
    assert.ok(action)
    assert.equal(action.kind, 'action-cam')
  })

  it('parses user-made JSON profiles and rejects identity', () => {
    const p = parseUserLensProfile({
      id: 'mine',
      label: 'My GoPro-ish',
      coeffs: { k1: -0.2, k2: 0.05, caRed: -0.01, caBlue: 0.01, vignette: 0.2 },
      licence: 'User-authored',
      provenance: 'desk calibration'
    })
    assert.ok(p)
    assert.equal(p.id, 'mine')
    assert.equal(p.kind, 'user')
    assert.equal(parseUserLensProfile({ coeffs: { k1: 0 } }), null)
    assert.equal(parseUserLensProfile(null), null)
  })

  it('clip lens attachment clears identity', () => {
    const c: { lens?: ReturnType<typeof identityLens> } = {}
    setClipLens(c, lensSpecFromProfile(builtinLensProfile('mm.phone-wide-mild')!))
    assert.equal(hasLens(c), true)
    assert.ok(lensOf(c).coeffs.k1 !== 0)
    setClipLens(c, null)
    assert.equal(hasLens(c), false)
    assert.equal(c.lens, undefined)
  })
})

describe('colourLens warp math', () => {
  it('identity warp leaves pixels unchanged', () => {
    const w = 8
    const h = 8
    const rgba = new Uint8ClampedArray(w * h * 4)
    for (let i = 0; i < rgba.length; i++) rgba[i] = i % 256
    const before = rgba.slice()
    applyLensRgba8(rgba, w, h, identityLens())
    assert.deepEqual([...rgba], [...before])
  })

  it('manual barrel k1 remaps a corner; centre stays fixed', () => {
    const coeffs: LensCoeffs = {
      cx: 0.5,
      cy: 0.5,
      k1: -0.3,
      k2: 0,
      caRed: 0,
      caBlue: 0,
      vignette: 0
    }
    const w = 100
    const h = 100
    // Negative k1 → scale < 1 at edges → sample closer to centre (FFmpeg lenscorrection).
    const { sx, sy } = mapPixel(99, 99, w, h, coeffs)
    assert.ok(sx < 99 && sy < 99, `expected inward remap, got ${sx},${sy}`)
    const mid = mapPixel(49.5, 49.5, w, h, coeffs)
    assert.ok(Math.abs(mid.sx - 49.5) < 0.01 && Math.abs(mid.sy - 49.5) < 0.01)
  })

  it('phone-like profile fixture remaps and scales with strength', () => {
    const phone = builtinLensProfile('mm.phone-wide-mild')!
    const full = effectiveLensCoeffs(lensSpecFromProfile(phone, 1))
    const half = effectiveLensCoeffs(lensSpecFromProfile(phone, 0.5))
    assert.ok(Math.abs(half.k1 - full.k1 * 0.5) < 1e-9)
    assert.ok(vignetteGain(0, 0.3) === 1)
    assert.ok(vignetteGain(1, 0.3) > 1)
  })

  it('caPixelShift matches artistic chromatic scale', () => {
    assert.equal(Math.round(caPixelShift(1, 1920)), Math.round(0.004 * 1920))
    assert.equal(caPixelShift(0, 1920), 0)
  })
})

describe('colourLens ffLens parity hook', () => {
  it('identity emits empty; manual emits lenscorrection with same k1', () => {
    assert.equal(ffLens(identityLens(), 1280), '')
    const spec = cleanLensSpec({
      coeffs: { k1: -0.12, k2: 0.02, cx: 0.5, cy: 0.5, caRed: -0.35, caBlue: 0.4, vignette: 0.25 },
      strength: 1
    })
    const s = ffLens(spec, 1280)
    assert.match(s, /lenscorrection=/)
    assert.match(s, /k1=-0\.12/)
    assert.match(s, /k2=0\.02/)
    assert.match(s, /rgbashift=/)
    assert.match(s, /vignette=.*mode=backward/)
    const c = effectiveLensCoeffs(spec)
    const rh = Math.round(c.caRed * 0.004 * 1280)
    const bh = Math.round(c.caBlue * 0.004 * 1280)
    assert.match(s, new RegExp(`rh=${rh}`))
    assert.match(s, new RegExp(`bh=${bh}`))
  })

  it('builtin phone profile produces a non-empty export filter', () => {
    const spec = lensSpecFromProfile(builtinLensProfile('mm.phone-wide-mild')!)
    const s = ffLens(spec, 1920)
    assert.ok(s.startsWith(','))
    assert.match(s, /lenscorrection/)
  })
})
