import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
// @ts-expect-error plain .mjs script
import { lintTaskText, lintPaths, parseTaskMarkdown } from '../scripts/task-lint.mjs'

type Finding = { severity: 'error' | 'warn'; code: string; message: string }
type FileReport = { file: string; findings: Finding[]; errors: number; warnings: number }

const COMPLETE = `# Task
Status: proposed
Model: sonnet
Agents: cursor
Id: PROC-sample-complete
Release: process (stage 1)
Requested: 2026-11-10
Lane: B
Size: small
Depends: none
Owns: scripts/task-lint.mjs, test/taskLint.test.ts
Must-not-touch: planning/queue
Schema-risk: no
Tests: node --import ./test/ts-hooks.mjs --test test/taskLint.test.ts
Deliverables: scripts/task-lint.mjs; package.json script task:lint; test/taskLint.test.ts
Acceptance: lint passes on this file; three incomplete samples are flagged

# Goal
Complete handoff sample for task:lint.
`

const INCOMPLETE_MISSING_CORE = `# Task
Status: ready
Model: sonnet
Id: PROC-sample-incomplete-core
Release: process
Lane: B
Owns: src/shared/foo.ts
Must-not-touch: none

# Goal
Missing Agents, Depends, Tests, Deliverables, Acceptance.
`

const INCOMPLETE_VAGUE_OWNS = `# Task
Status: ready
Model: sonnet
Agents: cursor
Id: PROC-sample-vague-owns
Release: process
Lane: B
Depends: none
Owns: files named in the audit evidence
Must-not-touch: none
Tests: npm run typecheck
Deliverables: report
Acceptance: flagged for vague Owns

# Goal
Vague Owns sample.
`

const INCOMPLETE_SCHEMA = `# Task
Status: proposed
Model: sonnet
Agents: cursor
Id: PROC-sample-schema
Release: process
Requested: 2026-11-10
Lane: B
Depends: none
Owns: src/main/migrations/project-format.ts, docs/spec/project-format.md
Must-not-touch: stable data
Tests: npm test
Deliverables: migration + tests
Acceptance: Schema-risk required

# Goal
Touches project format migration without Schema-risk.
`

test('parseTaskMarkdown reads headers and Goal', () => {
  const { headers } = parseTaskMarkdown(COMPLETE) as { headers: Record<string, string> }
  assert.equal(headers.Id, 'PROC-sample-complete')
  assert.equal(headers.Lane, 'B')
  assert.match(headers.Goal || '', /Complete handoff/)
})

test('complete new task: 0 errors', () => {
  const findings = lintTaskText(COMPLETE) as Finding[]
  assert.deepEqual(
    findings.filter((f: Finding) => f.severity === 'error'),
    [],
    findings.map((f: Finding) => `${f.code}:${f.message}`).join('; ')
  )
})

test('flags 3 known-incomplete samples', () => {
  const core = lintTaskText(INCOMPLETE_MISSING_CORE) as Finding[]
  const vague = lintTaskText(INCOMPLETE_VAGUE_OWNS) as Finding[]
  const schema = lintTaskText(INCOMPLETE_SCHEMA) as Finding[]

  assert.ok(core.some((f: Finding) => f.code === 'missing-agents'), 'core: agents')
  assert.ok(core.some((f: Finding) => f.code === 'missing-depends'), 'core: depends')
  assert.ok(core.some((f: Finding) => f.code === 'missing-tests'), 'core: tests')
  assert.ok(core.some((f: Finding) => f.code === 'missing-deliverables'), 'core: deliverables')
  assert.ok(core.some((f: Finding) => f.code === 'missing-acceptance'), 'core: acceptance')
  assert.ok(core.some((f: Finding) => f.code === 'missing-requested' && f.severity === 'warn'), 'core: requested warn')

  assert.ok(vague.some((f: Finding) => f.code === 'vague-owns'), 'vague owns')

  assert.ok(schema.some((f: Finding) => f.code === 'missing-schema-risk'), 'schema-risk')
  assert.equal(
    schema.filter((f: Finding) => f.code === 'missing-requested').length,
    0,
    'schema sample has Requested'
  )
})

test('Requested missing on proposed is an error', () => {
  const text = COMPLETE.replace(/^Requested:.*$/m, '')
  const findings = lintTaskText(text) as Finding[]
  const hit = findings.find((f: Finding) => f.code === 'missing-requested')
  assert.ok(hit)
  assert.equal(hit!.severity, 'error')
})

test('Schema-risk value must be yes|no', () => {
  const text = COMPLETE.replace('Schema-risk: no', 'Schema-risk: maybe')
  const findings = lintTaskText(text) as Finding[]
  assert.ok(findings.some((f: Finding) => f.code === 'schema-risk-value'))
})

test('boilerplate G-MIGRATE in body does not force Schema-risk', () => {
  const text = COMPLETE.replace(
    'Complete handoff sample for task:lint.',
    'Complete handoff sample.\n\n## Binding rules\n- G-MIGRATE never self-approved.\n'
  )
  const findings = lintTaskText(text) as Finding[]
  assert.equal(findings.filter((f: Finding) => f.code === 'missing-schema-risk').length, 0)
})

test('npm run task:lint flags incomplete samples on disk', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-task-lint-'))
  try {
    const good = path.join(dir, 'good.md')
    const a = path.join(dir, 'incomplete-core.md')
    const b = path.join(dir, 'incomplete-vague.md')
    const c = path.join(dir, 'incomplete-schema.md')
    fs.writeFileSync(good, COMPLETE)
    fs.writeFileSync(a, INCOMPLETE_MISSING_CORE)
    fs.writeFileSync(b, INCOMPLETE_VAGUE_OWNS)
    fs.writeFileSync(c, INCOMPLETE_SCHEMA)

    const reports = lintPaths([dir]) as FileReport[]
    assert.equal(reports.length, 4)
    const by = Object.fromEntries(reports.map((r: FileReport) => [path.basename(r.file), r]))
    assert.equal(by['good.md'].errors, 0)
    assert.ok(by['incomplete-core.md'].errors >= 3)
    assert.ok(by['incomplete-vague.md'].findings.some((f: Finding) => f.code === 'vague-owns'))
    assert.ok(by['incomplete-schema.md'].findings.some((f: Finding) => f.code === 'missing-schema-risk'))

    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }
    assert.match(pkg.scripts['task:lint'], /scripts\/task-lint\.mjs/)

    const run = spawnSync(process.execPath, ['scripts/task-lint.mjs', good], {
      encoding: 'utf8',
      cwd: process.cwd()
    })
    assert.equal(run.status, 0, run.stdout + run.stderr)
    assert.match(run.stdout, /task:lint summary: 1 file\(s\), 0 error\(s\)/)

    const bad = spawnSync(process.execPath, ['scripts/task-lint.mjs', a, b, c], {
      encoding: 'utf8',
      cwd: process.cwd()
    })
    assert.equal(bad.status, 1, bad.stdout + bad.stderr)
    assert.match(bad.stdout, /vague-owns/)
    assert.match(bad.stdout, /missing-schema-risk/)
    assert.match(bad.stdout, /3 file\(s\)/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
