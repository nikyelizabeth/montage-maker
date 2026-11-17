## STATE (updated 2026-11-17 by claude-opus)
Last commit: cp3 (help + report) - task DONE
Done: cp3 - help page menu path + steps + 2 shots, COVERAGE row, offline help regenerated, command map row; full npm test 5731/5721/0 fail/10 skip, build ok. cp2 - components/burnDataDiscDialog.tsx + store/burnDataDisc.ts, command file.burnDataDisc (File > Export, needs unlocked only), fixtures regenerated, harness r12b-burn-data-disc passAll (real ISO read back, no drive -> Burn disabled, no replace), shots empty/ready mirage/light/hc 1366x768. cp1 - burnDataDiscIpcCore.ts (tokens, plan, drives, saveIso CreateNew-only, burn + progress relay, cancel, protected refusal incl. after save dialog), burnDataDiscIpc.ts electron wiring (MM_TEST_DISC_FILES/FOLDER/ISO with test hooks), index.ts register, preload api.dataDisc; test/burnDataDiscIpc.test.ts 4/4
Next action: none (report planning/reports/R12b-burn-data-disc-b.md)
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
Overlap-ok: yes (manager 2026-11-17 01:28; 1.6.12 priority; additive-only, never remove lane B lines)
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
