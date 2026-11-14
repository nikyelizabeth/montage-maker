import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GIF_NOT_IN_BUILD as MAIN_GIF_NOT_IN_BUILD } from '../src/main/encoderArgs'
import { convertOpUnavailable, convertSettingsForBuild, DEFAULT_CONVERT, GIF_NOT_IN_BUILD, gifConvertAvailable } from '../src/shared/convert'
import { formatsFor, opFor } from '../src/shared/extract'
import { alsoMakeCatalog, applyRecipeConvert, emptyMediaToolsRecipe } from '../src/shared/mediaTools'

test('the UI reason is the same text as the run-time refusal', () => {
  assert.equal(GIF_NOT_IN_BUILD, MAIN_GIF_NOT_IN_BUILD)
})

test('private offers GIF; public-safe does not', () => {
  assert.equal(gifConvertAvailable('private'), true)
  assert.equal(gifConvertAvailable('public-safe'), false)
  assert.equal(convertOpUnavailable('videoToGif', 'private'), null)
  assert.equal(convertOpUnavailable('videoToGif', 'public-safe'), GIF_NOT_IN_BUILD)
  // GIF → MP4 reads GIFs (decoder), so it stays available.
  assert.equal(convertOpUnavailable('gifToMp4', 'public-safe'), null)
})

test('Extract & Convert: no GIF format in public-safe, and a GIF target keeps the download', () => {
  assert.ok(formatsFor(['video'], 'private').some((f) => f.target === 'gif'))
  assert.ok(!formatsFor(['video'], 'public-safe').some((f) => f.target === 'gif'))
  assert.deepEqual(opFor('video', 'a.mp4', 'gif', false, 'private'), { op: 'videoToGif' })
  assert.deepEqual(opFor('video', 'a.mp4', 'gif', false, 'public-safe'), { keep: GIF_NOT_IN_BUILD })
  assert.deepEqual(opFor('video', 'a.mp4', 'webm', false, 'public-safe'), { op: 'videoToWebm' })
})

test('Media tools: the GIF chip is honest-disabled in public-safe', () => {
  const priv = alsoMakeCatalog(DEFAULT_CONVERT, 'private').find((c) => c.id === 'gif')!
  const pub = alsoMakeCatalog(DEFAULT_CONVERT, 'public-safe').find((c) => c.id === 'gif')!
  assert.equal(priv.settings?.op, 'videoToGif')
  assert.equal(pub.settings, null)
  assert.equal(pub.reason, GIF_NOT_IN_BUILD)
})

test('saved settings, presets and recipes naming GIF fall back with a notice in public-safe', () => {
  const gif = { ...DEFAULT_CONVERT, op: 'videoToGif' as const, gifWidth: 320 }
  assert.deepEqual(convertSettingsForBuild(gif, 'private'), { settings: gif, notice: null })
  const pub = convertSettingsForBuild(gif, 'public-safe')
  assert.equal(pub.settings.op, 'videoToWebm')
  assert.equal(pub.settings.gifWidth, 320)
  assert.ok(pub.notice?.startsWith(GIF_NOT_IN_BUILD))
  const mp4 = { ...DEFAULT_CONVERT, op: 'videoToMp4' as const }
  assert.equal(convertSettingsForBuild(mp4, 'public-safe').settings, mp4)

  const recipe = emptyMediaToolsRecipe('r')
  recipe.output = { ...recipe.output, mode: 'convert', convertOp: 'videoToGif' }
  assert.equal(applyRecipeConvert(DEFAULT_CONVERT, recipe, 'private').op, 'videoToGif')
  assert.equal(applyRecipeConvert(DEFAULT_CONVERT, recipe, 'public-safe').op, 'videoToWebm')
})
