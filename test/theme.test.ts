import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { THEME, THEME_CSS_VAR, WINDOW_BACKGROUND, type ThemeKey } from '../src/shared/theme'

const css = readFileSync(new URL('../src/renderer/src/styles.css', import.meta.url), 'utf8')
const root = /:root\s*\{([^}]*)\}/.exec(css)![1]

test('every theme constant equals the :root custom property in styles.css', () => {
  for (const key of Object.keys(THEME) as ThemeKey[]) {
    const m = new RegExp(`--${THEME_CSS_VAR[key]}:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(root)
    assert.ok(m, `--${THEME_CSS_VAR[key]} missing in styles.css`)
    assert.equal(m![1].toLowerCase(), THEME[key], key)
  }
})

test('every colour custom property in :root has a theme constant', () => {
  const names = [...root.matchAll(/--([a-z0-9-]+):\s*#[0-9a-fA-F]{6}\s*;/g)].map((m) => m[1]).sort()
  assert.deepEqual(names, Object.values(THEME_CSS_VAR).sort())
})

test('window background is the page background, and no main file keeps the literal', () => {
  assert.equal(WINDOW_BACKGROUND, THEME.bg)
  for (const f of ['index.ts', 'monitorWindows.ts', 'workspaceWindows.ts', 'pickerPage.ts']) {
    const src = readFileSync(new URL(`../src/main/${f}`, import.meta.url), 'utf8')
    assert.ok(!src.includes('#0f1115'), f)
  }
})
