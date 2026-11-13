/**
 * PLAN-1.6.17-expand generator (Lane C). Lives under Owns; manager may delete after placement.
 * Reads planning/roadmap/drafts/1.6.17/*.md → proposed-tasks/1.6.17/ house format + split.
 */
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve('planning/replan/proposed-tasks/1.6.17')
const drafts = path.resolve('planning/roadmap/drafts/1.6.17')

const BINDING = `## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse Library/jobs, unified Player, operations/undo, VOR/SA4, shared markers/presets/colour, thumbCrop/panelCrop/preview capture (extend only), existing encrypted stores, hardware.ts capability register — never a second capture pipeline, player, or DAW-thread recorder; never libobs/GPL without owner licensing review.
- Explicit action + OS permission only; unmistakable recording indicator + immediate Stop; no DRM bypass; protected inputs/derivatives/rolling buffers/frames/presets/metadata/logs never plaintext on disk or shared cache; Private Browsing stores no identifying URLs; lock revokes pixels/sources; D-005 refuse unsupported protected paths.
- RT audio thread never waits on IPC/disk/locks/renderer; video-only never starts audio service; F06 admission protects RT + recording; capture isolated from DAW RT thread.
- Architecture: E05 capture prototype remains EXPERIMENT (4099y0); I06 / production backend or writer adoption is PRODUCTION MIGRATION behind scoped G-CAPTURE owner record — path B + Chromium fallback never implies I06. Writer / separate continuously finalized audio / recovery ship regardless of backend. G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-DOCS never self-approved. S1/S2/S3 + RH-1 apply.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec/FFmpeg build changes update CODEC-LICENSING/notices (never change defaults for licensing alone). Prefer GPU/OS encoders with software fallback.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial (HD-1/2). Platforms: Win/macOS/Linux or honest tested vs unverified. Serves J2/J3/J7 recording stages.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "1.6.17 Capture: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done. Core-only override: do **not** implement ST-9/ST-10, CP-4/5/6/8/10/11/13, CP-1/7/12, HDR here (Capture depth **1.8.17** / finer RELEASE-MAP rows).`

const SOURCE = `## Source acceptance (preserved)
Read planning/roadmap/drafts/1.6.17/00-overview.md + source-acceptance.txt; every applicable requirement line is acceptance. Current RELEASE-MAP milestone **1.6.17 Capture engine core** (+ game capture, separate audio tracks, markers/save-last, profiles, quick trim, Mac/Linux parity, 4K60 budget) wins over historical numbering (3910–3999 / old 1.6.11/1.6.16 capture notes). Core-only override in PLAN-1.6.17 supersedes appended reconciliation when they conflict. Future/deferred features never implicitly approved. Narrow Owns to exact paths/symbols and targeted test filenames at activation.`

const PRESERVE_NOTE = `## Preservation note
Release: 1.6.17. Draft numbers 4105–4149 preserved for traceability; per-slice gates cloned at activation (4149za… / 4149zw–zz if authorized split). No criterion removed. Companion tasks share common CC/LC/CP/G9 acceptance.`

