#!/usr/bin/env node
/**
 * Regenerates the historical checklist/matrix table inside docs/help/COVERAGE.md.
 * Manual REACH / R12b / CE sections above the fence and Manual add footers below stay untouched.
 * Run: npm run help:coverage:gen
 *
 * Page presence means a related help file exists — never treat that as help completion.
 * Never drop source rows to improve counts.
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const root = process.cwd()
const helpRoot = join(root, 'docs', 'help')
const coveragePath = join(helpRoot, 'COVERAGE.md')
const checklistPath = join(root, 'docs', 'CHECKLIST.md')
const dawMatrixPath = join(root, 'docs', 'DAW-FEATURE-MATRIX.md')

const START = '<!-- GENERATED:help-coverage -->'
const END = '<!-- /GENERATED -->'
const SKIP_HELP = new Set(['STYLE.md', 'COVERAGE.md', 'OFFLINE-INDEX.md', 'README.md'])

/** Explicit extras kept across regenerations (not CHECKLIST/matrix lines). */
const EXTRA_ROWS = [
  {
    source: 'REACH-05',
    text: 'MIDI record recovery UI on project open',
    presence: 'present: [music/recording.md](music/recording.md)',
    state: 'present / tested (`music.recoverMidi`; harness `claude-midi-recovery.mjs`)',
  },
  {
    source: 'REACH-06',
    text: 'MIDI host dispose on project change',
    presence: 'present: [music/recording.md](music/recording.md)',
    state:
      'present / tested (`resetForProjectChange` via `projectChanged` IPC + `openProjectFile`; `test/midiCaptureHost.test.ts`, `test/midiCaptureIpc.test.ts`)',
  },
  {
    source: 'FLAGS.mediaTools / REACH-26',
    text: 'Media tools (Convert + Split / Trim shell)',
    presence: 'present: [video/media-tools.md](video/media-tools.md)',
    state:
      'present / tested (harness `ux-media-tools-fidelity.mjs`; flag ON in startup FLAGS)',
  },
]

function walkHelp(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const st = statSync(p)
    if (st.isDirectory()) walkHelp(p, acc)
    else if (name.endsWith('.md') && !SKIP_HELP.has(name)) acc.push(p)
  }
  return acc
}

