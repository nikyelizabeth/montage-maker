Task: QA-1.6.7 (continuation c)
Agent: Claude
Result: partial
Commits: this report, STATE and CODEX-LOG line only (no source change)

## Export formats (resolved: out of 1.6.7 scope)
- src/renderer/src/components/music/RenderMixDialog.tsx:82 tells the user "FLAC, MP3 and stems come in a later update". No FLAC/MP3 encoder path exists in src/main audio code. RELEASE-MAP.md line 9 puts stems in 1.6.9. WAV is the only 1.6.7 render format and is covered by audioRender/audioProtected tests (11/11). Nothing to gate; not a failure.

## Gate commands (real output)
- `npm run bench:budgets`: "25 metrics, 5 unmeasured, 0 failing" (most metrics "missing": no baseline recorded; preview.fps and project.fixtureOpenMs still unmeasured because the harness cannot yet give a valid number). No regression found, but also no real-workload evidence for 1.6.7.
- `npm run health:check`: "Health check OK: no new serious regression" (7 cycles/7, 2 boundary violations/2, 59 high-complexity/59, duplication 0.33%/0.33%).

## Still unverified (no critical/high found)
- 1.6.7 profile/decoy/Private/detached privacy re-run and layout screenshots (harness, not run this pass).
- Real-workload CPU/memory/xrun benchmark for 1.6.7 (needs audio-soak run via hw.ps1).
- Tempo-change recording, logout recovery, device unplug, physical MIDI keyboard, 4K display (hardware; untested).
- Full journeys 0/D1/2/5/6/7 and in-app open of a real 1.6.6 project / newer-version refusal.

## Follow-ups
QA-1.6.7d: privacy re-run via hw.ps1 harness, audio soak for the benchmark, 1.6.6-project open check. Runner owns queue promotion; none created.