/** Slice routing for draft filenames */
const SLICE = {
  '4105-PQ8-refresh.md': { slice: 'R17a', folder: '01-R17a-foundation', startNow: true, cursor: false },
  '4106-CC1-readiness.md': { slice: 'R17a', folder: '01-R17a-foundation', startNow: true, cursor: true },
  '4107-CC1-source-contract.md': { slice: 'R17a', folder: '01-R17a-foundation', startNow: true, cursor: true },
  '4108-F06-admission.md': { slice: 'R17a', folder: '01-R17a-foundation', startNow: true, cursor: false },
  '4109-UX7-navigation.md': { slice: 'R17a', folder: '01-R17a-foundation', startNow: false, cursor: false },
  '4110-CC2-crop-model.md': { slice: 'R17b', folder: '02-R17b-crop-frames-shots', startNow: false, cursor: true },
  '4111-CC2-crop-editor.md': { slice: 'R17b', folder: '02-R17b-crop-frames-shots', startNow: false, cursor: false },
  '4112-CC3-exact-frame.md': { slice: 'R17b', folder: '02-R17b-crop-frames-shots', startNow: false, cursor: false },
  '4113-CC3-frame-sequence.md': { slice: 'R17b', folder: '02-R17b-crop-frames-shots', startNow: false, cursor: false },
  '4114-CC4-screen-grants.md': { slice: 'R17b', folder: '02-R17b-crop-frames-shots', startNow: false, cursor: false },
  '4115-CC4-region-ui.md': { slice: 'R17b', folder: '02-R17b-crop-frames-shots', startNow: false, cursor: false },
  '4116-CC4-save-clipboard.md': { slice: 'R17b', folder: '02-R17b-crop-frames-shots', startNow: false, cursor: false },
  '4117-LC-writer-integrate.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4118-LC-encrypted-writer.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4119-LC-recovery.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4120-LC-start-stop.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4121-LC-browser-stream.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4122-CP2-audio-grants.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4123-CP2-sync-tracks.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4124-LC-destinations-player.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4131-CC6-privacy-gate.md': { slice: 'R17c', folder: '03-R17c-recording-core', startNow: false, cursor: false },
  '4125-CP3-markers.md': { slice: 'R17d', folder: '04-R17d-markers-profiles-trim', startNow: false, cursor: false },
  '4126-CP3-buffer.md': { slice: 'R17d', folder: '04-R17d-markers-profiles-trim', startNow: false, cursor: false },
  '4127-CP9-profiles.md': { slice: 'R17d', folder: '04-R17d-markers-profiles-trim', startNow: false, cursor: false },
  '4128-G9-quick-trim.md': { slice: 'R17d', folder: '04-R17d-markers-profiles-trim', startNow: false, cursor: false },
  '4129-G9-macos.md': { slice: 'R17e', folder: '05-R17e-parity-hw-perf', startNow: false, cursor: false },
  '4130-G9-linux.md': { slice: 'R17e', folder: '05-R17e-parity-hw-perf', startNow: false, cursor: false },
  '4132-SW7-hardware.md': { slice: 'R17e', folder: '05-R17e-parity-hw-perf', startNow: false, cursor: false },
  '4133-T03-torture.md': { slice: 'R17e', folder: '05-R17e-parity-hw-perf', startNow: false, cursor: false },
  '4134-G9-4K60-budget.md': { slice: 'R17e', folder: '05-R17e-parity-hw-perf', startNow: false, cursor: false },
  '4135-MT-debt-flags.md': { slice: 'R17e', folder: '05-R17e-parity-hw-perf', startNow: true, cursor: true },
  '4136-PQ4-onboarding.md': { slice: 'R17f', folder: '06-R17f-platform', startNow: false, cursor: true },
  '4137-PQ3-i18n.md': { slice: 'R17f', folder: '06-R17f-platform', startNow: false, cursor: true },
  '4138-PQ7-demo.md': { slice: 'R17f', folder: '06-R17f-platform', startNow: false, cursor: true },
  '4139-HD2-tutorials.md': { slice: 'R17f', folder: '06-R17f-platform', startNow: false, cursor: true },
  '4140-capture-closeout.md': { slice: 'R17f', folder: '06-R17f-platform', startNow: false, cursor: false },
  '4145-REVIEW-1.6.17.md': { slice: 'gates', folder: 'gates', startNow: false, cursor: false },
  '4147-QA-1.6.17.md': { slice: 'gates', folder: 'gates', startNow: false, cursor: false },
  '4148-prep-1.6.17.md': { slice: 'gates', folder: 'gates', startNow: false, cursor: false },
  '4149-R-release-1.6.17.md': { slice: 'gates', folder: 'gates', startNow: false, cursor: false }
}

