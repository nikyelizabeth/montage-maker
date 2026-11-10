/**
 * Frequency rules (owner 2026-11-09 23:37 B):
 * - coalesce: quiet ~15 min OR 3 h max since last build
 * - skip when change since last build is only planning/, docs/, or tests
 * - DEVBUILD-NOW on-demand jumps the queue
 */
import { existsSync, mkdirSync, appendFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { execSync } from 'node:child_process'

export const QUIET_MS = 15 * 60 * 1000
export const MAX_SINCE_LAST_MS = 3 * 60 * 60 * 1000
export const NOW_REL = 'planning/DEVBUILD-NOW'
export const QUIET_REL = 'planning/QUIET'

const SKIP_PREFIXES = ['planning/', 'docs/', 'test/', 'tests/']

export function isOnDemand(root = process.cwd()) {
  return existsSync(join(root, NOW_REL))
}

export function isQuietSoak(root = process.cwd()) {
  return existsSync(join(root, QUIET_REL))
}

export function clearOnDemand(root = process.cwd()) {
  const p = join(root, NOW_REL)
  if (existsSync(p)) {
    try {
      unlinkSync(p)
      return true
    } catch {
      return false
    }
  }
  return false
}

export function changedPathsSince(root, sinceSha) {
  if (!sinceSha) return ['(no-prior)']
  try {
    const out = execSync(`git diff --name-only ${sinceSha}..HEAD`, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    })
    return out
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
  } catch {
    return ['(diff-failed)']
  }
}

export function onlyDocsPlanningTests(paths) {
  if (!paths.length || paths[0] === '(no-prior)' || paths[0] === '(diff-failed)') return false
  return paths.every((p) => SKIP_PREFIXES.some((pre) => p === pre.slice(0, -1) || p.startsWith(pre)))
}

/**
 * @returns {{ action: 'build'|'wait'|'skip'|'blocked', reason: string }}
 */
export function coalesceDecision(opts) {
  const { root = process.cwd(), lastAt = null, lastSha = null, now = Date.now(), force = false } = opts
  if (isQuietSoak(root)) return { action: 'blocked', reason: 'planning/QUIET present — never during QUIET soaks' }
  if (force || isOnDemand(root)) return { action: 'build', reason: 'on-demand (DEVBUILD-NOW or --force)' }
  if (!lastAt) return { action: 'build', reason: 'no prior private-dev build' }

  const lastMs = Date.parse(lastAt)
  if (!Number.isFinite(lastMs)) return { action: 'build', reason: 'prior timestamp unreadable' }
  const since = now - lastMs
  if (since >= MAX_SINCE_LAST_MS) return { action: 'build', reason: `3 h max since last build (${Math.round(since / 60000)} min)` }

  const paths = changedPathsSince(root, lastSha)
  if (lastSha && onlyDocsPlanningTests(paths)) {
    return { action: 'skip', reason: 'changes since last build are only planning/, docs/, or tests' }
  }

  let headCommitMs = now
  try {
    const t = execSync('git log -1 --format=%ct HEAD', { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    headCommitMs = Number(t) * 1000
  } catch {
    /* keep now */
  }
  const quietFor = now - headCommitMs
  if (quietFor >= QUIET_MS) return { action: 'build', reason: `develop quiet ≥15 min (${Math.round(quietFor / 60000)} min)` }

  return {
    action: 'wait',
    reason: `coalescing: quiet ${Math.round(quietFor / 60000)} min (<15), last build ${Math.round(since / 60000)} min ago (<180)`
  }
}

export function recordMetric(root, row) {
  const dir = join(root, 'planning', 'metrics')
  const file = join(dir, 'devbuild-times.jsonl')
  try {
    mkdirSync(dir, { recursive: true })
    appendFileSync(file, JSON.stringify(row) + '\n', 'utf8')
  } catch {
    /* best-effort */
  }
}
