import { test } from 'node:test'
import assert from 'node:assert/strict'
import { browserHostTitle, NEUTRAL_BROWSER_TITLE } from '../src/shared/browserTitle'

test('page title shows only when nothing is concealed and privacy is off', () => {
  assert.equal(browserHostTitle({ pageTitle: 'News', concealed: false, neutral: false }), 'News · Montage Mirage')
})

test('locked, decoy or privacy-on windows use the neutral title', () => {
  assert.equal(browserHostTitle({ pageTitle: 'News', concealed: true, neutral: false }), NEUTRAL_BROWSER_TITLE)
  assert.equal(browserHostTitle({ pageTitle: 'News', concealed: false, neutral: true }), NEUTRAL_BROWSER_TITLE)
  assert.equal(browserHostTitle({ pageTitle: '  ', concealed: false, neutral: false }), NEUTRAL_BROWSER_TITLE)
})

test('long titles are cut', () => {
  assert.ok(browserHostTitle({ pageTitle: 'x'.repeat(500), concealed: false, neutral: false }).length <= 120)
})
