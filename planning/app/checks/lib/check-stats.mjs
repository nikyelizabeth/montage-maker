// Append-only timing/flake log for harness and qa:ui runs (local only: planning/logs/check-stats.jsonl).
// Each line: { ts, check, ms, result, retried }. Never deletes or skips checks; MAINT report only summarises.
import { appendFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

// Repo root = process.cwd() (agents run from the worktree). Do not walk up from import.meta.url:
// planning/ is a junction into lane A's tree, so dirname(import.meta.url) can leave this worktree.
export function checkStatsPath(cwd = process.cwd()) {
  return path.join(cwd, 'planning', 'logs', 'check-stats.jsonl')
}
export const CHECK_STATS_PATH = checkStatsPath()

/** Append one run record. result = pass|fail|untested|error; retried = true when this pass followed a prior fail in the same driver. */
export function appendCheckStat({ check, ms, result, retried = false, ts = new Date().toISOString() } = {}) {
  if (!check) return
  const line = JSON.stringify({
    ts,
    check: String(check),
    ms: Number.isFinite(ms) ? Math.round(ms) : 0,
    result: String(result || 'unknown'),
    retried: Boolean(retried),
  })
  const file = checkStatsPath()
  mkdirSync(path.dirname(file), { recursive: true })
  appendFileSync(file, line + '\n', 'utf8')
}

/** Record process wall time for a check script (argv[1]) when the process exits. Idempotent per process. */
let installed = false
export function installProcessExitStats(checkName) {
  if (installed || process.env.MM_CHECK_STATS === '0') return
  installed = true
  const name = checkName || (process.argv[1] ? path.basename(process.argv[1]).replace(/\\/g, '/') : 'unknown')
  const started = Date.now()
  const finish = (code) => {
    try {
      appendCheckStat({
        check: name,
        ms: Date.now() - started,
        result: code === 0 || code === undefined || code === null ? 'pass' : 'fail',
        retried: false,
      })
    } catch { /* never break the check */ }
  }
  process.on('exit', finish)
}

/** Call once from shared check helpers so hw.ps1 check runs that import fresh/profiles are timed. */
export function ensureCheckStats() {
  installProcessExitStats()
}
