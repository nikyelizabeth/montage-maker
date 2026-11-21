## STATE (updated 2026-11-21 by claude-opus)
Last commit: 43ef9aea6 R12b-burn-data-disc-b cp3: help + report
Done: cp1 (a7fd85b18), cp2 (8fac354ed), cp3 (43ef9aea6); stale re-promotion closed 2026-11-21, burnDataDisc + burnDataDiscIpc 11/11 pass (1 opt-in IMAPI2 skip) on HEAD 14f9ac38f
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

Status: done
Model: opus
Agents: claude-opus
Id: R12b-burn-data-disc-b
Release: 1.6.12
Lane: A
Size: small
Depends: R12b-burn-data-disc
Owns: src/main/burnDataDisc*.ts, src/main/burnAudioCdIpc.ts (only to register data channels if shared), src/main/index.ts (one register call), src/preload/** (data disc bridge only), src/renderer/src/components/**/burnDataDisc*.tsx, src/renderer/src/**/commands registry entry for the new command, test/**/burnDataDisc*, planning/app/checks/r12b-burn-data-disc.mjs, docs/help/video/burn-data-disc.md + images, docs/help/COVERAGE.md (its row), src/shared/offlineHelpPages.generated.ts (regenerated), planning/reports/R12b-burn-data-disc-b.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue*; unrelated modules; burnAudioCd.ts BURN_SCRIPT (audio path)
Patent: none known
Tests: npm run typecheck; test/burnDataDisc.test.ts (+ new IPC test); opt-in npm run test:imapi2 -- test/burnDataDisc.test.ts; harness r12b-burn-data-disc; full npm test + npm run build before last commit
Parent: R12b-burn-data-disc (service done in 63fcb46eb: planDataDisc, prepareDataDiscBurn, listDataBurners, writeDataDiscIso, burnDataDisc in src/main/burnDataDisc.ts)

# Goal
Make the data disc burner reachable: a "Burn to disc..." dialog (File > Export, all studios) built on the finished service, mirroring the Audio CD dialog's patterns (src/renderer/src/components/music/burnAudioCdDialog.tsx, src/main/burnAudioCdIpc.ts).

## Checkpoints
1. IPC `disc:data:*` (editor window only): add files / add folder via main-side dialogs returning opaque tokens (renderer never sends raw paths), plan (label) -> {problems, warnings, totalBytes, estimateBytes, fits, fileSystems}, drives (listDataBurners), save ISO (main-side save dialog, CreateNew), burn (recorder id + token set; one at a time; progress events; cancel only before writing). Refuse while a protected project is open (same rule as music:cd:*). Done when an IPC unit test covers tokens, refusal and the progress relay.
2. Dialog: item list (name, size, remove), label field, size bar vs the smallest fitting disc / the inserted disc's free space, warnings/errors notice, writer picker with media state + refresh, Save ISO..., Burn, progress + Cancel (disabled once writing). Shared ui components + tokens only; command registered (Ctrl K finds it). Done when harness r12b-burn-data-disc passAll (real ISO saved and read back, no drive -> Burn disabled) with shots mirage/light/hc 1366x768 and a UI self-review in the report.
3. Help: remove the "Not in the menus yet" note from docs/help/video/burn-data-disc.md, add the menu path + 1-2 real harness shots, update the COVERAGE row, regenerate offline help. Done when full npm test + build pass.

## Manager decisions
- Blank media only, disc closed, never erase/append (already enforced in the script; keep it).
- Protected projects: refuse (the files on the disc would not be encrypted), like the Audio CD dialog.
- No staging copies: files are streamed from where they are.
