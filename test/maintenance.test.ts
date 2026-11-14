import test from 'node:test'
import assert from 'node:assert/strict'
// @ts-ignore plain ESM helper
import * as m from '../scripts/maintenance/lib.mjs'

test('parseVersion handles tag prefixes and rejects prereleases', () => {
  assert.deepEqual(m.parseVersion('v1.2.3'), [1, 2, 3])
  assert.deepEqual(m.parseVersion('n6.1.1'), [6, 1, 1])
  assert.deepEqual(m.parseVersion('release-3.0.5'), [3, 0, 5])
  assert.deepEqual(m.parseVersion('9.0'), [9, 0, 0])
  assert.equal(m.parseVersion('1.2.3-beta.1'), null)
  assert.equal(m.parseVersion('c24e06c2e184'), null)
})

test('bumpKind classifies major/minor/patch/none', () => {
  assert.equal(m.bumpKind('1.2.3', '2.0.0'), 'major')
  assert.equal(m.bumpKind('1.2.3', '1.3.0'), 'minor')
  assert.equal(m.bumpKind('1.2.3', '1.2.4'), 'patch')
  assert.equal(m.bumpKind('1.2.3', '1.2.3'), 'none')
  assert.equal(m.bumpKind('1.10.0', '1.9.0'), 'none')
})

test('bestUpdate never crosses the major, patch stays within minor, skips prereleases', () => {
  const v = ['45.2.3', '45.2.9', '45.3.1', '45.4.0-beta.1', '46.0.0', '44.9.9']
  assert.equal(m.bestUpdate('45.2.3', v, 'patch'), '45.2.9')
  assert.equal(m.bestUpdate('45.2.3', v, 'minor'), '45.3.1')
  assert.equal(m.bestUpdate('45.3.1', v, 'minor'), null)
  assert.equal(m.bestUpdate('46.0.0', v, 'minor'), null)
})

test('parseOutdated + planUpdates: majors are never planned', () => {
  const rows = m.parseOutdated({
    react: { current: '18.2.0', wanted: '18.3.1', latest: '19.0.0', type: 'dependencies' },
    zod: { current: '3.22.0', wanted: '3.23.8', latest: '3.23.8', type: 'dependencies' },
    ghost: { wanted: '1.0.0', latest: '2.0.0' },
  })
  assert.deepEqual(rows.map((r: any) => [r.name, r.kind]), [['react', 'major'], ['zod', 'minor']])
  const versions = { react: ['18.2.0', '18.3.1', '19.0.0'], zod: ['3.22.0', '3.22.4', '3.23.8'] }
  assert.deepEqual(m.planUpdates(rows, versions, 'patch').map((p: any) => `${p.name}@${p.to}`), ['zod@3.22.4'])
  assert.deepEqual(m.planUpdates(rows, versions, 'minor').map((p: any) => `${p.name}@${p.to}`), ['react@18.3.1', 'zod@3.23.8'])
})

test('applyToPackageJson keeps prefix and formatting, reports missing', () => {
  const text = '{\n  "dependencies": {\n    "zod": "^3.22.0",\n    "@scope/pkg": "~1.0.0"\n  }\n}\n'
  const r = m.applyToPackageJson(text, [{ name: 'zod', to: '3.23.8' }, { name: '@scope/pkg', to: '1.0.4' }, { name: 'nope', to: '1.0.0' }])
  assert.equal(r.text, '{\n  "dependencies": {\n    "zod": "^3.23.8",\n    "@scope/pkg": "~1.0.4"\n  }\n}\n')
  assert.deepEqual(r.missing, ['nope'])
})

test('parseAudit sorts by severity', () => {
  const a = m.parseAudit({ vulnerabilities: { b: { severity: 'low', fixAvailable: true }, a: { severity: 'high', fixAvailable: { name: 'a', version: '2.0.0', isSemVerMajor: true } }, c: { severity: 'critical', fixAvailable: false } } })
  assert.deepEqual(a.map((x: any) => x.name), ['c', 'a', 'b'])
  assert.equal(a[1].fixAvailable, 'a@2.0.0 (major)')
})

