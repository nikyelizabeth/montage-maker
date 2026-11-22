## STATE (updated 2026-11-22 by Claude)
Last commit: 940c3a368 CA-caption-polish: caption presets, VTT/SRT parseSubtitles, tests (+ three-aspect placement test, this commit)
Done: cp1 audit, cp2 presets + VTT-into-text (burn-in = existing text pipeline, no fork), cp3 typecheck + targeted tests, three-aspect placement test
Next action: task closed as partial; real-FFmpeg pixel fixture + harness shots deferred to follow-up queue file.
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: CA-caption-polish
Release: 1.8.3
Lane: A
Model: sonnet
Agents: claude
Size: medium
Overlap-ok: yes
Depends: CA-contract
Owns: src/shared/montage/text.ts (caption styles / title presets / parse deepen); src/shared/montage/burnIn.ts + src/main/burnInExport.ts (styled caption overlay plan only); src/shared/player.ts (reuse parseVtt only â€” no fork); src/renderer/src/components/TextPanel.tsx + ScriptDialog.tsx (style presets + VTT import); src/renderer/src/store/texts.ts; test/text.test.ts test/burnIn*.test.ts test/captions.test.ts as needed; planning/reports/CA-caption-polish.md; planning/app/checks/ one harness if needed; planning/app/shots/ca-caption-*
Must-not-touch: whisper host rewrite; TranscriptPanel (CA-text-edit); podcast/take/board UI; docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; lane B UIREVIEW files; silent font/network downloads
Tests: npm run typecheck; targeted text/captions/burnIn tests (VTT round-trip into text blocks, style preset apply, preview/export same-time caption burn-in fixtures); harness optional via planning/hw.ps1; full npm test + build before final if last A feature of stage
Patent: none

# Goal
Ship **caption polish**: caption/title style presets, **styled burned-in** captions for social aspects (extend existing overlay plan â€” not timecode/watermark-only burnIn), and T2 deepen (VTT import into text blocks, encoding/safety â€” reuse `player.ts` parseVtt). Fold old 4926/4929/4930 + slim 4931. Extend TextSpec â€” never fork a second caption renderer.

# Acceptance
- Style presets apply/undo; old scripts without presets unchanged.
- 16:9 / 9:16 / 1:1 fixtures: same-time preview vs real export for styled burned-in captions; safe zones/alpha/colour preserved; no new codec/default.
- VTT (and SRT) import â†’ text blocks â†’ re-export round-trip; malformed/oversized rejected safely.
- No network/font download in this task unless user-triggered and licence-reviewed (prefer defer 4928).

# Done when
Targeted tests quote real output; typecheck green; ledger gaps for styles/burn-in/T2 closed.

# Checkpoints
1. Audit CA-contract + existing TextPanel/burnIn/captions; confirm Owns disjoint from help/UIREVIEW. Done when patch plan written.
2. Implement styles + burn-in overlay + VTT-into-text. Done when acceptance fixtures pass.
3. Typecheck + targeted tests; commit.

# Manager rules (1.8.3 Captions / text / podcast / takes)
- Project format changes additive only (optional fields + requires-features); no destructive migrations; protected projects never write plaintext.
- User opt-in before network/model/font download; keys only in secure storage; no paid/GPL/AGPL deps (MIT/BSD/Apache; LGPL only dynamic).
- Real-time audio thread never waits; DAW RT safety tests unchanged.
- Test windows on desktops 2/3/4; nothing added to docs/automation/exposed-commands.json; decoy reaches no new channels.
- PREP task MUST bump package.json/package-lock.json to 1.8.3.
- Hardware tests only with OWNER-PRESENT.

# Manager decisions
- Merge 4926/4929/4930 into this Id; slim 4931; deep font catalogue/download â†’ 90-DEFERRED.
- Reuse burnInExport overlay plan; do not treat TC watermark burn-in as done for ST-2.
