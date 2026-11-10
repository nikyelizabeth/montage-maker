// Read-only evidence loaders for the release-readiness scorecard.
// Never invent values: missing/unparseable → null (caller maps to UNKNOWN).
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

/** @param {string} root @param {string} rel */
export function relPath(root, rel) {
  return path.join(root, ...rel.split('/'))
}

/** @param {string} filePath */
export function fileDate(filePath) {
  try {
    return statSync(filePath).mtime.toISOString()
  } catch {
    return null
  }
}

/** @param {string} filePath */
export function readJson(filePath) {
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'))
  } catch {
    return null
  }
}

/** @param {string} root @param {string[]} candidates relative paths */
export function firstExisting(root, candidates) {
  for (const rel of candidates) {
    const abs = relPath(root, rel)
    if (existsSync(abs)) return { abs, rel: rel.replace(/\\/g, '/') }
  }
  return null
}

/** @param {string} root */
export function loadNpmTest(root) {
  const hit = firstExisting(root, [
    'planning/scorecard-evidence/npm-test.json',
    'planning/reports/npm-test-summary.json'
  ])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data || typeof data.fail !== 'number') return null
  return {
    path: hit.rel,
    date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
    fail: data.fail,
    pass: typeof data.pass === 'number' ? data.pass : null
  }
}

/** @param {string} root */
export function loadQaUi(root) {
  const hit = firstExisting(root, ['planning/app/shots/qa-ui/results.json'])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!Array.isArray(data)) return null
  let fail = 0
  let failHigh = 0
  let untestedHigh = 0
  for (const row of data) {
    const sev = String(row?.severity ?? 'info').toLowerCase()
    const status = String(row?.status ?? '').toLowerCase()
    if (status === 'fail') {
      fail += 1
      if (sev === 'high' || sev === 'critical') failHigh += 1
    }
    if (status === 'untested' && (sev === 'high' || sev === 'critical')) untestedHigh += 1
  }
  return {
    path: hit.rel,
    date: fileDate(hit.abs),
    total: data.length,
    fail,
    failHigh,
    untestedHigh
  }
}

/** @param {string} root */
export function loadQaUiMatrix(root) {
  const hit = firstExisting(root, [
    'planning/scorecard-evidence/qa-ui-matrix.json',
    'planning/reports/qa-ui-matrix.json'
  ])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data || typeof data.matrix !== 'string') return null
  return {
    path: hit.rel,
    date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
    matrix: data.matrix,
    failHigh: typeof data.failHigh === 'number' ? data.failHigh : null,
    fail: typeof data.fail === 'number' ? data.fail : null
  }
}

/** @param {string} root */
export function loadRtSoak128(root) {
  const hit = firstExisting(root, [
    'docs/benchmarks/rt-soak-1h128-latest.json',
    'planning/scorecard-evidence/rt-soak-1h128.json'
  ])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data || data.frames !== 128 || typeof data.overruns !== 'number') return null
  const seconds = typeof data.seconds === 'number' ? data.seconds : null
  const overrunsPerHour =
    seconds && seconds > 0 ? (data.overruns * 3600) / seconds : data.overruns
  return {
    path: hit.rel,
    date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
    frames: 128,
    seconds,
    overruns: data.overruns,
    overrunsPerHour,
    misses: typeof data.misses === 'number' ? data.misses : null,
    quiet: data.quiet === true
  }
}

/** @param {string} root */
export function loadReferenceProduction(root) {
  const hit = firstExisting(root, ['planning/app/shots/combined-e2e-journey.json'])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data || typeof data.steps !== 'object' || data.steps === null) return null
  /** @type {Record<string, string>} */
  const steps = {}
  for (const [k, v] of Object.entries(data.steps)) {
    const verdict = typeof v === 'string' ? v : v?.verdict
    if (typeof verdict === 'string') steps[k] = verdict.toUpperCase()
  }
  if (!Object.keys(steps).length) return null
  const results = Array.isArray(data.results) ? data.results : []
  const checksTotal = results.length
  const checksPass = results.filter((r) => r && r.pass === true).length
  return {
    path: hit.rel,
    date: fileDate(hit.abs),
    steps,
    checksPass,
    checksTotal
  }
}

/** @param {string} root @param {string} name */
function loadStatusJson(root, name) {
  const hit = firstExisting(root, [
    `planning/scorecard-evidence/${name}.json`,
    `planning/reports/${name}.json`
  ])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data || typeof data.status !== 'string') return null
  return {
    path: hit.rel,
    date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
    status: data.status.toLowerCase()
  }
}

/** @param {string} root */
export function loadSignedBuild(root) {
  return loadStatusJson(root, 'signed-build')
}

/** @param {string} root */
export function loadUpdatePath(root) {
  return loadStatusJson(root, 'update-path')
}

