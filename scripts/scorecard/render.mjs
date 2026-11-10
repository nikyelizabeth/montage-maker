// Render gate rows to SCORECARD.md markdown.

/** @param {string} s */
function esc(s) {
  return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

/**
 * @param {import('./evaluate.mjs').GateRow[]} rows
 * @param {{ generatedAt?: string, rootLabel?: string }} [meta]
 */
export function renderScorecard(rows, meta = {}) {
  const generatedAt = meta.generatedAt || new Date().toISOString()
  const counts = { PASS: 0, FAIL: 0, UNKNOWN: 0 }
  for (const r of rows) counts[r.status] += 1

  const sections = [
    {
      key: 'A',
      title: 'A. Engineering readiness',
      blurb:
        'Internal product-maturity metrics by area. Measures progress of private development; not permission to launch.'
    },
    {
      key: 'B',
      title: 'B. Public-release readiness',
      blurb:
        'Legal, licensing, signing, distribution, support, commercial. Mostly UNKNOWN/inactive until the owner authorises a public release.'
    },
    {
      key: 'C',
      title: 'C. Owner authorisation',
      blurb:
        'Always required, even when A and B are green. "Not authorised" unless both PUBLIC-RELEASE-OK and OWNER-AUTHORISED-RELEASE exist.'
    }
  ]

  const lines = []
  lines.push('# Release-readiness scorecard')
  lines.push('')
  lines.push(`Generated: ${generatedAt}`)
  lines.push('')
  lines.push(
    'Evidence-only: `npm run scorecard` never runs tests, harnesses or soaks. Missing evidence → **UNKNOWN** (never guessed).'
  )
  lines.push('')
  lines.push(
    `Totals: **PASS ${counts.PASS}** · **FAIL ${counts.FAIL}** · **UNKNOWN ${counts.UNKNOWN}** (${rows.length} gates)`
  )
  lines.push('')
  lines.push('Authority: owner instruction 5 (2026-11-09) + revised split (2026-11-09 22:57). See `scripts/scorecard/README.md` for evidence paths.')
  lines.push('')

  for (const sec of sections) {
    lines.push(`## ${sec.title}`)
    lines.push('')
    lines.push(sec.blurb)
    lines.push('')
    lines.push('| Area | Metric | Threshold | Current | Status | Evidence | Date |')
    lines.push('|---|---|---|---|---|---|---|')
    for (const r of rows.filter((x) => x.section === sec.key)) {
      lines.push(
        `| ${esc(r.area)} | ${esc(r.metric)} | ${esc(r.threshold)} | ${esc(r.value)} | **${r.status}** | \`${esc(r.evidence)}\` | ${esc(r.date)} |`
      )
    }
    lines.push('')
  }

  lines.push('## How to refresh')
  lines.push('')
  lines.push('1. Drop or update evidence JSON under the paths in `scripts/scorecard/README.md`.')
  lines.push('2. Run `npm run scorecard`.')
  lines.push('3. Commit `planning/replan/SCORECARD.md` with the evidence that changed.')
  lines.push('')

  return lines.join('\n')
}
