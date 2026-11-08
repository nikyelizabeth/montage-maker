// qa:ui result model and report. A finding is { stage, id, severity: critical|high|medium|low|info, status: fail|untested, detail }.
// Critical and high failures block the release (exit code 1). "untested" (a surface the harness could not reach, no harness run) is listed
// in its own table and is never counted as a pass; untested at high severity also blocks, because an unchecked gate is not a passing gate.
export const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info']

/** True when a finding blocks a release: critical or high, failed or untested. */
export const blocks = (f) => (f.severity === 'critical' || f.severity === 'high') && (f.status === 'fail' || f.status === 'untested')

/** Builds { passed, failed, untested, blockers, ok } from stage results [{ stage, id, status: pass|fail|untested, severity, detail }]. */
export function summarize(results) {
  const failed = results.filter((r) => r.status === 'fail')
  const untested = results.filter((r) => r.status === 'untested')
  const blockers = results.filter(blocks)
  return { passed: results.filter((r) => r.status === 'pass').length, failed: failed.length, untested: untested.length, blockers, ok: blockers.length === 0 }
}

const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')

/** Markdown report for planning/reports/qa-ui-<version>.md. */
export function renderReport({ version, date, results, meta = {} }) {
  const s = summarize(results)
  const L = []
  L.push(`# qa:ui report ${version}`, '', `Date: ${date}`, `Result: ${s.ok ? 'PASS (no critical/high failure)' : 'FAIL (release blocked)'}`)
  L.push(`Checks: ${results.length} | pass ${s.passed} | fail ${s.failed} | untested ${s.untested} | blocking ${s.blockers.length}`)
  for (const [k, v] of Object.entries(meta)) L.push(`${k}: ${v}`)
  L.push('')
  const bad = results.filter((r) => r.status !== 'pass').sort((a, b) => SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity))
  L.push('## Failures and untested', '')
  if (!bad.length) L.push('None.', '')
  else {
    L.push('| Severity | Status | Stage | Check | Detail |', '|---|---|---|---|---|')
    for (const r of bad) L.push(`| ${r.severity} | ${r.status} | ${r.stage} | ${cell(r.id)} | ${cell(r.detail)} |`)
    L.push('')
  }
  L.push('## All checks', '', '| Stage | Check | Status |', '|---|---|---|')
  for (const r of results) L.push(`| ${r.stage} | ${cell(r.id)} | ${r.status} |`)
  L.push('')
  return L.join('\n')
}
