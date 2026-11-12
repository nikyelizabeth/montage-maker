/**
 * Private-dev version: `<next-milestone>-dev.<N>+<sha7>`.
 * Next milestone defaults to 1.6.9 (RELEASE-MAP) until package.json catches up.
 */
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { execSync } from 'node:child_process'

export const DEFAULT_NEXT_MILESTONE = '1.6.9'
export const STATE_REL = 'planning/logs/devbuild/state.json'

export function readPackageVersion(root = process.cwd()) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  return typeof pkg.version === 'string' ? pkg.version : '0.0.0'
}

/** Prefer an explicit next milestone; else package major.minor.(patch+1) when package lags the map. */
export function nextMilestone(root = process.cwd(), env = process.env) {
  if (env.MM_DEVBUILD_MILESTONE && /^\d+\.\d+\.\d+$/.test(env.MM_DEVBUILD_MILESTONE)) return env.MM_DEVBUILD_MILESTONE
  const pkg = readPackageVersion(root)
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(pkg)
  if (!m) return DEFAULT_NEXT_MILESTONE
  // While package.json is still on a shipped milestone, private-dev targets the next map row.
  if (pkg === '1.6.8') return DEFAULT_NEXT_MILESTONE
  return `${m[1]}.${m[2]}.${Number(m[3]) + 1}`
}

export function gitSha(root = process.cwd(), short = true) {
  try {
    const full = execSync('git rev-parse HEAD', { cwd: root, encoding: 'utf8' }).trim()
    return short ? full.slice(0, 7) : full
  } catch {
    return short ? 'unknown' : 'unknown'
  }
}

export function loadState(root = process.cwd()) {
  const p = join(root, STATE_REL)
  if (!existsSync(p)) return { lastN: 0, lastVersion: null, lastSha: null, lastAt: null }
  try {
    const j = JSON.parse(readFileSync(p, 'utf8'))
    return {
      lastN: Number.isFinite(j.lastN) ? j.lastN : 0,
      lastVersion: typeof j.lastVersion === 'string' ? j.lastVersion : null,
      lastSha: typeof j.lastSha === 'string' ? j.lastSha : null,
      lastAt: typeof j.lastAt === 'string' ? j.lastAt : null
    }
  } catch {
    return { lastN: 0, lastVersion: null, lastSha: null, lastAt: null }
  }
}

export function saveState(root, state) {
  const p = join(root, STATE_REL)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify(state, null, 2) + '\n', 'utf8')
}

/** Build the next private-dev version object. */
export function planVersion(root = process.cwd(), env = process.env) {
  const milestone = nextMilestone(root, env)
  const state = loadState(root)
  const n = (env.MM_DEVBUILD_N && /^\d+$/.test(env.MM_DEVBUILD_N) ? Number(env.MM_DEVBUILD_N) : state.lastN + 1)
  const sha = gitSha(root, true)
  const shaFull = gitSha(root, false)
  const version = `${milestone}-dev.${n}+${sha}`
  const tag = `dev-${n}`
  return { milestone, n, sha, shaFull, version, tag, state }
}
