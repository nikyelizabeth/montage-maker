// Pure logic for the weekly upkeep tool (no network, no fs): parsing + decisions + text rendering.
// Used by check.mjs / apply.mjs and tested offline in test/maintenance.test.ts.

/** Parse "1.2.3", "v1.2.3", "n6.1.1", "release-3.0.5" -> [maj,min,patch] or null (prereleases rejected). */
export function parseVersion(text) {
  const m = /^[a-z-]*(\d+)\.(\d+)(?:\.(\d+))?$/i.exec(String(text).trim())
  if (!m) return null
  return [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)]
}

export function compareVersions(a, b) {
  const pa = Array.isArray(a) ? a : parseVersion(a)
  const pb = Array.isArray(b) ? b : parseVersion(b)
  if (!pa || !pb) return 0
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1
  return 0
}

/** 'major' | 'minor' | 'patch' | 'none' for current -> latest. */
export function bumpKind(current, latest) {
  const c = parseVersion(current)
  const l = parseVersion(latest)
  if (!c || !l || compareVersions(c, l) >= 0) return 'none'
  if (l[0] !== c[0]) return 'major'
  if (l[1] !== c[1]) return 'minor'
  return 'patch'
}

/** Highest stable version among `versions` allowed at `level` ('patch' = same major.minor, 'minor' = same major). */
export function bestUpdate(current, versions, level) {
  const c = parseVersion(current)
  if (!c) return null
  let best = null
  for (const v of versions) {
    if (/[-+]/.test(v)) continue // prerelease / build metadata
    const p = parseVersion(v)
    if (!p || p[0] !== c[0] || compareVersions(p, c) <= 0) continue
    if (level === 'patch' && p[1] !== c[1]) continue
    if (!best || compareVersions(p, best) > 0) best = p
  }
  return best ? best.join('.') : null
}

/** `npm outdated --json` -> rows [{name,current,latest,type,kind}] (skips entries without a current install). */
export function parseOutdated(json) {
  const rows = []
  for (const [name, info] of Object.entries(json || {})) {
    const e = Array.isArray(info) ? info[0] : info
    if (!e || !e.current || !e.latest) continue
    rows.push({ name, current: e.current, wanted: e.wanted, latest: e.latest, type: e.type || 'dependencies', kind: bumpKind(e.current, e.latest) })
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name))
}

/** `npm audit --json` (v7+) -> [{name,severity,fixAvailable}] sorted by severity. */
export function parseAudit(json) {
  const order = { critical: 0, high: 1, moderate: 2, low: 3, info: 4 }
  const out = []
  for (const [name, v] of Object.entries((json && json.vulnerabilities) || {})) {
    out.push({ name, severity: v.severity || 'info', fixAvailable: v.fixAvailable ? (typeof v.fixAvailable === 'object' ? `${v.fixAvailable.name}@${v.fixAvailable.version}${v.fixAvailable.isSemVerMajor ? ' (major)' : ''}` : 'yes') : 'no' })
  }
  return out.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9) || a.name.localeCompare(b.name))
}

/** Latest stable tag from a list of tag names, filtered by regex (e.g. FFmpeg /^n\d+\.\d+(\.\d+)?$/). */
export function latestTag(tagNames, pattern = /^v?\d+\.\d+(\.\d+)?$/) {
  let best = null
  for (const t of tagNames) {
    if (!pattern.test(t)) continue
    const p = parseVersion(t)
    if (p && (!best || compareVersions(p, best.p) > 0)) best = { tag: t, p }
  }
  return best ? { tag: best.tag, version: best.p.join('.') } : null
}

/** JUCE version string from juce_StandardHeader.h text. */
export function parseJuceVersion(headerText) {
  const g = (k) => new RegExp(`#define\\s+JUCE_${k}_VERSION\\s+(\\d+)`).exec(headerText)?.[1]
  const b = /#define\s+JUCE_BUILDNUMBER\s+(\d+)/.exec(headerText)?.[1]
  const ma = g('MAJOR'), mi = g('MINOR')
  return ma && mi && b ? `${ma}.${mi}.${b}` : null
}

