#!/usr/bin/env node
// Replan B4 + 05 §3: report-only task handoff lint. Does not edit queue files.
// Usage: npm run task:lint -- <file|dir> [...]
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** @typedef {'error'|'warn'} Severity */
/** @typedef {{ severity: Severity, code: string, message: string }} Finding */
/** @typedef {{ file: string, findings: Finding[], errors: number, warnings: number }} FileReport */

const HEADER_ALIASES = {
  Id: ['Id'],
  Objective: ['Objective', 'Goal'],
  Release: ['Release'],
  Lane: ['Lane'],
  Model: ['Model'],
  Agents: ['Agents', 'Agent'],
  Depends: ['Depends'],
  Owns: ['Owns'],
  'Must-not-touch': ['Must-not-touch'],
  Acceptance: ['Acceptance'],
  Tests: ['Tests'],
  Deliverables: ['Deliverables'],
  Requested: ['Requested'],
  'Schema-risk': ['Schema-risk', 'Schema-Risk']
}

const REQUIRED_CORE = [
  'Id',
  'Objective',
  'Release',
  'Lane',
  'Model',
  'Agents',
  'Depends',
  'Owns',
  'Must-not-touch',
  'Acceptance',
  'Tests',
  'Deliverables'
]

const VAGUE_OWNS = [
  /files named in the audit evidence/i,
  /\bnarrow to audited\b/i,
  /\bas audited\b/i,
  /\bsee(?:\s+the)?\s+audit\b/i,
  /\bTBD\b/,
  /\bTODO\b/,
  /\bas needed\b/i,
  /\brelevant files\b/i,
  /\bfiles as needed\b/i,
  /\bto be determined\b/i
]

const SCHEMA_SENSITIVE = [
  /\bmigrat/i,
  /\bschema\b/i,
  /\bon[- ]?disk format\b/i,
  /\bproject format\b/i,
  /\bkeyring\b/i,
  /\bG-MIGRATE\b/,
  /\bG-DATA\b/,
  /project\.json/i,
  /\.mmproj\b/i,
  /\bsettings store\b/i,
  /\blayout format\b/i,
  /\bshortcut defaults\b/i
]

const DATE_LIKE = /\b20\d{2}-\d{2}-\d{2}\b|\b20\d{2}-\d{2}\b|\b20\d{2}\b/

/**
 * Parse `Key: value` headers from the top of a task markdown file until the first
 * ATX heading that is not the optional `# Task` title, or a blank line after headers
 * once body sections start. Also treats `# Goal` as Objective when Objective: is absent.
 */
export function parseTaskMarkdown(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  /** @type {Record<string, string>} */
  const headers = {}
  /** @type {string[]} */
  const bodyLines = []
  let i = 0
  // Skip leading blank lines / `# Task`
  while (i < lines.length && (lines[i].trim() === '' || /^#\s+Task\s*$/i.test(lines[i].trim()))) i++

  for (; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()
    if (trimmed === '') {
      // blank inside header block — keep scanning a few lines for more Key: values
      let look = i + 1
      while (look < lines.length && lines[look].trim() === '') look++
      if (look < lines.length && /^[A-Za-z][\w /-]*:\s*\S/.test(lines[look].trim()) && !lines[look].trim().startsWith('#')) {
        continue
      }
      bodyLines.push(...lines.slice(i + 1))
      break
    }
    if (/^#{1,6}\s+/.test(trimmed)) {
      bodyLines.push(...lines.slice(i))
      break
    }
    const m = /^([A-Za-z][\w /-]*):\s*(.*)$/.exec(trimmed)
    if (!m) {
      bodyLines.push(...lines.slice(i))
      break
    }
    const key = m[1].trim()
    const value = m[2].trim()
    if (!(key in headers)) headers[key] = value
  }

  const body = bodyLines.join('\n')
  const goalMatch = /^##?\s+Goal\s*\n+([\s\S]*?)(?=\n##?\s+\S|\n*$)/im.exec('\n' + body)
  if (goalMatch && !headers.Objective && !headers.Goal) {
    headers.Goal = goalMatch[1].trim().split(/\n/)[0].trim()
  }

  const hasAcceptanceHeader = Object.keys(headers).some((k) => /^Acceptance$/i.test(k))
  const hasCheckpoints = /##\s+Checkpoints\b/i.test(body) && /\bDone when\b/i.test(body)
  const hasAcceptanceSection = /##\s+Acceptance\b/i.test(body)

  return { headers, body, hasAcceptanceHeader, hasCheckpoints, hasAcceptanceSection }
}

function headerValue(headers, logicalName) {
  const aliases = HEADER_ALIASES[logicalName] || [logicalName]
  for (const alias of aliases) {
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === alias.toLowerCase() && String(v).trim()) return String(v).trim()
    }
  }
  // Goal section folded into Goal header by parseTaskMarkdown
  if (logicalName === 'Objective') {
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === 'goal' && String(v).trim()) return String(v).trim()
    }
  }
  return ''
}

function isNewTask(headers) {
  const status = headerValue(headers, 'Status') || headers.Status || ''
  if (/^proposed$/i.test(status)) return true
  if (/^yes$/i.test(headers['Start-NOW'] || '')) return true
  // Explicit Requested present already; treat Status ready/queued without Requested as old → warn only
  return false
}

function needsSchemaRisk(headers, _body) {
  // Only header-owned scope — not Binding-rules boilerplate that mentions G-MIGRATE/G-DATA.
  const owns = headerValue(headers, 'Owns')
  const mustNot = headerValue(headers, 'Must-not-touch')
  const objective = headerValue(headers, 'Objective')
  const id = headerValue(headers, 'Id')
  const blob = `${id}\n${owns}\n${mustNot}\n${objective}`
  return SCHEMA_SENSITIVE.some((re) => re.test(blob))
}

