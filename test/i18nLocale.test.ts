import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PSEUDO_LOCALE, SOURCE_LOCALE, resolveLocale, sanitizeLocale, translate } from '../src/shared/i18n'
import { EN_CATALOGUE } from '../src/shared/i18nCatalogue'

test('MM_LOCALE=en-XA counts only in an isolated, unpackaged run', () => {
  assert.equal(resolveLocale({ MM_LOCALE: 'en-XA', MONTAGE_USER_DATA: 'C:/tmp/x' }), PSEUDO_LOCALE)
  assert.equal(resolveLocale({ MM_LOCALE: 'en-XA', MM_DATA: 'C:/tmp/x' }), PSEUDO_LOCALE)
  assert.equal(resolveLocale({ MM_LOCALE: 'en-XA' }), SOURCE_LOCALE)
  assert.equal(resolveLocale({ MM_LOCALE: 'en-XA', MONTAGE_USER_DATA: 'C:/tmp/x' }, true), SOURCE_LOCALE)
  assert.equal(resolveLocale({ MM_LOCALE: 'de', MONTAGE_USER_DATA: 'C:/tmp/x' }), SOURCE_LOCALE)
  assert.equal(resolveLocale({ MONTAGE_USER_DATA: 'C:/tmp/x' }), SOURCE_LOCALE)
})

test('the renderer accepts only known locales from the URL', () => {
  assert.equal(sanitizeLocale('en-XA'), PSEUDO_LOCALE)
  assert.equal(sanitizeLocale('fr'), SOURCE_LOCALE)
  assert.equal(sanitizeLocale(null), SOURCE_LOCALE)
})

test('New Music Project strings: English unchanged, pseudo text brackets every string', () => {
  assert.equal(translate('newMusic.title'), 'New Music Project')
  assert.equal(translate('newMusic.rateKhz', { khz: 44.1 }), '44.1 kHz')
  assert.equal(translate('newMusic.rateKhz', { khz: 48 }), '48 kHz')
  for (const key of Object.keys(EN_CATALOGUE).filter((k) => k.startsWith('newMusic.'))) {
    const pseudo = translate(key, { khz: 48 }, PSEUDO_LOCALE)
    assert.ok(pseudo.startsWith('[') && pseudo.endsWith(']'), key)
  }
})