/** versions.json "libraries"/"ffmpeg" entries -> {id, version, repo:{host,path}|null}; commit-hash pins are not checkable. */
export function pinnedLibs(versionsJson) {
  const list = []
  const add = (id, e) => {
    if (!e) return
    const version = String(e.version || '')
    const m = /^https:\/\/(github\.com|gitlab\.com)\/([^/]+\/[^/]+?)\/(?:-\/)?(?:archive|releases)\//.exec(e.url || '')
    const checkable = !!parseVersion(version) && !/^[0-9a-f]{40}$/.test(version)
    list.push({ id, version, tagPrefix: e.tag && /^[a-z]/i.test(e.tag) ? e.tag.replace(/[0-9].*$/, '') : '', repo: checkable && m ? { host: m[1], path: m[2] } : null, checkable })
  }
  add('ffmpeg', { ...versionsJson.ffmpeg, url: 'https://github.com/FFmpeg/FFmpeg/releases/' })
  for (const l of versionsJson.libraries || []) add(l.id, l)
  return list
}

/** Decide what the report says about one pinned lib given the latest known version. */
export function pinStatus(current, latest) {
  if (!latest) return 'unknown'
  const k = bumpKind(current, latest)
  return k === 'none' ? 'current' : k
}

/** Group outdated rows for the report and for apply. */
export function groupOutdated(rows) {
  const g = { major: [], minor: [], patch: [] }
  for (const r of rows) if (g[r.kind]) g[r.kind].push(r)
  return g
}

/** rows (parseOutdated) + {name: [all versions]} -> [{name,from,to,type}] limited to patch/minor in the same major. Majors never appear. */
export function planUpdates(rows, versionsByName, level) {
  const lv = level === 'minor' ? 'minor' : 'patch'
  const plan = []
  for (const r of rows) {
    const to = bestUpdate(r.current, versionsByName[r.name] || [], lv)
    if (to) plan.push({ name: r.name, from: r.current, to, type: r.type })
  }
  return plan
}

/** Rewrite versions in package.json text in place (keeps the ^/~ prefix and formatting). Returns {text, changed, missing}. */
export function applyToPackageJson(text, plan) {
  let out = text
  const changed = []
  const missing = []
  for (const p of plan) {
    const esc = p.name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
    const re = new RegExp(`("${esc}"\\s*:\\s*")([\\^~]?)(\\d+\\.\\d+\\.\\d+)(")`)
    if (re.test(out)) { out = out.replace(re, `$1$2${p.to}$4`); changed.push(p) } else missing.push(p.name)
  }
  return { text: out, changed, missing }
}

/** Task-file text for one upgrade that the tool will not apply itself. */
export function taskFileText({ id, title, kind, from, to, why, checks }) {
  return `# Task

Status: queued
Model: sonnet
Agents: claude
Id: ${id}
Release: next
Lane: A
Size: ${kind === 'major' ? 'medium' : 'small'}
Depends: none
Owns: package.json, package-lock.json, docs/DEPENDENCIES.md
Must-not-touch: stable 1.2.0 paths, release scripts

## Goal
${title}: ${from} -> ${to}. Generated by npm run maint:check (docs/MAINTENANCE.md).

## Why / risks
${why}

## Checks (all must pass before the commit)
${(checks || ['npm run typecheck', 'npm test', 'npm run build', 'npm run audit:release']).map((c, i) => `${i + 1}. ${c}`).join('\n')}

Record any licence change in docs/DEPENDENCIES.md. On failure, revert package.json/package-lock.json exactly and report which step broke.
`
}

export function slug(s) {
  return String(s).toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '')
}

/**
 * Temp folders our own tools create directly under %TEMP% (exact known prefixes; nothing else is ever touched).
 * mm-h1: harness data/work (planning/app/checks/lib), mm-qa-*: qa:ui results/focus logs, mm-coldstart-: bench, mm-eb-: dist config,
 * mm-ci-smoke-: CI launch smoke, mm-drill-: recovery drill, mm-health-: health ratchet test.
 */
export const OWN_TEMP_PREFIXES = ['mm-h1', 'mm-qa-', 'mm-coldstart-', 'mm-eb-', 'mm-ci-smoke-', 'mm-drill-', 'mm-health-']
export const TEMP_PRUNE_MAX_AGE_MS = 48 * 3600 * 1000

