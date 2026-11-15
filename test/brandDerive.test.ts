import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cleanAppearance, ACCENTS, THEME_MODES, SKIN_SURFACES, HIGH_CONTRAST_SURFACES, HIGH_CONTRAST_LIGHT_SURFACES, contrast, skinBase, type ThemeSkin } from '../src/shared/appearance'
import { BRAND } from '../src/shared/designTokens'
import { deriveBrandGradient } from '../src/shared/brandDerive'

const SKINS = THEME_MODES.filter((m): m is ThemeSkin => m !== 'system')

test('every skin x named accent gives a valid, readable result', () => {
  for (const skin of SKINS)
    for (const accent of ACCENTS) {
      const r = deriveBrandGradient(accent, skin)
      assert.match(r.a, /^#[0-9a-f]{6}$/i)
      assert.match(r.b, /^#[0-9a-f]{6}$/i)
      if (r.mode === 'gradient') {
        const s = SKIN_SURFACES[skin]
        for (const stop of [r.a, r.b]) {
          assert.ok(contrast(stop, s.bg) >= 4.5, `${skin}/${accent} ${stop} on bg`)
          assert.ok(contrast(stop, s.panel) >= 4.5, `${skin}/${accent} ${stop} on panel`)
        }
        assert.notEqual(r.a, r.b)
      }
    }
})

test('a chromatic custom accent is tinted (hue follows the accent)', () => {
  const r = deriveBrandGradient({ custom: '#2fb36b' }, 'mirage')
  assert.equal(r.mode, 'gradient')
  assert.notEqual(r.a, BRAND.pink)
  assert.notEqual(r.b, BRAND.violet)
})

test('graphite named, grey / black / white custom colours keep the default brand', () => {
  assert.deepEqual(deriveBrandGradient('graphite', 'mirage'), { a: BRAND.pink, b: BRAND.violet, mode: 'default' })
  for (const c of ['#808080', '#000000', '#ffffff', '#101010'])
    for (const skin of SKINS) assert.equal(deriveBrandGradient({ custom: c }, skin).mode, 'default', `${c} on ${skin}`)
})

test('high contrast is always one solid colour that reads', () => {
  for (const skin of SKINS)
    for (const accent of ACCENTS) {
      const r = deriveBrandGradient(accent, skin, true)
      assert.equal(r.mode, 'solid')
      assert.equal(r.a, r.b)
      const s = skinBase(skin) === 'light' ? HIGH_CONTRAST_LIGHT_SURFACES : HIGH_CONTRAST_SURFACES
      assert.ok(contrast(r.a, s.bg) >= 3, `${skin}/${accent} ${r.a}`)
    }
})

test('invalid custom input falls back to the default brand', () => {
  assert.equal(deriveBrandGradient({ custom: 'red' }, 'mirage').mode, 'default')
})

test('matchBrandToAccent is kept only when true; old profiles without it keep the house brand', () => {
  assert.equal(cleanAppearance({ theme: 'mirage', accent: 'blue' }).matchBrandToAccent, undefined)
  assert.equal(cleanAppearance({ matchBrandToAccent: false }).matchBrandToAccent, undefined)
  assert.equal(cleanAppearance({ matchBrandToAccent: true }).matchBrandToAccent, true)
})

test('styles.css: the tint reaches mark, wordmark and AI button only; login and the locked Browser reset to the house brand', () => {
  const css = readFileSync(new URL('../src/renderer/src/styles.css', import.meta.url), 'utf8')
  assert.match(css, /:root\[data-brand='match'\] :is\(\.brand-mark, \.brand-wordmark, \.ai-btn\) \{ --brand-a: var\(--brand-tint-a\)/)
  assert.match(css, /:root\[data-brand='match'\] :is\(\.login-screen, \.browser-locked\) :is\(\.brand-mark, \.brand-wordmark, \.ai-btn\) \{ --brand-a: #ff4f9a/)
})
