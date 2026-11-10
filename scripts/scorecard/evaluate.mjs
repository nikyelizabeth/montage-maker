// Gate evaluation: evidence → { id, section, area, metric, threshold, value, status, evidence, date }
// status ∈ PASS | FAIL | UNKNOWN. Never invent a value when evidence is missing.

/**
 * @typedef {'PASS'|'FAIL'|'UNKNOWN'} Status
 * @typedef {{
 *   id: string,
 *   section: 'A'|'B'|'C',
 *   area: string,
 *   metric: string,
 *   threshold: string,
 *   value: string,
 *   status: Status,
 *   evidence: string,
 *   date: string
 * }} GateRow
 */

/** @param {Status} status @param {string} value @param {string} evidence @param {string|null|undefined} date */
function row(partial, status, value, evidence, date) {
  return {
    ...partial,
    status,
    value,
    evidence: evidence || '(none)',
    date: date || '—'
  }
}

/** Row for a gate whose evidence item is missing. */
const noEvidence = (base, text = 'no evidence') => row(base, 'UNKNOWN', text, '', null)

/**
 * The common shape: evidence item `e` with path/date, a status and a value.
 * @param {any} base @param {{ path?: string, date?: string }} e @param {Status} status @param {string} value
 */
const fromEvidence = (base, e, status, value) => row(base, status, value, e.path, e.date)

/** Gate for evidence that records `status: 'pass'` (or anything else = FAIL). */
function statusGate(base, e, missingText) {
  if (!e) return noEvidence(base, missingText)
  return fromEvidence(base, e, e.status === 'pass' ? 'PASS' : 'FAIL', e.status)
}

const sectionA = (id, area, metric, threshold) => ({ id, section: /** @type {'A'} */ ('A'), area, metric, threshold })
const sectionB = (id, area, metric, threshold) => ({ id, section: /** @type {'B'} */ ('B'), area, metric, threshold })

// —— A. Engineering readiness ——

function gateUnitTests(ev) {
  const base = sectionA('A-unit-tests', 'Quality/regression', 'npm test fail count', '0 fail')
  const t = ev.npmTest
  if (!t) return noEvidence(base)
  const v = `${t.fail} fail` + (t.pass != null ? ` / ${t.pass} pass` : '')
  return row(base, t.fail === 0 ? 'PASS' : 'FAIL', v, t.path, t.date)
}

/** UX / qa:ui failures (from last results.json) */
function gateQaUiFailures(ev) {
  const base = sectionA('A-qa-ui-failures', 'UX', 'qa:ui high/critical fails (last results.json)', '0 high/critical fail')
  const q = ev.qaUi
  if (!q) return noEvidence(base)
  const v = `${q.failHigh} high/critical fail (${q.fail} fail total, ${q.untestedHigh} untested high)`
  return fromEvidence(base, q, q.failHigh === 0 && q.untestedHigh === 0 ? 'PASS' : 'FAIL', v)
}

/** UX / all-themes nightly */
function gateQaUiAllThemes(ev) {
  const base = sectionA('A-qa-ui-all-themes', 'UX', 'qa:ui all-themes (nightly) high fails', 'matrix=nightly AND 0 high fail')
  const m = ev.qaUiMatrix
  if (!m) return noEvidence(base, 'no matrix evidence (pr results alone are not all-themes)')
  if (String(m.matrix).toLowerCase() !== 'nightly') return fromEvidence(base, m, 'UNKNOWN', `matrix=${m.matrix} (need nightly)`)
  if (typeof m.failHigh !== 'number') return fromEvidence(base, m, 'UNKNOWN', 'nightly matrix recorded but failHigh missing')
  return fromEvidence(base, m, m.failHigh === 0 ? 'PASS' : 'FAIL', `${m.failHigh} high fail (nightly)`)
}

/** Music/DAW / RT soak 128 */
function gateRtSoak(ev) {
  const base = sectionA('A-rt-128-overruns', 'Music/DAW', '1 h @128-frame RT callback overruns/h', '0 overruns/h')
  const s = ev.rtSoak128
  if (!s) return noEvidence(base)
  const v = `${s.overrunsPerHour} overruns/h` + (s.quiet ? ' (quiet)' : ' (quiet flag absent)')
  return fromEvidence(base, s, s.overrunsPerHour === 0 ? 'PASS' : 'FAIL', v)
}