/** True when `name` is one of our temp folders: `<prefix>` followed by at least one more character, or a child `mm-h1/<run>` (the mm-h1 root itself is never deleted). */
export function isOwnTempName(name, prefixes = OWN_TEMP_PREFIXES) {
  return prefixes.some((p) => (p === 'mm-h1' ? name.startsWith('mm-h1/') && name.length > 6 && !name.slice(6).includes('/') : name.startsWith(p) && name.length > p.length && !name.includes('/')))
}

/**
 * Decides which top-level temp entries to prune. entries: [{ name, isDir, newestMs }] where newestMs is the newest modification time
 * found in the folder (the caller walks a few levels). Kept: not ours, not a folder, newer than maxAge, or `isLive(name)` (owner process alive).
 * Returns { prune: [names], kept: [{ name, reason }] } for our own entries only.
 */
export function planTempPrune(entries, { now = Date.now(), maxAgeMs = TEMP_PRUNE_MAX_AGE_MS, isLive = () => false, prefixes = OWN_TEMP_PREFIXES } = {}) {
  const prune = []
  const kept = []
  for (const e of entries) {
    if (!e.isDir || !isOwnTempName(e.name, prefixes)) continue
    if (now - e.newestMs < maxAgeMs) kept.push({ name: e.name, reason: 'recent' })
    else if (isLive(e.name)) kept.push({ name: e.name, reason: 'live owner' })
    else prune.push(e.name)
  }
  return { prune, kept }
}

