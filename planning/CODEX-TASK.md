## STATE (updated 2026-11-17T11:30 by claude-opus)
Last commit: (checkpoint 1 commit, see git log "R14-analysis-NF6 cp1")
Done: cp1 detectors (src/shared/music/musicDetect.ts) + labelled fixture table (test/musicDetect.test.ts 6/6; table in docs/spec/2026-11-17-music-analysis-detectors.md); lawyer packet appended.
Next action: cp2 — store results in AnalysisCaches under MUSIC_ANALYSER (AnalysisData additive fields key/chords/tempoConfidence + validator), user corrections (pure apply), persistence of non-protected entries via a profile AppFile (encrypted with the data key when encryption is on; protected stays memory-only, cleared on lock), main finder like loopFind.ts, help page.
Failing: none
Files in progress (uncommitted): none

# Task
Status: ready
Overlap-ok: yes (manager 2026-11-14)
Model: opus
Agents: claude-opus
Id: R14-analysis-NF6
Release: 1.6.16
Requested: 2026-11-10 (PLAN-1.6.12-expand; manager places)
Lane: A
Size: large
Depends: shared analysis cache; R12a-contract-audit (done)
Owns: key/chord/tempo detection, profile-encrypted cache, test fixtures, docs/
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue; planning/queue-b; unrelated modules
Tests: npm run typecheck; targeted tests; full npm test + build before last commit; native if touched; labelled fixture tolerances
Start-NOW: partial (detector research docs NOW)
Cursor-suitable: partial

# Goal
NF-6 key/chord/tempo detection on shared analysis cache; confidence; user correction; content-hash + analyser-version; local-first encrypted analysis.

## Checkpoints
1. Detectors + fixture tolerances. Done when table quoted.
2. Cache + corrections + help. Done when tests PASS; protected encrypted.

## Binding rules (every task)
- ONE PROJECT, MULTIPLE CREATIVE WORKSPACES, NO LOSS OF WORK; music optional section; workspace switch never stops recording/plugin state/exports.
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns to audited symbols; reuse docking/Inspector/Library/Player/jobs/ops/undo/encryption/tokens.
- No protected plaintext on disk/shared cache; no keys/profile in audio service; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- Licence-clean only; no GPL in proprietary builds without owner review; no purchases; codec changes update docs/CODEC-LICENSING.md + notices.
- User-visible feature ships docs/help + COVERAGE + harness shots; new journey stage gets tutorial. Platforms: Win/macOS/Linux or honest tested vs unverified.
- Commit rule: after relevant tests pass, commit on develop (or assigned lane branch) with "<release> <area>: <Id> ... (<Agent>)"; never leave finished work uncommitted.
- Unfinished controls stay dark/labelled; never mark mocks done.

## Manager notes (2026-11-14, owner decision 21:11)
Build ONLY the form in planning/legal/PATENT-CHECKLIST.md section E for this feature. UI name must be the neutral name in that table. Write the DSP yourself from the cited published methods (no copied code, no GPL/AGPL libs; Signalsmith Stretch MIT for stretching; a permissive FFT is fine with licence check). Analysis runs offline in a job, never on the RT audio thread; results cached encrypted for protected profiles. When done, append the method, sources+dates and source files to planning/legal/LAWYER-PACKET-music-analysis.md. Full npm test (+ test:native if native) before each commit.
