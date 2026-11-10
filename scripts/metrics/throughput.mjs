#!/usr/bin/env node
/**
 * Throughput metrics (owner SPEED 2026-11-09 23:37).
 * Primary metrics: request→installable, integrated features/day, agent wait/idle,
 * merge conflicts + FAILED, integration test duration, rework.
 * Never uses lines-of-code or commit counts as primary metrics.
 *
 * Usage: node scripts/metrics/throughput.mjs [--root <repo>] [--out <path>] [--days N]
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const defaultRoot = path.resolve(here, '../..')

/** @param {number[]} xs */
function percentile(xs, p) {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const i = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))
  return s[i]
}

/** @param {string} root */
function readPilotMetrics(root) {
  const p = path.join(root, 'planning', 'PILOT-METRICS.csv')
  if (!existsSync(p)) return []
  const lines = readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean)
  if (lines.length < 2) return []
  return lines.slice(1).map((line) => {
    const [time, lane, task, agent, event, minutes, commits, notes] = line.split(',')
    return {
      time,
      lane,
      task,
      agent,
      event,
      minutes: Number(minutes) || 0,
      commits: Number(commits) || 0,
      notes: notes || '',
      ts: Date.parse(time),
    }
  }).filter((r) => Number.isFinite(r.ts))
}

/** @param {string} root @param {number} since */
function readAgentLogs(root, since) {
  const dir = path.join(root, 'planning', 'logs')
  if (!existsSync(dir)) return []
  /** @type {{ ts: number, line: string, lane: 'A'|'B' }[]} */
  const events = []
  for (const name of readdirSync(dir)) {
    if (!/^agents(-B)?-\d{8}\.log$/.test(name)) continue
    const lane = name.startsWith('agents-B-') ? 'B' : 'A'
    const text = readFileSync(path.join(dir, name), 'utf8')
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]\s+(.*)$/)
      if (!m) continue
      const ts = Date.parse(m[1].replace(' ', 'T'))
      if (!Number.isFinite(ts) || ts < since) continue
      events.push({ ts, line: m[2], lane })
    }
  }
  return events.sort((a, b) => a.ts - b.ts)
}

/** @param {string} root */
function countMergeArtifacts(root) {
  const dir = path.join(root, 'planning', 'merge-b')
  if (!existsSync(dir)) return { conflict: 0, failed: 0, failedDevelopSide: 0, broken: 0 }
  let conflict = 0
  let failed = 0
  let failedDevelopSide = 0
  let broken = 0
  for (const name of readdirSync(dir)) {
    if (name.startsWith('CONFLICT-')) conflict++
    else if (name.startsWith('FAILED-DEVELOP-SIDE-')) failedDevelopSide++
    else if (name.startsWith('FAILED-')) failed++
    else if (name.startsWith('BROKEN-')) broken++
  }
  return { conflict, failed, failedDevelopSide, broken }
}

/** @param {string} root */
function scanRequestedHeaders(root) {
  /** @type {{ id: string, requested: string, file: string }[]} */
  const found = []
  const dirs = [
    path.join(root, 'planning', 'queue'),
    path.join(root, 'planning', 'queue-b'),
  ]
  for (const taskFile of [
    path.join(root, 'planning', 'CODEX-TASK.md'),
    path.join(root, 'planning', 'CODEX-TASK-B.md'),
  ]) {
    if (existsSync(taskFile)) dirs.push(path.dirname(taskFile))
  }
  const seen = new Set()
  for (const dir of dirs) {
    if (!existsSync(dir)) continue
    const files = dir.endsWith('queue') || dir.endsWith('queue-b')
      ? readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => path.join(dir, f))
      : [
          path.join(root, 'planning', 'CODEX-TASK.md'),
          path.join(root, 'planning', 'CODEX-TASK-B.md'),
        ].filter(existsSync)
    for (const file of files) {
      if (seen.has(file)) continue
      seen.add(file)
      if (!existsSync(file) || !statSync(file).isFile()) continue
      const text = readFileSync(file, 'utf8')
      const id = (text.match(/^Id:\s*(\S+)/m) || [])[1] || path.basename(file)
      const requested = (text.match(/^Requested:\s*(.+)$/m) || [])[1]
      if (requested) found.push({ id, requested: requested.trim(), file })
    }
  }
  return found
}