const table = (head, rows) => rows.length ? [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n') : '_none_'

export const DEFAULT_METRIC_KEYS = [
  'typecheck_ms', 'build_ms', 'test_ms',
  'bundle_main_bytes', 'bundle_preload_bytes', 'bundle_renderer_bytes',
]

export function median(nums) {
  const a = (nums || []).filter((n) => Number.isFinite(n)).slice().sort((x, y) => x - y)
  if (!a.length) return null
  const m = Math.floor(a.length / 2)
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2
}

export function growthPct(current, baseline) {
  if (!Number.isFinite(current) || !Number.isFinite(baseline) || baseline <= 0) return null
  return ((current - baseline) / baseline) * 100
}

export function warnMetric(key, current, medianVal, budget, reason) {
  return { key, current, median: medianVal, budget: budget ?? null, reason }
}

/** Budgets = each numeric metric on sample * 1.30 (today + 30%), rounded. */
export function mergeBudgets(existing, sample, factor = 1.3) {
  if (existing && typeof existing === 'object') return { ...existing }
  const out = {}
  for (const k of DEFAULT_METRIC_KEYS) {
    if (Number.isFinite(sample?.[k])) out[k] = Math.round(sample[k] * factor)
  }
  return out
}

/**
 * Summarise bundle sizes from a flat map of relative paths -> bytes
 * (e.g. { 'main/index.js': 100, 'renderer/assets/index-abc.js': 200 }).
 * Keeps this module filesystem-free for unit tests.
 */
export function summariseBundleSizes(fileBytes) {
  let main = 0, preload = 0, renderer = 0
  const rendererEntries = {}
  for (const [rel, bytes] of Object.entries(fileBytes || {})) {
    const p = String(rel).replace(/\\/g, '/')
    const n = Number(bytes) || 0
    if (p.startsWith('main/') || p === 'main') main += n
    else if (p.startsWith('preload/') || p === 'preload') preload += n
    else if (p.startsWith('renderer/') || p === 'renderer') {
      renderer += n
      const m = /^renderer\/assets\/(.+)$/.exec(p)
      if (m && /\.(js|css|mjs|wasm)$/i.test(m[1])) {
        const entry = m[1].replace(/-[A-Za-z0-9_]{6,}\.(js|css|mjs|wasm)$/i, '.$1')
        rendererEntries[entry] = (rendererEntries[entry] || 0) + n
      } else if (p === 'renderer/index.html') {
        rendererEntries['index.html'] = (rendererEntries['index.html'] || 0) + n
      }
    }
  }
  return { main, preload, renderer, rendererEntries }
}

/** Parse `// check: smoke|regression|oneoff owner=... retire-after=...` (first matching line). */
export function parseCheckTag(text) {
  const m = /^\/\/\s*check:\s*(smoke|regression|oneoff)\s+owner=(\S+)\s+retire-after=(\S+)\s*$/m.exec(String(text || ''))
  if (!m) return null
  return { kind: m[1], owner: m[2], retireAfter: m[3] }
}

/**
 * Auto-classify a check filename when obvious.
 * Returns { kind, owner, retireAfter, confidence: 'certain'|'uncertain', reason }.
 */
export function classifyCheckFile(filename) {
  const base = String(filename).replace(/\\/g, '/').split('/').pop()
  const name = base.replace(/\.mjs$/i, '')

  if (/^qa-ui/i.test(name) || /harness/i.test(name)) {
    return { kind: 'regression', owner: 'qa-ui', retireAfter: 'never', confidence: 'certain', reason: 'qa-ui / harness' }
  }
  // Ongoing smoke / permanent regression helpers (before shot/probe so names stay stable)
  if (/^(browser-real-clicks|test-window-desktop|avsync|fresh|profiles|os-mouse|heavy)$/i.test(name)) {
    return { kind: name === 'fresh' || name === 'profiles' ? 'regression' : 'smoke', owner: name, retireAfter: 'never', confidence: 'certain', reason: 'shared harness helper' }
  }
  if (/(^|-)(shot|shots|probe)(-|$)/i.test(name) || /shot|probe/i.test(name)) {
    const ver = inferRetireVersion(name)
    return { kind: 'oneoff', owner: name, retireAfter: ver || 'never', confidence: ver ? 'certain' : 'certain', reason: 'shot/probe' }
  }
  // Version-prefixed or queue-id task checks (162-qa-..., 3499t-..., 3589c-...)
  if (/^(\d{3,4})[a-z0-9]*-/i.test(name)) {
    const ver = inferRetireVersion(name)
    return { kind: 'oneoff', owner: name, retireAfter: ver || 'never', confidence: ver ? 'certain' : 'uncertain', reason: 'task-named prefix' }
  }
  // Task-named slugs: area + ticket fragment (ux-..., daw-e3b-..., ui0-..., t42-..., pq9b-...)
  if (/^(ux|fix|daw|ai|arch|asio|mx|st|native|brand|browser|carry|codex|perf|picker|mixer|music|video|export|home|lock|login|onboard|settings|help|fidelity|review|smoke|bench|spike|tm|ui|uireview|pq|mp|mu|mc|hm|hw|bw|sh|rf|rt|sec|session|suite|legal|codec|combined|feature|i18n|j2k|claude|cache|check|baseline|rename|scrub|picture|timeline|tl|ports|wait|pe|pa|ax|wx|kp|k\d|c\d|d\d|j\d|p\d|t\d|u\d|h\d|f\d|b\d|bx|g\d|e\d|p-)/i.test(name)) {
    const ver = inferRetireVersion(name)
    return { kind: 'oneoff', owner: name, retireAfter: ver || 'never', confidence: 'certain', reason: 'task-named slug' }
  }
  return { kind: 'regression', owner: name, retireAfter: 'never', confidence: 'uncertain', reason: 'no obvious pattern' }
}

/** Map common task-id prefixes to a release version string, or null. */
export function inferRetireVersion(name) {
  const m3 = /^(16[2-9]|17\d|18\d)/.exec(name)
  if (m3) {
    // 162 -> 1.6.2, 163 -> 1.6.3, ... 169 -> 1.6.9; 170 -> 1.7.0 (unused)
    const n = Number(m3[1])
    if (n >= 162 && n <= 169) return `1.6.${n - 160}`
    if (n >= 160 && n <= 169) return `1.6.${n - 160}`
  }
  const m4 = /^(34\d{2}|35\d{2}|36\d{2}|37\d{2})/.exec(name)
  if (m4) {
    const id = Number(m4[1])
    // Rough release bands used in this repo's queue numbering (best-effort; uncertain listed in report).
    if (id >= 3430 && id < 3460) return '1.6.8'
    if (id >= 3460 && id < 3500) return '1.6.9'
    if (id >= 3500 && id < 3600) return '1.6.10'
    if (id >= 3600 && id < 3700) return '1.6.11'
    if (id >= 3700 && id < 3800) return '1.6.12'
  }
  const dotted = /(?:^|-)(1\.\d+\.\d+)(?:-|$)/.exec(name)
  if (dotted) return dotted[1]
  return null
}

export function formatCheckTagLine(c) {
  return `// check: ${c.kind} owner=${c.owner} retire-after=${c.retireAfter}`
}

/** Parse JSONL check-stats lines into objects (skips bad lines). */
export function parseCheckStatsLines(text) {
  const out = []
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.trim()) continue
    try {
      const o = JSON.parse(line)
      if (o && o.check) out.push({
        ts: o.ts || null,
        check: String(o.check),
        ms: Number(o.ms) || 0,
        result: String(o.result || 'unknown'),
        retried: Boolean(o.retried),
      })
    } catch { /* skip */ }
  }
  return out
}

