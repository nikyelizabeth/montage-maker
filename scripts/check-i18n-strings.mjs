#!/usr/bin/env node
// PQ-3 i18n check: fails on NEW hard-coded user-facing English in lines added to changed renderer TSX files.
// Existing strings are not reported; each release's PLAN extracts the strings of the areas it touches
// (docs/adr/2026-11-09-i18n-layer.md). Usage: npm run lint:i18n -- [--base=<git ref>] (default HEAD = uncommitted changes).
import { execFileSync } from 'node:child_process'

const baseArg = process.argv.slice(2).find((a) => a.startsWith('--base='))
const base = baseArg ? baseArg.slice('--base='.length) : 'HEAD'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

// Lines that opt out: a t() call, or an explicit marker. Comment-only lines are never user-facing.
const ALLOWED = /\bt\(|i18n-ignore/
const COMMENT = /^\s*(\/\/|\/\*|\*)/
// JSX attributes that users read.
const USER_ATTR = /\b(title|aria-label|placeholder|alt|label)="([^"{}]*)"/g
// JSX text between a closing '>' and the next '<': must hold at least two letters in a row.
const JSX_TEXT = />([^<>{}=;()]*[A-Za-z]{2,}[^<>{}=;()]*)</g
const LETTERS = /[A-Za-z]{2,}/

// Logical CSS for new rules: physical left/right properties block right-to-left later (ADR section 8).
const PHYSICAL_CSS = /(?<![\w-])((margin|padding|border)-(left|right)|(left|right))\s*:/

/** Returns [{ message }] for one added source line. */
function findViolations(text, file) {
  if (file.endsWith('.css')) {
    return PHYSICAL_CSS.test(text) ? [{ message: `physical CSS property in "${text.trim()}" (use logical inline-/block- properties)` }] : []
  }
  if (ALLOWED.test(text) || COMMENT.test(text)) return []
  const found = []
  for (const m of text.matchAll(USER_ATTR)) {
    if (LETTERS.test(m[2])) found.push({ message: `hard-coded attribute text "${m[2]}"` })
  }
  for (const m of text.matchAll(JSX_TEXT)) {
    const value = m[1].trim()
    if (value && LETTERS.test(value)) found.push({ message: `hard-coded JSX text "${value}"` })
  }
  return found
}

function changedAddedLines() {
  const diff = git('diff', '--unified=0', '--no-color', base, '--', 'src/renderer')
  const files = []
  let current = null
  let lineNo = 0
  for (const raw of diff.split('\n')) {
    if (raw.startsWith('+++ b/')) {
      current = { file: raw.slice('+++ b/'.length), added: [] }
      files.push(current)
    } else if (raw.startsWith('@@')) {
      const m = /\+(\d+)/.exec(raw)
      lineNo = m ? Number(m[1]) : 0
    } else if (current && raw.startsWith('+') && !raw.startsWith('+++')) {
      current.added.push({ line: lineNo, text: raw.slice(1) })
      lineNo++
    }
  }
  return files.filter((f) => (f.file.endsWith('.tsx') || f.file.endsWith('.css')) && !f.file.includes('.test.'))
}

const problems = []
for (const { file, added } of changedAddedLines()) {
  for (const { line, text } of added) {
    for (const v of findViolations(text, file)) {
      const fix = file.endsWith('.css') ? 'logical CSS' : 'use t() from src/shared/i18n.ts'
      problems.push(`${file}:${line}: ${v.message} (${fix})`)
    }
  }
}

if (problems.length > 0) {
  console.log(problems.join('\n'))
  console.log(`lint:i18n FAILED: ${problems.length} new i18n/logical-CSS violation(s) against ${base}`)
  process.exit(1)
}
console.log(`lint:i18n OK: no new hard-coded user-facing strings in changed renderer TSX against ${base}`)
