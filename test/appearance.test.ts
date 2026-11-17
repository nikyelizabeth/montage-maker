import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import {
  ACCENTS,
  ACCENT_COLORS,
  DEFAULT_APPEARANCE,
  KINDS,
  SURFACES,
  accentColors,
  checkCustomAccent,
  cleanAppearance,
  contrast,
  effectiveAppearance,
  HIGH_CONTRAST_SURFACES,
  resolveSkin,
  resolveTheme,
  SKIN_SURFACES,
  THEME_MODES,
  themePreviewSkins,
  windowColors,
  withAlpha,
  type ResolvedTheme
} from '../src/shared/appearance'
import { THEME } from '../src/shared/theme'
import { DELIVERY, VIEW_INVOKE, mayInvoke } from '../src/main/windows'
import { DECOY_PASS } from '../src/main/decoy'
import { chromeOptions } from '../src/shared/chrome'

const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))
const src = (p: string): string => readSource(new URL(`../src/${p}`, import.meta.url))

/** Declarations of the rule whose selector is exactly `selector` (first match). */
function block(selector: string, nth = 0): Record<string, string> {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const m = [...css.matchAll(new RegExp(`(?:^|\\n)${esc}\\s*\\{([^}]*)\\}`, 'g'))][nth]
  assert.ok(m, `${selector} missing in styles.css`)
  const out: Record<string, string> = {}
  for (const d of m![1].matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) out[d[1]] = d[2].trim()
  return out
}

test('cleanAppearance keeps valid reduceMotion and clamps uiScale', () => {
  assert.equal(cleanAppearance({ reduceMotion: false, uiScale: 150 }).reduceMotion, false)
  assert.equal(cleanAppearance({ reduceMotion: false, uiScale: 150 }).uiScale, 150)
  assert.equal(cleanAppearance({ uiScale: 500 }).uiScale, 200)
  assert.equal(cleanAppearance({ uiScale: 10 }).uiScale, 80)
  assert.equal(cleanAppearance({ uiScale: 100 }).uiScale, undefined)
  assert.equal(cleanAppearance({ uiScale: 'x', reduceMotion: 'y' }).reduceMotion, undefined)
})

test('A3: high contrast and plain counter prefs are kept, CSS matches HIGH_CONTRAST_SURFACES and passes AAA', () => {
  assert.equal(cleanAppearance({ highContrast: true }).highContrast, true)
  assert.equal(cleanAppearance({ highContrast: 'yes', plainCounter: 1 }).highContrast, undefined)
  assert.equal(cleanAppearance({ plainCounter: true }).plainCounter, true)
  const tokens = src('renderer/src/ui/tokens.css')
  const m = tokens.match(/:root\[data-contrast='high'\]\[data-theme='dark'\]\s*\{([^}]*)\}/)
  assert.ok(m, 'high-contrast block missing')
  const decl: Record<string, string> = {}
  for (const d of m![1].matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) decl[d[1]] = d[2].trim()
  const H = HIGH_CONTRAST_SURFACES
  assert.deepEqual([decl['--bg'], decl['--panel'], decl['--panel-2'], decl['--border'], decl['--text'], decl['--muted']], [H.bg, H.panel, H.panel2, H.border, H.text, H.muted])
  assert.ok(contrast(H.text, H.panel2) >= 7 && contrast(H.muted, H.panel2) >= 7 && contrast(H.border, H.bg) >= 3)
  assert.equal(decl['--counter-glow'], 'none')
})

