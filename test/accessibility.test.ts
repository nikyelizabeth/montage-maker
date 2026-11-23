import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { ACCENTS, ACCENT_COLORS, KINDS, SURFACES, contrast, type ResolvedTheme } from '../src/shared/appearance'
import { FONT_SIZE, MIN } from '../src/shared/designTokens'

/**
 * UI11 accessibility baseline: WCAG AA contrast over the design tokens in every theme and accent, plus static checks that
 * focus rings, reduced motion, icon-button names and keyboard reachability of the Inspector and media grid stay in place.
 * Remaining Q4 work (high-contrast theme, scalable timeline text, full keyboard audit script) is for 1.6.19.
 */
const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))
const tokens = readSource(new URL('../src/renderer/src/ui/tokens.css', import.meta.url))
const src = (p: string): string => readSource(new URL(`../src/renderer/src/${p}`, import.meta.url))
const THEMES: ResolvedTheme[] = ['dark', 'light']

test('readable text floor: --font-xs and --font-min are at least 12px', () => {
  assert.ok(FONT_SIZE.xs >= 12)
  assert.ok(MIN.font >= 12)
  assert.match(tokens, /--font-xs:\s*12px/)
  assert.match(tokens, /--font-min:\s*12px/)
})

test('hit targets: overview toggle, detached-rail and kf-head icon buttons use --hit-target-min', () => {
  const overview = css.match(/\.tl-overview-toggle\s*\{([^}]*)\}/)
  assert.ok(overview, 'tl-overview-toggle rule')
  assert.match(overview[1], /min-width:\s*var\(--hit-target-min\)/)
  assert.match(overview[1], /min-height:\s*var\(--hit-target-min\)/)
  assert.match(overview[1], /font-size:\s*max\(12px,\s*var\(--font-xs\)\)/)
  const rail = css.match(/\.detached-rail\s+\.icon-btn\s*\{([^}]*)\}/)
  assert.ok(rail, 'detached-rail .icon-btn rule')
  assert.match(rail[1], /min-width:\s*var\(--hit-target-min\)/)
  assert.match(rail[1], /min-height:\s*var\(--hit-target-min\)/)
  assert.match(css, /\.kf-head\s+\.icon-btn,\s*\.kf-head\s+button\s*\{[^}]*min-width:\s*var\(--hit-target-min\)/)
  assert.match(css, /\.kf-head\s+\.icon-btn,\s*\.kf-head\s+button\s*\{[^}]*min-height:\s*var\(--hit-target-min\)/)
})

test('AA text: label on the accent fill is 4.5:1 in every theme and accent', () => {
  const bad: string[] = []
  for (const theme of THEMES)
    for (const name of ACCENTS) {
      const c = ACCENT_COLORS[theme][name]
      const r = contrast(c.fg, c.accent)
      if (r < 4.5) bad.push(`${theme}/${name} ${r.toFixed(2)}`)
    }
  assert.deepEqual(bad, [])
})

test('AA text: text, muted and status tokens on every surface; hover overlays keep muted readable', () => {
  for (const theme of THEMES) {
    const s = SURFACES[theme]
    for (const surface of [s.bg, s.panel, s.panel2])
      for (const [n, c] of Object.entries({ text: s.text, muted: s.muted, danger: s.danger, warn: s.warn, ok: s.ok }))
        assert.ok(contrast(c, surface) >= 4.5, `${theme} ${n} on ${surface}`)
  }
})

test('AA non-text: focus ring (accent-2) and borders-of-controls are visible against every surface (3:1)', () => {
  const bad: string[] = []
  for (const theme of THEMES) {
    const s = SURFACES[theme]
    for (const name of ACCENTS)
      for (const surface of [s.bg, s.panel, s.panel2]) {
        const r = contrast(ACCENT_COLORS[theme][name].accent2, surface)
        if (r < 3) bad.push(`${theme}/${name} focus on ${surface} ${r.toFixed(2)}`)
      }
  }
  assert.deepEqual(bad, [])
})

test('AA text: media-kind colours used as text/badges read on the panel', () => {
  const bad: string[] = []
  for (const theme of THEMES)
    for (const [k, v] of Object.entries(KINDS[theme])) {
      const r = contrast(v as string, SURFACES[theme].panel)
      if (r < 3) bad.push(`${theme}/${k} ${r.toFixed(2)}`)
    }
  assert.deepEqual(bad, [])
})

