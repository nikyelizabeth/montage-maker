import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import {
  HEIC_DECODER_INFO,
  heicDecoderInfo,
  heicPrefersOs,
  selectHeicDecoder
} from '../src/shared/stillGif'
import { setHeicOsDepsForTests, probeOsHeicAvailable, decodeHeicViaOs, resetHeicOsProbe } from '../src/main/heicOs'

describe('heicDecoder selection (COLOUR-HEIC)', () => {
  it('prefers OS only on win32', () => {
    assert.equal(heicPrefersOs('win32'), true)
    assert.equal(heicPrefersOs('darwin'), false)
    assert.equal(heicPrefersOs('linux'), false)
  })

  it('selects os when Windows and OS available (or not yet probed)', () => {
    assert.equal(selectHeicDecoder('win32', true), 'os')
    assert.equal(selectHeicDecoder('win32', null), 'os')
  })

  it('falls back to libheif when OS miss is mocked', () => {
    assert.equal(selectHeicDecoder('win32', false), 'libheif')
    assert.equal(heicDecoderInfo('win32', false).id, 'libheif')
    assert.match(heicDecoderInfo('win32', false).badge, /libheif/i)
  })

  it('keeps libheif on macOS/Linux with honest label', () => {
    assert.equal(selectHeicDecoder('darwin', true), 'libheif')
    assert.equal(selectHeicDecoder('linux', null), 'libheif')
    assert.match(HEIC_DECODER_INFO.libheif.detail, /libheif/i)
    assert.match(HEIC_DECODER_INFO.os.detail, /Windows HEIF|WIC/i)
  })
})

describe('heicOs probe/decode deps (mock branches)', () => {
  it('probe reports false when forced off / non-Windows', async () => {
    setHeicOsDepsForTests({ platform: 'linux' })
    assert.equal(await probeOsHeicAvailable(), false)
    setHeicOsDepsForTests({ platform: 'win32', env: { MM_HEIC_OS: '0' } })
    resetHeicOsProbe()
    assert.equal(await probeOsHeicAvailable(), false)
    setHeicOsDepsForTests(null)
  })

  it('decode returns null on OS miss and uses inject for OS hit', async () => {
    setHeicOsDepsForTests({
      platform: 'win32',
      probe: async () => false
    })
    assert.equal(await decodeHeicViaOs('C:\\x.heic'), null)

    const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])
    setHeicOsDepsForTests({
      platform: 'win32',
      probe: async () => true,
      decode: async () => ({ width: 2, height: 2, png })
    })
    const hit = await decodeHeicViaOs('C:\\x.heic')
    assert.equal(hit?.width, 2)
    assert.equal(hit?.png, png)
    setHeicOsDepsForTests(null)
  })
})

describe('REVIEW-1.6.19: protected HEIC never takes the OS decode path', () => {
  it('openImage guards the OS decoder with isProtectedPath', () => {
    const src = readFileSync(new URL('../src/main/images.ts', import.meta.url), 'utf8')
    assert.match(src, /!isProtectedPath\(file\)\s*&&\s*\(await resolveOsHeic\(\)\)/)
  })
})