test('latestTag picks highest stable matching tag', () => {
  assert.deepEqual(m.latestTag(['n6.1.1', 'n7.0', 'n7.0.2', 'n7.1-dev', 'snapshot', 'n10.0'], /^n\d+\.\d+(\.\d+)?$/), { tag: 'n10.0', version: '10.0.0' })
  assert.equal(m.latestTag(['foo']), null)
})

test('parseJuceVersion + pinnedLibs + pinStatus', () => {
  assert.equal(m.parseJuceVersion('#define JUCE_MAJOR_VERSION      9\n#define JUCE_MINOR_VERSION      0\n#define JUCE_BUILDNUMBER 5\n'), '9.0.5')
  const libs = m.pinnedLibs({
    ffmpeg: { version: '6.1.1', tag: 'n6.1.1' },
    libraries: [
      { id: 'x264', version: 'c24e06c2e184345ceb33eb20a15d1024d9fd3497', url: 'https://github.com/mirror/x264/archive/c24.tar.gz' },
      { id: 'svt-av1', version: '1.8.0', url: 'https://gitlab.com/AOMediaCodec/SVT-AV1/-/archive/v1.8.0/SVT-AV1-v1.8.0.tar.gz' },
      { id: 'nv', version: '12.1.14.0', url: 'https://github.com/FFmpeg/nv-codec-headers/releases/download/x.tar.gz' },
    ],
  })
  const by = Object.fromEntries(libs.map((l: any) => [l.id, l]))
  assert.equal(by.x264.repo, null)
  assert.deepEqual(by['svt-av1'].repo, { host: 'gitlab.com', path: 'AOMediaCodec/SVT-AV1' })
  assert.equal(by.nv.checkable, false)
  assert.equal(by.ffmpeg.repo.path, 'FFmpeg/FFmpeg')
  assert.equal(m.pinStatus('1.8.0', '2.0.0'), 'major')
  assert.equal(m.pinStatus('1.8.0', null), 'unknown')
  assert.equal(m.pinStatus('1.8.0', '1.8.0'), 'current')
})

