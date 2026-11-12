import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
// @ts-expect-error plain .mjs script
import { buildCreditsRow, checkContentManifest, formatModificationsLabel, loadCreditsCapability } from '../scripts/content/manifest-check.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const fixtures = join(root, 'test/fixtures/content-manifest')
const allowlist = join(root, 'docs/content/licence-allowlist.json')
const attributionSpec = join(root, 'docs/spec/ATTRIBUTION.md')
const creditsHelp = join(root, 'docs/help/credits.md')

function parseFixtureCreditsList(md: string) {
  const start = md.indexOf('```json')
  const end = md.indexOf('```', start + 7)
  assert.ok(start >= 0 && end > start, 'ATTRIBUTION.md fixture JSON fence missing')
  return JSON.parse(md.slice(start + 7, end).trim()) as {
    creditsCapability: boolean
    rows: Array<{
      id: string
      licenceId: string
      licenceUrl: string
      attribution: string
      modifications: string[]
      modificationsLabel: string
    }>
  }
}

test('creditsCapability flag is true in ATTRIBUTION.md', () => {
  assert.equal(loadCreditsCapability(attributionSpec), true)
})

test('fixture CC BY credits list includes licence links and BY ids', () => {
  const list = parseFixtureCreditsList(readFileSync(attributionSpec, 'utf8'))
  assert.equal(list.creditsCapability, true)
  assert.ok(list.rows.length >= 2)
  for (const row of list.rows) {
    assert.match(row.licenceId, /^CC-BY-/)
    assert.match(row.licenceUrl, /^https:\/\/creativecommons\.org\//)
    assert.ok(row.attribution.trim().length > 0)
    assert.ok(row.modifications.length >= 1)
    assert.ok(row.modificationsLabel.includes('·') || row.modificationsLabel.length > 0)
  }
  const salamander = list.rows.find((r) => r.id === 'fixture-salamander-c4')
  assert.ok(salamander)
  assert.equal(salamander!.licenceUrl, 'https://creativecommons.org/licenses/by/3.0/')
})

test('help credits page shows fixture BY row with licence link', () => {
  const help = readFileSync(creditsHelp, 'utf8')
  assert.match(help, /Salamander Grand Piano/)
  assert.match(help, /creativecommons\.org\/licenses\/by\/3\.0\//)
  assert.match(help, /Trimmed · Resampled · Converted to FLAC/)
  assert.match(help, /Meta Oculus Audio Pack/)
  assert.match(help, /creativecommons\.org\/licenses\/by\/4\.0\//)
})

test('modification notices map trim/resample/FLAC', () => {
  assert.equal(
    formatModificationsLabel(['trim', 'resample', 'convert to FLAC']),
    'Trimmed · Resampled · Converted to FLAC'
  )
  const row = buildCreditsRow({
    creator: 'Alexander Holm',
    publisher: 'Salamander Grand Piano',
    library: 'Salamander Grand Piano',
    originalFilename: 'C4v8.wav',
    licenceName: 'Creative Commons Attribution 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0/',
    licenceId: 'CC-BY-3.0',
    attribution: 'Salamander Grand Piano by Alexander Holm (CC BY 3.0)',
    modifications: ['trim', 'resample', 'convert to FLAC'],
    originalUrl: 'https://example.invalid'
  })
  assert.equal(row.author, 'Alexander Holm — Salamander Grand Piano')
  assert.match(row.title, /C4v8\.wav/)
  assert.equal(row.licenceUrl, 'https://creativecommons.org/licenses/by/3.0/')
  assert.equal(row.modificationsLabel, 'Trimmed · Resampled · Converted to FLAC')
})

test('content:manifest-check refuses BY without credits capability then passes with flag', () => {
  const fail = checkContentManifest({
    root: join(fixtures, 'cc-by'),
    allowlistPath: allowlist,
    requireApproved: true,
    requireCreditsCapability: true,
    creditsCapability: false
  })
  assert.equal(fail.ok, false, JSON.stringify(fail.problems))
  assert.equal(fail.problems.some((p: { code: string }) => p.code === 'credits-capability'), true)

  const pass = checkContentManifest({
    root: join(fixtures, 'cc-by'),
    allowlistPath: allowlist,
    requireApproved: true,
    requireCreditsCapability: true,
    creditsCapability: true
  })
  assert.equal(pass.ok, true, JSON.stringify(pass.problems))
  const row = buildCreditsRow(
    JSON.parse(readFileSync(join(fixtures, 'cc-by/manifest.json'), 'utf8')).files[0]
  )
  assert.match(row.licenceUrl, /creativecommons\.org\/licenses\/by\/3\.0\//)
  assert.equal(row.modificationsLabel, 'Trimmed · Resampled · Converted to FLAC')
})

test('npm run content:manifest-check quotes credits-capability fail then pass', () => {
  const run = (extra: string[]) =>
    spawnSync(
      'npm',
      ['run', 'content:manifest-check', '--', '--root', join(fixtures, 'cc-by'), '--require-approved', ...extra],
      { cwd: root, encoding: 'utf8', shell: true }
    )

  const fail = run(['--require-credits-capability', '--credits-capability', 'false'])
  assert.equal(fail.status, 1, fail.stdout + fail.stderr)
  assert.match(fail.stdout, /FAIL: content licence manifest/)
  assert.match(fail.stdout, /credits-capability/)

  const pass = run(['--require-credits-capability', '--credits-capability', 'true'])
  assert.equal(pass.status, 0, pass.stdout + pass.stderr)
  assert.match(pass.stdout, /OK: content licence manifest/)
})
