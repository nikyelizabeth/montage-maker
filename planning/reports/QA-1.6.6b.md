Task: QA-1.6.6b
Result: done

Changes: Added isolated in-app quit/lock/decoy/Private-window recording harness. Updated availability verification evidence. No product code changed.
Commits: a4509bd - 1.6.6 QA: verify quit, lock, recovery and private pop-out boundaries (Codex).

Checks: typecheck passed; full npm test 2174 passed, 1 skipped, zero failures; production build passed (existing dynamic-import warnings only); full CMake/MSVC native build passed; npm run test:native 39/39; native recording integration 14/14.

Blocker verification: quit and logout await stopRecordingSafely in production wiring, with recordingLock tests for both; actual graceful window close while recording retained both interrupted takes. Lock stops capture before engine shutdown. Copy-and-switch migration creates encrypted refs, retains originals with clear Keep/Show/confirmed-removal controls, and refuses deleting originals on unresolved references (recordingProtectionCopy/audio protection tests). Protected journal recovery stays protected (store tests and native plain/protected capture). Full suite fixes stale tests. Real CPU/memory measurements exist in docs/benchmarks/daw-1.6.6-soak.md: two 610-second runs, zero xruns/overruns, capture loss zero, service/writer growth within 64 MiB bound. Earlier blockers are resolved; no critical/high issue remains open in this gate.

In-app checks:
- Existing visibility task 60c4a62: 8/8, 1280x800, reviewed screenshot planning/app/shots/codex-music-visibility.png.
- c11-record.mjs: 6/6; two-input recording produces clips and one-step undo; screenshots c11-5-recording.png and c11-6-clips.png.
- c11-forcequit.mjs: 9/9; interrupted 3-second capture recovers bit-exact audio. Existing project-open probe times out after restart but recovery assertions all pass; this is not counted as save/reopen journey completion.
- codex-audio-copy-switch.mjs: 8/8; clear original notice, original intact, opaque encrypted source and real waveform, protected envelope, Keep originals preserves bytes.
- codex-audio-profile-unlock.mjs: 19/19; pending locked project migrates after password unlock; encrypted mix decrypts bit-exactly; domain lock refuses plaintext fallback and key deletion. Screenshot codex-audio-profile-unlock.png.
- codex-qa-recording-lock.mjs: 18/18; transport dock/detach, Private window, lock while recording, engine restart does not resume capture, recovery, actual graceful quit (no forced fallback), decoy denies real recordings/pop-outs. Screenshot codex-qa-recording-lock.png reviewed. Initial harness assertions were corrected to reopen the deliberately stopped engine and recognize expected locked IPC rejection; no product fix was needed.
- 162-qa3-lock.mjs: locked/decoy DOM has no seeded media names; real library returns after real unlock; decoy library API empty and player access refused. Screenshots/log in planning/app/shots/162-qa3-*.
- Legacy journeys harness: 3000-image import and Library/Montage/Browser/Jobs navigation worked; Documents tab does not exist and old New Project selector no longer finds an action. This probe is partial evidence only, not complete journey 5/6/7 acceptance. Later MIDI/plugins/combined/comp/routing features remain explicitly unavailable as documented; no fake completion claimed.

Codex decision: Leave held styles patch unapplied. Its origin/intent is unknown; it reduces arrangement space to 19vh at 800px height and shrinks mixer controls. Existing reviewed 1280x800 layout passes without it. Preserve patch for later owner review.

Manual checks needed / untested: physical four-channel input, real device unplug, two-monitor/mixed-DPI restore, macOS/Linux, long-duration (>30 minute) hardware soak, packaged installer smoke/binary contents (release-auto checks packaging). No evidence of a critical/high risk is hidden by these limits. Protected take placement, input latency compensation, inserts/routing/comps/derived editing and blank detached bodies remain unavailable and labelled/hidden, with saved data preserved and incomplete mixes refused.

QA gate: PASSED for 1.6.6; prep may proceed. Packaging/publish still must use release-auto.ps1 with all checks.