/**
 * From check-stats rows: 10 slowest (by max ms in window) and quarantine candidates
 * (checks that passed only after retry more than twice in `days` days).
 */
export function summarizeCheckStats(rows, { now = Date.now(), days = 7 } = {}) {
  const since = now - days * 24 * 3600 * 1000
  const inWindow = (rows || []).filter((r) => {
    const t = r.ts ? Date.parse(r.ts) : NaN
    return Number.isFinite(t) ? t >= since : true
  })
  const byCheck = new Map()
  for (const r of inWindow) {
    const cur = byCheck.get(r.check) || { check: r.check, maxMs: 0, lastMs: 0, passAfterRetry: 0, runs: 0 }
    cur.runs++
    cur.lastMs = r.ms
    cur.maxMs = Math.max(cur.maxMs, r.ms)
    if (r.retried && r.result === 'pass') cur.passAfterRetry++
    byCheck.set(r.check, cur)
  }
  const slowest = [...byCheck.values()].sort((a, b) => b.maxMs - a.maxMs).slice(0, 10)
  const quarantineCandidates = [...byCheck.values()]
    .filter((c) => c.passAfterRetry > 2)
    .sort((a, b) => b.passAfterRetry - a.passAfterRetry)
  return { slowest, quarantineCandidates, windowDays: days, sampleCount: inWindow.length }
}

/** oneoff tags whose retire-after is a published release (semver <= latestPublished). */
export function retirementCandidates(tags, latestPublished) {
  const latest = parseVersion(latestPublished)
  if (!latest) return []
  const out = []
  for (const t of tags || []) {
    if (t.kind !== 'oneoff') continue
    if (!t.retireAfter || t.retireAfter === 'never') continue
    const v = parseVersion(t.retireAfter)
    if (!v) continue
    if (compareVersions(v, latest) <= 0) out.push(t)
  }
  return out.sort((a, b) => String(a.file || a.owner).localeCompare(String(b.file || b.owner)))
}

/** List published release versions from git tag names like v1.6.10. */
export function publishedFromTags(tagNames) {
  const vers = []
  for (const t of tagNames || []) {
    const m = /^v(\d+\.\d+\.\d+)$/.exec(String(t).trim())
    if (m) vers.push(m[1])
  }
  vers.sort((a, b) => compareVersions(a, b))
  return vers
}

export function latestPublished(tagNames) {
  const vers = publishedFromTags(tagNames)
  return vers.length ? vers[vers.length - 1] : null
}

function fmtMs(ms) {
  if (!Number.isFinite(ms)) return 'n/a'
  if (ms < 1000) return `${Math.round(ms)} ms`
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} s`
  return `${(ms / 60000).toFixed(1)} min`
}
function fmtBytes(n) {
  if (!Number.isFinite(n)) return 'n/a'
  if (n < 1024) return `${n} B`
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1048576).toFixed(2)} MB`
}