/** @param {string} root */
export function loadCiStatus(root) {
  return loadStatusJson(root, 'ci-status')
}

/** @param {string} root */
export function loadCrashSafeSave(root) {
  const hit = firstExisting(root, [
    'planning/scorecard-evidence/crash-safe-save.json',
    'planning/reports/crash-safe-save.json'
  ])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data || typeof data.passRate !== 'number') return null
  const passRate = data.passRate > 1 ? data.passRate / 100 : data.passRate
  return {
    path: hit.rel,
    date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
    passRate
  }
}

/** @param {string} root */
export function loadOpenDefects(root) {
  const hit = firstExisting(root, [
    'planning/scorecard-evidence/open-defects.json',
    'planning/reports/open-defects.json'
  ])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data || typeof data.p0 !== 'number' || typeof data.p1 !== 'number') return null
  return {
    path: hit.rel,
    date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
    p0: data.p0,
    p1: data.p1
  }
}

/** @param {string} root */
export function loadPlatformMatrix(root) {
  const hit = firstExisting(root, [
    'planning/scorecard-evidence/platform-matrix.json',
    'planning/reports/platform-matrix.json'
  ])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data) return null
  const norm = (v) => (typeof v === 'string' ? v.toLowerCase() : 'untested')
  return {
    path: hit.rel,
    date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
    windows: norm(data.windows),
    macos: norm(data.macos),
    linux: norm(data.linux)
  }
}

/** @param {string} root */
export function loadRealDeviceAudio(root) {
  const hit = firstExisting(root, [
    'planning/scorecard-evidence/real-device-audio.json',
    'planning/reports/real-device-audio.json'
  ])
  if (!hit) return null
  const data = readJson(hit.abs)
  if (!data || typeof data.overruns !== 'number') return null
  return {
    path: hit.rel,
    date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
    device: typeof data.device === 'string' ? data.device : 'unknown',
    frames: typeof data.frames === 'number' ? data.frames : null,
    overruns: data.overruns
  }
}

/** @param {string} root */
export function loadLegalFlags(root) {
  const flags = {
    publicReleaseOk: existsSync(relPath(root, 'planning/legal/PUBLIC-RELEASE-OK')),
    ownerAuthorised: existsSync(relPath(root, 'planning/legal/OWNER-AUTHORISED-RELEASE')),
    asioExecuted: existsSync(relPath(root, 'planning/legal/ASIO-EXECUTED')),
    publicDistributionNote: existsSync(relPath(root, 'planning/legal/PUBLIC-DISTRIBUTION.md')),
    asioStatus: existsSync(relPath(root, 'planning/legal/ASIO-STATUS.md'))
  }
  return flags
}

/**
 * Parse merges/day baseline from SCORECARD-METRICS.md (lane B integration metrics).
 * Looks for a table row starting with `| M1 |` and a bold number in the Baseline column.
 * @param {string} root
 */
export function loadLaneBThroughput(root) {
  const hit = firstExisting(root, [
    'planning/replan/proposed-runner-patch/SCORECARD-METRICS.md',
    'planning/scorecard-evidence/lane-b-throughput.json'
  ])
  if (!hit) return null
  if (hit.rel.endsWith('.json')) {
    const data = readJson(hit.abs)
    if (!data || typeof data.mergesPerDay !== 'number') return null
    return {
      path: hit.rel,
      date: typeof data.date === 'string' ? data.date : fileDate(hit.abs),
      mergesPerDay: data.mergesPerDay,
      source: 'json'
    }
  }
  let text
  try {
    text = readFileSync(hit.abs, 'utf8')
  } catch {
    return null
  }
  const line = text.split(/\r?\n/).find((l) => /^\|\s*M1\s*\|/.test(l))
  if (!line) return null
  const bold = /\*\*([0-9]+(?:\.[0-9]+)?)\*\*/.exec(line)
  if (!bold) return null
  return {
    path: hit.rel,
    date: fileDate(hit.abs),
    mergesPerDay: Number(bold[1]),
    source: 'SCORECARD-METRICS.md M1 baseline'
  }
}

/** Collect every evidence bundle the scorecard knows about. @param {string} root */
export function collectEvidence(root) {
  return {
    npmTest: loadNpmTest(root),
    qaUi: loadQaUi(root),
    qaUiMatrix: loadQaUiMatrix(root),
    rtSoak128: loadRtSoak128(root),
    referenceProduction: loadReferenceProduction(root),
    openDefects: loadOpenDefects(root),
    crashSafeSave: loadCrashSafeSave(root),
    updatePath: loadUpdatePath(root),
    signedBuild: loadSignedBuild(root),
    ciStatus: loadCiStatus(root),
    platformMatrix: loadPlatformMatrix(root),
    realDeviceAudio: loadRealDeviceAudio(root),
    laneBThroughput: loadLaneBThroughput(root),
    legal: loadLegalFlags(root)
  }
}
