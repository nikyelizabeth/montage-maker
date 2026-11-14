// npm run maint:check  ->  planning/reports/MAINT-<date>.md (changes nothing but the report, queue task files and our own stale %TEMP% folders)
// Options: --no-tasks (skip queue files), --out=<dir> reports dir, --queue=<dir> task dir, --no-prune (skip the temp prune), --prune-dry (list only).
// Temp prune: only folders with our exact prefixes (lib.mjs OWN_TEMP_PREFIXES), older than 48 h, no live owner.pid. Network failures are reported, never fatal.
import { spawnSync } from 'node:child_process'
import https from 'node:https'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isOwnTempName, planTempPrune, parseOutdated, parseAudit, groupOutdated, latestTag, parseJuceVersion, pinnedLibs, pinStatus, compareVersions, bestUpdate, taskFileText, slug, renderReport, parseCheckTag, parseCheckStatsLines, summarizeCheckStats, retirementCandidates, latestPublished } from './lib.mjs'
import { collectIterationMetrics, appendMetricsHistory, loadMetricsHistory, metricWarnings, METRICS_HISTORY_PATH } from './metrics.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const m = /^--([^=]+)(?:=(.*))?$/.exec(a); return m ? [m[1], m[2] ?? true] : [a, true] }))
const date = new Date().toISOString().slice(0, 10)
const errors = []

export function getJson(url, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'montage-mirage-maint', Accept: 'application/json' }, timeout: timeoutMs }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.resume(); return resolve(getJson(res.headers.location, timeoutMs)) }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error(`HTTP ${res.statusCode} ${url}`)) }
      let b = ''
      res.setEncoding('utf8')
      res.on('data', (c) => (b += c))
      res.on('end', () => { try { resolve(JSON.parse(b)) } catch (e) { reject(e) } })
    })
    req.on('timeout', () => req.destroy(new Error(`timeout ${url}`)))
    req.on('error', reject)
  })
}

function npmJson(argv, label) {
  const r = spawnSync('npm', argv, { cwd: root, encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024 })
  try { return JSON.parse(r.stdout || '{}') } catch (e) { errors.push(`${label}: ${String(r.stderr || e.message).split('\n')[0]}`); return null }
}

async function tags(repo) {
  const url = repo.host === 'github.com'
    ? `https://api.github.com/repos/${repo.path}/tags?per_page=100`
    : `https://gitlab.com/api/v4/projects/${encodeURIComponent(repo.path)}/repository/tags?per_page=100`
  return (await getJson(url)).map((t) => t.name)
}

/** Newest mtime and total size of a folder tree (newest looked at to depth 3, capped; size counted fully, capped). */
function scanTree(dir, depth = 0, acc = { newest: 0, bytes: 0, n: 0 }) {
  let st
  try { st = fs.lstatSync(dir) } catch { return acc }
  acc.newest = Math.max(acc.newest, st.mtimeMs)
  if (!st.isDirectory() || st.isSymbolicLink() || acc.n > 200000) return acc
  let names = []
  try { names = fs.readdirSync(dir) } catch { return acc }
  for (const n of names) {
    const p = path.join(dir, n)
    let s
    try { s = fs.lstatSync(p) } catch { continue }
    acc.n++
    if (s.isDirectory() && !s.isSymbolicLink()) scanTree(p, depth + 1, acc)
    else { acc.bytes += s.size; if (depth < 3) acc.newest = Math.max(acc.newest, s.mtimeMs) }
  }
  return acc
}

/** A run folder is live while the process id in its `owner.pid` still exists. */
function ownerAlive(dir) {
  try {
    const pid = Number(fs.readFileSync(path.join(dir, 'owner.pid'), 'utf8').split(/\r?\n/)[0])
    if (!Number.isInteger(pid) || pid <= 0) return false
    process.kill(pid, 0)
    return true
  } catch (e) { return e?.code === 'EPERM' }
}