/** Markdown report from the collected data. `errors` = non-fatal network/tool failures. */
export function renderReport(d) {
  const g = groupOutdated(d.outdated || [])
  const row = (r) => [r.name, r.current, r.latest, r.type]
  const metrics = d.metrics
  const warns = d.metricWarnings || []
  const checkHealth = d.checkHealth
  const retire = d.retirement || []
  const parts = [
    `# MAINT report ${d.date}`,
    '',
    `Generated by \`npm run maint:check\`. Nothing was changed except our own stale temp folders (see Temp prune).`,
    '',
    '## Build / iteration metrics',
    metrics ? table(
      ['metric', 'value', 'budget', 'note'],
      [
        ['typecheck (cold)', fmtMs(metrics.typecheck_ms), fmtMs(d.budgets?.typecheck_ms), ''],
        ['build (electron-vite)', fmtMs(metrics.build_ms), fmtMs(d.budgets?.build_ms), 'main+preload+renderer (no per-target CLI)'],
        ['npm test', fmtMs(metrics.test_ms), fmtMs(d.budgets?.test_ms), ''],
        ['bundle main', fmtBytes(metrics.bundle_main_bytes), fmtBytes(d.budgets?.bundle_main_bytes), ''],
        ['bundle preload', fmtBytes(metrics.bundle_preload_bytes), fmtBytes(d.budgets?.bundle_preload_bytes), ''],
        ['bundle renderer', fmtBytes(metrics.bundle_renderer_bytes), fmtBytes(d.budgets?.bundle_renderer_bytes), ''],
      ],
    ) : '_not measured (pass --timings or run without --no-timings)_',
    '',
    metrics?.bundle_renderer_entries && Object.keys(metrics.bundle_renderer_entries).length
      ? '### Renderer entries\n' + table(
        ['entry', 'size'],
        Object.entries(metrics.bundle_renderer_entries)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 25)
          .map(([k, v]) => [k, fmtBytes(v)]),
      )
      : '',
    '',
    '### Metric warnings (never fail the build)',
    warns.length
      ? table(['metric', 'current', '4-week median', 'budget', 'reason'], warns.map((w) => [w.key, String(w.current), String(w.median ?? 'n/a'), String(w.budget ?? 'n/a'), w.reason]))
      : '_none_',
    '',
    '## Check harness health',
    checkHealth
      ? [
        `Window: last ${checkHealth.windowDays} days, ${checkHealth.sampleCount} samples (planning/logs/check-stats.jsonl, local only).`,
        '',
        '### 10 slowest checks',
        table(['check', 'max ms', 'runs'], (checkHealth.slowest || []).map((c) => [c.check, String(c.maxMs), String(c.runs)])),
        '',
        '### Quarantine candidates (passed only after retry >2 times in window)',
        (checkHealth.quarantineCandidates || []).length
          ? table(['check', 'pass-after-retry', 'runs'], checkHealth.quarantineCandidates.map((c) => [c.check, String(c.passAfterRetry), String(c.runs)]))
          : '_none_',
      ].join('\n')
      : '_no check-stats.jsonl yet_',
    '',
    '## Retirement candidates (oneoff, retire-after published)',
    retire.length
      ? table(['file', 'owner', 'retire-after'], retire.map((t) => [t.file || t.owner, t.owner, t.retireAfter])) + '\n\nManager may move these to `planning/app/checks/_retired/` (no auto-delete).'
      : '_none_',
    '',
    '## Security (npm audit)',
    table(['package', 'severity', 'fix'], (d.audit || []).map((a) => [a.name, a.severity, a.fixAvailable])),
    '',
    '## Patch updates (safe for maint:apply)',
    table(['package', 'current', 'latest', 'type'], g.patch.map(row)),
    '',
    '## Minor updates (maint:apply --level=minor)',
    table(['package', 'current', 'latest', 'type'], g.minor.map(row)),
    '',
    '## Major updates (task files, never auto-applied)',
    table(['package', 'current', 'latest', 'type'], g.major.map(row)),
    '',
    '## Electron',
    d.electron ? table(['installed', 'latest same major', 'latest stable'], [[d.electron.current, d.electron.sameMajor || 'n/a', d.electron.latest || 'n/a']]) : '_not checked_',
    '',
    '## Pinned native sources',
    table(['component', 'pinned', 'latest upstream', 'status'], (d.pins || []).map((p) => [p.id, p.version, p.latest || 'n/a', p.status])),
    '',
    '## Task files written',
    (d.tasks || []).length ? d.tasks.map((t) => `- ${t}`).join('\n') : '_none_',
    '',
    '## Temp prune (our own %TEMP% folders older than 48 h)',
    d.prune ? `Removed ${d.prune.removed} folder(s), ${(d.prune.bytes / 1048576).toFixed(1)} MB; kept ${d.prune.kept} (recent or live owner).${d.prune.dry ? ' (dry run: nothing removed)' : ''}` : '_not run_',
    '',
    '## Errors (non-fatal)',
    (d.errors || []).length ? d.errors.map((e) => `- ${e}`).join('\n') : '_none_',
    '',
  ]
  return parts.filter((p, i) => !(p === '' && parts[i - 1] === '')).join('\n')
}
