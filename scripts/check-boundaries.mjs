// EN-1: diagnostics only while areas adopt contracts. No runtime behavior changes.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { builtinModules } from 'node:module'
import { parse } from '@babel/parser'
import { inventory, areaOf, slash } from './module-areas.mjs'

// Renderer layers (docs/ARCHITECTURE-UI.md): ui = design system, view = screens/panels,
// model = state/view-models/hooks, engine = renderer-side media engines, shell = entry points.
const R = 'src/renderer/src/'
const LAYER_DIRS = [['ui/', 'ui'], ['components/', 'view'], ['help/', 'view'], ['store/', 'model'], ['navigation/', 'model'], ['preview/', 'engine'], ['text/', 'engine'], ['hover/', 'engine']]
const LAYER_FILES = { 'selection.ts': 'model', 'inspectorBus.ts': 'model', 'scrollMemory.ts': 'model', 'useShortcuts.ts': 'model', 'appearance.ts': 'model', 'avatarEncode.ts': 'model','util.ts': 'model', 'thumbQueue.ts': 'engine', 'App.tsx': 'shell', 'MonitorApp.tsx': 'shell', 'PlayerApp.tsx': 'shell', 'PictureOutputApp.tsx': 'shell', 'ViewApp.tsx': 'shell', 'main.tsx': 'shell', 'env.d.ts': 'shell' }
export function rendererLayerOf(file) {
  if (!file.startsWith(R)) return undefined
  const rest = file.slice(R.length)
  return LAYER_DIRS.find(([dir]) => rest.startsWith(dir))?.[1] ?? LAYER_FILES[rest] ?? 'unclassified'
}
const LAYER_RULES = {
  uiImport: 'ui (design system) must import only ui',
  uiIpc: 'ui (design system) must not call IPC (window.api)',
  viewIpc: 'view calls IPC (window.api) directly; move it into model/services',
  modelJsx: 'model must not contain JSX',
  modelView: 'model must not import view',
  engineView: 'engine must not import view',
  logicJsx: 'model/engine must not import JSX (.tsx) modules',
  shellImport: 'only entry points may import the app shell',
  unclassified: 'renderer file is outside a known layer folder (see docs/ARCHITECTURE-UI.md)'
}

