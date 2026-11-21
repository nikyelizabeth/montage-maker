/**
 * All-themes token contrast (QA-all-themes-sweep-now, owner 2026-11-09 "make sure all themes work").
 * Every concrete theme (Mirage, Studio Dark, Hardware, Light, Gray, Pink, and High contrast on the dark base) x every accent.
 * WCAG 2.x: body text 4.5:1, large text / UI components / focus indicators 3:1.
 * Accents follow the light/dark base of the theme (`skinBase`), so a dark skin with darker or lighter surfaces than Mirage
 * must still carry every dark accent.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import {
  ACCENTS,
  BRAND_TEXT,
  BRAND_TEXT_GRAY,
  brandText,
  HIGH_CONTRAST_LIGHT_SURFACES,
  HIGH_CONTRAST_SURFACES,
  HUB_VIDEO_CHIP,
  KINDS,
  METER_OFF_OPACITY,
  ON_SCRIM,
  SKIN_ACCENT_OVERRIDES,
  SKIN_SURFACES,
  THEME_MODES,
  checkCustomAccent,
  contrast,
  customColorsForSkin,
  mix,
  skinAccentColors,
  skinBase,
  type AccentColors,
  type AccentName,
  type Surfaces,
  type ThemeSkin
} from '../src/shared/appearance'
import { STATE_ERROR_TEXT_TOWARD, STATE_WARNING_TEXT_TOWARD, TRACK_PALETTE } from '../src/shared/designTokens'

const SKINS = THEME_MODES.filter((m): m is ThemeSkin => m !== 'system')

/** Every theme the user can see: the six skins plus the high-contrast variants (dark base / Mirage accents, light base / Light accents). */
const VARIANTS: { name: string; skin: ThemeSkin; base: 'light' | 'dark'; s: Surfaces; acc: (a: AccentName) => AccentColors }[] = [
  ...SKINS.map((m) => ({ name: m, skin: m, base: skinBase(m), s: SKIN_SURFACES[m], acc: (a: AccentName) => skinAccentColors(m, a) })),
  { name: 'high-contrast', skin: 'mirage', base: 'dark' as const, s: { ...SKIN_SURFACES.mirage, ...HIGH_CONTRAST_SURFACES }, acc: (a: AccentName) => skinAccentColors('mirage', a) },
  { name: 'high-contrast-light', skin: 'light', base: 'light' as const, s: { ...SKIN_SURFACES.light, ...HIGH_CONTRAST_LIGHT_SURFACES }, acc: (a: AccentName) => skinAccentColors('light', a) }
]

const surfaces = (s: Surfaces): [string, string][] => [
  ['bg', s.bg],
  ['panel', s.panel],
  ['panel-2', s.panel2]
]

function failures(check: (v: (typeof VARIANTS)[number], out: string[]) => void): string[] {
  const out: string[] = []
  for (const v of VARIANTS) check(v, out)
  return out
}

const need = (out: string[], label: string, a: string, b: string, min: number): void => {
  const r = contrast(a, b)
  if (r < min) out.push(`${label}: ${r.toFixed(2)} < ${min}`)
}

test('there are eight visible theme variants (six skins + high contrast on the dark and the light base)', () => {
  assert.equal(VARIANTS.length, 8)
  assert.deepEqual(SKINS, ['mirage', 'studio', 'hardware', 'light', 'gray', 'pink'])
})

test('every theme x accent: the fill is visible on every surface (3:1, selected / active / progress parts)', () => {
  const bad = failures((v, out) => {
    for (const a of ACCENTS) for (const [sn, sv] of surfaces(v.s)) need(out, `${v.name} ${a} fill on ${sn}`, v.acc(a).accent, sv, 3)
  })
  assert.deepEqual(bad, [])
})

test('every theme x accent: accent text and the focus ring read on every surface (4.5:1)', () => {
  const bad = failures((v, out) => {
    for (const a of ACCENTS) for (const [sn, sv] of surfaces(v.s)) need(out, `${v.name} ${a} accent-2 on ${sn}`, v.acc(a).accent2, sv, 4.5)
  })
  assert.deepEqual(bad, [])
})

