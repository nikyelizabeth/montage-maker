Task: QA-1.6.7 (continuation g)
Agent: Claude
Result: partial
Commits: this report, STATE and CODEX-LOG line only (no source change)

## Run (real output)
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/162-qa3d-run.mjs` (privacy: decoy empty states + Private window), completed without error:
- decoy-Library: "Nothing in the Library yet", loading false; decoy-Browser: empty New tab page; unlock-real ok, real-library has true.
- Private window: newPrivateWindow ok, private snapshot `{"private":true,"tabs":1}`, title-neutral true, private-historyClear / historyDelete refused ("Not available in a private window."), main-historyClear-still-allowed true, jobs.json `[]` after close, target gone after close, musicStudio-flag true.
- Screenshots written by the check to planning/app/shots (decoy-library, decoy-browser).

## Still unverified (no critical/high found; no completion claimed)
- Layout screenshots for 1.6.7 music UI, detached player window re-run, remaining soak phases, real 1.6.6 project open and newer-version refusal, tempo-change recording, hardware (MIDI keyboard, 4K).

## Follow-ups
Next: layout screenshots, remaining soak phases, real 1.6.6 project check.