/** Performance on real hardware */
function gateRealDevice(ev) {
  const base = sectionA('A-real-device-audio', 'Performance (real hardware)', 'real-device audio soak overruns', '0 overruns on recorded device run')
  const d = ev.realDeviceAudio
  if (!d) return noEvidence(base)
  const v = `${d.overruns} overruns (${d.device}` + (d.frames != null ? `, ${d.frames} frames` : '') + ')'
  return fromEvidence(base, d, d.overruns === 0 ? 'PASS' : 'FAIL', v)
}

/** Combined / 3462i */
function gateReferenceProduction(ev) {
  const base = sectionA('A-3462i-reference', 'Combined (Music Video)', '3462i reference production step verdicts', 'every step verdict = PASS (1.0 Music Video gate)')
  const r = ev.referenceProduction
  if (!r) return noEvidence(base)
  const entries = Object.entries(r.steps).sort(([a], [b]) => Number(a) - Number(b))
  const summary = entries.map(([k, v]) => `${k}:${v}`).join(' ')
  const allPass = entries.length > 0 && entries.every(([, v]) => v === 'PASS')
  const checks = r.checksTotal > 0 ? `; checks ${r.checksPass}/${r.checksTotal}` : ''
  return fromEvidence(base, r, allPass ? 'PASS' : 'FAIL', summary + checks)
}

/** Video area: reuse reference production step 2/6 video aspects + qa:ui video rows if present */
function gateVideoSteps(ev) {
  const base = sectionA('A-video-reference-steps', 'Video', '3462i video-related steps (2, 6) PASS', 'steps 2 and 6 = PASS')
  const r = ev.referenceProduction
  if (!r) return noEvidence(base)
  const s2 = r.steps['2']
  const s6 = r.steps['6']
  if (!s2 && !s6) return fromEvidence(base, r, 'UNKNOWN', 'steps 2/6 absent')
  return fromEvidence(base, r, s2 === 'PASS' && s6 === 'PASS' ? 'PASS' : 'FAIL', `2:${s2 ?? '—'} 6:${s6 ?? '—'}`)
}

/** Architecture: open P0/P1 as proxy until dedicated arch evidence exists */
function gateOpenDefects(ev) {
  const base = sectionA('A-open-defects', 'Architecture', 'open P0/P1 defects', 'P0 = 0; P1 = 0 (1.0 bar)')
  const d = ev.openDefects
  if (!d) return noEvidence(base)
  return fromEvidence(base, d, d.p0 === 0 && d.p1 === 0 ? 'PASS' : 'FAIL', `P0=${d.p0} P1=${d.p1}`)
}

/** Quality / crash-safe save */
function gateCrashSafeSave(ev) {
  const base = sectionA('A-crash-safe-save', 'Quality/recovery', 'crash-safe save / recovery suite pass rate', '100% (1.0 bar)')
  const c = ev.crashSafeSave
  if (!c) return noEvidence(base)
  const pct = Math.round(c.passRate * 1000) / 10
  return fromEvidence(base, c, c.passRate >= 1 ? 'PASS' : 'FAIL', `${pct}%`)
}

/** Platform */
function gatePlatform(ev) {
  const base = sectionA('A-platform-matrix', 'Platform', 'Windows / macOS / Linux evidence', 'windows=pass; others pass or explicitly unsupported')
  const p = ev.platformMatrix
  if (!p) return noEvidence(base)
  const { windows, macos, linux } = p
  const ok = windows === 'pass' && (macos === 'pass' || macos === 'unsupported') && (linux === 'pass' || linux === 'unsupported')
  return fromEvidence(base, p, ok ? 'PASS' : 'FAIL', `win=${windows} mac=${macos} linux=${linux}`)
}

/** Lane B throughput (process health, filed under Architecture/process) */
function gateLaneBThroughput(ev) {
  const base = sectionA('A-laneb-merges-day', 'Architecture', 'lane B merges/day (M1)', '≥ 2.0 (target); recorded baseline is informational')
  const t = ev.laneBThroughput
  if (!t) return noEvidence(base)
  const v = `${t.mergesPerDay} merges/day (${t.source})`
  // Informational baseline: PASS when a measured number exists; FAIL never from baseline alone.
  // Threshold comparison only when source is live json (not the historical baseline doc).
  if (t.source === 'json') return fromEvidence(base, t, t.mergesPerDay >= 2 ? 'PASS' : 'FAIL', v)
  return fromEvidence(base, t, 'UNKNOWN', `${v} — baseline doc, not a live measurement`)
}

