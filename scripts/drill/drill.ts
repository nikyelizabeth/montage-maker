/** Crash-drill driver (RH-1): runs scenarios in a faulted child, kills it at a seeded op, validates the leftovers. */
import { execFile } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { mulberry32, type CrashMode } from './faultFs'
import { SCENARIOS, type Scenario } from './scenarios'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const HOOKS = path.resolve(HERE, '../../test/ts-hooks.mjs')
const CHILD = path.join(HERE, 'child.ts')

export interface CaseResult {
  scenario: string
  mode: CrashMode
  seed: number
  crashAt: number
  crashed: boolean
  problems: string[]
}

interface RunOutcome {
  code: number | null
  stderr: string
}

const spawnChild = (args: string[]): Promise<RunOutcome> =>
  new Promise((resolve) => {
    execFile(process.execPath, ['--import', pathToFileURL(HOOKS).href, CHILD, ...args], { windowsHide: true, timeout: 120_000 }, (err, _out, stderr) => {
      const code = err ? (err as unknown as { code?: number }).code : 0
      resolve({ code: typeof code === 'number' ? code : 1, stderr })
    })
  })

async function readAcks(file: string): Promise<Record<string, unknown>[]> {
  const text = await readFile(file, 'utf8').catch(() => '')
  return text
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>)
}

/** One drill case. crashAt 0 = run to the end (counts the ops and proves the validator accepts an undisturbed run). */
export async function runCase(s: Scenario, root: string, id: string, mode: CrashMode, seed: number, crashAt: number): Promise<CaseResult & { ops: number }> {
  const base = path.join(root, id)
  const dir = path.join(base, 'data')
  const ctl = path.join(base, 'ctl')
  await mkdir(dir, { recursive: true })
  await mkdir(ctl, { recursive: true })
  const result = { scenario: s.name, mode, seed, crashAt, crashed: false, problems: [] as string[], ops: 0 }
  try {
    await s.setup(dir)
    const out = await spawnChild([s.name, dir, ctl, String(crashAt), mode, String(seed)])
    const status = JSON.parse(await readFile(path.join(ctl, 'status.json'), 'utf8').catch(() => 'null')) as { ops: number; crashed: boolean } | null
    if (out.code !== 0 && out.code !== 77) result.problems.push(`the scenario itself failed (exit ${out.code}): ${out.stderr.trim().split('\n').slice(0, 4).join(' | ')}`)
    else if (!status) result.problems.push('the child left no status file')
    else {
      result.ops = status.ops
      result.crashed = status.crashed
      if (crashAt === 0 && status.crashed) result.problems.push('counting run crashed')
    }
    if (result.problems.length === 0) result.problems.push(...(await s.validate(dir, await readAcks(path.join(ctl, 'acks.log')), mode)))
  } catch (e) {
    result.problems.push(`validator threw: ${(e as Error).stack ?? e}`)
  } finally {
    await rm(base, { recursive: true, force: true }).catch(() => {})
  }
  return result
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>): Promise<void> {
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => void (await (async () => { for (;;) { const k = i++; if (k >= items.length) return; await fn(items[k]!) } })())))
}

export interface DrillOptions {
  seeds: number[]
  scenarios?: string[]
  concurrency?: number
  log?: (line: string) => void
}

export interface DrillSummary {
  cases: number
  crashes: number
  failures: CaseResult[]
  perScenario: Record<string, { cases: number; ops: number }>
}

export async function runDrill(o: DrillOptions): Promise<DrillSummary> {
  const log = o.log ?? (() => {})
  const root = await mkdtemp(path.join(tmpdir(), 'mm-drill-'))
  const summary: DrillSummary = { cases: 0, crashes: 0, failures: [], perScenario: {} }
  try {
    for (const s of SCENARIOS.filter((x) => !o.scenarios || o.scenarios.includes(x.name))) {
      // Counting pass: the undisturbed run must validate clean and tells how many ops there are to crash at.
      const base = await runCase(s, root, `${s.name}-count`, 'kill', 0, 0)
      summary.cases++
      if (base.problems.length) {
        summary.failures.push(base)
        log(`FAIL ${s.name} undisturbed run: ${base.problems.join('; ')}`)
        continue
      }
      summary.perScenario[s.name] = { cases: 1, ops: base.ops }
      const jobs: { mode: CrashMode; seed: number; crashAt: number }[] = []
      for (const mode of ['kill', 'power'] as CrashMode[]) {
        for (const seed of o.seeds) jobs.push({ mode, seed, crashAt: 1 + Math.floor(mulberry32(seed * 104729 + (mode === 'kill' ? 1 : 2))() * base.ops) })
      }
      await pool(jobs, o.concurrency ?? 4, async (j) => {
        const r = await runCase(s, root, `${s.name}-${j.mode}-${j.seed}`, j.mode, j.seed, j.crashAt)
        summary.cases++
        summary.perScenario[s.name]!.cases++
        if (r.crashed) summary.crashes++
        if (r.problems.length) {
          summary.failures.push(r)
          log(`FAIL ${s.name} mode=${j.mode} seed=${j.seed} crashAt=${j.crashAt}/${base.ops}: ${r.problems.join('; ')}`)
        }
      })
      log(`${s.name}: ${base.ops} ops, ${summary.perScenario[s.name]!.cases} cases`)
    }
  } finally {
    await rm(root, { recursive: true, force: true }).catch(() => {})
  }
  return summary
}
