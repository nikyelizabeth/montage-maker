// MT-2 code-health metrics. Read-only diagnostics; reuses scripts/module-areas.mjs and
// scripts/check-boundaries.mjs (cycles + boundary violations). No new dependencies.
//   node scripts/health/metrics.mjs [--root <dir>] [--out <file>] [--coverage]
// Without --out the JSON goes to stdout; --coverage additionally runs `node --test --experimental-test-coverage`
// (slow) and records the line/branch/function summary.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from '@babel/parser'
import { inventory, areaOf, areas } from '../module-areas.mjs'
import { coverageSummary } from './coverage.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
export const COMPLEXITY_THRESHOLD = 40 // ratchet: functions at or above this are "high"
const DUP_WINDOW = 8 // consecutive normalised lines that count as one duplicated block
const FN_TYPES = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod', 'ClassMethod', 'ClassPrivateMethod'])
const BRANCH = new Set(['IfStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement', 'WhileStatement', 'DoWhileStatement', 'CatchClause', 'ConditionalExpression'])
const SKIP_KEYS = new Set(['loc', 'start', 'end', 'extra', 'comments', 'tokens', 'leadingComments', 'trailingComments', 'innerComments'])

function fnName(node, parent) {
  if (node.id?.name) return node.id.name
  if (node.key) return node.key.name ?? node.key.value ?? '<computed>'
  if (parent?.type === 'VariableDeclarator' && parent.id?.name) return parent.id.name
  if (parent?.type === 'AssignmentExpression' && parent.left?.property?.name) return parent.left.property.name
  if (parent?.type === 'ObjectProperty' && parent.key) return parent.key.name ?? parent.key.value ?? '<prop>'
  if (parent?.type === 'ClassProperty' && parent.key?.name) return parent.key.name
  return '<anonymous>'
}

// Cyclomatic complexity per function; nested functions are counted separately.
function functionsOf(source, file) {
  const out = []
  const seen = new Map()
  function walk(node, parent, owner) {
    let current = owner
    if (FN_TYPES.has(node.type)) {
      const name = fnName(node, parent)
      const n = (seen.get(name) ?? 0) + 1
      seen.set(name, n)
      current = { id: `${file}::${name}#${n}`, name, line: node.loc.start.line, complexity: 1 }
      out.push(current)
    } else if (current) {
      if (BRANCH.has(node.type)) current.complexity++
      else if (node.type === 'SwitchCase' && node.test) current.complexity++
      else if ((node.type === 'LogicalExpression') || (node.type === 'AssignmentExpression' && ['&&=', '||=', '??='].includes(node.operator))) current.complexity++
    }
    for (const [key, value] of Object.entries(node)) {
      if (SKIP_KEYS.has(key)) continue
      if (Array.isArray(value)) { for (const child of value) if (child?.type) walk(child, node, current) }
      else if (value?.type) walk(value, node, current)
    }
  }
  walk(source.program, null, null)
  return out
}

function normalisedLines(text) {
  const lines = []
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim()
    if (line.length < 12 || /^(\/\/|\/\*|\*|import |export \{|\}|\)|\]|else)/.test(line)) continue
    lines.push(line)
  }
  return lines
}

