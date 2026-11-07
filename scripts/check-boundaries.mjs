// EN-1: diagnostics only while areas adopt contracts. No runtime behavior changes.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { builtinModules } from 'node:module'
import { parse } from '@babel/parser'
import { inventory, areaOf, slash } from './module-areas.mjs'

const rootArg = process.argv.indexOf('--root')
const root = rootArg < 0 ? process.cwd() : path.resolve(process.argv[rootArg + 1])
const files = inventory(root).filter((f) => /\.[cm]?[jt]sx?$/.test(f))
const fileSet = new Set(files)
const graph = new Map(files.map((f) => [f, new Set()]))
const violations = []
const unresolved = []
const builtins = new Set(builtinModules.map((s) => s.replace(/^node:/, '')))
const report = (file, specifier, rule) => violations.push({ file, specifier, rule })
for (const file of files) {
  const area = areaOf(file)?.id
  const source = parse(readFileSync(path.join(root, file), 'utf8'), { sourceType: 'unambiguous', plugins: ['typescript', 'jsx'], createImportExpressions: true })
  const specs = []
  function visit(node) {
    if (['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration'].includes(node.type) && node.source?.type === 'StringLiteral') specs.push(node.source.value)
    if (node.type === 'TSImportEqualsDeclaration' && node.moduleReference?.expression?.type === 'StringLiteral') specs.push(node.moduleReference.expression.value)
    if (node.type === 'TSImportType' && node.argument?.type === 'StringLiteral') specs.push(node.argument.value)
    if (node.type === 'ImportExpression') {
      if (node.source?.type === 'StringLiteral') specs.push(node.source.value)
      else if (area !== 'tools' && area !== 'tests') report(file, '<dynamic>', 'nonliteral import requires manual boundary review')
    }
    if (node.type === 'CallExpression' && (node.callee.type === 'Import' || (node.callee.type === 'Identifier' && node.callee.name === 'require'))) {
      if (node.arguments[0]?.type === 'StringLiteral') specs.push(node.arguments[0].value)
      else if (area !== 'tools' && area !== 'tests') report(file, '<dynamic>', 'nonliteral import requires manual boundary review')
    }
    for (const [key, value] of Object.entries(node)) {
      if (['loc', 'start', 'end', 'extra', 'comments', 'tokens'].includes(key)) continue
      if (Array.isArray(value)) { for (const child of value) if (child?.type) visit(child) }
      else if (value?.type) visit(value)
    }
  }
  visit(source)
  for (const spec of new Set(specs)) {
    if (area === 'core' && (spec === 'electron' || spec === 'react' || spec.startsWith('react/') || spec.startsWith('node:') || builtins.has(spec))) report(file, spec, 'pure core must not depend on platform or UI packages')
    if (!spec.startsWith('.')) continue
    let base = slash(path.posix.normalize(path.posix.join(path.posix.dirname(file), spec.split('?')[0])))
    const candidates = [base, ...['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'].map((s) => base + s), ...['index.ts', 'index.tsx', 'index.js', 'index.mjs'].map((s) => base + '/' + s)]
    if (/\.[cm]?js$/.test(base)) candidates.push(base.replace(/\.[cm]?js$/, '.ts'))
    const target = candidates.find((f) => fileSet.has(f))
    if (!target) { if (!/\.(css|svg|png|jpg|webp|html|json)$/.test(spec)) unresolved.push({ file, specifier: spec }); continue }
    graph.get(file).add(target)
    const to = areaOf(target)?.id
    if (area === 'core' && to !== 'core') report(file, spec, 'core may depend only on core')
    if ((area === 'services' || area === 'audio') && (to === 'ui' || to === 'bridge')) report(file, spec, 'engine/service must not import renderer/UI or preload')
    if (area === 'ui' && (to === 'services' || to === 'audio' || to === 'bridge')) report(file, spec, 'UI uses guarded bridge contracts, not service implementation imports')
    if (area === 'bridge' && (to === 'services' || to === 'ui' || to === 'audio')) report(file, spec, 'preload depends on shared contracts, not implementations')
    if (!['tests', 'tools'].includes(area) && ['tests', 'tools'].includes(to)) report(file, spec, 'product code must not depend on tests/build tools')
  }
}
// Strongly connected components avoid enumerating exponentially many cycles.
let next = 0
const indices = new Map(), low = new Map(), active = new Set(), stack = [], cycles = []
function connect(v) {
  indices.set(v, next); low.set(v, next++); stack.push(v); active.add(v)
  for (const w of graph.get(v)) {
    if (!indices.has(w)) { connect(w); low.set(v, Math.min(low.get(v), low.get(w))) }
    else if (active.has(w)) low.set(v, Math.min(low.get(v), indices.get(w)))
  }
  if (low.get(v) === indices.get(v)) {
    const group = []; let w
    do { w = stack.pop(); active.delete(w); group.push(w) } while (w !== v)
    if (group.length > 1 || graph.get(v).has(v)) cycles.push(group.sort())
  }
}
for (const file of files) if (!indices.has(file)) connect(file)
const result = { mode: 'WARN', files: files.length, violations, cycles: cycles.sort((a, b) => a[0].localeCompare(b[0])), unresolved }
if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2))
else {
  console.log(`Boundaries WARN: ${files.length} files; ${violations.length} direction/platform violations; ${cycles.length} cyclic components; ${unresolved.length} unresolved relative imports.`)
  for (const v of violations) console.log(`WARN ${v.file}: ${v.rule} (${v.specifier})`)
  for (const cycle of cycles) console.log(`WARN cycle component: ${cycle.join(', ')}`)
  for (const v of unresolved) console.log(`WARN unresolved ${v.file}: ${v.specifier}`)
}
// WARN deliberately succeeds. Parsing, filesystem or configuration errors still throw.