function parseDraft(text) {
  const header = {}
  const lines = text.split(/\r?\n/)
  let i = 0
  while (i < lines.length && !/^Status:/.test(lines[i])) i++
  while (i < lines.length && lines[i].trim() !== '') {
    const m = lines[i].match(/^([A-Za-z0-9-]+):\s*(.*)$/)
    if (m) header[m[1]] = m[2]
    i++
  }
  const rest = lines.slice(i).join('\n')
  const goalMatch = rest.match(/## Goal and preserved acceptance\r?\n([\s\S]*?)(?=\r?\n## )/)
  const cpsMatch = rest.match(/## Numbered checkpoints[^\n]*\r?\n([\s\S]*?)(?=\r?\n## )/)
  const archMatch = (goalMatch?.[1] || '').match(/Architecture status:\s*([^\n]+)/)
  return {
    header,
    goal: (goalMatch?.[1] || '').replace(/Architecture status:[\s\S]*/m, '').trim(),
    cps: (cpsMatch?.[1] || '').trim(),
    arch: archMatch?.[1]?.trim() || 'APPROVED IMPLEMENTATION (compatible); E05 EXPERIMENT; I06 behind G-CAPTURE'
  }
}

function laneFor(file, meta, header) {
  if (meta.cursor && (meta.startNow || /PQ3|PQ4|PQ7|HD2|i18n|onboarding|demo|tutorials|debt|flags|readiness|contract|CC1-readiness|CC1-source|CC2-crop-model/.test(file + (header.Id || '')))) {
    return meta.startNow || /debt|flags|readiness|contract|CC1-readiness|CC1-source|CC2-crop-model|PQ3|PQ4|PQ7|HD2|i18n|onboarding|demo|tutorials/.test(file + (header.Id || '')) ? 'B' : 'A'
  }
  return header.Lane || 'A'
}

function agentsFor(meta, header) {
  if (meta.cursor) return 'cursor'
  const model = (header.Model || 'sonnet').toLowerCase()
  if (model === 'sonnet' || model === 'opus') return 'claude'
  return 'claude'
}

function emitFromDraft(file, meta) {
  const raw = fs.readFileSync(path.join(drafts, file), 'utf8')
  const { header, goal, cps, arch } = parseDraft(raw)
  const id = header.Id
  const model = header.Model || 'sonnet'
  const size = header.Size || 'small'
  const depends = header.Depends || ''
  const owns = header.Owns || 'narrow at activation'
  const tests = header.Tests || 'npm run typecheck; focused tests; full npm test; npm run build'
  const agents = agentsFor(meta, header)
  const lane = laneFor(file, meta, header)
  const cpsBody = cps
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .join('\n')

  return `# Task
Status: proposed
Model: ${model}
Agents: ${agents}
Id: ${id}
Release: 1.6.17 (split ${meta.slice})
Requested: 2026-11-10 (PLAN-1.6.17-expand; manager places)
Lane: ${lane}
Size: ${size}
Depends: ${depends}
Owns: ${owns}; narrow to audited symbols at activation
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL/libobs in proprietary builds; no purchases; no second capture pipeline; no I06/G-CAPTURE self-approval
Tests: ${tests}
Start-NOW: ${meta.startNow ? 'yes' : 'no'}
Cursor-suitable: ${meta.cursor ? 'yes' : 'no'}
Architecture status: ${arch}
Slice: ${meta.slice}
CSV/inventory: see 00-INDEX.md coverage table
Preservation: refreshed from planning/roadmap/drafts/1.6.17/${file}; every source-acceptance line remains acceptance; extend existing systems — never a second recorder/player/engine; E05 EXPERIMENT until G-CAPTURE

# Goal
${goal}

## Checkpoints
${cpsBody}

${BINDING}

${SOURCE}

${PRESERVE_NOTE}
`
}

function emitExtra(item) {
  const m = item.meta
  return `# Task
Status: proposed
Model: ${m.Model}
Agents: ${m.Agents}
Id: ${m.Id}
Release: 1.6.17 (split ${m.Slice})
Requested: 2026-11-10 (PLAN-1.6.17-expand; manager places)
Lane: ${m.Lane}
Size: ${m.Size}
Depends: ${m.Depends}
Owns: ${m.Owns}
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; planning/queue-c; unrelated modules; no GPL/libobs in proprietary builds; no purchases; no second capture pipeline; no I06/G-CAPTURE self-approval
Tests: ${m.Tests}
Start-NOW: ${m.StartNow ? 'yes' : 'no'}
Cursor-suitable: ${m.Cursor ? 'yes' : 'no'}
Architecture status: ${m.Arch}
Slice: ${m.Slice}
CSV/inventory: see 00-INDEX.md coverage table
Preservation: ${m.Preservation || 'new hygiene/gap task for PLAN-1.6.17-expand; criteria from addenda / FOUNDATIONS / SPEED; extend existing systems only'}

# Goal
${m.Goal}

## Checkpoints
${m.Cps}

${BINDING}

${SOURCE}

${PRESERVE_NOTE}
`
}

const EXTRA = [
  {
    file: '4104-CAP-contract-audit.md',
    folder: '01-R17a-foundation',
    meta: {
      Id: 'CAP-contract-audit',
      Model: 'haiku',
      Agents: 'cursor',
      Lane: 'C',
      Size: 'small',
      Depends: 'none (docs); refresh against live code at activation',
      Owns: 'planning/reports CAP-contract-audit ledger (or report section); no product code',
      Tests: 'none (planning/docs)',
      StartNow: true,
      Cursor: true,
      Arch: 'APPROVED IMPLEMENTATION (docs/ledger)',
      Slice: 'R17a',
      Goal: 'Docs-only audit mapping CC-1..6 / LC-1..6 / CP-2/3/9 / G9-CAP-1/3/4 / GC-1 / SW-7 / MP-4 to current symbols; prove no product capture backend yet; prevent duplicate pipelines.',
      Cps: `1. Grep/CHECKLIST audit: thumbCrop, panelCrop, preview/capture.ts, frameStrip, browser setDisplayMediaRequestHandler empty grant, hardware.ts; search desktopCapturer/MediaRecorder/WebCodecs/ScreenCaptureKit/PipeWire in product sources. Done when existing vs missing table written (no product code).
2. Record \`docs/benchmarks/capture-decision.md\` absent → E05/4099y0 EXPERIMENT; I06 blocked without G-CAPTURE owner record; path B + Chromium fallback default. Done when ledger cites evidence.
3. Emit activation Owns hints + test filenames per feature Id; note MO-CP1 (1.6.15) is motion/auto-zoom metadata ≠ this capture core. Done when report cites symbols and no second pipeline proposed.`
    }
  },
  {
    file: '4104b-CAP-readiness.md',
    folder: '01-R17a-foundation',
    meta: {
      Id: 'CAP-readiness',
      Model: 'haiku',
      Agents: 'cursor',
      Lane: 'C',
      Size: 'small',
      Depends: 'CAP-contract-audit',
      Owns: 'planning/reports readiness note for 1.6.17 activators; optional ARCHITECTURE-READINESS rows via report proposal (do not edit shared readiness file if contended)',
      Tests: 'none (planning)',
      StartNow: true,
      Cursor: true,
      Arch: 'APPROVED IMPLEMENTATION (docs)',
      Slice: 'R17a',
      Goal: 'Track B / FOUNDATIONS readiness: extension points for capture-source model, writer manifest, platform capability matrix, measured budgets; no new engine.',
      Cps: `1. Summarise E05/I06/F06/T03 + FC2 crash-safe recovery relationship vs this pack. Done when EXPERIMENT vs APPROVED vs PRODUCTION MIGRATION labelled.
2. Record Live Studio reuse prerequisites (source model, recorder/segments/recovery, indicator/Stop, protected-content guard) without building Live scenes/streaming. Done when activators note written.
3. Confirm no G-* self-approval. Done when deferred list matches 90-DEFERRED.`
    }
  },
  {
    file: '4132b-GC1-game-capture.md',
    folder: '05-R17e-parity-hw-perf',
    meta: {
      Id: 'GC1-game-capture',
      Model: 'sonnet',
      Agents: 'claude',
      Lane: 'A',
      Size: 'medium',
      Depends: 'CC1-readiness; LC-start-stop; F06-admission; scoped G-CAPTURE approval if adopting native WGC/SCKit/PipeWire adapter',
      Owns: 'audited game-capture adapter via OS desktop-duplication / graphics-capture APIs only; shared capture-source registration; tests; docs/help/capture/game-capture.md; narrow at activation',
      Tests: 'npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-GC1-game-capture.test.ts (create or map at checkpoint 1); full npm test + build before final; native if affected',
      StartNow: false,
      Cursor: false,
      Arch: 'APPROVED IMPLEMENTATION (compatible adapter); native adoption PRODUCTION MIGRATION behind G-CAPTURE; no injection',
      Slice: 'R17e',
      Preservation: 'Owner 2026-11-07 GC-1 (ADDENDUM-IMAGE-GAPS): Windows Graphics Capture, ScreenCaptureKit, PipeWire; no injection hooks; no GPL. Distinct from deferred CP-11 gameplay-mode extras (Capture depth 1.8.17). Reused by Live Studio later.',
      Goal: 'GC-1 game capture: high-fps low-overhead full-screen/borderless game capture through OS desktop-duplication/graphics-capture APIs only (no process injection/hooking — anti-cheat safe); encoder session budget respected; overlay-free; platforms labelled tested vs unverified. No libobs/GPL.',
      Cps: `1. Audit existing source model + Windows/macOS/Linux OS capture APIs available without injection; map encoder session budget + F06 admission. Done when extend-vs-new-adapter decision + licence (no GPL) recorded.
2. Implement thin OS-API game-capture source (Win WGC first; macOS/Linux labelled). Done when start/stop/indicator/permission revoke/disconnect handled; no hooks; torture fixtures for kill/disconnect; protected content never captured without confirmation.
3. Help/shots + Live reuse note. Done when typecheck; focused + recording-safety tests; build; actual output quoted; unverified platforms labelled.`
    }
  },
  {
    file: '4136b-CAP-coverage.md',
    folder: '06-R17f-platform',
    meta: {
      Id: 'CAP-coverage',
      Model: 'haiku',
      Agents: 'cursor',
      Lane: 'B',
      Size: 'small',
      Depends: 'all R17 feature Ids for activated slice',
      Owns: 'docs/help/COVERAGE.md rows for capture features (NEW rows / proposal if file contended); narrow at activation',
      Tests: 'coverage script if present',
      StartNow: false,
      Cursor: true,
      Arch: 'APPROVED IMPLEMENTATION',
      Slice: 'R17f',
      Goal: 'Ensure COVERAGE.md lists every user-visible 1.6.17 capture help page before QA.',
      Cps: `1. Diff help pages vs inventory CC/LC/CP/G9/GC-1/SW-7. Done when gaps listed.
2. Fill COVERAGE rows (or proposal for owning lane if docs contended). Done when 100% of shipped surfaces listed.
3. QA blocks on missing coverage. Done when QA task references this Id.`
    }
  }
]

// clean + mkdir
if (fs.existsSync(root)) {
  for (const ent of fs.readdirSync(root)) {
    if (ent === '_gen.mjs') continue
    fs.rmSync(path.join(root, ent), { recursive: true, force: true })
  }
} else {
  fs.mkdirSync(root, { recursive: true })
}

const folders = new Set([
  ...Object.values(SLICE).map((m) => m.folder),
  ...EXTRA.map((e) => e.folder)
])
for (const f of folders) fs.mkdirSync(path.join(root, f), { recursive: true })

let taskCount = 0
const missing = []
for (const [file, meta] of Object.entries(SLICE)) {
  const src = path.join(drafts, file)
  if (!fs.existsSync(src)) {
    missing.push(file)
    continue
  }
  fs.writeFileSync(path.join(root, meta.folder, file), emitFromDraft(file, meta))
  taskCount++
}
for (const item of EXTRA) {
  fs.writeFileSync(path.join(root, item.folder, item.file), emitExtra(item))
  taskCount++
}

const index = `# Proposed tasks — RELEASE-MAP **1.6.17 Capture engine core** (PLAN-1.6.17-expand)

**Status:** proposed (manager places; do not promote from this folder automatically)  
**Agent:** cursor · **Lane:** C · **Date:** 2026-11-10  
**Sources refreshed:** \`planning/roadmap/drafts/1.6.17/\` (40 drafts + overview + source-acceptance/task-index), RELEASE-MAP row 1.6.17, FOUNDATIONS-PLAN.md, OWNER-DECISIONS-2026-11-09-SPEED.md, proposed-tasks 1.6.12–1.6.16 (dedupe), live code audit (thumbCrop/panelCrop/preview capture/frameStrip; browser display-media empty grant; \`docs/benchmarks/capture-decision.md\` **absent**; no product desktopCapturer/MediaRecorder/WebCodecs/ScreenCaptureKit/PipeWire backend found)

## Cursor decisions (safe)

1. **RELEASE-MAP wins:** milestone **1.6.17 = Capture engine core** (+ game capture, separate audio tracks, markers/save-last, profiles, quick trim, Mac/Linux parity, 4K60 budget). Historical PLAN notes (old 1.6.11/1.6.16 capture, prefixes 3910–3999) resolve by milestone name.
2. **Core-only override:** plan CC-1..6, LC-1..6, CP-2, CP-3, CP-9, G9-CAP-1/3/4, GC-1, SW-7, MP-4 wiring, PQ/HD hygiene. **Do not plan** ST-9/ST-10, CP-4/5/6/8/10/11/13, CP-1/7/12, HDR here — Capture depth is RELEASE-MAP **1.8.17** (PLAN text said 1.8.11 Localization — stale; map wins). Finer deferred rows (CP-7→1.8.18, CP-12→1.8.13, CC-7→1.8.20, etc.) preserved in 90-DEFERRED.
3. **Apply small-release split** (≤ ~8 feature tasks preferred). Six slices below; each gets own PQ-8 + REVIEW/QA/prep/R at activation if shipped separately. Draft numbers **4105–4149** preserved; split gates use PLAN \`4149za…\` / \`4149zw–zz\` only after authorized activation.
4. **Extend, never fork:** reuse thumbCrop/panelCrop/preview capture/frameStrip/encrypted stores/Player/Library/jobs/VOR/SA4/SW-10 markers/hardware.ts. Tasks add **missing** capture-source model, screenshots, crash-safe writer integration, privacy, profiles, parity adapters — never a second player/recorder/DAW capture path.
5. **G-CAPTURE / E05 / I06:** \`capture-decision.md\` absent; 4099y0 prototype EXPERIMENT. Writer/separate audio/recovery ship on path B + Chromium fallback without implying I06. Native/backend adoption needs scoped owner G-CAPTURE record. No libobs/GPL.
6. **SPEED:** \`Start-NOW: yes\` = PQ-8, CAP-contract-audit, CAP-readiness, CC1-readiness/source-contract (docs/contracts), F06 admission design, MT-debt-flags docs.
7. **Dedupe vs 1.6.12–1.6.16:** MO-CP1 (1.6.15) = motion/auto-zoom capture *metadata/keyframes* ≠ desktop capture core; SW-10 Capture residual consumed here via CP-3; colour/effects/AI/music packs are Depends only.
8. **Licence:** no GPL/libobs; no purchases; game capture = OS APIs only (GC-1).

## Split map (proposed Release labels after activation)

| Release label | Folder | Contents | Gate notes |
|---|---|---|---|
| **1.6.17** (R17a foundation) | \`01-R17a-foundation/\` | PQ-8, CAP audit/readiness, CC-1, F06, UX-7 | clone gates / 4149za… |
| **1.6.17b** (R17b crop+frames+shots) | \`02-R17b-crop-frames-shots/\` | CC-2, CC-3, CC-4 | own gates; may ship before recorder adoption |
| **1.6.17c** (R17c recording core) | \`03-R17c-recording-core/\` | LC writer/recovery/UI, CP-2, destinations/Player, CC-6 | own gates; recording-safety never postponed |
| **1.6.17d** (R17d markers/profiles/trim) | \`04-R17d-markers-profiles-trim/\` | CP-3, CP-9, G9-CAP-1 | own gates |
| **1.6.17e** (R17e parity/hw/perf) | \`05-R17e-parity-hw-perf/\` | G9-CAP-3/4, GC-1, SW-7, T03, MT debt/flags | own gates; platform artifacts labelled |
| **1.6.17f** (R17f platform) | \`06-R17f-platform/\` | PQ-3/4/7, HD-2, coverage, closeout | often parallel after surfaces |
| Family gates (draft) | \`gates/\` | REVIEW / QA / prep / R-release | manager clones per split |

## Start-NOW (version-independent)

| Id | Why NOW | Lane / Cursor |
|---|---|---|
| PQ8-refresh | Unlocks clean dep baseline for every capture slice | A · no |
| CAP-contract-audit | Maps inventory → symbols; blocks duplicate pipelines | C · yes |
| CAP-readiness | Foundations/extension-point note for activators | C · yes |
| CC1-readiness | ADR / go-no-go ledger vs missing capture-decision.md | B/C · yes (docs) |
| CC1-source-contract | Pure capture-source model contracts (Live reuse) | B/C · yes (contracts) |
| F06-admission | Compute admission protecting RT + recording | A · no |
| MT-debt-flags | MT-1/3 D-005 / capture flag registry | B/C · yes |

**Do not start NOW:** crop editor UI, screenshots runtime, writer/I06, recording UI, encrypted rolling buffer, native macOS/Linux/game adapters, 4K60 soak, PQ-3/4/7 (need surfaces), REVIEW/QA/prep/release.

## Unlock priority (largest fan-out first)

1. PQ8 → CAP-contract-audit → CAP-readiness → CC1-readiness → CC1-source-contract → F06  
2. CC2 crop model → CC2 editor ∥ CC3 frames ∥ CC4 grants/region/save (R17b independent of I06)  
3. LC writer (gated) → encrypted writer → recovery → start/stop → browser/stream → CP-2 → destinations/Player → CC-6  
4. CP-3 markers → buffer → CP-9 → G9 quick trim  
5. G9 macOS ∥ Linux ∥ GC-1 ∥ SW-7 → T03 → 4K60 → MT debt/flags  
6. Platform PQ/HD/coverage/closeout → REVIEW → QA → prep → R-release  

## Dedupe ledger

| Existing | Relationship |
|---|---|
| \`shared/thumbCrop.ts\` CropChoice/ASPECTS | **Canonical** thumbnail crop — CC-2 extends source-pixel crop + 21:9; never replace thumb behaviour |
| \`shared/montage/panelCrop.ts\` | **Canonical** composition clamp — retain tests |
| \`preview/capture.ts\` captureCanvas | Composition PNG thumbs — **not** decoder-accurate / desktop screenshot |
| \`main/frameStrip.ts\` | Thumbnail strip decode — **not** source-res frame export; D-005 audit before reuse |
| \`browser.ts\` setDisplayMediaRequestHandler → empty | **Canonical** deny arbitrary-page capture; brokered route is separate |
| \`shared/montage/markers.ts\` + SW-10 (1.6.16) | **Canonical** marker stores — CP-3 wires capture markers |
| \`hardware.ts\` | Capability register — SW-7 extends detected/tested/recommended |
| MO-CP1 (1.6.15 pack) | Auto-zoom / motion **metadata** — different feature; Depends only |
| PLAN-1.6.12..1.6.16 packs | Colour/effects/AI/compositing/music — consume via Depends |
| FIL-* / HW-SCARLETT-* / FC* / DAW-GAP-* | Out of scope |
| Live scenes / streaming / live compositor | **1.7.x** — reuse contracts only |
| Capture depth extras (ST-9/10, CP-4…) | **1.8.17** (+ finer map rows) |

## Inventory coverage (100% of RELEASE-MAP 1.6.17 / core override)

| Feature | Proposed Ids |
|---|---|
| PQ-8 / MT-6 | PQ8-refresh |
| CC-1 | CC1-readiness, CC1-source-contract, CAP-contract-audit, CAP-readiness |
| F06 | F06-admission |
| UX-6/7 | UX7-navigation |
| CC-2 | CC2-crop-model, CC2-crop-editor |
| CC-3 | CC3-exact-frame, CC3-frame-sequence |
| CC-4 | CC4-screen-grants, CC4-region-ui, CC4-save-clipboard |
| LC-1..6 / CC-5 | LC-writer-integrate … LC-destinations-player, LC-browser-stream, LC-start-stop, LC-recovery |
| CC-6 | CC6-privacy-gate (+ grants/save tasks) |
| CP-2 / MP-4 | CP2-audio-grants, CP2-sync-tracks, LC-destinations-player |
| CP-3 | CP3-markers, CP3-buffer |
| CP-9 | CP9-profiles |
| G9-CAP-1 | G9-quick-trim |
| G9-CAP-3 | G9-macos, G9-linux |
| G9-CAP-4 / QB | G9-4K60-budget |
| GC-1 | GC1-game-capture |
| SW-7 | SW7-hardware |
| T03 / RH-1 / EG-1 | T03-torture + QA gate |
| MT-1/3 | MT-debt-flags |
| PQ-3/4/7, HD-2 | R17f folder + CAP-coverage |
| Closeout / gates | capture-closeout, REVIEW, QA, prep, R-release |

## File counts

| Path | Count |
|---|---|
| 01-R17a-foundation | 7 |
| 02-R17b-crop-frames-shots | 7 |
| 03-R17c-recording-core | 9 |
| 04-R17d-markers-profiles-trim | 4 |
| 05-R17e-parity-hw-perf | 7 |
| 06-R17f-platform | 6 |
| gates | 4 |
| **Total task md** | **${taskCount}** (+ this INDEX + 90-DEFERRED; generator \`_gen.mjs\` optional delete) |

## Readiness check (Track B / FOUNDATIONS)

No product capture backend today; \`capture-decision.md\` missing. Compatible work = contracts, crop/frame/screenshot paths, path-B writer/recovery integration **without** I06. E05 stays EXPERIMENT; I06 PRODUCTION MIGRATION needs G-CAPTURE owner record. FC1/FC2 remain Depends for schema + crash-safe recovery. Live Studio reuses source model / recorder / indicator / protected guard — no Live scenes here. F06/T03 apply. No G-DATA/G-MIGRATE/G-MEDIA/G-GPU/G-TEXT/G-DOCS production adoption authorised by this pack.

## Architecture programme items (estimates ≠ approval)

- **E05** — capture prototype (4099y0): EXPERIMENT until measured go/no-go.  
- **I06** — production capture migration: NOT scheduled without scoped G-CAPTURE.  
- **F06** — compute admission: R17a task.  
- **T03** — torture/restore: R17e + QA gate.  
`

fs.writeFileSync(path.join(root, '00-INDEX.md'), index)

const deferred = `# Deferred or later (not dropped)

Acceptance preserved; do not implement inside 1.6.17 proposed pack without an explicit later task + gate. Core-only override + RELEASE-MAP milestone names win over stale numeric destinations in older addenda.

| Item | Why deferred | Unblock / destination |
|---|---|---|
| ST-9 screenshot annotation | Core-only exclusion | Capture depth **1.8.17** |
| ST-10 local OCR | Core-only exclusion | Capture depth **1.8.17** (+ AI foundation model) |
| CP-4 scrolling capture | Core-only exclusion | **1.8.17** |
| CP-5 quick GIF/clip | Core-only exclusion | **1.8.17** |
| CP-6 capture history | Core-only exclusion | **1.8.17** |
| CP-8 live mic cleanup | Core-only exclusion | **1.8.17** (uses MX-6) |
| CP-10 delayed/interval/time-lapse | Core-only exclusion | **1.8.17** |
| CP-11 gameplay-mode extras | Core-only exclusion (GC-1 OS-API game capture **is** in this pack) | **1.8.17** |
| CP-13 colour picker + ruler | Core-only exclusion | **1.8.17** |
| CP-1 auto-zoom | Effects / motion pack residual | 1.6.15 MO-CP1 / effects notes — not desktop capture |
| CP-7 auto-redact | Finer map | Motion tracking + privacy redaction **1.8.18** |
| CP-12 chapters | Finer map | Export/publishing **1.8.13** |
| HDR / G9-CAP-2 | Core-only exclusion | later capture depth / labelled |
| CC-7 Browser screenshot workflows | Connect | **1.8.20** |
| CC-8 timeline crop workflows | Advanced timeline | **1.8.0** |
| CC-9 extended export formats | Export | **1.8.13** |
| CC-10 full capture QA suite | Final polish | **1.9.0** (applicable safety cases still tested in 1.6.17 QA) |
| I06 production backend switch | PRODUCTION MIGRATION | Scoped G-CAPTURE owner record + measured 4099y0 evidence |
| Live scenes / streaming / live compositor | Live Studio | **1.7.0+** |
| libobs / GPL capture | Licensing | Owner licensing review + DEFERRED-FEATURES |
| Purchases / software installs | Policy | Owner only |
`

fs.writeFileSync(path.join(root, '90-DEFERRED-OR-LATER.md'), deferred)

console.log(JSON.stringify({ root, taskCount, missing, folders: [...folders] }, null, 2))
