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

/** @param {import('./evidence.mjs').collectEvidence extends Function ? any : never} _ */
/**
 * @param {ReturnType<typeof import('./evidence.mjs').collectEvidence>} ev
 * @returns {GateRow[]}
 */
export function evaluateGates(ev) {
  /** @type {GateRow[]} */
  const out = []

  // —— A. Engineering readiness ——
  // Quality / unit tests
  {
    const base = {
      id: 'A-unit-tests',
      section: /** @type {'A'} */ ('A'),
      area: 'Quality/regression',
      metric: 'npm test fail count',
      threshold: '0 fail'
    }
    if (!ev.npmTest) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const v = `${ev.npmTest.fail} fail` + (ev.npmTest.pass != null ? ` / ${ev.npmTest.pass} pass` : '')
      out.push(row(base, ev.npmTest.fail === 0 ? 'PASS' : 'FAIL', v, ev.npmTest.path, ev.npmTest.date))
    }
  }

  // UX / qa:ui failures (from last results.json)
  {
    const base = {
      id: 'A-qa-ui-failures',
      section: /** @type {'A'} */ ('A'),
      area: 'UX',
      metric: 'qa:ui high/critical fails (last results.json)',
      threshold: '0 high/critical fail'
    }
    if (!ev.qaUi) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const v = `${ev.qaUi.failHigh} high/critical fail (${ev.qaUi.fail} fail total, ${ev.qaUi.untestedHigh} untested high)`
      const ok = ev.qaUi.failHigh === 0 && ev.qaUi.untestedHigh === 0
      out.push(row(base, ok ? 'PASS' : 'FAIL', v, ev.qaUi.path, ev.qaUi.date))
    }
  }

  // UX / all-themes nightly
  {
    const base = {
      id: 'A-qa-ui-all-themes',
      section: /** @type {'A'} */ ('A'),
      area: 'UX',
      metric: 'qa:ui all-themes (nightly) high fails',
      threshold: 'matrix=nightly AND 0 high fail'
    }
    if (!ev.qaUiMatrix) {
      out.push(row(base, 'UNKNOWN', 'no matrix evidence (pr results alone are not all-themes)', '', null))
    } else if (String(ev.qaUiMatrix.matrix).toLowerCase() !== 'nightly') {
      out.push(
        row(
          base,
          'UNKNOWN',
          `matrix=${ev.qaUiMatrix.matrix} (need nightly)`,
          ev.qaUiMatrix.path,
          ev.qaUiMatrix.date
        )
      )
    } else {
      const failHigh = ev.qaUiMatrix.failHigh
      if (typeof failHigh !== 'number') {
        out.push(row(base, 'UNKNOWN', 'nightly matrix recorded but failHigh missing', ev.qaUiMatrix.path, ev.qaUiMatrix.date))
      } else {
        out.push(
          row(
            base,
            failHigh === 0 ? 'PASS' : 'FAIL',
            `${failHigh} high fail (nightly)`,
            ev.qaUiMatrix.path,
            ev.qaUiMatrix.date
          )
        )
      }
    }
  }

  // Music/DAW / RT soak 128
  {
    const base = {
      id: 'A-rt-128-overruns',
      section: /** @type {'A'} */ ('A'),
      area: 'Music/DAW',
      metric: '1 h @128-frame RT callback overruns/h',
      threshold: '0 overruns/h'
    }
    if (!ev.rtSoak128) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const v = `${ev.rtSoak128.overrunsPerHour} overruns/h` + (ev.rtSoak128.quiet ? ' (quiet)' : ' (quiet flag absent)')
      out.push(
        row(
          base,
          ev.rtSoak128.overrunsPerHour === 0 ? 'PASS' : 'FAIL',
          v,
          ev.rtSoak128.path,
          ev.rtSoak128.date
        )
      )
    }
  }

  // Performance on real hardware
  {
    const base = {
      id: 'A-real-device-audio',
      section: /** @type {'A'} */ ('A'),
      area: 'Performance (real hardware)',
      metric: 'real-device audio soak overruns',
      threshold: '0 overruns on recorded device run'
    }
    if (!ev.realDeviceAudio) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const v = `${ev.realDeviceAudio.overruns} overruns (${ev.realDeviceAudio.device}` +
        (ev.realDeviceAudio.frames != null ? `, ${ev.realDeviceAudio.frames} frames` : '') +
        ')'
      out.push(
        row(
          base,
          ev.realDeviceAudio.overruns === 0 ? 'PASS' : 'FAIL',
          v,
          ev.realDeviceAudio.path,
          ev.realDeviceAudio.date
        )
      )
    }
  }

  // Combined / 3462i
  {
    const base = {
      id: 'A-3462i-reference',
      section: /** @type {'A'} */ ('A'),
      area: 'Combined (Music Video)',
      metric: '3462i reference production step verdicts',
      threshold: 'every step verdict = PASS (1.0 Music Video gate)'
    }
    if (!ev.referenceProduction) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const entries = Object.entries(ev.referenceProduction.steps).sort(([a], [b]) => Number(a) - Number(b))
      const summary = entries.map(([k, v]) => `${k}:${v}`).join(' ')
      const allPass = entries.length > 0 && entries.every(([, v]) => v === 'PASS')
      const checks =
        ev.referenceProduction.checksTotal > 0
          ? `; checks ${ev.referenceProduction.checksPass}/${ev.referenceProduction.checksTotal}`
          : ''
      out.push(
        row(
          base,
          allPass ? 'PASS' : 'FAIL',
          summary + checks,
          ev.referenceProduction.path,
          ev.referenceProduction.date
        )
      )
    }
  }

  // Video area: reuse reference production step 2/6 video aspects + qa:ui video rows if present
  {
    const base = {
      id: 'A-video-reference-steps',
      section: /** @type {'A'} */ ('A'),
      area: 'Video',
      metric: '3462i video-related steps (2, 6) PASS',
      threshold: 'steps 2 and 6 = PASS'
    }
    if (!ev.referenceProduction) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const s2 = ev.referenceProduction.steps['2']
      const s6 = ev.referenceProduction.steps['6']
      if (!s2 && !s6) out.push(row(base, 'UNKNOWN', 'steps 2/6 absent', ev.referenceProduction.path, ev.referenceProduction.date))
      else {
        const ok = s2 === 'PASS' && s6 === 'PASS'
        out.push(
          row(
            base,
            ok ? 'PASS' : 'FAIL',
            `2:${s2 ?? '—'} 6:${s6 ?? '—'}`,
            ev.referenceProduction.path,
            ev.referenceProduction.date
          )
        )
      }
    }
  }

  // Architecture: open P0/P1 as proxy until dedicated arch evidence exists
  {
    const base = {
      id: 'A-open-defects',
      section: /** @type {'A'} */ ('A'),
      area: 'Architecture',
      metric: 'open P0/P1 defects',
      threshold: 'P0 = 0; P1 = 0 (1.0 bar)'
    }
    if (!ev.openDefects) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const v = `P0=${ev.openDefects.p0} P1=${ev.openDefects.p1}`
      const ok = ev.openDefects.p0 === 0 && ev.openDefects.p1 === 0
      out.push(row(base, ok ? 'PASS' : 'FAIL', v, ev.openDefects.path, ev.openDefects.date))
    }
  }

  // Quality / crash-safe save
  {
    const base = {
      id: 'A-crash-safe-save',
      section: /** @type {'A'} */ ('A'),
      area: 'Quality/recovery',
      metric: 'crash-safe save / recovery suite pass rate',
      threshold: '100% (1.0 bar)'
    }
    if (!ev.crashSafeSave) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const pct = Math.round(ev.crashSafeSave.passRate * 1000) / 10
      out.push(
        row(
          base,
          ev.crashSafeSave.passRate >= 1 ? 'PASS' : 'FAIL',
          `${pct}%`,
          ev.crashSafeSave.path,
          ev.crashSafeSave.date
        )
      )
    }
  }

  // Platform
  {
    const base = {
      id: 'A-platform-matrix',
      section: /** @type {'A'} */ ('A'),
      area: 'Platform',
      metric: 'Windows / macOS / Linux evidence',
      threshold: 'windows=pass; others pass or explicitly unsupported'
    }
    if (!ev.platformMatrix) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const { windows, macos, linux } = ev.platformMatrix
      const v = `win=${windows} mac=${macos} linux=${linux}`
      const ok =
        windows === 'pass' &&
        (macos === 'pass' || macos === 'unsupported') &&
        (linux === 'pass' || linux === 'unsupported')
      out.push(row(base, ok ? 'PASS' : 'FAIL', v, ev.platformMatrix.path, ev.platformMatrix.date))
    }
  }

  // Lane B throughput (process health, filed under Architecture/process)
  {
    const base = {
      id: 'A-laneb-merges-day',
      section: /** @type {'A'} */ ('A'),
      area: 'Architecture',
      metric: 'lane B merges/day (M1)',
      threshold: '≥ 2.0 (target); recorded baseline is informational'
    }
    if (!ev.laneBThroughput) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      const v = `${ev.laneBThroughput.mergesPerDay} merges/day (${ev.laneBThroughput.source})`
      // Informational baseline: PASS when a measured number exists; FAIL never from baseline alone.
      // Threshold comparison only when source is live json (not the historical baseline doc).
      if (ev.laneBThroughput.source === 'json') {
        out.push(
          row(
            base,
            ev.laneBThroughput.mergesPerDay >= 2 ? 'PASS' : 'FAIL',
            v,
            ev.laneBThroughput.path,
            ev.laneBThroughput.date
          )
        )
      } else {
        out.push(row(base, 'UNKNOWN', `${v} — baseline doc, not a live measurement`, ev.laneBThroughput.path, ev.laneBThroughput.date))
      }
    }
  }

  // —— B. Public-release readiness ——
  {
    const base = {
      id: 'B-legal-public-release-ok',
      section: /** @type {'B'} */ ('B'),
      area: 'Legal',
      metric: 'planning/legal/PUBLIC-RELEASE-OK',
      threshold: 'file exists'
    }
    out.push(
      row(
        base,
        ev.legal.publicReleaseOk ? 'PASS' : 'FAIL',
        ev.legal.publicReleaseOk ? 'present' : 'absent',
        'planning/legal/PUBLIC-RELEASE-OK',
        null
      )
    )
  }

  {
    const base = {
      id: 'B-licensing-asio',
      section: /** @type {'B'} */ ('B'),
      area: 'Licensing',
      metric: 'ASIO-EXECUTED (required before ASIO-enabled public build)',
      threshold: 'file exists OR ASIO off in public builds'
    }
    // Absence is expected while ASIO stays off — report FAIL only as "not executed"; do not guess "ASIO off".
    out.push(
      row(
        base,
        ev.legal.asioExecuted ? 'PASS' : 'UNKNOWN',
        ev.legal.asioExecuted ? 'present' : 'absent (public builds must keep JUCE_ASIO=0)',
        'planning/legal/ASIO-EXECUTED',
        null
      )
    )
  }

  {
    const base = {
      id: 'B-signed-build',
      section: /** @type {'B'} */ ('B'),
      area: 'Signing',
      metric: 'signed build evidence',
      threshold: 'status=pass'
    }
    if (!ev.signedBuild) out.push(row(base, 'UNKNOWN', 'no evidence (inactive until authorised)', '', null))
    else {
      out.push(
        row(
          base,
          ev.signedBuild.status === 'pass' ? 'PASS' : 'FAIL',
          ev.signedBuild.status,
          ev.signedBuild.path,
          ev.signedBuild.date
        )
      )
    }
  }

  {
    const base = {
      id: 'B-update-path',
      section: /** @type {'B'} */ ('B'),
      area: 'Distribution',
      metric: 'update path tested',
      threshold: 'status=pass'
    }
    if (!ev.updatePath) out.push(row(base, 'UNKNOWN', 'no evidence (inactive until authorised)', '', null))
    else {
      out.push(
        row(
          base,
          ev.updatePath.status === 'pass' ? 'PASS' : 'FAIL',
          ev.updatePath.status,
          ev.updatePath.path,
          ev.updatePath.date
        )
      )
    }
  }

  {
    const base = {
      id: 'B-ci-status',
      section: /** @type {'B'} */ ('B'),
      area: 'Distribution',
      metric: 'CI status evidence',
      threshold: 'status=pass'
    }
    if (!ev.ciStatus) out.push(row(base, 'UNKNOWN', 'no evidence', '', null))
    else {
      out.push(
        row(
          base,
          ev.ciStatus.status === 'pass' ? 'PASS' : 'FAIL',
          ev.ciStatus.status,
          ev.ciStatus.path,
          ev.ciStatus.date
        )
      )
    }
  }

  {
    const base = {
      id: 'B-support',
      section: /** @type {'B'} */ ('B'),
      area: 'Support',
      metric: 'public support readiness',
      threshold: 'evidence file (inactive)'
    }
    out.push(row(base, 'UNKNOWN', 'inactive until public release authorised', '', null))
  }

  {
    const base = {
      id: 'B-commercial',
      section: /** @type {'B'} */ ('B'),
      area: 'Commercial',
      metric: 'commercial readiness',
      threshold: 'evidence file (inactive)'
    }
    out.push(row(base, 'UNKNOWN', 'inactive until public release authorised', '', null))
  }

  // —— C. Owner authorisation ——
  {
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
    out.push(
      row(
        base,
        ok ? 'PASS' : 'FAIL',
        v,
        'planning/legal/PUBLIC-RELEASE-OK + planning/legal/OWNER-AUTHORISED-RELEASE',
        null
      )
    )
  }

  return out
}

/** Summarise counts. @param {GateRow[]} rows */
export function summarise(rows) {
  const counts = { PASS: 0, FAIL: 0, UNKNOWN: 0 }
  for (const r of rows) counts[r.status] += 1
  return counts
}