function firstHeading(md) {
  const m = md.match(/^#\s+(.+)$/m)
  return m ? m[1].trim() : null
}

function tokens(s) {
  return String(s)
    .toLowerCase()
    .replace(/[`*_#[\]()|]/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3)
}

function escapeCell(s) {
  return String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim()
}

function loadHelpIndex() {
  const files = walkHelp(helpRoot)
  return files.map((file) => {
    const rel = relative(helpRoot, file).split(sep).join('/')
    const body = readFileSync(file, 'utf8')
    const title = firstHeading(body) || rel.replace(/\.md$/i, '')
    const pathWords = rel.replace(/\.md$/i, '').split(/[\\/._-]+/).filter(Boolean)
    const bag = new Set([...tokens(title), ...tokens(pathWords.join(' '))])
    return { rel, title, bag }
  })
}

/**
 * Conservative match: prefer an existing truthful page when title/path tokens
 * overlap the candidate strongly enough. Never invent completion from presence.
 */
function findPage(candidateText, pages) {
  const cand = new Set(tokens(candidateText))
  if (cand.size === 0) return null

  // Hard aliases for known product shells that the keyword overlap alone can miss.
  const lower = candidateText.toLowerCase()
  if (
    /\bmedia tools\b/.test(lower) ||
    (/\bsplit\b/.test(lower) && /\btrim\b/.test(lower)) ||
    (/\bconvert\b/.test(lower) && /\bsplit\b/.test(lower) && /\ba11\b|\ba8\b/.test(lower))
  ) {
    const mt = pages.find((p) => p.rel === 'video/media-tools.md')
    if (mt) return mt
  }

  let best = null
  let bestScore = 0
  for (const page of pages) {
    let hit = 0
    for (const t of cand) if (page.bag.has(t)) hit++
    const score = hit / Math.min(cand.size, 12)
    if (score > bestScore) {
      bestScore = score
      best = page
    }
  }
  // Require a meaningful overlap so internal checklist noise stays "missing".
  if (!best || bestScore < 0.28 || [...cand].filter((t) => best.bag.has(t)).length < 2) {
    return null
  }
  return best
}

function parsePriorAnnotations(coverageText) {
  /**
   * Keyed by normalized candidate text (not source line numbers — CHECKLIST
   * inserts shift lines and would reattach the wrong page).
   * @type {Map<string, { presence: string, state: string }>}
   */
  const map = new Map()
  for (const line of coverageText.split(/\r?\n/)) {
    if (!line.startsWith('| ')) continue
    const parts = line.split('|').map((p) => p.trim())
    // | source | text | presence | state |
    if (parts.length < 5) continue
    const source = parts[1]
    const text = parts[2]
    const presence = parts[3]
    const state = parts[4]
    if (!source || source === 'Source line' || source.startsWith('---')) continue
    if (!text || !presence || presence === 'Page presence') continue
    const key = text.replace(/\s+/g, ' ').trim().toLowerCase()
    if (key.length < 12) continue
    map.set(key, { presence, state: state || 'partial / manual review' })
  }
  return map
}

function checklistCandidates(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!/^\s*-\s*\[[ x~X]\]/.test(line)) continue
    const n = i + 1
    out.push({
      key: `CHECKLIST.md:${n}`,
      sourceCell: `[CHECKLIST.md:${n}](../CHECKLIST.md#L${n})`,
      text: line.trim(),
    })
  }
  return out
}

function dawMatrixCandidates(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const out = []
  let inTable = false
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/^\|\s*Area\s*\|\s*Requirement\s*\|/.test(line)) {
      inTable = true
      continue
    }
    if (!inTable) continue
    if (/^\|\s*---/.test(line)) continue
    if (!line.startsWith('|')) {
      if (inTable && line.trim() === '') continue
      if (inTable && !line.startsWith('|')) break
    }
    if (!line.startsWith('|')) continue
    const cells = line.split('|').map((c) => c.trim())
    // '' | Area | Requirement | Status | ... |
    if (cells.length < 4) continue
    const area = cells[1]
    const requirement = cells[2]
    if (!area || !requirement || area === 'Area') continue
    const n = i + 1
    out.push({
      key: `DAW-FEATURE-MATRIX.md:${n}`,
      sourceCell: `[DAW-FEATURE-MATRIX.md:${n}](../DAW-FEATURE-MATRIX.md#L${n})`,
      text: `| ${area} | ${requirement} | ${cells.slice(3).filter(Boolean).join(' | ')} |`,
    })
  }
  return out
}

function resolvePresence(cand, pages, prior) {
  const textKey = cand.text.replace(/\s+/g, ' ').trim().toLowerCase()
  const priorHit = prior.get(textKey)
  if (priorHit && /^present:/i.test(priorHit.presence)) {
    // Keep a prior present link only when candidate text still matches and the page exists.
    const m = priorHit.presence.match(/\(([^)]+\.md)\)/)
    if (m) {
      const rel = m[1].replace(/^\.\//, '')
      if (pages.some((p) => p.rel === rel)) {
        return {
          presence: priorHit.presence,
          state: /\bcomplete\b/i.test(priorHit.state)
            ? 'partial / manual review'
            : priorHit.state || 'partial / manual review',
        }
      }
    }
  }

  const page = findPage(cand.text, pages)
  if (!page) return { presence: 'missing', state: 'missing' }
  return {
    presence: `present: [${page.rel}](${page.rel})`,
    state: 'partial / manual review',
  }
}

