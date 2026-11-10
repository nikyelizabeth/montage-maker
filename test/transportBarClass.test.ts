import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// FIX-qa-ui-unattributed-baseline-rows: the music meter segments once used `.transport-bar`, the class of the Video
// transport button group (components/TransportBar.tsx), so every Video transport was drawn at opacity 0.22.
const css = readFileSync('src/renderer/src/styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }))

test('no rule targeting the Video .transport-bar group dims or narrows it', () => {
  const own = rules.filter((r) => r.sel.split(',').some((s) => /\.transport-bar(?![\w-])[^ >+~]*$/.test(s.trim())))
  assert.ok(own.length > 0, 'expected the .transport-bar group rules')
  for (const r of own) {
    assert.doesNotMatch(r.body, /opacity\s*:/, `${r.sel} sets opacity`)
    assert.doesNotMatch(r.body, /(^|;|\s)width\s*:\s*8px/, `${r.sel} sets an 8px width`)
  }
})

test('music meter segments use their own class', () => {
  const tsx = readFileSync('src/renderer/src/components/music/TransportBar.tsx', 'utf8')
  assert.match(tsx, /transport-meter-bar z-/)
  assert.doesNotMatch(tsx, /className=\{`transport-bar /)
  assert.ok(rules.some((r) => r.sel === '.transport-meter-bar' && /opacity:\s*var\(--meter-off\)/.test(r.body)))
})

test('--meter-off (idle meter opacity) is defined on the base theme and on the Light theme', () => {
  // Every other theme inherits the base :root value; Light overrides it (3462h1a).
  assert.ok(
    rules.some((r) => r.sel === ':root' && /--meter-off:\s*0\.22\b/.test(r.body)),
    'base :root must define --meter-off: 0.22'
  )
  assert.ok(
    rules.some((r) => r.sel === ":root[data-theme='light']" && /--meter-off:\s*0\.5\b/.test(r.body)),
    "Light theme must define --meter-off"
  )
})
