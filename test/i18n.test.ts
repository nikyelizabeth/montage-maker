import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PSEUDO_LOCALE,
  formatDate,
  formatDuration,
  formatFileSize,
  formatNumber,
  pseudoLocalise,
  translate,
} from '../src/shared/i18n'
import { EN_CATALOGUE } from '../src/shared/i18nCatalogue'

const FILES = '{count, plural, =0 {No files} one {# file, {name}} other {# files, {name}}}'

test('plural selectors: exact, one, other, with # formatted in the locale', () => {
  assert.equal(translate('common.itemCount', { count: 0 }), 'No items')
  assert.equal(translate('common.itemCount', { count: 1 }), '1 item')
  assert.equal(translate('common.itemCount', { count: 2 }), '2 items')
  assert.equal(translate('common.itemCount', { count: 1000 }), '1,000 items')
  assert.equal(translate('common.itemCount', { count: 1.5 }), '1.5 items')
  assert.equal(translate('common.itemCount', { count: 1000 }, 'de'), '1.000 items')
})

test('nested placeholders inside plural cases and a missing value stays visible', () => {
  const catalogue = { files: FILES }
  assert.equal(translate('files', { count: 1, name: 'a.mp4' }, 'en', catalogue), '1 file, a.mp4')
  assert.equal(translate('files', { count: 3, name: 'b' }, 'en', catalogue), '3 files, b')
  assert.equal(translate('files', { count: 0, name: 'x' }, 'en', catalogue), 'No files')
  assert.equal(translate('files', { count: 2 }, 'en', catalogue), '2 files, {name}')
})

test('simple placeholders, numbers in placeholders, unknown keys and prototype keys', () => {
  const catalogue = { hi: 'Hello {name}, you have {n} credits' }
  assert.equal(translate('hi', { name: 'Ada', n: 1200 }, 'en', catalogue), 'Hello Ada, you have 1,200 credits')
  assert.equal(translate('missing.key'), 'missing.key')
  assert.equal(translate('constructor'), 'constructor')
  assert.equal(translate('toString', {}, 'en', {}), 'toString')
})

test('catalogue keys in EN_CATALOGUE are plain messages with valid plural syntax', () => {
  for (const [key, message] of Object.entries(EN_CATALOGUE)) {
    assert.ok(message.length > 0, `${key} is empty`)
    assert.equal(message.split('{').length, message.split('}').length, `${key} has unbalanced braces`)
  }
})

test('number, file size, duration and date formatting', () => {
  assert.equal(formatNumber(1234.5), '1,234.5')
  assert.equal(formatNumber(Number.NaN), '')
  assert.equal(formatFileSize(512), '512 B')
  assert.equal(formatFileSize(1536), '1.5 KB')
  assert.equal(formatFileSize(5 * 1024 * 1024), '5 MB')
  assert.equal(formatFileSize(-1), '')
  assert.equal(formatDuration(65), '1:05')
  assert.equal(formatDuration(3725), '1:02:05')
  assert.equal(formatDuration(-4), '0:00')
  assert.equal(formatDuration(Number.NaN), '0:00')
  assert.equal(
    formatDate(Date.UTC(2026, 2, 5), 'en', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }),
    'March 5, 2026',
  )
  assert.equal(formatDate(Number.NaN), '')
})

test('pseudo-locale accents letters, keeps digits, pads and brackets', () => {
  assert.equal(pseudoLocalise('Ab'), '[Åb~]')
  assert.equal(pseudoLocalise('12'), '[12~]')
  const longer = pseudoLocalise('Export the montage now')
  assert.ok(longer.startsWith('[') && longer.endsWith(']'))
  assert.ok(longer.length > 'Export the montage now'.length + 2)
  assert.equal(translate('common.itemCount', { count: 2 }, PSEUDO_LOCALE), pseudoLocalise('2 items'))
})