test('every theme x accent: the label on the accent fill reads as body text (4.5:1)', () => {
  const bad = failures((v, out) => {
    for (const a of ACCENTS) need(out, `${v.name} ${a} fg on fill`, v.acc(a).fg, v.acc(a).accent, 4.5)
  })
  assert.deepEqual(bad, [])
})

test('every theme x accent: text and muted text stay readable on a selected row (accent-soft = 18% accent over the surface)', () => {
  const bad = failures((v, out) => {
    for (const a of ACCENTS)
      for (const [sn, sv] of surfaces(v.s)) {
        const sel = mix(sv, v.acc(a).accent, 0.18)
        need(out, `${v.name} ${a} text on selected ${sn}`, v.s.text, sel, 4.5)
        need(out, `${v.name} ${a} muted on selected ${sn}`, v.s.muted, sel, 4.5)
        need(out, `${v.name} ${a} accent-2 on selected ${sn}`, v.acc(a).accent2, sel, 3)
      }
  })
  assert.deepEqual(bad, [])
})

test('every theme: text tokens read on every surface (text 7:1, muted / status 4.5:1)', () => {
  const bad = failures((v, out) => {
    for (const [sn, sv] of surfaces(v.s)) {
      need(out, `${v.name} text on ${sn}`, v.s.text, sv, 7)
      for (const k of ['muted', 'danger', 'warn', 'ok'] as const) need(out, `${v.name} ${k} on ${sn}`, v.s[k], sv, 4.5)
    }
  })
  assert.deepEqual(bad, [])
})

test('every theme: --state-error-text reads on --surface-raised (4.5:1; danger alone fails ~3.5:1)', () => {
  const tokens = readSource(new URL('../src/renderer/src/ui/tokens.css', import.meta.url))
  const dangerPct = Math.round((1 - STATE_ERROR_TEXT_TOWARD) * 100)
  assert.match(tokens, new RegExp(`--state-error-text: color-mix\\(in srgb, var\\(--danger\\) ${dangerPct}%, white\\)`))
  assert.match(tokens, new RegExp(`:root\\[data-theme='light'\\][^{]*\\{[^}]*--state-error-text: color-mix\\(in srgb, var\\(--danger\\) ${dangerPct}%, black\\)`))
  const bad = failures((v, out) => {
    // --surface-raised = color-mix(panel-2 85%, text) ≡ mix(panel2, text, 0.15)
    const raised = mix(v.s.panel2, v.s.text, 0.15)
    const toward = v.base === 'dark' ? '#ffffff' : '#000000'
    const errText = mix(v.s.danger, toward, STATE_ERROR_TEXT_TOWARD)
    need(out, `${v.name} state-error-text on raised`, errText, raised, 4.5)
  })
  assert.deepEqual(bad, [])
})

