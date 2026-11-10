import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement as h } from 'react'
import { renderToStaticMarkup as html } from 'react-dom/server'
import { RecentThumb } from '../src/renderer/src/components/HubView'

test('Home Recent thumb shows a skeleton while covers load, then the plain tile or the cover', () => {
  assert.match(html(h(RecentThumb, { loading: true })), /hub-recent-loading/)
  const loaded = html(h(RecentThumb, { loading: false }))
  assert.doesNotMatch(loaded, /hub-recent-loading/)
  assert.match(loaded, /hub-recent-blank/)
  const withCover = html(h(RecentThumb, { loading: true, cover: 'data:image/png;base64,AA' }))
  assert.match(withCover, /<img class="hub-recent-thumb" src="data:image/)
  assert.doesNotMatch(withCover, /hub-recent-loading/)
})

test('skeleton pulse is switched off under Reduce motion', () => {
  const css = readFileSync('src/renderer/src/ui/ui.css', 'utf8')
  // Windows setting applies unless the in-app pref says Off.
  assert.match(
    css,
    /prefers-reduced-motion: reduce\) \{\s*:root:not\(\[data-reduce-motion='false'\]\) \.ui-skeleton-line,\s*:root:not\(\[data-reduce-motion='false'\]\) \.hub-recent-loading \{\s*animation: none/
  )
  // In-app Settings › Accessibility "Reduce motion: On" stops the pulse even with Windows animations on.
  assert.match(
    css,
    /:root\[data-reduce-motion='true'\] \.ui-skeleton-line,\s*:root\[data-reduce-motion='true'\] \.hub-recent-loading \{\s*animation: none/
  )
})

test('lazy view loading uses a spacing token, not raw px', () => {
  const src = readFileSync('src/renderer/src/components/lazyViews.tsx', 'utf8')
  assert.doesNotMatch(src, /style=\{\{/)
  assert.doesNotMatch(src, /\d+px|padding: \d/)
  const css = readFileSync('src/renderer/src/ui/ui.css', 'utf8')
  assert.match(css, /\.ui-view-loading \{\s*padding: var\(--space-6\);/)
})