test('A3: reduced motion and the plain counter switch off the counter glow', () => {
  const tokens = src('renderer/src/ui/tokens.css')
  assert.match(tokens, /prefers-reduced-motion: reduce\) \{\s*:root \{\s*--counter-glow: none;/)
  assert.match(tokens, /:root\[data-reduce-motion='true'\] \{\s*--counter-glow: none;/)
  assert.match(tokens, /:root\[data-counter='plain'\] \{\s*--font-family-counter: var\(--font-family-ui\);\s*--counter-glow: none;/)
  assert.match(src('renderer/src/ui/ui.css'), /text-shadow: var\(--counter-glow, none\)/)
})

test('A4: the shared tokens define counter style, type scale, spacing, radius and elevation for every theme', () => {
  const tokens = src('renderer/src/ui/tokens.css')
  const root = tokens.slice(0, tokens.indexOf('\n}'))
  const need = [
    '--counter-letter-spacing', '--counter-weight', '--font-family-counter',
    '--font-xs', '--font-sm', '--font-md', '--font-lg', '--font-xl', '--font-xxl',
    '--space-1', '--space-4', '--space-8', '--radius-sm', '--radius-md', '--radius-lg',
    '--elevation-0', '--elevation-1', '--elevation-2', '--elevation-3'
  ]
  for (const t of need) assert.ok(new RegExp(`${t}:`).test(root), `${t} missing from :root`)
  // Theme blocks only override colours, so no theme can leave one of these undefined.
  for (const m of css.matchAll(/:root\[data-skin='[a-z]+'\]\s*\{([^}]*)\}/g)) assert.ok(!/--(font|space|radius|elevation|counter)-/.test(m[1]))
})

test('light palette and kind colours in styles.css equal the shared tables', () => {
  const b = block(":root[data-theme='light']")
  const s = SURFACES.light
  assert.deepEqual(
    [b['--bg'], b['--panel'], b['--panel-2'], b['--border'], b['--text'], b['--muted'], b['--danger'], b['--warn'], b['--ok']],
    [s.bg, s.panel, s.panel2, s.border, s.text, s.muted, s.danger, s.warn, s.ok]
  )
  const k = KINDS.light
  assert.deepEqual([b['--photo'], b['--gif'], b['--video'], b['--audio']], [k.photo, k.gif, k.video, k.audio])
  const d = block(':root', 1) // the token block after the dark palette
  assert.deepEqual([d['--warn'], d['--ok']], [SURFACES.dark.warn, SURFACES.dark.ok])
  assert.equal(SURFACES.dark.bg, THEME.bg)
})

test('every accent in styles.css equals the shared table, in both themes', () => {
  for (const name of ACCENTS) {
    const d = ACCENT_COLORS.dark[name]
    const dark = name === 'purple' ? { ...block(':root', 0), ...block(':root', 1) } : block(`:root[data-accent='${name}']`)
    assert.deepEqual([dark['--accent'], dark['--accent-2'], dark['--accent-fg']], [d.accent, d.accent2, d.fg], `dark ${name}`)
    const light = block(`:root[data-theme='light'][data-accent='${name}']`)
    const l = ACCENT_COLORS.light[name]
    assert.deepEqual([light['--accent'], light['--accent-2'], light['--accent-fg']], [l.accent, l.accent2, l.fg], `light ${name}`)
  }
})

test('contrast: text tokens read on every surface, in both themes', () => {
  for (const theme of ['dark', 'light'] as ResolvedTheme[]) {
    const s = SURFACES[theme]
    for (const surface of [s.bg, s.panel, s.panel2]) {
      assert.ok(contrast(s.text, surface) >= 7, `${theme} text on ${surface}`)
      assert.ok(contrast(s.muted, surface) >= 4.5, `${theme} muted on ${surface}`)
      assert.ok(contrast(s.danger, surface) >= 4.5, `${theme} danger on ${surface}`)
      assert.ok(contrast(s.warn, surface) >= 4.5, `${theme} warn on ${surface}`)
      assert.ok(contrast(s.ok, surface) >= 4.5, `${theme} ok on ${surface}`)
    }
  }
})

test('contrast: every accent is visible, readable as text, and carries its label', () => {
  for (const theme of ['dark', 'light'] as ResolvedTheme[]) {
    const s = SURFACES[theme]
    for (const name of ACCENTS) {
      const c = ACCENT_COLORS[theme][name]
      assert.ok(contrast(c.accent, s.panel) >= 3, `${theme} ${name} fill against the panel`)
      assert.ok(contrast(c.accent, s.bg) >= 3, `${theme} ${name} fill against the page`)
      assert.ok(contrast(c.accent2, s.panel) >= 4.5, `${theme} ${name} as text on the panel`)
      assert.ok(contrast(c.accent2, s.panel2) >= 4.5, `${theme} ${name} as text on the raised panel`)
      assert.ok(contrast(c.fg, c.accent) >= 3, `${theme} ${name} label on the fill`)
    }
  }
})

test('token coverage: no colour literal is left in styles.css outside the token blocks, except black/white', () => {
  const body = css.slice(css.indexOf('\n* {'))
  assert.ok(body.length > 1000)
  const stripped = body.replace(/\/\*[\s\S]*?\*\//g, '')
  // Hex colours: only black and white (media surfaces, scrims and text on them, which never follow the theme).
  const hex = [...stripped.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase()).filter((h) => !['#000', '#fff', '#000000', '#ffffff'].includes(h))
  assert.deepEqual(hex, [], 'hard-coded hex colours in rules')
  const fn = [...stripped.matchAll(/rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/g)].filter((m) => !(m[1] === m[2] && m[2] === m[3] && (m[1] === '0' || m[1] === '255'))).map((m) => m[0])
  assert.deepEqual(fn, [], 'hard-coded rgb colours in rules')
  assert.ok(!/var\(--[a-z0-9-]+,\s*(#|rgb)/.test(stripped), 'var() with a colour fallback')
  // Accent-tinted fills go through the accent token.
  assert.ok(!/124,\s*92,\s*255/.test(stripped))
})

test('theme switching: resolve follows Windows only for Follow system', () => {
  assert.equal(resolveTheme('system', true), 'dark')
  assert.equal(resolveTheme('system', false), 'light')
  assert.equal(resolveTheme('light', true), 'light')
  assert.equal(resolveTheme('mirage', false), 'dark')
  assert.equal(resolveTheme('pink', false), 'dark')
  assert.equal(resolveSkin('system', true), 'mirage')
  assert.equal(resolveSkin('system', false), 'light')
  assert.deepEqual(DEFAULT_APPEARANCE, { theme: 'mirage', accent: 'mirage' })
  assert.equal(ACCENT_COLORS.dark.mirage.accent, '#ff4f9a')
  assert.equal(cleanAppearance({ theme: 'mirage', accent: 'purple' }).accent, 'purple', 'a saved accent is kept')
  const rend = src('renderer/src/appearance.ts')
  assert.ok(rend.includes("matchMedia('(prefers-color-scheme: dark)')") && rend.includes("addEventListener?.('change'"), 'live switch without restart')
  assert.ok(src('main/appearance.ts').includes("nativeTheme.on('updated'"), 'title bar follows Windows live')
})

test('stored values are cleaned; unknown ones fall back to the default', () => {
  assert.deepEqual(cleanAppearance(undefined), DEFAULT_APPEARANCE)
  assert.deepEqual(cleanAppearance({ theme: 'neon', accent: 'plaid', custom: 'red' }), DEFAULT_APPEARANCE)
  assert.deepEqual(cleanAppearance({ theme: 'light', accent: 'teal' }), { theme: 'light', accent: 'teal' })
  // Valid #rrggbb customs are kept even when checkCustomAccent fails (warning in settings; never silently dropped).
  assert.deepEqual(cleanAppearance({ theme: 'dark', accent: 'blue', custom: '#101010' }), { theme: 'mirage', accent: 'blue', custom: '#101010' })
  assert.deepEqual(cleanAppearance({ theme: 'gray', accent: 'teal' }), { theme: 'gray', accent: 'teal' })
})

test('custom accent: refused when too dark, too light or not a colour; accepted when visible on every skin', () => {
  assert.equal(checkCustomAccent('#101010').ok, false)
  assert.equal(checkCustomAccent('#f8f8f8').ok, false)
  assert.equal(checkCustomAccent('blue').ok, false)
  assert.equal(checkCustomAccent(undefined).ok, false)
  // Mid blue that clears every skin (incl. Gray's lighter panels and Light's pale page).
  assert.ok(checkCustomAccent('#3b82f6').ok)
  assert.deepEqual(cleanAppearance({ theme: 'dark', accent: 'blue', custom: '#3B82F6' }), { theme: 'mirage', accent: 'blue', custom: '#3b82f6' })
  for (const theme of ['dark', 'light'] as ResolvedTheme[]) {
    const c = accentColors({ theme: theme === 'dark' ? 'mirage' : 'light', accent: 'blue', custom: '#3b82f6' }, theme)
    assert.equal(c.accent, '#3b82f6')
    assert.ok(contrast(c.accent2, SURFACES[theme].panel2) >= 4.5, `${theme} custom accent as text`)
  }
  assert.equal(withAlpha('#7c5cff', 0.3), 'rgba(124,92,255,0.3)')
})

test('locked-profile neutrality: unreadable settings give the neutral default whatever was stored', () => {
  const stored = { theme: 'light', accent: 'pink', custom: '#3b82f6' }
  assert.deepEqual(effectiveAppearance(stored, false), DEFAULT_APPEARANCE)
  assert.deepEqual(effectiveAppearance(null, false), DEFAULT_APPEARANCE)
  assert.deepEqual(effectiveAppearance(stored, true), { theme: 'light', accent: 'pink', custom: '#3b82f6' })
  // Every path that shows a locked or decoy session uses it.
  assert.ok(/useAppearance\(settings\?\.ui\.appearance, unlocked && !!settings\)/.test(src('renderer/src/App.tsx')), 'editor passes unlocked state')
  const idx = src('main/index.ts')
  assert.ok(idx.includes('applyAppearance(raw, !isLocked() && !inDecoy())'), 'main refuses a locked/decoy choice')
  assert.ok(/applyAppearance\(null, false\)[^\n]*\n\s*settings = null/.test(idx), 'lock resets the native look')
  // The profile chooser is drawn before any profile is open: no profile data in it.
  const picker = src('main/pickerPage.ts')
  assert.ok(!/ui\.appearance|getAppearance|readSettings|loadSettings/.test(picker), 'picker never reads a profile appearance')
  // It shows the neutral pre-unlock appearance, exactly like a locked profile's own lock screen (no Windows light/dark switch).
  assert.ok(picker.includes('DEFAULT_APPEARANCE') && !picker.includes('prefers-color-scheme:light'))
})

test('detached windows, the title bar and the native theme follow the same choice', () => {
  assert.equal(DELIVERY['appearance:changed'], 'all')
  assert.ok(VIEW_INVOKE.has('appearance:get'))
  assert.ok(!mayInvoke('workspace', 'appearance:apply') && mayInvoke('editor', 'appearance:apply'), 'only the editor sets it')
  // A decoy session cannot set it (default deny); entering a decoy or locking resets the native look to the neutral default.
  assert.ok(!DECOY_PASS.has('appearance:apply') && !DECOY_PASS.has('appearance:get'))
  const main = src('renderer/src/main.tsx')
  assert.ok(main.includes('followAppearance()') && main.includes('startAppearance()'))
  for (const f of ['main/index.ts', 'main/monitorWindows.ts', 'main/workspaceWindows.ts']) assert.ok(src(f).includes('windowBackground()'), f)
  assert.ok(!src('main/index.ts').includes("themeSource = 'dark'"))
  const dark = chromeOptions('editor', 'win32', 'integrated', 1, 'dark').titleBarOverlay!
  const light = chromeOptions('editor', 'win32', 'integrated', 1, 'light').titleBarOverlay!
  assert.equal(dark.color, THEME.panel)
  assert.equal(light.color, SURFACES.light.panel)
  assert.equal(light.symbolColor, SURFACES.light.text)
  assert.equal(windowColors('light').background, SURFACES.light.bg)
  assert.ok(chromeOptions('editor', 'win32', 'integrated').titleBarOverlay!.color === THEME.panel, 'dark by default')
})

test('every theme defines every surface token, matches styles.css and passes AA text contrast', () => {
  const keys = ['bg', 'panel', 'panel2', 'border', 'text', 'muted', 'danger', 'warn', 'ok'] as const
  const modes = THEME_MODES.filter((m) => m !== 'system')
  assert.equal(modes.length, 6)
  for (const m of modes) {
    const s = SKIN_SURFACES[m]
    for (const k of keys) assert.match(s[k], /^#[0-9a-f]{6}$/, `${m}.${k}`)
    for (const surface of [s.bg, s.panel, s.panel2]) {
      assert.ok(contrast(s.text, surface) >= 7, `${m} text on ${surface}`)
      for (const k of ['muted', 'danger', 'warn', 'ok'] as const) assert.ok(contrast(s[k], surface) >= 4.5, `${m} ${k} on ${surface}`)
    }
    if (m === 'mirage' || m === 'light') continue
    const b = block(`:root[data-skin='${m}']`)
    for (const [k, v] of [['bg', '--bg'], ['panel', '--panel'], ['panel2', '--panel-2'], ['border', '--border'], ['muted', '--muted']] as const) assert.equal(b[v], s[k], `${m} ${v}`)
    if (b['--text']) assert.equal(b['--text'], s.text, `${m} --text`)
  }
  assert.equal(SKIN_SURFACES.mirage.bg, THEME.bg)
})

test('high contrast and reduced motion are respected', () => {
  assert.ok(css.includes('@media (forced-colors: active)'))
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'))
  assert.ok(css.includes(':focus-visible'))
})

test('Preferences > Appearance offers the theme, the seven accents and a checked custom colour', () => {
  const prefs = src('renderer/src/components/PreferencesDialog.tsx')
  assert.ok(prefs.includes('<AppearanceSettings'))
  const ui = src('renderer/src/components/AppearanceSettings.tsx')
  assert.ok(ui.includes('ACCENTS.map') && ui.includes('checkCustomAccent') && ui.includes('THEME_MODES.map'))
  assert.equal(ACCENTS.length, 8)
})

test('Settings > Appearance shows a live preview for every theme, built from SKIN_SURFACES', () => {
  const ui = src('renderer/src/components/AppearanceSettings.tsx')
  assert.ok(ui.includes('THEME_MODES.map') && ui.includes('data-theme-preview={m}') && ui.includes('SKIN_SURFACES[s]'))
  for (const m of THEME_MODES) {
    const skins = themePreviewSkins(m)
    assert.ok(skins.length >= 1)
    for (const s of skins) assert.ok(SKIN_SURFACES[s], `${m} previews unknown skin ${s}`)
  }
  assert.deepEqual(themePreviewSkins('system'), ['mirage', 'light'])
  assert.deepEqual(themePreviewSkins('pink'), ['pink'])
})