test('every theme: --state-warning-text reads on every surface and on --surface-raised (4.5:1; 3715c1b1aa D6)', () => {
  const tokens = readSource(new URL('../src/renderer/src/ui/tokens.css', import.meta.url))
  const lightPct = Math.round((1 - STATE_WARNING_TEXT_TOWARD.light) * 100)
  const grayPct = Math.round((1 - STATE_WARNING_TEXT_TOWARD.gray) * 100)
  assert.match(tokens, /:root \{[^}]*--state-warning-text: var\(--warn\);/)
  assert.match(tokens, new RegExp(`:root\\[data-theme='light'\\][^{]*\\{[^}]*--state-warning-text: color-mix\\(in srgb, var\\(--warn\\) ${lightPct}%, black\\)`))
  assert.match(tokens, new RegExp(`:root\\[data-skin='gray'\\][^{]*\\{[^}]*--state-warning-text: color-mix\\(in srgb, var\\(--warn\\) ${grayPct}%, white\\)`))
  const ui = readSource(new URL('../src/renderer/src/ui/ui.css', import.meta.url))
  assert.match(ui, /\.ui-tone-warn \{\s*color: var\(--state-warning-text\);/)
  const bad = failures((v, out) => {
    const warnText =
      v.base === 'light' ? mix(v.s.warn, '#000000', STATE_WARNING_TEXT_TOWARD.light)
      : v.name === 'gray' ? mix(v.s.warn, '#ffffff', STATE_WARNING_TEXT_TOWARD.gray)
      : v.s.warn
    const raised = mix(v.s.panel2, v.s.text, 0.15)
    for (const [sn, sv] of [...surfaces(v.s), ['surface-raised', raised] as [string, string]]) need(out, `${v.name} state-warning-text on ${sn}`, warnText, sv, 4.5)
  })
  assert.deepEqual(bad, [])
})

test('every theme: media-kind colours (photo, GIF, video, audio badges and clips) are visible on every surface (3:1)', () => {
  const bad = failures((v, out) => {
    for (const [k, c] of Object.entries(KINDS[v.base])) for (const [sn, sv] of surfaces(v.s)) need(out, `${v.name} ${k} on ${sn}`, c, sv, 3)
  })
  assert.deepEqual(bad, [])
})

test('per-theme accent overrides in styles.css equal SKIN_ACCENT_OVERRIDES (and nothing else overrides accents per theme)', () => {
  const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))
  const found = [...css.matchAll(/:root\[data-skin='([a-z]+)'\]\[data-accent='([a-z]+)'\]\s*\{([^}]*)\}/g)]
  const expected = Object.entries(SKIN_ACCENT_OVERRIDES).flatMap(([skin, t]) => Object.keys(t ?? {}).map((a) => `${skin}/${a}`))
  assert.deepEqual(found.map((m) => `${m[1]}/${m[2]}`).sort(), expected.sort())
  for (const m of found) {
    const decl: Record<string, string> = {}
    for (const d of m[3].matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) decl[d[1]] = d[2].trim()
    const c = SKIN_ACCENT_OVERRIDES[m[1] as ThemeSkin]![m[2] as AccentName]!
    assert.deepEqual([decl['--accent'], decl['--accent-2'], decl['--accent-fg']], [c.accent, c.accent2, c.fg], `${m[1]} ${m[2]}`)
  }
})

test('every theme: brand-coloured counters read on the music LCD (--bg, 4.5:1) and the brand play key is visible (3:1)', () => {
  const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))
  assert.match(css, /--brand-text-pink: var\(--mirage-pink\);/)
  assert.match(css, /--brand-text-violet: var\(--mirage-violet\);/)
  assert.match(css, new RegExp(`--brand-text-pink: ${BRAND_TEXT.light.pink};`))
  assert.match(css, new RegExp(`--brand-text-violet: ${BRAND_TEXT.light.violet};`))
  const gray = /:root\[data-skin='gray'\]\s*\{([^}]*)\}/.exec(css)![1]
  assert.match(gray, new RegExp(`--brand-text-pink: ${BRAND_TEXT_GRAY.pink};`))
  assert.match(gray, new RegExp(`--brand-text-violet: ${BRAND_TEXT_GRAY.violet};`))
  const bad = failures((v, out) => {
    const b = brandText(v.skin)
    need(out, `${v.name} LCD pink on bg`, b.pink, v.s.bg, 4.5)
    need(out, `${v.name} LCD violet on bg`, b.violet, v.s.bg, 4.5)
    for (const [sn, sv] of surfaces(v.s)) need(out, `${v.name} play key on ${sn}`, b.pink, sv, 3)
  })
  assert.deepEqual(bad, [])
})

test('every theme: Home project-kind chips (page-coloured text on Music / Music Video / Video fills) read (4.5:1)', () => {
  const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))
  assert.match(css, /--hub-video-chip: var\(--track-5\);/)
  assert.match(css, new RegExp(`--hub-video-chip: ${HUB_VIDEO_CHIP.light};`))
  assert.equal(TRACK_PALETTE[4].toLowerCase(), HUB_VIDEO_CHIP.dark)
  const hub = readSource(new URL('../src/renderer/src/components/HubRecentCard.tsx', import.meta.url))
  assert.match(hub, /music: 'var\(--accent-2\)', combined: 'var\(--brand-text-violet\)', video: 'var\(--hub-video-chip\)'/)
  const bad = failures((v, out) => {
    const skin = v.skin
    for (const a of ACCENTS) need(out, `${v.name} ${a} Music chip`, v.s.bg, v.acc(a).accent2, 4.5)
    need(out, `${v.name} Music Video chip`, v.s.bg, brandText(skin).violet, 4.5)
    need(out, `${v.name} Video chip`, v.s.bg, HUB_VIDEO_CHIP[v.base], 4.5)
  })
  assert.deepEqual(bad, [])
})