test('renderReport and taskFileText produce the expected sections and headers', () => {
  const md = m.renderReport({
    date: '2026-11-12',
    outdated: m.parseOutdated({ a: { current: '1.0.0', latest: '1.0.1' }, b: { current: '1.0.0', latest: '2.0.0' } }),
    audit: [],
    pins: [{ id: 'juce', version: '9.0.5', latest: null, status: 'unknown' }],
    tasks: [],
    errors: ['x: timeout'],
    metrics: { typecheck_ms: 1000, build_ms: 2000, test_ms: 3000, bundle_main_bytes: 100, bundle_preload_bytes: 50, bundle_renderer_bytes: 200 },
    budgets: { typecheck_ms: 1300, build_ms: 2600, test_ms: 3900, bundle_main_bytes: 130, bundle_preload_bytes: 65, bundle_renderer_bytes: 260 },
    metricWarnings: [],
    checkHealth: { windowDays: 7, sampleCount: 2, slowest: [{ check: 'qa-ui', maxMs: 90000, runs: 1 }], quarantineCandidates: [] },
    retirement: [{ file: '162-qa-run.mjs', owner: '162-qa-run', retireAfter: '1.6.2' }],
  })
  assert.match(md, /# MAINT report 2026-11-12/)
  assert.match(md, /## Build \/ iteration metrics/)
  assert.match(md, /## Check harness health/)
  assert.match(md, /## Retirement candidates/)
  assert.match(md, /## Patch updates[\s\S]*\| a \| 1\.0\.0 \| 1\.0\.1/)
  assert.match(md, /## Major updates[\s\S]*\| b \| 1\.0\.0 \| 2\.0\.0/)
  assert.match(md, /- x: timeout/)
  const t = m.taskFileText({ id: 'MAINT-b-2.0.0', title: 'Upgrade b', kind: 'major', from: '1.0.0', to: '2.0.0', why: 'w' })
  assert.match(t, /^# Task\n\nStatus: queued/)
  assert.match(t, /Lane: A/)
  assert.match(t, /Release: next/)
})

test('median, growth, budgets, bundle summarise, check-stats, retirement', () => {
  assert.equal(m.median([1, 3, 2]), 2)
  assert.equal(m.median([1, 2, 3, 4]), 2.5)
  assert.equal(m.growthPct(130, 100), 30)
  const budgets = m.mergeBudgets(null, { typecheck_ms: 1000, build_ms: 2000, test_ms: 3000, bundle_main_bytes: 10, bundle_preload_bytes: 20, bundle_renderer_bytes: 30 })
  assert.equal(budgets.typecheck_ms, 1300)
  const bundles = m.summariseBundleSizes({
    'main/index.js': 1000,
    'preload/index.js': 200,
    'renderer/index.html': 50,
    'renderer/assets/index-AbCdEf.js': 5000,
    'renderer/assets/ui-XyZ123.css': 100,
  })
  assert.equal(bundles.main, 1000)
  assert.equal(bundles.preload, 200)
  assert.equal(bundles.renderer, 5150)
  assert.equal(bundles.rendererEntries['index.js'], 5000)
  const rows = m.parseCheckStatsLines('{"ts":"2026-11-13T00:00:00.000Z","check":"a","ms":100,"result":"fail","retried":false}\n{"ts":"2026-11-13T00:01:00.000Z","check":"a","ms":120,"result":"pass","retried":true}\n{"ts":"2026-11-13T00:02:00.000Z","check":"a","ms":110,"result":"pass","retried":true}\n{"ts":"2026-11-13T00:03:00.000Z","check":"a","ms":105,"result":"pass","retried":true}\n{"ts":"2026-11-13T00:04:00.000Z","check":"b","ms":9000,"result":"pass","retried":false}\n')
  const sum = m.summarizeCheckStats(rows, { now: Date.parse('2026-11-13T12:00:00.000Z'), days: 7 })
  assert.equal(sum.slowest[0].check, 'b')
  assert.equal(sum.quarantineCandidates[0].check, 'a')
  assert.equal(sum.quarantineCandidates[0].passAfterRetry, 3)
  assert.deepEqual(m.latestPublished(['v1.6.9', 'v1.6.10', 'other']), '1.6.10')
  const retire = m.retirementCandidates([
    { kind: 'oneoff', owner: 'old', retireAfter: '1.6.2', file: 'old.mjs' },
    { kind: 'oneoff', owner: 'future', retireAfter: '1.9.0', file: 'future.mjs' },
    { kind: 'regression', owner: 'keep', retireAfter: 'never', file: 'keep.mjs' },
  ], '1.6.10')
  assert.deepEqual(retire.map((r: { file: string }) => r.file), ['old.mjs'])
})

test('temp prune: only our exact prefixes, older than 48 h, never a live owner', () => {
  const now = Date.parse('2026-11-12T12:00:00Z')
  const H = 3600 * 1000
  const e = (name: string, ageH: number, isDir = true) => ({ name, isDir, newestMs: now - ageH * H })
  assert.ok(m.isOwnTempName('mm-qa-results-AbC123'))
  assert.ok(m.isOwnTempName('mm-h1/fresh-20261110010101'))
  assert.ok(!m.isOwnTempName('mm-h1'), 'the mm-h1 root itself is never deleted')
  assert.ok(!m.isOwnTempName('mm-qa-'), 'a bare prefix is not a match')
  assert.ok(!m.isOwnTempName('mm-h1/a/b'))
  assert.ok(!m.isOwnTempName('mmx-qa-1') && !m.isOwnTempName('chrome_url_fetcher_1') && !m.isOwnTempName('npm-1234-abcd') && !m.isOwnTempName('electron-builder-1'))
  const plan = m.planTempPrune([
    e('mm-qa-results-old', 72), e('mm-qa-results-new', 1), e('mm-h1/fresh-old', 100), e('mm-h1/fresh-live', 100),
    e('mm-coldstart-x', 49), e('mm-eb-y', 47.9), e('not-ours-old', 500), e('mm-drill-file', 500, false), e('npm-cache-old', 900),
  ], { now, isLive: (n: string) => n === 'mm-h1/fresh-live' })
  assert.deepEqual([...plan.prune].sort(), ['mm-coldstart-x', 'mm-h1/fresh-old', 'mm-qa-results-old'])
  assert.deepEqual(plan.kept.map((k: { name: string; reason: string }) => `${k.name}:${k.reason}`).sort(), ['mm-eb-y:recent', 'mm-h1/fresh-live:live owner', 'mm-qa-results-new:recent'])
})
