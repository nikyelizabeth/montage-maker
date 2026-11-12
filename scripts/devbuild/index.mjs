#!/usr/bin/env node
/**
 * npm run devbuild — private DEV BUILD channel (PROC-dev-build-channel).
 * Same appId/productName/user-data as milestone builds; version `<milestone>-dev.<N>+<sha>`.
 *
 * Flags:
 *   --force          ignore coalesce wait
 *   --skip-checks    skip essential suite (still runs FFmpeg + native presence)
 *   --pack-only      checks + package, no publish
 *   --dry-publish    print gh command only
 *   --decision-only  print coalesce decision and exit 0
 */
import { join } from 'node:path'
import { writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs'
import { planVersion, saveState } from './version.mjs'
import { runEssentialChecks } from './checks.mjs'
import { writeChangelog, pruneLocalChangelogs } from './changelog.mjs'
import { coalesceDecision, clearOnDemand, recordMetric } from './coalesce.mjs'
import { publishPrivatePrerelease, writeLatestPointer, findInstaller } from './publish.mjs'
import { execSync } from 'node:child_process'

const root = process.cwd()
const args = new Set(process.argv.slice(2))
const force = args.has('--force')
const skipChecks = args.has('--skip-checks')
const packOnly = args.has('--pack-only')
const dryPublish = args.has('--dry-publish')
const decisionOnly = args.has('--decision-only')

const started = Date.now()
const plan = planVersion(root)
const decision = coalesceDecision({
  root,
  lastAt: plan.state.lastAt,
  lastSha: plan.state.lastSha,
  force
})

console.log(`[devbuild] version=${plan.version} tag=${plan.tag} decision=${decision.action} (${decision.reason})`)

if (decisionOnly) {
  process.exit(0)
}

if (decision.action === 'blocked') {
  console.error(`[devbuild] blocked: ${decision.reason}`)
  process.exit(2)
}
if (decision.action === 'wait') {
  console.log(`[devbuild] wait: ${decision.reason}`)
  process.exit(0)
}
if (decision.action === 'skip') {
  console.log(`[devbuild] skip: ${decision.reason}`)
  process.exit(0)
}

let checkInfo
try {
  checkInfo = runEssentialChecks({ root, headSha: plan.shaFull, skipEssential: skipChecks })
} catch (e) {
  console.error(`[devbuild] checks failed: ${e && e.message ? e.message : e}`)
  process.exit(1)
}

const changelog = writeChangelog(root, plan)
const pruneList = pruneLocalChangelogs(root, 10)
if (pruneList.length) {
  console.log(`[devbuild] Manager: delete old changelogs (agents cannot delete): ${pruneList.join(', ')}`)
}

// Package with same identity as milestone (private-dev mode on dist.mjs)
console.log('[devbuild] packaging (same appId/productName; MM_CHANNEL=stable)')
const env = {
  ...process.env,
  MM_DEVBUILD_VERSION: plan.version,
  MM_DEVBUILD_SHA: plan.shaFull
}
try {
  execSync(`node scripts/dist.mjs private-dev --version=${plan.version}`, { cwd: root, stdio: 'inherit', env, shell: true })
} catch (e) {
  console.error('[devbuild] packaging failed')
  process.exit(1)
}

const installer = findInstaller(root)
const buildSize = installer && existsSync(installer) ? statSync(installer).size : null

let publish = { ok: false, detail: 'pack-only' }
if (!packOnly) {
  publish = publishPrivatePrerelease({ root, plan, changelogPath: changelog.file, dryRun: dryPublish })
  console.log(`[devbuild] publish: ${publish.detail}`)
}

writeLatestPointer(root, plan, publish)
clearOnDemand(root)

const finished = Date.now()
const minutes = Math.round(((finished - started) / 60000) * 10) / 10
saveState(root, {
  lastN: plan.n,
  lastVersion: plan.version,
  lastSha: plan.shaFull,
  lastAt: new Date(finished).toISOString(),
  lastInstaller: installer,
  lastSizeBytes: buildSize,
  lastMinutes: minutes,
  reusedValidated: checkInfo.reusedValidated
})

recordMetric(root, {
  at: new Date(finished).toISOString(),
  version: plan.version,
  sha: plan.shaFull,
  minutes,
  sizeBytes: buildSize,
  reusedValidated: checkInfo.reusedValidated,
  ran: checkInfo.ran,
  skipped: checkInfo.skipped,
  published: !!(publish && publish.ok && publish.url)
})

const summaryDir = join(root, 'planning', 'logs', 'devbuild')
mkdirSync(summaryDir, { recursive: true })
writeFileSync(
  join(summaryDir, `build-${plan.n}.json`),
  JSON.stringify(
    {
      version: plan.version,
      tag: plan.tag,
      sha: plan.shaFull,
      minutes,
      sizeBytes: buildSize,
      installer,
      checks: checkInfo,
      publish
    },
    null,
    2
  ) + '\n'
)

console.log(`[devbuild] done version=${plan.version} minutes=${minutes} sizeBytes=${buildSize}`)
if (minutes > 45) console.warn(`[devbuild] WARNING: merge→installable ${minutes} min exceeds 45-min target`)