// —— B. Public-release readiness ——

function gateLegalOk(ev) {
  const base = sectionB('B-legal-public-release-ok', 'Legal', 'planning/legal/PUBLIC-RELEASE-OK', 'file exists')
  const ok = ev.legal.publicReleaseOk
  return row(base, ok ? 'PASS' : 'FAIL', ok ? 'present' : 'absent', 'planning/legal/PUBLIC-RELEASE-OK', null)
}

function gateAsio(ev) {
  const base = sectionB('B-licensing-asio', 'Licensing', 'ASIO-EXECUTED (required before ASIO-enabled public build)', 'file exists OR ASIO off in public builds')
  // Absence is expected while ASIO stays off — report FAIL only as "not executed"; do not guess "ASIO off".
  const ok = ev.legal.asioExecuted
  return row(base, ok ? 'PASS' : 'UNKNOWN', ok ? 'present' : 'absent (public builds must keep JUCE_ASIO=0)', 'planning/legal/ASIO-EXECUTED', null)
}

function gateSignedBuild(ev) {
  const base = sectionB('B-signed-build', 'Signing', 'signed build evidence', 'status=pass')
  return statusGate(base, ev.signedBuild, 'no evidence (inactive until authorised)')
}

function gateUpdatePath(ev) {
  const base = sectionB('B-update-path', 'Distribution', 'update path tested', 'status=pass')
  return statusGate(base, ev.updatePath, 'no evidence (inactive until authorised)')
}

function gateCiStatus(ev) {
  const base = sectionB('B-ci-status', 'Distribution', 'CI status evidence', 'status=pass')
  return statusGate(base, ev.ciStatus)
}

const gateSupport = () =>
  row(sectionB('B-support', 'Support', 'public support readiness', 'evidence file (inactive)'), 'UNKNOWN', 'inactive until public release authorised', '', null)

const gateCommercial = () =>
  row(sectionB('B-commercial', 'Commercial', 'commercial readiness', 'evidence file (inactive)'), 'UNKNOWN', 'inactive until public release authorised', '', null)

// —— C. Owner authorisation ——

function gateOwnerAuthorisation(ev) {
  const base = {
    id: 'C-owner-authorisation',
    section: /** @type {'C'} */ ('C'),
    area: 'Owner authorisation',
    metric: 'PUBLIC-RELEASE-OK + OWNER-AUTHORISED-RELEASE',
    threshold: 'both files present'
  }
  const ok = ev.legal.publicReleaseOk && ev.legal.ownerAuthorised
  const v = ok
    ? 'authorised'
    : `not authorised (PUBLIC-RELEASE-OK=${ev.legal.publicReleaseOk ? 'yes' : 'no'}, OWNER-AUTHORISED-RELEASE=${ev.legal.ownerAuthorised ? 'yes' : 'no'})`
  return row(base, ok ? 'PASS' : 'FAIL', v, 'planning/legal/PUBLIC-RELEASE-OK + planning/legal/OWNER-AUTHORISED-RELEASE', null)
}

const GATES = [
  gateUnitTests, gateQaUiFailures, gateQaUiAllThemes, gateRtSoak, gateRealDevice, gateReferenceProduction,
  gateVideoSteps, gateOpenDefects, gateCrashSafeSave, gatePlatform, gateLaneBThroughput,
  gateLegalOk, gateAsio, gateSignedBuild, gateUpdatePath, gateCiStatus, gateSupport, gateCommercial,
  gateOwnerAuthorisation
]

/**
 * @param {ReturnType<typeof import('./evidence.mjs').collectEvidence>} ev
 * @returns {GateRow[]}
 */
export function evaluateGates(ev) {
  return GATES.map((gate) => gate(ev))
}

/** Summarise counts. @param {GateRow[]} rows */
export function summarise(rows) {
  const counts = { PASS: 0, FAIL: 0, UNKNOWN: 0 }
  for (const r of rows) counts[r.status] += 1
  return counts
}
