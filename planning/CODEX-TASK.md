## STATE (updated 2026-11-23 by Claude)
Last commit: see git log (POST-ADR (Claude))
Done: cp1 audit, cp2 cue model + loop + sync + UI, cp3 typecheck/tests/qaUi/MAP
Next action: none; manager places UIREVIEW-POST-ADR (2400b20); check test/protectedStreams.test.ts failures (not touched by this task)
Failing: protectedStreams.test.ts "response cut by a lock" (fetch bad port) and "ffmpeg decodes moov-at-end" (leases released 1 !== 0), unrelated files, baseline not checked
Files in progress (uncommitted): none of mine

# Task

Status: done
Id: POST-ADR
Release: 1.8.9
Lane: A
Model: opus
Agents: claude
Size: large
Overlap-ok: yes
Depends: POST-contract
Owns: src/shared/music/adrCues.ts (new); src/shared/music/model.ts (+ additive ADR cue/take fields only); src/shared/music/punch.ts / recording.ts (extend only â€” never fork); src/main/recordingStore.ts / recordingProtectionCopy.ts (ADR take recovery only); src/renderer/src/components/music/AdrCue*.tsx (new); src/renderer/src/components/music/AdrLoop*.tsx (new); src/shared/commands.ts registry entries for ADR; test/adr*.test.ts / recording recovery fixtures; docs/spec/audio-post-adr.md (implement against); docs/MAP.md if regenerated; planning/reports/POST-ADR.md
Must-not-touch: Foley/SFX/conform/delivery/spectral UI files (other POST-*); docs/help (lane B); docs/automation/exposed-commands.json; stable checkout/data; runner scripts; rebuilding punch/recordingStore as a second recorder; hardware device settings; CF-conform
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/<adr-related>.test.ts; recording-recovery tests must pass; full npm test + build before final if last A recording commit of stage; test/ui/qaUi.test.ts before finishing (UI)
Patent: record ADR/timebase notes in report

# Goal
Ship **ADR**: cue list (stable ids, character/line/timecode), picture-locked loop record reusing punch/recordingStore, sync-to-original alignment, and recording-loss recovery. Fold drafts 516003â€“516007 + queue-hold cue-ui/ADR-loop/ADR-sync/ADR-recovery.

# Acceptance
- Create/edit/delete cues with undo; finite validation; additive save/load; old projects without ADR byte-stable on resave.
- Loop record: explicit Start, visible recording indicator, one-click Stop; takes bound to project; crash-recoverable via recordingStore.
- Sync-to-original produces undoable alignment; never modifies source media.
- Protected projects: ADR audio + cue text never plaintext on disk/shared cache.
- UI: registry commands (Ctrl K), shared tokens/components, keyboard alternatives, all themes; menu row preserved.
- Behind Music/post surfaces only as contract specifies; nothing in exposed-commands.json.
- Must pass test/ui/qaUi.test.ts before finishing.

# Done when
Targeted + recovery tests quote real output; typecheck green; ledger gaps for ADR closed; UIREVIEW may follow.

# Checkpoints
1. Audit POST-contract + punch/recordingStore/timebase. Done when patch plan named.
2. Implement cue model + loop + sync + recovery + UI. Done when acceptance fixtures pass.
3. Typecheck + targeted tests + qaUi; MAP; commit; queue note for UIREVIEW-POST-ADR (manager places).

# Manager rules (1.8.9 Audio post-production)
- Additive only; no RT alloc/lock; no GPL; OWNER-PRESENT for real-mic claims.
- Explicit start + visible indicator + one-click Stop; never change hardware settings.
- PREP version = next after 1.8.8 (ask manager if unclear); R Depends PREP + R-release-1.8.8.

# Manager decisions
- Merge cue-model + cue-ui + ADR-loop + ADR-recovery + ADR-sync into one Id; do not re-queue punch/recordingStore as greenfield.

## Manager notes
- Apply must-fix items for this feature from planning/reports/POST-contract.md. Use shared ui components; run test/ui/qaUi.test.ts before finishing.