/** Removes only our own temp folders (exact prefixes, lib.mjs) older than 48 h with no live owner. Never touches anything else in %TEMP%. */
function pruneTemp(dry) {
  const tmp = os.tmpdir()
  const entries = []
  let names = []
  try { names = fs.readdirSync(tmp, { withFileTypes: true }) } catch (e) { errors.push(`temp prune: ${e.message}`); return { removed: 0, bytes: 0, kept: 0, dry } }
  const add = (name, full, isDir) => { const t = scanTree(full); entries.push({ name, isDir, newestMs: t.newest, bytes: t.bytes, full }) }
  for (const d of names) {
    if (!d.isDirectory() || d.isSymbolicLink()) continue
    if (d.name === 'mm-h1') {
      try { for (const c of fs.readdirSync(path.join(tmp, d.name), { withFileTypes: true })) if (c.isDirectory()) add(`mm-h1/${c.name}`, path.join(tmp, d.name, c.name), true) } catch { /* gone */ }
    } else if (isOwnTempName(d.name)) add(d.name, path.join(tmp, d.name), true)
  }
  const plan = planTempPrune(entries, { isLive: (n) => ownerAlive(entries.find((e) => e.name === n).full) })
  let removed = 0
  let bytes = 0
  for (const n of plan.prune) {
    const e = entries.find((x) => x.name === n)
    if (!path.resolve(e.full).toLowerCase().startsWith(path.resolve(tmp).toLowerCase() + path.sep)) continue
    if (!dry) { try { fs.rmSync(e.full, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }) } catch (err) { errors.push(`temp prune ${n}: ${err.message}`); continue } }
    removed++
    bytes += e.bytes
  }
  return { removed, bytes, kept: plan.kept.length, dry }
}

/** Electron: installed vs latest in the same major, and latest stable overall (null when it is not installed). */
function electronStatus(outdated) {
  let electron = null
  const cur = outdated.find((r) => r.name === 'electron')?.current || npmJson(['ls', 'electron', '--json', '--depth=0'], 'npm ls electron')?.dependencies?.electron?.version
  if (cur) {
    electron = { current: cur }
    try {
      const vers = npmJson(['view', 'electron', 'versions', '--json'], 'npm view electron')
      if (Array.isArray(vers)) { electron.sameMajor = bestUpdate(cur, vers, 'minor') || cur; electron.latest = vers.filter((v) => !/[-+]/.test(v)).sort((a, b) => compareVersions(b, a))[0] }
    } catch (e) { errors.push(`electron: ${e.message}`) }
  }
  return electron
}

/** Pinned native sources (FFmpeg, svt-av1, ...) and JUCE with their latest upstream tags. */
async function pinStatuses() {
  const pins = []
  try {
    const versions = JSON.parse(fs.readFileSync(path.join(root, 'scripts', 'ffmpeg', 'versions.json'), 'utf8'))
    for (const p of pinnedLibs(versions)) {
      let latest = null
      if (p.repo) {
        try { latest = latestTag(await tags(p.repo), p.id === 'ffmpeg' ? /^n\d+\.\d+(\.\d+)?$/ : /^[a-z-]*v?\d+\.\d+(\.\d+)?$/i)?.version || null } catch (e) { errors.push(`${p.id}: ${e.message}`) }
      }
      pins.push({ ...p, latest, status: p.checkable ? (p.repo ? pinStatus(p.version, latest) : 'not checked (no tag source)') : 'not checked (commit/odd pin)' })
    }
  } catch (e) { errors.push(`versions.json: ${e.message}`) }
  try {
    const header = fs.readFileSync(path.join(root, 'native', 'third_party', 'JUCE', 'modules', 'juce_core', 'system', 'juce_StandardHeader.h'), 'utf8')
    const version = parseJuceVersion(header)
    let latest = null
    try { latest = latestTag(await tags({ host: 'github.com', path: 'juce-framework/JUCE' }))?.version || null } catch (e) { errors.push(`juce: ${e.message}`) }
    pins.push({ id: 'juce', version: version || 'unknown', latest, status: version ? pinStatus(version, latest) : 'unknown' })
  } catch (e) { errors.push(`juce header: ${e.message}`) }
  return pins
}

/** Task files for everything the tool will not apply itself; returns the written paths. */
function writeMaintTasks(outdated, pins) {
  const tasks = []
  if (!args['no-tasks']) {
    const queue = path.resolve(args.queue || path.join(root, 'planning', 'queue'))
    const write = (name, text) => {
      const f = path.join(queue, `3600mu-MAINT-${slug(name)}.md`)
      if (fs.existsSync(f)) return
      fs.mkdirSync(queue, { recursive: true })
      fs.writeFileSync(f, text)
      tasks.push(path.relative(root, f))
    }
    for (const r of groupOutdated(outdated).major) {
      write(`${r.name}-${r.latest}`, taskFileText({ id: `MAINT-${slug(r.name)}-${r.latest}`, title: `Upgrade ${r.name} (major)`, kind: 'major', from: r.current, to: r.latest, why: `Major bump: breaking API changes possible. Read the changelog, check engines/peer ranges, run the full suite.` }))
    }
    for (const p of pins) {
      if (['major', 'minor', 'patch'].includes(p.status)) {
        const heavy = p.id === 'ffmpeg' || p.id === 'juce'
        write(`${p.id}-${p.latest}`, taskFileText({
          id: `MAINT-${slug(p.id)}-${p.latest}`, title: `Upgrade ${p.id}`, kind: heavy ? 'major' : 'minor', from: p.version, to: p.latest,
          why: p.id === 'ffmpeg' ? 'Self-built GPL FFmpeg: update scripts/ffmpeg/versions.json (tag, url, sha256), rebuild, keep the corresponding-source archive and docs/legal/FFMPEG-COMPLIANCE.md and CODEC-LICENSING.md current. Never change export defaults.'
            : p.id === 'juce' ? 'Native audio engine: rebuild native, run npm run test:native and RT checks; licence terms (docs/legal) must be re-read for the new version. Owner decision if the licence changes.'
            : 'Pinned FFmpeg library: update scripts/ffmpeg/versions.json (version, url, sha256) and rebuild FFmpeg; verify sha256 from a trusted download.',
          checks: p.id === 'ffmpeg' || p.id === 'juce' ? ['npm run build:native (if JUCE)', 'npm run test:native (if JUCE)', 'npm run typecheck', 'npm test', 'npm run audit:release'] : undefined,
        }))
      }
    }
  }
  return tasks
}

