#!/usr/bin/env node
// npm run scorecard — write planning/replan/SCORECARD.md from evidence files only.
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { collectEvidence } from './evidence.mjs'
import { evaluateGates, summarise } from './evaluate.mjs'
import { renderScorecard } from './render.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const defaultRoot = path.resolve(here, '../..')

/**
 * @param {{ root?: string, out?: string, generatedAt?: string }} [opts]
 * @returns {{ outPath: string, rows: ReturnType<typeof evaluateGates>, counts: ReturnType<typeof summarise>, markdown: string }}
 */
export function runScorecard(opts = {}) {
  const root = opts.root || defaultRoot
  const outPath = opts.out || path.join(root, 'planning', 'replan', 'SCORECARD.md')
  const evidence = collectEvidence(root)
  const rows = evaluateGates(evidence)
  const counts = summarise(rows)
  const markdown = renderScorecard(rows, { generatedAt: opts.generatedAt })
  mkdirSync(path.dirname(outPath), { recursive: true })
  writeFileSync(outPath, markdown, 'utf8')
  return { outPath, rows, counts, markdown }
}

function main(argv) {
  const rootIdx = argv.indexOf('--root')
  const outIdx = argv.indexOf('--out')
  const root = rootIdx >= 0 ? argv[rootIdx + 1] : defaultRoot
  const out = outIdx >= 0 ? argv[outIdx + 1] : undefined
  try {
    const { outPath, counts, rows } = runScorecard({ root, out })
    const rel = path.relative(process.cwd(), outPath) || outPath
    console.log(`Wrote ${rel}`)
    console.log(`Gates: PASS ${counts.PASS} · FAIL ${counts.FAIL} · UNKNOWN ${counts.UNKNOWN} (${rows.length} total)`)
    process.exitCode = 0
  } catch (err) {
    console.error(err instanceof Error ? err.stack || err.message : err)
    process.exitCode = 2
  }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) main(process.argv.slice(2))
