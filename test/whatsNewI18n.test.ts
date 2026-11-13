import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EN_CATALOGUE } from '../src/shared/i18nCatalogue'
import { PSEUDO_LOCALE, translate } from '../src/shared/i18n'
import {
  WHATS_NEW_ITEMS,
  WHATS_NEW_RELEASE,
  whatsNewChrome,
  whatsNewItems,
} from '../src/shared/whatsNew'

test('Whats new item and chrome strings come from the i18n catalogue (R14 / PQ-3)', () => {
  assert.equal(WHATS_NEW_ITEMS.length, 4)
  for (const item of WHATS_NEW_ITEMS) {
    assert.ok(Object.hasOwn(EN_CATALOGUE, item.titleKey), `${item.titleKey} in catalogue`)
    assert.ok(Object.hasOwn(EN_CATALOGUE, item.detailKey), `${item.detailKey} in catalogue`)
    assert.equal(item.title, EN_CATALOGUE[item.titleKey])
    assert.equal(item.detail, EN_CATALOGUE[item.detailKey])
  }
  const chromeKeys = ['whatsNew.title', 'whatsNew.close', 'whatsNew.openDemo', 'whatsNew.demoNote'] as const
  for (const key of chromeKeys) {
    assert.ok(Object.hasOwn(EN_CATALOGUE, key), `${key} in catalogue`)
  }
  const en = whatsNewChrome()
  assert.equal(en.title, `What's new in ${WHATS_NEW_RELEASE}`)
  assert.equal(en.close, 'Close')
  assert.equal(en.openDemo, 'Open demo project')
  assert.match(en.demoNote, /unsaved copy/)
})

test('pseudo-locale changes Whats new item titles and chrome (extract proof)', () => {
  const en = whatsNewItems()
  const pseudo = whatsNewItems(PSEUDO_LOCALE)
  assert.equal(pseudo.length, en.length)
  for (let i = 0; i < en.length; i++) {
    assert.equal(pseudo[i]!.title, translate(en[i]!.titleKey, {}, PSEUDO_LOCALE))
    assert.notEqual(pseudo[i]!.title, en[i]!.title)
    assert.notEqual(pseudo[i]!.detail, en[i]!.detail)
  }
  const enChrome = whatsNewChrome()
  const xa = whatsNewChrome(PSEUDO_LOCALE)
  assert.equal(xa.title, translate('whatsNew.title', { version: WHATS_NEW_RELEASE }, PSEUDO_LOCALE))
  assert.notEqual(xa.close, enChrome.close)
  assert.notEqual(xa.openDemo, enChrome.openDemo)
  // shared module holds no hard-coded English feature titles any more
  const src = readFileSync('src/shared/whatsNew.ts', 'utf8')
  assert.doesNotMatch(src, /Instrument tracks|MIDI clips|Pop-out windows for Music Studio/)
})
