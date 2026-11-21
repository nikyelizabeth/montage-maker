import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PSEUDO_LOCALE, translate } from '../src/shared/i18n'
import { EN_CATALOGUE } from '../src/shared/i18nCatalogue'

// 1.6.19 colour Inspector chrome (Colour / LUT / Lens / HEIC decoder label) moved into the catalogue.
const COLOUR_KEYS = Object.keys(EN_CATALOGUE).filter((k) => k.startsWith('colour.'))

test('every 1.6.19 colour key is in the English catalogue', () => {
  assert.ok(COLOUR_KEYS.length >= 50, `expected the colour.* keys, got ${COLOUR_KEYS.length}`)
  for (const k of COLOUR_KEYS) assert.equal(typeof EN_CATALOGUE[k], 'string', k)
})

test('English output of the moved colour labels equals the old hard-coded strings', () => {
  assert.equal(translate('colour.group.title'), 'Colour')
  assert.equal(translate('colour.resetAll'), 'Reset all')
  assert.equal(translate('colour.compare.graded'), 'Graded')
  assert.equal(translate('colour.compare.split'), 'Split')
  assert.equal(translate('colour.compare.before'), 'Before')
  assert.equal(translate('colour.adj.exposure'), 'Exposure')
  assert.equal(translate('colour.adj.vibrance'), 'Vibrance')
  assert.equal(translate('colour.exportLut.title'), 'Export grade as LUT')
  assert.equal(translate('colour.exportLut.export'), 'Export .cube…')
  assert.equal(translate('colour.exportLut.saved', { name: 'grade.cube' }), 'Saved grade.cube')
  assert.equal(translate('colour.lut.title'), 'User LUT')
  assert.equal(translate('colour.lut.orderGradeThen'), 'Colour then LUT')
  assert.equal(translate('colour.lut.clear'), 'Clear LUT')
  assert.equal(translate('colour.lens.group.title'), 'Lens')
  assert.equal(translate('colour.lens.manual'), 'Manual / none')
  assert.equal(translate('colour.lens.k1'), 'Distortion k1')
  assert.equal(translate('colour.lens.applied', { label: 'Phone wide' }), 'Applied “Phone wide”')
  assert.equal(translate('colour.heic.decoder'), 'Decoder')
})

test('the pseudo-locale brackets every 1.6.19 colour key and differs from English', () => {
  for (const k of COLOUR_KEYS) {
    const en = translate(k, { name: 'X', label: 'X' }, 'en')
    const ps = translate(k, { name: 'X', label: 'X' }, PSEUDO_LOCALE)
    assert.ok(ps.startsWith('[') && ps.endsWith(']'), `${k}: ${ps}`)
    assert.notEqual(ps, en, k)
  }
})