test('badge ink on the picture scrim reads over any picture, in every theme (4.5:1 over white, grey and black)', () => {
  const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))
  assert.match(css, new RegExp(`--on-scrim: ${ON_SCRIM.ink};`))
  // The scrim is the design system's one --scrim (ui/tokens.css); styles.css must not redefine it (that dimmed every dialog).
  const tokens = readSource(new URL('../src/renderer/src/ui/tokens.css', import.meta.url))
  assert.match(tokens, new RegExp(`--scrim: rgba\\(0, 0, 0, ${ON_SCRIM.scrimAlpha}\\);`))
  assert.ok(!/--scrim:/.test(css), 'styles.css does not redefine --scrim')
  // The token is defined once (no theme overrides it) and the tile badges use it.
  assert.equal([...css.matchAll(/--on-scrim:/g)].length, 1)
  const rule = /\.index,\s*\.dur-badge,\s*\.hover-actions button,\s*\.chip-mini\.shared,\s*\.layout-box-no\s*\{\s*color: var\(--on-scrim\);/
  assert.match(css, rule)
  assert.ok(!/background: rgba\(0, 0, 0, 0\.6\)/.test(css), 'tile scrims use var(--scrim)')
  for (const picture of ['#ffffff', '#000000', '#808080']) {
    const r = contrast(ON_SCRIM.ink, mix(picture, '#000000', ON_SCRIM.scrimAlpha))
    assert.ok(r >= 4.5, `on-scrim ink over ${picture}: ${r.toFixed(2)}`)
  }
})

test('every theme: idle ("off") level-meter segments stay visible on the transport surfaces (1.5:1, decorative idle state)', () => {
  const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))
  assert.match(css, new RegExp(`--meter-off: ${METER_OFF_OPACITY.dark};`))
  assert.match(css, /:root\[data-theme='light'\]\s*\{[^}]*--meter-off: 0\.5;/)
  assert.equal(METER_OFF_OPACITY.light, 0.5)
  assert.match(css, /\.transport-meter-bar \{[^}]*opacity: var\(--meter-off\);/)
  const zones = (v: (typeof VARIANTS)[number]): [string, string][] => [
    ['low', TRACK_PALETTE[2]],
    ['mid', v.s.warn],
    ['high', TRACK_PALETTE[7]]
  ]
  const ratios: string[] = []
  const bad = failures((v, out) => {
    for (const [z, c] of zones(v))
      for (const [sn, sv] of surfaces(v.s)) {
        const off = mix(sv, c.toLowerCase(), METER_OFF_OPACITY[v.base])
        if (v.base === 'light') ratios.push(`${v.name} ${z} on ${sn}: ${contrast(off, sv).toFixed(2)} (at ${METER_OFF_OPACITY.dark}: ${contrast(mix(sv, c.toLowerCase(), METER_OFF_OPACITY.dark), sv).toFixed(2)})`)
        need(out, `${v.name} ${z} off segment on ${sn}`, off, sv, v.base === 'light' ? 1.5 : 1.2)
      }
  })
  console.log(`light off-segment ratios: ${ratios.join('; ')}`)
  assert.deepEqual(bad, [])
})

test('Light meter: a lit segment differs clearly from an idle one on every transport surface (1.5:1)', () => {
  const ratios: string[] = []
  const bad = failures((v, out) => {
    if (v.base !== 'light') return
    for (const c of [TRACK_PALETTE[2], v.s.warn, TRACK_PALETTE[7]])
      for (const [sn, sv] of surfaces(v.s)) {
        const lit = c.toLowerCase()
        const off = mix(sv, lit, METER_OFF_OPACITY.light)
        ratios.push(`${v.name} ${lit} on ${sn}: ${contrast(lit, off).toFixed(2)}`)
        need(out, `${v.name} lit vs idle ${lit} on ${sn}`, lit, off, 1.5)
      }
  })
  console.log(`light lit-vs-idle ratios: ${ratios.join('; ')}`)
  assert.deepEqual(bad, [])
})