export function collect(root, { coverage = false } = {}) {
  const files = inventory(root)
  const jsFiles = files.filter((f) => /\.[cm]?[jt]sx?$/.test(f))
  const modules = {}
  for (const a of areas) modules[a.id] = { root: a.root, files: 0, lines: 0, functions: 0, highComplexity: 0, maxComplexity: 0, duplicatedLines: 0 }
  const functions = []
  const windows = new Map() // hash -> [{file}]
  const fileLines = new Map()
  const parseErrors = []
  for (const file of files) {
    const text = readFileSync(path.join(root, file), 'utf8')
    const area = areaOf(file)?.id
    const m = modules[area]
    if (m) { m.files++; m.lines += text.split('\n').length }
    if (area === 'tests') continue // tests are measured for size only; duplication/complexity target product code
    const lines = normalisedLines(text)
    fileLines.set(file, lines)
    for (let i = 0; i + DUP_WINDOW <= lines.length; i++) {
      const key = lines.slice(i, i + DUP_WINDOW).join('\n')
      const list = windows.get(key)
      if (list) list.push({ file, i })
      else windows.set(key, [{ file, i }])
    }
    if (!/\.[cm]?[jt]sx?$/.test(file)) continue
    try {
      const ast = parse(text, { sourceType: 'unambiguous', plugins: ['typescript', 'jsx'], errorRecovery: false })
      for (const f of functionsOf(ast, file)) {
        functions.push({ ...f, file, area })
        if (m) { m.functions++; m.maxComplexity = Math.max(m.maxComplexity, f.complexity); if (f.complexity >= COMPLEXITY_THRESHOLD) m.highComplexity++ }
      }
    } catch (e) { parseErrors.push({ file, error: String(e.message).split('\n')[0] }) }
  }
  // Duplication: a line is "duplicated" when it sits inside any window that occurs more than once.
  const dupMarks = new Map()
  let blocks = 0
  for (const list of windows.values()) {
    if (list.length < 2) continue
    blocks++
    for (const { file, i } of list) {
      let set = dupMarks.get(file)
      if (!set) dupMarks.set(file, (set = new Set()))
      for (let k = 0; k < DUP_WINDOW; k++) set.add(i + k)
    }
  }
  let totalLines = 0, dupLines = 0
  const dupByFile = []
  for (const [file, lines] of fileLines) {
    totalLines += lines.length
    const d = dupMarks.get(file)?.size ?? 0
    dupLines += d
    const m = modules[areaOf(file)?.id]
    if (m) m.duplicatedLines += d
    if (d >= 40) dupByFile.push({ file, duplicatedLines: d })
  }
  dupByFile.sort((a, b) => b.duplicatedLines - a.duplicatedLines || a.file.localeCompare(b.file))

  const boundaries = JSON.parse(execFileSync(process.execPath, [path.join(here, '..', 'check-boundaries.mjs'), '--root', root, '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }))
  functions.sort((a, b) => b.complexity - a.complexity || a.id.localeCompare(b.id))
  const high = functions.filter((f) => f.complexity >= COMPLEXITY_THRESHOLD).map(({ id, complexity }) => ({ id, complexity }))
  const sizes = jsFiles.map((f) => ({ f, n: readFileSync(path.join(root, f), 'utf8').split('\n').length })).sort((a, b) => b.n - a.n)

  return {
    schema: 1,
    complexityThreshold: COMPLEXITY_THRESHOLD,
    totals: { files: files.length, jsFiles: jsFiles.length, functions: functions.length, highComplexityFunctions: high.length, parseErrors: parseErrors.length },
    modules,
    complexity: { high, top: functions.slice(0, 15).map(({ id, complexity }) => ({ id, complexity })) },
    largestFiles: sizes.slice(0, 15).map(({ f, n }) => ({ file: f, lines: n })),
    duplication: { window: DUP_WINDOW, productLines: totalLines, duplicatedLines: dupLines, percent: totalLines ? +(100 * dupLines / totalLines).toFixed(2) : 0, duplicatedBlocks: blocks, worstFiles: dupByFile.slice(0, 15) },
    cycles: boundaries.cycles,
    boundaryViolations: boundaries.violations,
    unresolvedImports: boundaries.unresolved.length,
    coverage: coverage ? runCoverage(root) : { measured: false, note: 'run with --coverage (slow: executes the full JS suite)' },
    parseErrors
  }
}

function runCoverage(root) {
  let out = ''
  let exitCode = 0
  try {
    out = execFileSync(process.execPath, ['--import', './test/ts-hooks.mjs', '--test', '--experimental-test-coverage', '--test-timeout=60000', ...readdirTests(root)], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  } catch (e) {
    out = String(e.stdout ?? '')
    exitCode = e.status ?? 1
    // Keep actual failing tests available to QA, not just the coverage table.
    process.stderr.write(out)
    if (e.stderr) process.stderr.write(String(e.stderr))
    console.error(`Coverage suite failed (exit ${exitCode}): ${e.message.split('\n')[0]}`)
  }
  return coverageSummary(out, exitCode)
}
function readdirTests(root) {
  return inventory(root).filter((f) => /^test\/[^/]+\.test\.ts$/.test(f))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1] }
  const root = path.resolve(arg('--root') ?? process.cwd())
  const result = collect(root, { coverage: process.argv.includes('--coverage') })
  const json = JSON.stringify(result, null, 2) + '\n'
  const out = arg('--out')
  if (out) { mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); writeFileSync(out, json) }
  const t = result.totals
  console.log(`Health metrics: ${t.jsFiles} source files, ${t.functions} functions (${t.highComplexityFunctions} >= complexity ${COMPLEXITY_THRESHOLD}), duplication ${result.duplication.percent}% (${result.duplication.duplicatedBlocks} blocks), ${result.cycles.length} cycles, ${result.boundaryViolations.length} boundary violations, coverage ${result.coverage.measured ? result.coverage.linePercent + '% lines' : 'not measured'}.`)
  for (const [id, m] of Object.entries(result.modules)) console.log(`  ${id.padEnd(8)} files ${String(m.files).padStart(4)} lines ${String(m.lines).padStart(7)} fns ${String(m.functions).padStart(5)} maxCx ${String(m.maxComplexity).padStart(3)} dup ${m.duplicatedLines}`)
  if (out) console.log(`Wrote ${out}`)
  else if (process.argv.includes('--json')) process.stdout.write(json)
  if (result.coverage.exitCode) process.exitCode = 1
}