function vagueOwns(owns) {
  return VAGUE_OWNS.filter((re) => re.test(owns)).map((re) => re.source)
}

/**
 * Lint one task markdown string.
 * @returns {Finding[]}
 */
export function lintTaskText(text, opts = {}) {
  const { headers, body, hasAcceptanceHeader, hasCheckpoints, hasAcceptanceSection } = parseTaskMarkdown(text)
  /** @type {Finding[]} */
  const findings = []
  const push = (severity, code, message) => findings.push({ severity, code, message })

  for (const field of REQUIRED_CORE) {
    if (field === 'Acceptance') {
      const ok = hasAcceptanceHeader || !!headerValue(headers, 'Acceptance') || hasCheckpoints || hasAcceptanceSection
      if (!ok) push('error', 'missing-acceptance', 'missing Acceptance: header, ## Acceptance, or ## Checkpoints with "Done when"')
      continue
    }
    if (field === 'Objective') {
      if (!headerValue(headers, 'Objective')) push('error', 'missing-objective', 'missing Objective: / Goal: or # Goal section')
      continue
    }
    if (field === 'Agents') {
      if (!headerValue(headers, 'Agents')) push('error', 'missing-agents', 'missing Agents: or Agent:')
      continue
    }
    if (!headerValue(headers, field)) {
      push('error', `missing-${field.toLowerCase()}`, `missing ${field}:`)
    }
  }

  const owns = headerValue(headers, 'Owns')
  if (owns) {
    const hits = vagueOwns(owns)
    if (hits.length) {
      push('error', 'vague-owns', `Owns is vague (${hits.join('; ')}); name concrete paths/globs`)
    }
  }

  const requested = headerValue(headers, 'Requested')
  if (!requested) {
    if (isNewTask(headers) || opts.requireRequested) {
      push('error', 'missing-requested', 'missing Requested: (owner request time) — required on new tasks')
    } else {
      push('warn', 'missing-requested', 'missing Requested: (warn on old tasks; required on new)')
    }
  } else if (!DATE_LIKE.test(requested)) {
    push('warn', 'requested-date', 'Requested: should include an owner request date (YYYY-MM-DD)')
  }

  const schemaRisk = headerValue(headers, 'Schema-risk')
  if (schemaRisk) {
    if (!/^(yes|no)$/i.test(schemaRisk)) {
      push('error', 'schema-risk-value', 'Schema-risk: must be yes or no')
    }
  } else if (needsSchemaRisk(headers, body) || opts.requireSchemaRisk) {
    push('error', 'missing-schema-risk', 'missing Schema-risk: yes|no (required when the task changes an on-disk format)')
  }

  return findings
}

export function lintTaskFile(filePath, opts = {}) {
  const text = readFileSync(filePath, 'utf8')
  const findings = lintTaskText(text, opts)
  return {
    file: filePath,
    findings,
    errors: findings.filter((f) => f.severity === 'error').length,
    warnings: findings.filter((f) => f.severity === 'warn').length
  }
}

function collectMarkdownFiles(target) {
  const abs = path.resolve(target)
  if (!existsSync(abs)) throw new Error(`path not found: ${target}`)
  const st = statSync(abs)
  if (st.isFile()) {
    if (!/\.md$/i.test(abs)) throw new Error(`not a markdown file: ${target}`)
    return [abs]
  }
  /** @type {string[]} */
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === 'node_modules' || name === '.git') continue
      const p = path.join(dir, name)
      const s = statSync(p)
      if (s.isDirectory()) walk(p)
      else if (/\.md$/i.test(name)) out.push(p)
    }
  }
  walk(abs)
  return out.sort()
}

export function lintPaths(targets, opts = {}) {
  /** @type {FileReport[]} */
  const reports = []
  for (const t of targets) {
    for (const file of collectMarkdownFiles(t)) {
      reports.push(lintTaskFile(file, opts))
    }
  }
  return reports
}

function formatReport(reports) {
  const lines = []
  let errors = 0
  let warnings = 0
  for (const r of reports) {
    errors += r.errors
    warnings += r.warnings
    if (r.findings.length === 0) {
      lines.push(`OK  ${r.file}`)
      continue
    }
    lines.push(`${r.errors ? 'FAIL' : 'WARN'} ${r.file}`)
    for (const f of r.findings) {
      lines.push(`  ${f.severity.toUpperCase()} [${f.code}] ${f.message}`)
    }
  }
  lines.push(`task:lint summary: ${reports.length} file(s), ${errors} error(s), ${warnings} warning(s)`)
  return { text: lines.join('\n'), errors, warnings }
}

function main(argv) {
  const args = argv.slice(2).filter((a) => a !== '--')
  const requireRequested = args.includes('--require-requested')
  const requireSchemaRisk = args.includes('--require-schema-risk')
  const targets = args.filter((a) => !a.startsWith('--'))
  if (targets.length === 0) {
    console.error('Usage: npm run task:lint -- <file|dir> [...]\nOptions: --require-requested  --require-schema-risk')
    process.exit(2)
  }
  const reports = lintPaths(targets, { requireRequested, requireSchemaRisk })
  const { text, errors } = formatReport(reports)
  console.log(text)
  // Report-only for stage 1 callers that ignore exit codes; still non-zero on errors for CI later.
  process.exit(errors > 0 ? 1 : 0)
}

const self = fileURLToPath(import.meta.url)
const invoked = process.argv[1] ? path.resolve(process.argv[1]) : ''
if (invoked && path.resolve(invoked) === path.resolve(self)) main(process.argv)
