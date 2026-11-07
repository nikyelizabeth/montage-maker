import test from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error plain .mjs script
import { buildComponents, toCycloneDx, nameOf } from '../scripts/sbom.mjs'

const lock = {
  packages: {
    '': { name: 'app' },
    'node_modules/a': { version: '1.0.0', license: 'MIT', integrity: 'sha512-AAAA' },
    'node_modules/@s/b': { version: '2.0.0', license: 'GPL-3.0-only' },
    'node_modules/c': { version: '3.0.0' },
    'node_modules/d': { version: '1.0.0', license: 'AGPL-3.0', dev: true },
    'node_modules/ffmpeg-static': { version: '5.3.0', license: 'GPL-3.0-or-later' }
  }
}

test('sbom: flags unreviewed production copyleft/unknown, ignores dev and allowlisted', () => {
  const { components, problems } = buildComponents(lock)
  assert.equal(components.length, 5)
  assert.deepEqual(problems.sort(), ['@s/b@2.0.0: GPL-3.0-only', 'c@3.0.0: UNKNOWN'])
})

test('sbom: CycloneDX output shape and nameOf nesting', () => {
  const { components } = buildComponents(lock)
  const bom = toCycloneDx(components)
  assert.equal(bom.bomFormat, 'CycloneDX')
  const a = bom.components.find((c: any) => c.name === 'a')
  assert.equal(a.purl, 'pkg:npm/a@1.0.0')
  assert.equal(a.hashes[0].alg, 'SHA-512')
  assert.equal(bom.components.find((c: any) => c.name === 'd').scope, 'excluded')
  assert.equal(nameOf('node_modules/x/node_modules/@y/z'), '@y/z')
})