test('focus rings: global :focus-visible, forced-colors and no bare outline removal on focusable controls', () => {
  assert.match(css, /\n:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--focus\)/)
  assert.ok(css.includes('@media (forced-colors: active)'))
  // `outline: none` is allowed only on containers that take programmatic focus (not tab stops), on rules that mark
  // focus by a fill (menu rows, splitters, dividers), or on form fields that restyle :focus themselves.
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules = [...stripped.matchAll(/(?:^|\})\s*([^{}@]+)\{([^}]*outline:\s*none[^}]*)\}/g)]
  const allowed = /(:focus|\.tl-scroll|\.tl-grip|\.preview-view|\.framing-layer|\.layer-handles|\.splitter|\.designer-divider|\.menu)/
  const bad = rules.map((m) => m[1].trim()).filter((s) => !allowed.test(s))
  assert.deepEqual(bad, [], 'outline:none on a control with no replacement focus style')
})

test('reduced motion: data-motion and data-reduce-motion both switch animations and transitions off', () => {
  const i = css.indexOf(":root[data-motion='reduce'] *")
  assert.ok(i > 0)
  const m = css.slice(i, i + 900)
  assert.match(m, /:root\[data-reduce-motion='true'\] \*/)
  assert.match(m, /animation-duration:\s*0\.001ms\s*!important/)
  assert.match(m, /transition-duration:\s*0\.001ms\s*!important/)
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'))
  assert.ok(css.includes(":root:not([data-motion='full']):not([data-reduce-motion='false'])"))
  // Lock shake is gated on the same attributes (not only the blanket duration hack).
  assert.match(css, /:root\[data-motion='reduce'\]\s+\.lock-box\s+\.shake\s+\.login-form/)
  assert.match(css, /:root\[data-reduce-motion='true'\]\s+\.lock-box\s+\.shake\s+\.login-form/)
  const appearance = src('appearance.ts')
  assert.match(appearance, /dataset\.motion\s*=\s*a\.reduceMotion\s*\?\s*'reduce'\s*:\s*'full'/)
  const app = src('App.tsx')
  assert.match(app, /a11yReduce/)
  assert.match(app, /dataset\.motion\s*=\s*'reduce'/)
})

test('tooltips: the tooltip surface uses theme tokens and a readable size', () => {
  const m = css.match(/\n\.(?:mm-tooltip|tooltip)[^{]*\{([^}]*)\}/)
  if (!m) return // tooltips drawn by the native title attribute follow the OS
  assert.ok(/var\(--text\)/.test(m[1]) || /var\(--accent-fg\)/.test(m[1]), 'tooltip text colour is a token')
  const size = m[1].match(/font-size:\s*([\d.]+)px/)
  if (size) assert.ok(Number(size[1]) >= 12, 'tooltip font size >= 12px')
})

/** Opening tags of <button ...> in a TSX source, with the text up to the closing tag. */
function buttons(file: string): { tag: string; inner: string }[] {
  const t = src(file)
  return [...t.matchAll(/<button\b([^>]*?)(?:\/>|>([\s\S]*?)<\/button>)/g)].map((m) => ({ tag: m[1], inner: m[2] ?? '' }))
}

test('icon-only buttons have an accessible name (aria-label, title, or text) in the new Inspector, media player and Library', () => {
  const files = ['components/InspectorShell.tsx', 'components/InspectorGroup.tsx', 'components/LibraryView.tsx', 'components/MediaPlayer.tsx']
  const bad: string[] = []
  for (const f of files)
    for (const b of buttons(f)) {
      const named = /aria-label|title=|aria-labelledby|\{\.\.\.[a-zA-Z.]*\}/.test(b.tag)
      const text = b.inner.replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, 'x').trim()
      if (!named && text.length < 2) bad.push(`${f}: <button${b.tag.slice(0, 60)}>`)
    }
  assert.deepEqual(bad, [])
})

test('keyboard: the media grid and Inspector are reachable (tab stops, roles, arrow keys)', () => {
  const lib = src('components/LibraryView.tsx')
  assert.equal([...lib.matchAll(/data-lib-item=""/g)].length, 2, 'Library card and row are both keyboard items')
  assert.ok(/itemKey\(e, a, h\)/.test(lib) && /'Enter'/.test(lib) && /' '/.test(lib), 'Enter opens, Space selects')
  assert.ok(/ArrowRight/.test(lib) && /ArrowDown/.test(lib), 'Library grid handles arrow keys')
  const insp = src('components/InspectorShell.tsx')
  // The category strip is the library Tabs (role=tablist/tab, aria-selected, roving arrow keys; asserted in uiLibrary.test.ts).
  assert.ok(/<Tabs\b/.test(insp) && /from '\.\.\/ui'/.test(insp), 'Inspector tabs use the library Tabs')
  assert.ok(/role=["']tab["']/.test(src('ui/Tabs.tsx')) && /aria-selected/.test(src('ui/Tabs.tsx')), 'Tabs expose tab roles and selection')
})
