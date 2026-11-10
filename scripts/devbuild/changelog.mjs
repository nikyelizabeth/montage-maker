/**
 * CHANGELOG-dev-<N>.md from commit subjects + task report titles since the previous private-dev build.
 */
import { execSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

function gitLogSince(root, sinceSha) {
  try {
    const range = sinceSha ? `${sinceSha}..HEAD` : '-30'
    const out = execSync(`git log ${range} --pretty=format:%s`, { cwd: root, encoding: 'utf8' })
    return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  } catch {
    return []
  }
}

function classify(subject) {
  const s = subject.toLowerCase()
  if (/\bfix\b|bug|hotfix|repair/.test(s)) return 'fixes'
  if (/\bfeat|feature|add |implement|ux-|daw-|native-/.test(s)) return 'features'
  if (/\bflag|labs|dark|unfinished/.test(s)) return 'flags'
  return 'other'
}

export function buildChangelogMarkdown(opts) {
  const { n, version, sha, subjects, knownIssues = [], flags = [] } = opts
  const buckets = { features: [], fixes: [], flags: [...flags], other: [] }
  for (const s of subjects) buckets[classify(s)].push(s)
  const lines = [
    `# CHANGELOG-dev-${n}`,
    '',
    `Version: \`${version}\``,
    `Git: \`${sha}\``,
    '',
    '## Features',
    ...(buckets.features.length ? buckets.features.map((s) => `- ${s}`) : ['- (none listed from recent commits)']),
    '',
    '## Fixes',
    ...(buckets.fixes.length ? buckets.fixes.map((s) => `- ${s}`) : ['- (none listed from recent commits)']),
    '',
    '## Flags / Labs',
    ...(buckets.flags.length ? buckets.flags.map((s) => `- ${s}`) : ['- (none)']),
    '',
    '## Known issues',
    ...(knownIssues.length ? knownIssues.map((s) => `- ${s}`) : ['- None recorded for this build.']),
    '',
    '## Other commits',
    ...(buckets.other.length ? buckets.other.slice(0, 40).map((s) => `- ${s}`) : ['- (none)']),
    ''
  ]
  return lines.join('\n')
}

export function writeChangelog(root, plan, extra = {}) {
  const subjects = gitLogSince(root, plan.state.lastSha)
  // Pull flag ids from Labs list if present in tree
  let flags = extra.flags ?? []
  const labsPath = join(root, 'src', 'shared', 'flags.ts')
  if (!flags.length && existsSync(labsPath)) {
    const t = readFileSync(labsPath, 'utf8')
    const ids = [...t.matchAll(/id:\s*'([^']+)'/g)].map((m) => m[1])
    flags = ids.map((id) => `Labs: ${id} (default off)`)
  }
  const md = buildChangelogMarkdown({
    n: plan.n,
    version: plan.version,
    sha: plan.shaFull,
    subjects,
    knownIssues: extra.knownIssues ?? [],
    flags
  })
  const dir = join(root, 'planning', 'logs', 'devbuild')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `CHANGELOG-dev-${plan.n}.md`)
  writeFileSync(file, md, 'utf8')
  return { file, md, subjects }
}

/** Keep only the last `keep` changelog files (local). */
export function pruneLocalChangelogs(root, keep = 10) {
  const dir = join(root, 'planning', 'logs', 'devbuild')
  if (!existsSync(dir)) return []
  const files = readdirSync(dir)
    .filter((n) => /^CHANGELOG-dev-\d+\.md$/.test(n))
    .map((n) => ({ n, num: Number(/^CHANGELOG-dev-(\d+)\.md$/.exec(n)[1]) }))
    .sort((a, b) => b.num - a.num)
  const removed = []
  for (const f of files.slice(keep)) {
    // Agents cannot delete — list for manager
    removed.push(f.n)
  }
  return removed
}
