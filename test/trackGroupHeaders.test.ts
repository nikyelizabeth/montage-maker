/**
 * FIX-track-group-headers-music-same-as-video: Music / Music Video group headers
 * match Video canvas GROUP_HEADER_H (14px, 11px / 600), never tall prefs/panel bars.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

const headerTsx = readFileSync('src/renderer/src/components/TrackGroupHeader.tsx', 'utf8')
const arrangementTsx = readFileSync('src/renderer/src/components/music/Arrangement.tsx', 'utf8')
const css = readFileSync('src/renderer/src/styles.css', 'utf8')
const layout = readFileSync('src/shared/timelineLayout.ts', 'utf8')

describe('track group headers match Video canvas size', () => {
  it('TrackGroupHeader is a compact chevron + title toggle (no prefs / section-toggle bar)', () => {
    assert.match(headerTsx, /track-group-toggle/)
    assert.match(headerTsx, /track-group-title/)
    assert.match(headerTsx, /track-group-chevron/)
    assert.match(headerTsx, /from '\.\.\/ui\/Button'/)
    assert.doesNotMatch(headerTsx, /prefs-group-toggle/)
    assert.doesNotMatch(headerTsx, /prefs-group-title/)
    assert.doesNotMatch(headerTsx, /section-toggle/)
    assert.doesNotMatch(headerTsx, /section-head/)
  })

  it('CSS pins Music headers to GROUP_HEADER_H (14px) / font-xs like Video canvas', () => {
    assert.match(layout, /GROUP_HEADER_H\s*=\s*14/)
    const blockStart = css.indexOf('FIX-track-group-headers-music-same-as-video')
    assert.ok(blockStart >= 0, 'expected music-same-as-video CSS comment')
    const block = css.slice(blockStart, blockStart + 3200)
    assert.match(block, /height:\s*14px/)
    assert.match(block, /font-size:\s*var\(--font-xs\)/)
    assert.match(block, /font-weight:\s*600/)
    assert.doesNotMatch(block, /min-height:\s*var\(--hit-target-min\)/)
    assert.doesNotMatch(block, /padding:\s*6px/)
  })

  it('collapsed group/section is one row (no second summary label line)', () => {
    assert.match(arrangementTsx, /is-collapsed/)
    assert.match(arrangementTsx, /data-collapsed/)
    assert.doesNotMatch(arrangementTsx, /track-group-summary-label/)
    assert.doesNotMatch(arrangementTsx, /className="arr-row music-lane track-group-summary"/)
    assert.match(arrangementTsx, /data-testid=\{groupOpen \? undefined : 'music-group-summary'\}/)
    assert.match(arrangementTsx, /data-testid=\{musicSectionOpen \? undefined : 'music-section-summary'\}/)
  })
})
