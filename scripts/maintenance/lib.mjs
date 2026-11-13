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

/** Markdown report from the collected data. `errors` = non-fatal network/tool failures. */
export function renderReport(d) {
  const g = groupOutdated(d.outdated || [])
  const row = (r) => [r.name, r.current, r.latest, r.type]
  const parts = [
    `# MAINT report ${d.date}`,
    '',
    `Generated by \`npm run maint:check\`. Nothing was changed except our own stale temp folders (see Temp prune).`,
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
  return parts.join('\n')
}
