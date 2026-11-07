import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readSource } from './helpers/source'
import { contrast } from '../src/shared/appearance'

const css = readSource(new URL('../src/renderer/src/styles.css', import.meta.url))

function decls(selector: string): Record<string, string> {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const all = [...css.matchAll(new RegExp(`(?:^|\\n)${esc}\\s*\\{([^}]*)\\}`, 'g'))]
  assert.ok(all.length, `${selector} missing`)
  const out: Record<string, string> = {}
  for (const m of all) for (const d of m[1].matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) out[d[1]] = d[2].trim()
  return out
}

const dark = decls(':root')
const light = { ...dark, ...decls(":root[data-theme='light']") }
const surfaces = decls(':root')
const SURFACE_TOKENS = ['--surface-transport', '--surface-arrange', '--surface-mixer', '--surface-lower']

function resolve(theme: Record<string, string>, token: string): string {
  let v = theme[token]
  for (let i = 0; i < 4 && v && v.startsWith('var('); i++) v = theme[v.slice(4, -1).trim()]
  assert.ok(v && v.startsWith('#'), `${token} must resolve to a hex colour`)
  return v
}

test('music surface tokens exist and reuse palette tokens only', () => {
  for (const t of SURFACE_TOKENS) assert.match(surfaces[t] ?? '', /^var\(--(bg|panel|panel-2)\)$/, t)
})

test('music section headers share one class on arrangement, mixer and piano roll', () => {
  for (const f of ['Arrangement', 'Mixer', 'PianoRoll']) {
    const src = readSource(new URL(`../src/renderer/src/components/music/${f}.tsx`, import.meta.url))
    assert.match(src, /<h3 className="music-section-title">/, f)
  }
  assert.match(css, /\.music-section-title\s*\{[^}]*color:\s*var\(--muted\)/)
})

for (const [name, theme] of [['dark', dark], ['light', light]] as const) {
  test(`music surfaces: text and muted text pass WCAG AA on every level (${name})`, () => {
    for (const t of SURFACE_TOKENS) {
      const bg = resolve(theme, t)
      assert.ok(contrast(resolve(theme, '--text'), bg) >= 4.5, `${name} text on ${t}`)
      assert.ok(contrast(resolve(theme, '--muted'), bg) >= 4.5, `${name} muted on ${t}`)
    }
  })
  test(`music surfaces: arrangement, mixer and transport are three distinct levels (${name})`, () => {
    const levels = new Set(['--surface-transport', '--surface-arrange', '--surface-mixer'].map((t) => resolve(theme, t)))
    assert.equal(levels.size, 3)
  })
}
