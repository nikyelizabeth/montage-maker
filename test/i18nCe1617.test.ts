import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PSEUDO_LOCALE, translate } from '../src/shared/i18n'
import { EN_CATALOGUE } from '../src/shared/i18nCatalogue'

// 1.6.17 core-editing strings (source monitor, three/four-point edits, trim mode, J/L cut) moved into the catalogue.
const CE_KEYS = Object.keys(EN_CATALOGUE).filter((k) => k.startsWith('ce.'))

test('every 1.6.17 core-editing key is in the English catalogue', () => {
  assert.ok(CE_KEYS.length >= 30, `expected the ce.* keys, got ${CE_KEYS.length}`)
  for (const k of CE_KEYS) assert.equal(typeof EN_CATALOGUE[k], 'string', k)
})

test('English output of the moved labels equals the old hard-coded strings', () => {
  assert.equal(translate('ce.monitor.title', { name: 'Clip.mp4' }), 'Source · Clip.mp4')
  assert.equal(translate('ce.monitor.keysHere'), 'Keys control the source')
  assert.equal(translate('ce.monitor.clickForKeys'), 'Click here for source keys')
  assert.equal(translate('ce.monitor.closeTip'), 'Close the source monitor (single-monitor layout)')
  assert.equal(
    translate('ce.monitor.label', { name: 'Clip.mp4' }),
    'Source monitor: Clip.mp4. Keys: Space or K play, L faster, J back, Left and Right step a frame, I In, O Out, X clear marks, comma insert, full stop overwrite, F11 replace, Shift+F11 fit to fill.',
  )
  assert.equal(translate('ce.edit.tipWithHint', { label: 'Insert', hint: 'Or drag this button onto a timeline lane' }), 'Insert: Or drag this button onto a timeline lane')
  assert.equal(translate('ce.edit.fromSource', { label: 'Fit to fill' }), 'Fit to fill from source')
  assert.equal(translate('ce.trim.title', { tool: 'Ripple trim' }), 'Trim · Ripple trim')
  assert.equal(translate('ce.trim.edgeOutgoing'), ' (outgoing edge)')
  assert.equal(translate('ce.trim.leaveTip', { shortcut: 'Shift+T' }), 'Leave trim mode (Shift+T or Esc)')
  assert.equal(translate('ce.trim.tool.ripple'), 'Ripple trim')
  assert.equal(translate('ce.trim.tool.slide'), 'Slide')
  assert.equal(translate('ce.jl.title'), 'Sound offset (J/L cut)')
  assert.equal(translate('ce.jl.hint'), "Let a clip's sound start before its picture (J) or play on after it (L); Shift+J / Shift+L")
})

test('the pseudo-locale brackets every 1.6.17 key and differs from English', () => {
  for (const k of CE_KEYS) {
    const en = translate(k, { name: 'X', label: 'X', hint: 'X', tool: 'X', shortcut: 'X' }, 'en')
    const ps = translate(k, { name: 'X', label: 'X', hint: 'X', tool: 'X', shortcut: 'X' }, PSEUDO_LOCALE)
    assert.ok(ps.startsWith('[') && ps.endsWith(']'), `${k}: ${ps}`)
    assert.notEqual(ps, en, k)
  }
})
