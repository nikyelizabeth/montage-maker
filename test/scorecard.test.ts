import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
// @ts-expect-error plain .mjs script
import { collectEvidence } from '../scripts/scorecard/evidence.mjs'
// @ts-expect-error plain .mjs script
import { evaluateGates, summarise } from '../scripts/scorecard/evaluate.mjs'
// @ts-expect-error plain .mjs script
import { renderScorecard } from '../scripts/scorecard/render.mjs'
// @ts-expect-error plain .mjs script
import { runScorecard } from '../scripts/scorecard/index.mjs'

function fixture(run: (root: string) => void) {
  const root = mkdtempSync(path.join(tmpdir(), 'mm-scorecard-'))
  try {
    run(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

function put(root: string, rel: string, body: string | object) {
  const abs = path.join(root, ...rel.split('/'))
  mkdirSync(path.dirname(abs), { recursive: true })
  writeFileSync(abs, typeof body === 'string' ? body : JSON.stringify(body, null, 2) + '\n')
}

test('missing evidence yields UNKNOWN, never invented PASS', () => {
  fixture((root) => {
    mkdirSync(path.join(root, 'planning', 'legal'), { recursive: true })
    const ev = collectEvidence(root)
    const rows = evaluateGates(ev)
    const byId = Object.fromEntries(rows.map((r: { id: string }) => [r.id, r]))
    assert.equal(byId['A-unit-tests'].status, 'UNKNOWN')
    assert.equal(byId['A-qa-ui-failures'].status, 'UNKNOWN')
    assert.equal(byId['A-rt-128-overruns'].status, 'UNKNOWN')
    assert.equal(byId['A-3462i-reference'].status, 'UNKNOWN')
    assert.equal(byId['B-signed-build'].status, 'UNKNOWN')
    assert.equal(byId['B-legal-public-release-ok'].status, 'FAIL')
    assert.equal(byId['C-owner-authorisation'].status, 'FAIL')
    assert.match(byId['C-owner-authorisation'].value, /not authorised/)
    const counts = summarise(rows)
    assert.equal(counts.PASS, 0)
  })
})

test('npm test + RT soak + defects evaluate PASS/FAIL from files only', () => {
  fixture((root) => {
    put(root, 'planning/scorecard-evidence/npm-test.json', { date: '2026-11-10', fail: 0, pass: 12 })
    put(root, 'docs/benchmarks/rt-soak-1h128-latest.json', {
      date: '2026-11-09',
      frames: 128,
      seconds: 3600,
      overruns: 0,
      misses: 0,
      quiet: true
    })
    put(root, 'planning/scorecard-evidence/open-defects.json', { date: '2026-11-10', p0: 1, p1: 0 })
    const rows = evaluateGates(collectEvidence(root))
    const byId = Object.fromEntries(rows.map((r: { id: string }) => [r.id, r]))
    assert.equal(byId['A-unit-tests'].status, 'PASS')
    assert.equal(byId['A-rt-128-overruns'].status, 'PASS')
    assert.equal(byId['A-open-defects'].status, 'FAIL')
    assert.match(byId['A-open-defects'].value, /P0=1/)
  })
})

test('3462i: PARTIAL steps fail the 1.0 every-step-PASS bar', () => {
  fixture((root) => {
    put(root, 'planning/app/shots/combined-e2e-journey.json', {
      steps: {
        '1': { verdict: 'PASS' },
        '2': { verdict: 'PARTIAL' },
        '3': { verdict: 'PASS' },
        '4': { verdict: 'PASS' },
        '5': { verdict: 'PASS' },
        '6': { verdict: 'PARTIAL' },
        '7': { verdict: 'PASS' }
      },
      results: [{ step: 1, pass: true }, { step: 2, pass: true }]
    })
    const rows = evaluateGates(collectEvidence(root))
    const byId = Object.fromEntries(rows.map((r: { id: string }) => [r.id, r]))
    assert.equal(byId['A-3462i-reference'].status, 'FAIL')
    assert.match(byId['A-3462i-reference'].value, /2:PARTIAL/)
    assert.equal(byId['A-video-reference-steps'].status, 'FAIL')
  })
})

test('qa:ui results.json counts high fails; nightly matrix required for all-themes', () => {
  fixture((root) => {
    put(root, 'planning/app/shots/qa-ui/results.json', [
      { stage: 'a11y', id: 'axe x', status: 'fail', severity: 'high' },
      { stage: 'visual', id: 'v', status: 'pass', severity: 'info' },
      { stage: 'lint', id: 'l', status: 'untested', severity: 'high' }
    ])
    let rows = evaluateGates(collectEvidence(root))
    let byId = Object.fromEntries(rows.map((r: { id: string }) => [r.id, r]))
    assert.equal(byId['A-qa-ui-failures'].status, 'FAIL')
    assert.equal(byId['A-qa-ui-all-themes'].status, 'UNKNOWN')

    put(root, 'planning/scorecard-evidence/qa-ui-matrix.json', {
      date: '2026-11-10',
      matrix: 'nightly',
      failHigh: 0
    })
    rows = evaluateGates(collectEvidence(root))
    byId = Object.fromEntries(rows.map((r: { id: string }) => [r.id, r]))
    assert.equal(byId['A-qa-ui-all-themes'].status, 'PASS')
  })
})

test('owner authorisation needs both legal flags', () => {
  fixture((root) => {
    mkdirSync(path.join(root, 'planning', 'legal'), { recursive: true })
    put(root, 'planning/legal/PUBLIC-RELEASE-OK', 'ok\n')
    let byId = Object.fromEntries(evaluateGates(collectEvidence(root)).map((r: { id: string }) => [r.id, r]))
    assert.equal(byId['B-legal-public-release-ok'].status, 'PASS')
    assert.equal(byId['C-owner-authorisation'].status, 'FAIL')

    put(root, 'planning/legal/OWNER-AUTHORISED-RELEASE', 'yes\n')
    byId = Object.fromEntries(evaluateGates(collectEvidence(root)).map((r: { id: string }) => [r.id, r]))
    assert.equal(byId['C-owner-authorisation'].status, 'PASS')
    assert.equal(byId['C-owner-authorisation'].value, 'authorised')
  })
})

test('renderScorecard includes three sections; runScorecard writes the file', () => {
  fixture((root) => {
    mkdirSync(path.join(root, 'planning', 'legal'), { recursive: true })
    put(root, 'planning/scorecard-evidence/npm-test.json', { date: '2026-11-10T00:00:00Z', fail: 2, pass: 10 })
    const { outPath, markdown, counts } = runScorecard({
      root,
      out: path.join(root, 'planning', 'replan', 'SCORECARD.md'),
      generatedAt: '2026-11-10T00:00:00.000Z'
    })
    const text = readFileSync(outPath, 'utf8')
    assert.equal(text, markdown)
    assert.match(text, /## A\. Engineering readiness/)
    assert.match(text, /## B\. Public-release readiness/)
    assert.match(text, /## C\. Owner authorisation/)
    assert.match(text, /\*\*UNKNOWN\*\*/)
    assert.match(text, /npm test fail count/)
    assert.match(text, /not authorised/)
    assert.ok(counts.UNKNOWN >= 1)
    assert.ok(counts.FAIL >= 1)
  })
})

test('malformed JSON is treated as missing (UNKNOWN), not a crash', () => {
  fixture((root) => {
    put(root, 'planning/scorecard-evidence/npm-test.json', '{ not json')
    put(root, 'docs/benchmarks/rt-soak-1h128-latest.json', { date: 'x', frames: 64, overruns: 0 })
    const ev = collectEvidence(root)
    assert.equal(ev.npmTest, null)
    assert.equal(ev.rtSoak128, null)
    const byId = Object.fromEntries(evaluateGates(ev).map((r: { id: string }) => [r.id, r]))
    assert.equal(byId['A-unit-tests'].status, 'UNKNOWN')
    assert.equal(byId['A-rt-128-overruns'].status, 'UNKNOWN')
  })
})