async function main() {
  const outdated = parseOutdated(npmJson(['outdated', '--json'], 'npm outdated'))
  const audit = parseAudit(npmJson(['audit', '--json', '--omit=dev'], 'npm audit'))
  const electron = electronStatus(outdated)
  const pins = await pinStatuses()
  const tasks = writeMaintTasks(outdated, pins)

  const prune = args['no-prune'] ? null : pruneTemp(Boolean(args['prune-dry']))
  if (prune) console.log(`Temp prune: ${prune.dry ? 'would remove' : 'removed'} ${prune.removed} folder(s), ${(prune.bytes / 1048576).toFixed(1)} MB; kept ${prune.kept}`)

  // Build/iteration metrics: default on (weekly); --no-timings reuses last history sample only. Never fails the run.
  let metrics = null
  let budgets = null
  let metricWarns = []
  try {
    const hist = loadMetricsHistory(METRICS_HISTORY_PATH)
    budgets = hist.budgets
    if (!args['no-timings']) {
      console.log('Collecting cold typecheck / build / test timings (use --no-timings to skip)...')
      const sample = collectIterationMetrics({
        skipTest: Boolean(args['no-test']),
        skipBuild: Boolean(args['no-build']),
        skipTypecheck: Boolean(args['no-typecheck']),
      })
      const saved = appendMetricsHistory(sample, METRICS_HISTORY_PATH)
      metrics = sample
      budgets = saved.budgets
      metricWarns = metricWarnings(saved.history, budgets)
      for (const r of sample.runs || []) {
        if (!r.ok) errors.push(`timings ${r.label}: ${r.error || `exit ${r.status}`}`)
      }
    } else if (hist.history.length) {
      metrics = hist.history[hist.history.length - 1]
      metricWarns = metricWarnings(hist.history, budgets)
    }
  } catch (e) {
    errors.push(`timings: ${e.message}`)
  }

  // Check-stats (local JSONL) + retirement candidates from tagged checks.
  let checkHealth = null
  try {
    const statsPath = path.join(root, 'planning', 'logs', 'check-stats.jsonl')
    if (fs.existsSync(statsPath)) {
      checkHealth = summarizeCheckStats(parseCheckStatsLines(fs.readFileSync(statsPath, 'utf8')))
    }
  } catch (e) { errors.push(`check-stats: ${e.message}`) }

  let retirement = []
  try {
    const tagsOut = spawnSync('git', ['tag', '-l', 'v1.*'], { cwd: root, encoding: 'utf8', shell: true })
    const latest = latestPublished((tagsOut.stdout || '').split(/\r?\n/)) || null
    const checksDir = path.join(root, 'planning', 'app', 'checks')
    const tagged = []
    if (fs.existsSync(checksDir) && latest) {
      for (const name of fs.readdirSync(checksDir)) {
        if (!name.endsWith('.mjs')) continue
        const text = fs.readFileSync(path.join(checksDir, name), 'utf8')
        const tag = parseCheckTag(text)
        if (tag) tagged.push({ ...tag, file: name })
      }
      retirement = retirementCandidates(tagged, latest)
    }
  } catch (e) { errors.push(`retirement: ${e.message}`) }

  const dir = path.resolve(args.out || path.join(root, 'planning', 'reports'))
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `MAINT-${date}.md`)
  fs.writeFileSync(file, renderReport({
    date, outdated, audit, electron, pins, tasks, errors, prune,
    metrics, budgets, metricWarnings: metricWarns, checkHealth, retirement,
  }))
  console.log(`Wrote ${file} (${outdated.length} outdated, ${audit.length} advisories, ${tasks.length} task files, ${errors.length} errors)`)
}

main().catch((e) => { console.error(e); process.exit(1) })
