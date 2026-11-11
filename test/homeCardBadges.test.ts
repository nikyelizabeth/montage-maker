/**
 * FIX-home-card-badges-overlap-and-blank-preview: badge packing + card markup contracts.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { test } from 'node:test'
import { packHomeCardBadges, type HomeCardBadge } from '../src/renderer/src/components/homeCardBadges'
import { RecentThumb } from '../src/renderer/src/components/HubRecentCard'

const four: HomeCardBadge[] = [
  { id: 'a', label: 'Video', tone: 'kind' },
  { id: 'b', label: '⚠ 1 gap in coverage', title: '1 gap in coverage', tone: 'warn' },
  { id: 'c', label: 'Protected', title: 'Password protected', tone: 'lock' },
  { id: 'd', label: 'Export ready', tone: 'info' }
]

test('packHomeCardBadges: 1 and 2 stay fully visible; 4 becomes 2 + "+2"', () => {
  const one = packHomeCardBadges(four.slice(0, 1))
  assert.equal(one.visible.length, 1)
  assert.equal(one.moreLabel, null)

  const two = packHomeCardBadges(four.slice(0, 2))
  assert.equal(two.visible.length, 2)
  assert.equal(two.overflow.length, 0)
  assert.equal(two.moreLabel, null)

  const packed = packHomeCardBadges(four, 2)
  assert.deepEqual(
    packed.visible.map((b) => b.id),
    ['a', 'b']
  )
  assert.equal(packed.moreLabel, '+2')
  assert.match(packed.moreTitle ?? '', /Password protected/)
  assert.match(packed.moreTitle ?? '', /Export ready/)
})

test('HubRecentCard uses a wrapping badge row and packs overflow with +N', () => {
  const card = readFileSync('src/renderer/src/components/HubRecentCard.tsx', 'utf8')
  assert.match(card, /hub-recent-badges/)
  assert.match(card, /packHomeCardBadges\(badges,\s*2\)/)
  assert.match(card, /data-hub="badge-more"/)
  assert.match(card, /hub-recent-placeholder/)
  const css = readFileSync('src/renderer/src/styles.css', 'utf8')
  assert.match(css, /\.hub-recent-badges\s*\{[^}]*display:\s*flex/s)
  assert.match(css, /\.hub-recent-badges\s*\{[^}]*flex-wrap:\s*wrap/s)
  assert.match(css, /\.hub-recent-badges\s*\{[^}]*gap:\s*4px/s)
  // Individual kind/health/lock chips on the card must not be absolutely stacked on the same corner.
  assert.doesNotMatch(css, /\.hub-kind-badge\s*\{[^}]*position:\s*absolute/s)
  assert.doesNotMatch(css, /\.hub-health-badge\s*\{[^}]*position:\s*absolute/s)
  assert.doesNotMatch(css, /\.hub-lock-badge\s*\{[^}]*position:\s*absolute/s)
})

test('RecentThumb: locked black; unlocked without cover shows kind icon placeholder (not black)', () => {
  const locked = html(h(RecentThumb, { loading: false, locked: true, kind: 'video' }))
  assert.match(locked, /hub-recent-blank/)
  assert.doesNotMatch(locked, /hub-recent-placeholder/)
  assert.doesNotMatch(locked, /data-hub="preview-placeholder"/)

  const placeholder = html(h(RecentThumb, { loading: false, locked: false, kind: 'music' }))
  assert.match(placeholder, /hub-recent-placeholder/)
  assert.match(placeholder, /data-hub="preview-placeholder"/)
  assert.match(placeholder, /<svg/)

  const loading = html(h(RecentThumb, { loading: true, locked: false, kind: 'video' }))
  assert.match(loading, /hub-recent-loading/)
  assert.doesNotMatch(loading, /hub-recent-placeholder/)

  const cover = html(h(RecentThumb, { loading: false, locked: false, kind: 'video', cover: 'data:image/png;base64,AA' }))
  assert.match(cover, /<img class="hub-recent-thumb"/)
  assert.doesNotMatch(cover, /hub-recent-placeholder/)
})
