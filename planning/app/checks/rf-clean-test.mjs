// check: oneoff owner=rf-clean-test retire-after=never
// Reproduce the release test run in a clean clone of develop.
// Usage: node planning/app/checks/rf-clean-test.mjs [--keep]   (--keep reuses an existing clone, re-pulling develop)
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync, mkdirSync, writeFileSync, cpSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const repo = resolve('.')
const root = join(tmpdir(), 'mm-rf')
const clean = join(root, 'clean')
const keep = process.argv.includes('--keep')
const log = join(repo, 'planning', 'logs', 'rf-clean-test.log')

const env = {}
for (const [k, v] of Object.entries(process.env)) {
  if (/^(MM_|MONTAGE_)/i.test(k)) continue
  env[k] = v
}
const sh = (cmd, args, cwd, e = env) =>
  spawnSync(cmd, args, { cwd, env: e, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 1 << 28 })

mkdirSync(root, { recursive: true })
if (!keep || !existsSync(clean)) {
  rmSync(clean, { recursive: true, force: true })
  let r = sh('git', ['clone', '--branch', 'develop', '--single-branch', repo, clean], root)
  console.log('clone', r.status, r.stderr.trim())
  if (r.status !== 0) process.exit(2)
  r = sh('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund'], clean)
  console.log('npm ci', r.status, (r.stderr || '').slice(-600))
  if (r.status !== 0) {
    console.log('npm ci failed; copying node_modules from worktree')
    rmSync(join(clean, 'node_modules'), { recursive: true, force: true })
    cpSync(join(repo, 'node_modules'), join(clean, 'node_modules'), { recursive: true })
  }
} else {
  const r = sh('git', ['pull', '--ff-only', repo, 'develop'], clean)
  console.log('pull', r.status, r.stderr.trim())
}

const r = sh('node', ['--import', './test/ts-hooks.mjs', '--test', '--test-timeout=60000', '--test-reporter=spec', 'test/*.test.ts'], clean)
writeFileSync(log, `exit ${r.status}\n--- stdout ---\n${r.stdout}\n--- stderr ---\n${r.stderr}\n`)
const out = r.stdout + r.stderr
const fails = out.split('\n').filter((l) => /^\s*✖|^\s*not ok/.test(l))
console.log('exit', r.status)
console.log(out.split('\n').filter((l) => /^ℹ (tests|pass|fail|skipped)/.test(l)).join('\n'))
console.log(fails.slice(0, 40).join('\n'))