/** @param {ReturnType<typeof readPilotMetrics>} rows @param {number} since */
function computeFromPilot(rows, since) {
  const win = rows.filter((r) => r.ts >= since)
  const progress = win.filter((r) => r.event === 'progress')
  const merges = win.filter((r) => r.event === 'merge')
  const parked = win.filter((r) => r.event === 'parked' || r.event === 'sent-to-lane-A')
  const quietish = win.filter((r) => /quiet|idle|overlap|skip/i.test(r.event + r.notes))
  const validate = win.filter((r) => r.event === 'validate-start')
  const rework = win.filter(
    (r) =>
      /^FIX-/i.test(r.task || '') ||
      /reopen|revert|autocheck-fail/i.test(r.event + r.notes + r.task),
  )

  const workMin = { A: 0, B: 0 }
  const waitMin = { A: 0, B: 0 }
  for (const r of win) {
    const lane = r.lane === 'B' ? 'B' : 'A'
    if (r.event === 'progress') workMin[lane] += r.minutes
    if (
      r.event === 'no-progress' ||
      r.event === 'timeout' ||
      r.event === 'parked' ||
      /quiet|idle|overlap|skip/i.test(r.event + r.notes)
    ) {
      waitMin[lane] += r.minutes
    }
  }

  // Integrated features/day ≈ unique task ids with a progress event in window / days
  const days = Math.max(1, (Date.now() - since) / 86400000)
  const featureIds = new Set(progress.map((r) => r.task).filter((t) => t && t !== '-' && t !== '?'))

  return {
    days: Number(days.toFixed(2)),
    integratedFeatures: featureIds.size,
    integratedFeaturesPerDay: Number((featureIds.size / days).toFixed(2)),
    merges: merges.length,
    mergesPerDay: Number((merges.length / days).toFixed(2)),
    validateStarts: validate.length,
    reworkEvents: rework.length,
    waitWork: {
      A: {
        workMin: Number(workMin.A.toFixed(1)),
        waitMin: Number(waitMin.A.toFixed(1)),
        ratio: workMin.A > 0 ? Number((waitMin.A / workMin.A).toFixed(2)) : null,
      },
      B: {
        workMin: Number(workMin.B.toFixed(1)),
        waitMin: Number(waitMin.B.toFixed(1)),
        ratio: workMin.B > 0 ? Number((waitMin.B / workMin.B).toFixed(2)) : null,
      },
    },
    parkedOrSent: parked.length,
    quietOrSkipSignals: quietish.length,
  }
}

/** @param {ReturnType<typeof readAgentLogs>} events */
function computeFromLogs(events) {
  const readyAt = new Map()
  /** @type {number[]} */
  const readyToMergeMin = []
  /** @type {number[]} */
  const integrationDurations = []
  let lastIntegrationStart = null

  for (const e of events) {
    if (/Integration: .* started|Integration: lane B/i.test(e.line) && /rebase|checking|starting/i.test(e.line)) {
      lastIntegrationStart = e.ts
    }
    if (/merge-b\/READY written|READY written/i.test(e.line)) {
      const m = e.line.match(/\b([0-9a-f]{7,40})\b/i)
      if (m) readyAt.set(m[1].slice(0, 10), e.ts)
      if (lastIntegrationStart != null) {
        integrationDurations.push((e.ts - lastIntegrationStart) / 60000)
        lastIntegrationStart = null
      }
    }
    if (/Merged lane-b\s+([0-9a-f]{7,40})/i.test(e.line)) {
      const short = RegExp.$1.slice(0, 10)
      const t0 = readyAt.get(short)
      if (t0 != null) readyToMergeMin.push((e.ts - t0) / 60000)
    }
  }

  return {
    readyToMerge: {
      n: readyToMergeMin.length,
      p50: percentile(readyToMergeMin, 50),
      p90: percentile(readyToMergeMin, 90),
    },
    integrationTestMinutes: {
      n: integrationDurations.length,
      p50: percentile(integrationDurations, 50),
      p90: percentile(integrationDurations, 90),
    },
  }
}

/**
 * Request → installable: pair Requested: timestamps with later merge/devbuild when possible.
 * Without Requested headers or devbuild records, report UNKNOWN counts (never invent).
 * @param {{ id: string, requested: string }[]} requested
 * @param {ReturnType<typeof readPilotMetrics>} pilot
 */
function requestToInstallable(requested, pilot) {
  /** @type {number[]} */
  const mins = []
  const merges = pilot.filter((r) => r.event === 'merge')
  for (const req of requested) {
    const t0 = Date.parse(req.requested)
    if (!Number.isFinite(t0)) continue
    // Best-effort: next merge after request (devbuild records not yet present).
    const hit = merges.find((m) => m.ts >= t0)
    if (hit) mins.push((hit.ts - t0) / 60000)
  }
  return {
    requestedHeaders: requested.length,
    paired: mins.length,
    p50: percentile(mins, 50),
    p90: percentile(mins, 90),
    note:
      requested.length === 0
        ? 'No Requested: headers found yet (manager adds; task-lint 3483 will enforce).'
        : mins.length === 0
          ? 'Requested: present but no later merge/devbuild pair in window.'
          : 'Paired Requested: → next merge event (proxy until installable-devbuild records exist).',
  }
}

