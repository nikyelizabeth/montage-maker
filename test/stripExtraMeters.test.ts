import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  deepestGrDb, formatGr, formatSignedUnit, grFill, stripExtraLabels, widthFill
} from '../src/shared/music/stripExtraMeters'

describe('stripExtraMeters', () => {
  it('deepestGrDb is null when absent or empty, else the most negative', () => {
    assert.equal(deepestGrDb(undefined), null)
    assert.equal(deepestGrDb(null), null)
    assert.equal(deepestGrDb([]), null)
    assert.equal(deepestGrDb([0, 0]), 0)
    assert.equal(deepestGrDb([0, -3.2, -1]), -3.2)
  })

  it('formatters never invent a number', () => {
    assert.equal(formatGr(null), '—')
    assert.equal(formatGr(-3.26), '-3.3')
    assert.equal(formatSignedUnit(null), '—')
    assert.equal(formatSignedUnit(0.921), '+0.92')
    assert.equal(formatSignedUnit(-0.4), '-0.40')
    assert.equal(grFill(null), null)
    assert.equal(grFill(-12), 0.5)
    assert.equal(widthFill(null), null)
    assert.equal(widthFill(1), 1)
    assert.equal(widthFill(-1), 0)
  })

  it('stripExtraLabels keeps dashes when dark', () => {
    assert.deepEqual(stripExtraLabels({ grDb: null, width: null, phase: null }), { gr: '—', width: '—', phase: '—' })
    assert.deepEqual(stripExtraLabels({ grDb: -6, width: null, phase: 0.92 }), { gr: '-6.0', width: '—', phase: '+0.92' })
  })
})