const rootArg = process.argv.indexOf('--root')
const root = rootArg < 0 ? process.cwd() : path.resolve(process.argv[rootArg + 1])
const files = inventory(root).filter((f) => /\.[cm]?[jt]sx?$/.test(f))
const fileSet = new Set(files)
const graph = new Map(files.map((f) => [f, new Set()]))
const violations = []
const unresolved = []
const builtins = new Set(builtinModules.map((s) => s.replace(/^node:/, '')))
const report = (file, specifier, rule) => violations.push({ file, specifier, rule })
// ARCH-ui-layering: renderer layer rules (docs/ARCHITECTURE-UI.md). Counted per file+rule and
// ratcheted against scripts/ui-layers-allowlist.json, which may only shrink.
const layerHits = new Map()
const layerHit = (file, rule) => { const key = file + '\0' + rule; layerHits.set(key, (layerHits.get(key) ?? 0) + 1) }
for (const file of files) {
  const area = areaOf(file)?.id
  const layer = rendererLayerOf(file)
  if (layer === 'unclassified') layerHit(file, LAYER_RULES.unclassified)
  let source
  try {
    source = parse(readFileSync(path.join(root, file), 'utf8'), { sourceType: 'unambiguous', plugins: ['typescript', 'jsx'], createImportExpressions: true })
  } catch (e) {
    // Babel's message has no file name; name it so a parse failure is actionable.
    throw new Error(`${file}: ${e.message}`, { cause: e })
  }
  const specs = []
  function visit(node) {
    if (layer && node.type === 'MemberExpression' && node.object?.type === 'Identifier' && node.object.name === 'window' && !node.computed && node.property?.name === 'api') {
      if (layer === 'ui') layerHit(file, LAYER_RULES.uiIpc)
      else if (layer === 'view') layerHit(file, LAYER_RULES.viewIpc)
    }
    if (layer === 'model' && (node.type === 'JSXElement' || node.type === 'JSXFragment') && !layerHits.has(file + '\0' + LAYER_RULES.modelJsx)) layerHit(file, LAYER_RULES.modelJsx)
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
    const toLayer = rendererLayerOf(target)
    if (layer && toLayer && layer !== toLayer) {
      if (layer === 'ui') layerHit(file, LAYER_RULES.uiImport)
      else if (toLayer === 'shell') layerHit(file, LAYER_RULES.shellImport)
      else if (layer === 'model' && toLayer === 'view') layerHit(file, LAYER_RULES.modelView)
      else if (layer === 'engine' && toLayer === 'view') layerHit(file, LAYER_RULES.engineView)
      else if ((layer === 'model' || layer === 'engine') && target.endsWith('.tsx')) layerHit(file, LAYER_RULES.logicJsx)
    }
  }
}
const layerViolations = [...layerHits].map(([key, count]) => { const [file, rule] = key.split('\0'); return { file, rule, count } }).sort((a, b) => a.file.localeCompare(b.file) || a.rule.localeCompare(b.rule))
const allowPath = path.join(root, 'scripts', 'ui-layers-allowlist.json')
const allowed = existsSync(allowPath) ? JSON.parse(readFileSync(allowPath, 'utf8')).entries : []
const allowMap = new Map(allowed.map((e) => [e.file + '\0' + e.rule, e.count]))
const ratchet = { added: [], grown: [], stale: [] }
for (const v of layerViolations) {
  const cap = allowMap.get(v.file + '\0' + v.rule)
  if (cap === undefined) ratchet.added.push(v)
  else if (v.count > cap) ratchet.grown.push({ ...v, allowed: cap })
}
for (const e of allowed) { const now = layerHits.get(e.file + '\0' + e.rule) ?? 0; if (now < e.count) ratchet.stale.push({ ...e, now }) }
if (process.argv.includes('--update-ui-allowlist')) {
  // Shrink-only: lowers counts and drops fixed entries; never adds or raises an entry.
  const entries = allowed.map((e) => ({ ...e, count: Math.min(e.count, layerHits.get(e.file + '\0' + e.rule) ?? 0) })).filter((e) => e.count > 0)
  writeFileSync(allowPath, JSON.stringify({ note: 'Ratchet for renderer layer rules (docs/ARCHITECTURE-UI.md). May only shrink: fix code, then run npm run lint:boundaries -- --update-ui-allowlist.', entries }, null, 2) + '\n')
  ratchet.stale = []
}
if (process.argv.includes('--seed-ui-allowlist') && !existsSync(allowPath)) {
  writeFileSync(allowPath, JSON.stringify({ note: 'Ratchet for renderer layer rules (docs/ARCHITECTURE-UI.md). May only shrink: fix code, then run npm run lint:boundaries -- --update-ui-allowlist.', entries: layerViolations }, null, 2) + '\n')
  ratchet.added = []; ratchet.grown = []
}
const ratchetFailed = ratchet.added.length + ratchet.grown.length + ratchet.stale.length > 0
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
const layerTotal = layerViolations.reduce((n, v) => n + v.count, 0)
const result = { mode: 'WARN', files: files.length, violations, cycles: cycles.sort((a, b) => a[0].localeCompare(b[0])), unresolved, layers: { total: layerTotal, entries: layerViolations.length, violations: layerViolations, ratchet, failed: ratchetFailed } }
if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2))
else {
  console.log(`Boundaries WARN: ${files.length} files; ${violations.length} direction/platform violations; ${cycles.length} cyclic components; ${unresolved.length} unresolved relative imports.`)
  for (const v of violations) console.log(`WARN ${v.file}: ${v.rule} (${v.specifier})`)
  for (const cycle of cycles) console.log(`WARN cycle component: ${cycle.join(', ')}`)
  for (const v of unresolved) console.log(`WARN unresolved ${v.file}: ${v.specifier}`)
  console.log(`UI layers: ${layerTotal} allowlisted-or-new hits in ${layerViolations.length} file/rule entries; ratchet ${ratchetFailed ? 'FAIL' : 'ok'}.`)
  if (process.argv.includes('--verbose')) for (const v of layerViolations) console.log(`LAYER ${v.file}: ${v.rule} x${v.count}`)
  for (const v of ratchet.added) console.log(`FAIL new layer violation ${v.file}: ${v.rule} x${v.count} (fix it; the allowlist may not grow)`)
  for (const v of ratchet.grown) console.log(`FAIL layer violation grew ${v.file}: ${v.rule} ${v.allowed} -> ${v.count}`)
  for (const v of ratchet.stale) console.log(`FAIL allowlist is stale ${v.file}: ${v.rule} ${v.count} -> ${v.now} (run npm run lint:boundaries -- --update-ui-allowlist)`)
}
// Area rules are WARN only. The renderer layer ratchet fails (exit 1) on new/grown violations or a stale allowlist.
// Parsing, filesystem or configuration errors still throw.
if (ratchetFailed) process.exitCode = 1