test('high contrast on Light: tokens.css block equals HIGH_CONTRAST_LIGHT_SURFACES (text 7:1, muted 4.5:1, border 3:1 on every surface)', () => {
  const tokens = readSource(new URL('../src/renderer/src/ui/tokens.css', import.meta.url))
  const m = tokens.match(/:root\[data-contrast='high'\]\[data-theme='light'\]\s*\{([^}]*)\}/)
  assert.ok(m, 'light high-contrast block missing')
  const decl: Record<string, string> = {}
  for (const d of m![1].matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) decl[d[1]] = d[2].trim()
  const H = HIGH_CONTRAST_LIGHT_SURFACES
  assert.deepEqual([decl['--bg'], decl['--panel'], decl['--panel-2'], decl['--border'], decl['--text'], decl['--muted']], [H.bg, H.panel, H.panel2, H.border, H.text, H.muted])
  assert.equal(decl['--counter-glow'], 'none')
  for (const sv of [H.bg, H.panel, H.panel2]) {
    assert.ok(contrast(H.text, sv) >= 7, `text on ${sv}`)
    assert.ok(contrast(H.muted, sv) >= 4.5, `muted on ${sv}`)
    assert.ok(contrast(H.border, sv) >= 3, `border on ${sv}`)
  }
  // Visibly stronger than plain Light: darker border and muted text.
  const L = SKIN_SURFACES.light
  assert.ok(contrast(H.border, H.bg) > contrast(L.border, L.bg) + 2)
  assert.ok(contrast(H.muted, H.bg) > contrast(L.muted, L.bg))
})

test('every theme: disabled controls (40% opacity) differ visibly from enabled ones', () => {
  // Enabled text vs the same text at 40% over the panel: the two must not look alike (>= 2:1 apart).
  const bad = failures((v, out) => {
    const disabled = mix(v.s.panel, v.s.text, 0.4)
    need(out, `${v.name} enabled vs disabled text`, v.s.text, disabled, 2)
  })
  assert.deepEqual(bad, [])
})

test('custom accent: sampled colours that pass checkCustomAccent stay ≥3:1 on every skin surface and accent2 ≥4.5:1 on panel-2', () => {
  // 64 hex samples across the hue wheel at a few saturations/lightnesses (QA-all-themes-sweep-followups).
  const samples: string[] = []
  for (let h = 0; h < 360; h += 45) {
    for (const s of [55, 75]) {
      for (const l of [38, 48, 58, 68]) {
        const c = (n: number): string => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')
        const a = (h / 60) % 6
        const cVal = (s / 100) * (1 - Math.abs((l / 50) - 1))
        const x = cVal * (1 - Math.abs((a % 2) - 1))
        const m = l / 100 - cVal / 2
        let r = 0,
          g = 0,
          b = 0
        if (a < 1) [r, g, b] = [cVal, x, 0]
        else if (a < 2) [r, g, b] = [x, cVal, 0]
        else if (a < 3) [r, g, b] = [0, cVal, x]
        else if (a < 4) [r, g, b] = [0, x, cVal]
        else if (a < 5) [r, g, b] = [x, 0, cVal]
        else [r, g, b] = [cVal, 0, x]
        samples.push(`#${c((r + m) * 255)}${c((g + m) * 255)}${c((b + m) * 255)}`)
      }
    }
  }
  assert.equal(samples.length, 64)
  // Also probe known good mid accents (narrow window: dark enough on Light, light enough on Gray).
  for (const hex of ['#3b82f6', '#2563eb', '#7c3aed', '#0d9488', '#ca8a04', '#ea580c', '#db2777', '#4f46e5']) {
    if (!samples.includes(hex)) samples.push(hex)
  }
  const accepted = samples.filter((hex) => checkCustomAccent(hex).ok)
  assert.ok(accepted.length >= 4, `expected several accepted samples, got ${accepted.length}`)
  const bad: string[] = []
  for (const hex of accepted) {
    for (const skin of SKINS) {
      const s = SKIN_SURFACES[skin]
      if (contrast(hex, s.panel) < 3 || contrast(hex, s.bg) < 3) bad.push(`${hex} on ${skin} fill`)
      const c = customColorsForSkin(hex, skin)
      if (contrast(c.accent2, s.panel2) < 4.5) bad.push(`${hex} accent2 on ${skin}`)
      if (contrast(c.fg, hex) < 3) bad.push(`${hex} fg on fill`)
    }
  }
  assert.deepEqual(bad, [])
})