/** @param {object} data */
function renderMarkdown(data) {
  const fmt = (v) => (v == null ? 'UNKNOWN' : typeof v === 'number' ? String(v) : v)
  return `# Throughput metrics

Generated: ${data.generatedAt}  
Window: last ${data.pilot.days} days  
Agent: metrics/throughput.mjs

## Primary (owner SPEED)

| Metric | Value | Notes |
|---|---|---|
| Request → installable p50 / p90 (min) | ${fmt(data.request.p50)} / ${fmt(data.request.p90)} | ${data.request.note} (n=${data.request.paired}/${data.request.requestedHeaders}) |
| Integrated features / day | ${fmt(data.pilot.integratedFeaturesPerDay)} | unique progress task ids (${data.pilot.integratedFeatures} / ${data.pilot.days} d) |
| Merges / day | ${fmt(data.pilot.mergesPerDay)} | PILOT-METRICS event=merge |
| Agent wait:work A | ${fmt(data.pilot.waitWork.A.ratio)} | wait ${data.pilot.waitWork.A.waitMin} / work ${data.pilot.waitWork.A.workMin} min |
| Agent wait:work B | ${fmt(data.pilot.waitWork.B.ratio)} | wait ${data.pilot.waitWork.B.waitMin} / work ${data.pilot.waitWork.B.workMin} min |
| READY→merge lag p50 / p90 (min) | ${fmt(data.logs.readyToMerge.p50)} / ${fmt(data.logs.readyToMerge.p90)} | n=${data.logs.readyToMerge.n} |
| Integration test duration p50 / p90 (min) | ${fmt(data.logs.integrationTestMinutes.p50)} / ${fmt(data.logs.integrationTestMinutes.p90)} | n=${data.logs.integrationTestMinutes.n} |
| Rework signals | ${fmt(data.pilot.reworkEvents)} | FIX-* / reopen / revert / autocheck-fail |
| CONFLICT files (on disk) | ${fmt(data.artifacts.conflict)} | planning/merge-b/CONFLICT-* |
| FAILED / FAILED-DEVELOP-SIDE / BROKEN | ${fmt(data.artifacts.failed)} / ${fmt(data.artifacts.failedDevelopSide)} / ${fmt(data.artifacts.broken)} | merge-b markers |

## Not primary

Lines of code and raw commit counts are intentionally omitted.

## Scorecard feed

JSON twin: \`planning/metrics/throughput-latest.json\` (for 3481 scorecard consumers).
`
}

/**
 * @param {{ root?: string, out?: string, days?: number, generatedAt?: string }} [opts]
 */
export function runThroughput(opts = {}) {
  const root = opts.root || defaultRoot
  const days = opts.days ?? 7
  const since = Date.now() - days * 86400000
  const generatedAt = opts.generatedAt || new Date().toISOString()
  const pilotRows = readPilotMetrics(root)
  const pilot = computeFromPilot(pilotRows, since)
  const logs = computeFromLogs(readAgentLogs(root, since))
  const artifacts = countMergeArtifacts(root)
  const requested = scanRequestedHeaders(root)
  const request = requestToInstallable(requested, pilotRows.filter((r) => r.ts >= since))
  const data = { generatedAt, pilot, logs, artifacts, request }
  roundMetrics(data)
  const md = renderMarkdown(data)
  const outDir = path.join(root, 'planning', 'metrics')
  mkdirSync(outDir, { recursive: true })
  const outMd = opts.out || path.join(outDir, 'THROUGHPUT.md')
  writeFileSync(outMd, md, 'utf8')
  writeFileSync(path.join(outDir, 'throughput-latest.json'), JSON.stringify(data, null, 2) + '\n', 'utf8')
  return { outMd, data, markdown: md }
}

/** @param {any} data */
function roundMetrics(data) {
  const r1 = (v) => (typeof v === 'number' ? Number(v.toFixed(1)) : v)
  data.request.p50 = r1(data.request.p50)
  data.request.p90 = r1(data.request.p90)
  data.logs.readyToMerge.p50 = r1(data.logs.readyToMerge.p50)
  data.logs.readyToMerge.p90 = r1(data.logs.readyToMerge.p90)
  data.logs.integrationTestMinutes.p50 = r1(data.logs.integrationTestMinutes.p50)
  data.logs.integrationTestMinutes.p90 = r1(data.logs.integrationTestMinutes.p90)
}

function main(argv) {
  const rootIdx = argv.indexOf('--root')
  const outIdx = argv.indexOf('--out')
  const daysIdx = argv.indexOf('--days')
  const root = rootIdx >= 0 ? argv[rootIdx + 1] : defaultRoot
  const out = outIdx >= 0 ? argv[outIdx + 1] : undefined
  const days = daysIdx >= 0 ? Number(argv[daysIdx + 1]) : 7
  try {
    const { outMd, data } = runThroughput({ root, out, days })
    console.log(`Wrote ${path.relative(process.cwd(), outMd) || outMd}`)
    console.log(
      `features/day=${data.pilot.integratedFeaturesPerDay} merges/day=${data.pilot.mergesPerDay} request_p50=${data.request.p50 ?? 'UNKNOWN'}`,
    )
    process.exitCode = 0
  } catch (err) {
    console.error(err instanceof Error ? err.stack || err.message : err)
    process.exitCode = 2
  }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) main(process.argv.slice(2))
