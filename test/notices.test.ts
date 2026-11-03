import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { NOTICES, NOTICE_PACKAGES } from '../src/shared/notices'

test('every shipped dependency has a third-party notice', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const names = new Set(NOTICES.map((n) => n.name))
  const shipped = [...Object.keys(pkg.dependencies), 'electron', 'react', 'react-dom']
  for (const dep of shipped) {
    const n = NOTICE_PACKAGES[dep]
    assert.ok(n, `no notice mapping for ${dep}`)
    assert.ok(names.has(n), `notice "${n}" missing for ${dep}`)
  }
  for (const n of NOTICES) assert.ok(n.licence && n.source && n.use, n.name)
})