function buildGeneratedBlock(rows, presentCount, missingCount) {
  const header = [
    '| Source line | Feature/candidate text | Page presence | Coverage state |',
    '|---|---|---|---|',
  ]
  const body = rows.map(
    (r) =>
      `| ${escapeCell(r.source)} | ${escapeCell(r.text)} | ${escapeCell(r.presence)} | ${escapeCell(r.state)} |`,
  )
  const summary = `${rows.length} candidate statements; ${presentCount} related page references present (all partial/manual review unless a Manual add or REACH row says otherwise); ${missingCount} without a related new page. No whole-feature completion score is inferred.`
  return [...header, ...body, '', summary, ''].join('\n')
}

function ensureFences(coverage) {
  if (coverage.includes(START) && coverage.includes(END)) return coverage

  const hist = '## Historical checklist / matrix candidates'
  const idx = coverage.indexOf(hist)
  if (idx < 0) {
    throw new Error('COVERAGE.md missing "## Historical checklist / matrix candidates"')
  }

  // Find first Manual add after the historical heading — that starts the keep-footer.
  const afterHist = coverage.slice(idx)
  const manualIdxRel = afterHist.search(/\nManual add \(/)
  if (manualIdxRel < 0) {
    throw new Error('COVERAGE.md missing trailing Manual add footers')
  }
  const before = coverage.slice(0, idx + hist.length)
  const oldTable = afterHist.slice(hist.length, manualIdxRel).replace(/^\r?\n/, '')
  const after = afterHist.slice(manualIdxRel)
  return `${before}\n\n${START}\n${oldTable.trimEnd()}\n${END}\n${after}`
}

function updateHeaderDate(coverage) {
  const today = new Date().toISOString().slice(0, 10)
  return coverage.replace(
    /^Generated\d{4}-\d{2}-\d{2}/m,
    `Generated${today}`,
  ).replace(
    /^Generated from every checkbox/m,
    `Generated${today} from every checkbox`,
  )
}

function main() {
  let coverage = readFileSync(coveragePath, 'utf8')
  coverage = ensureFences(coverage)
  const prior = parsePriorAnnotations(coverage)
  const pages = loadHelpIndex()

  const checklist = checklistCandidates(readFileSync(checklistPath, 'utf8'))
  const daw = dawMatrixCandidates(readFileSync(dawMatrixPath, 'utf8'))

  const rows = []
  for (const cand of [...checklist, ...daw]) {
    const { presence, state } = resolvePresence(cand, pages, prior)
    rows.push({
      source: cand.sourceCell,
      text: cand.text,
      presence,
      state,
    })
  }

  for (const extra of EXTRA_ROWS) {
    rows.push({
      source: extra.source,
      text: extra.text,
      presence: extra.presence,
      state: extra.state,
    })
  }

  const presentCount = rows.filter((r) => /^present:/i.test(r.presence)).length
  const missingCount = rows.length - presentCount
  const generated = buildGeneratedBlock(rows, presentCount, missingCount)

  const start = coverage.indexOf(START)
  const end = coverage.indexOf(END)
  if (start < 0 || end < 0 || end < start) {
    throw new Error('GENERATED fences missing after ensureFences')
  }
  const next =
    coverage.slice(0, start + START.length) +
    '\n' +
    generated +
    coverage.slice(end)

  const stamped = updateHeaderDate(next)
  // Normalise to LF for committed docs (lane A expects LF on docs merges).
  const out = stamped.replace(/\r\n/g, '\n')
  writeFileSync(coveragePath, out, 'utf8')

  console.log(
    JSON.stringify(
      {
        checklist: checklist.length,
        dawMatrix: daw.length,
        extras: EXTRA_ROWS.length,
        candidates: rows.length,
        present: presentCount,
        missing: missingCount,
        helpPagesIndexed: pages.length,
        wrote: 'docs/help/COVERAGE.md',
      },
      null,
      2,
    ),
  )
}

main()
