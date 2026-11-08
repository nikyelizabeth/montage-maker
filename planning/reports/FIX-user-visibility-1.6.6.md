Task: FIX-user-visibility-1.6.6
Result: partial

Changes: Audited C2b-C13 and E1 reports against current code. Removed unwired insert editors and group/folder/return creation. Existing non-audio tracks have read-only labelled mixer/inspector presentation; arrangement mute/solo is limited to audio tracks. Saved unsupported inserts/routing/comps receive a notice and cannot silently export an incomplete mix (UI and main both refuse). Preserved all project data. Blocked pop-outs without a view body; plugins remain disabled. Recorder labels protected clip-placement and latency-compensation limits, explains no input, removes a nonfunctional clip-reset button. New-project text now states the sample rate is fixed. Added docs/1.6.6-availability.md and a 1280x800 verification harness. Shared harness reports early exit with bounded diagnostics. Corrected a benchmark-doc assumption: current real device opener requests up to 64 inputs, hardware remains untested.

Commits: 7b1ea7f - 1.6.6 fix: FIX-user-visibility-1.6.6 hide unwired music controls (Codex).

Checks: typecheck/build passed; focused availability/mixer/insert/workspace tests 31/31; full npm test 2174 passed, 1 skipped; native 39/39. Tests cover supported direct-audio projects and archived passes staying renderable, unsupported saved settings detected without mutation, and disabled plugin/panel kinds.

In-app checks: NOT VERIFIED. Repeated fresh harness starts fail before a window exists. Diagnostics now expose Electron exit 2147483651, install_dir_access.cc:52: it rejects runtime AppContainer ACL access. Original runtime RX correction was denied; copying bundled executable resources to a disposable TEMP runtime and granting ALL APPLICATION PACKAGES read/execute on that owned copy succeeded but did not resolve Electron's sandbox-token rejection. No sandbox was disabled, no elevation requested, no real data was used, no original runtime permissions changed. No screenshot produced.

Codex decision: Hide features without an audio path; preserve saved fields and refuse exports that would omit them rather than stripping data or pretending the native core is a working GUI feature. Keep unsupported window registrations for layout compatibility but refuse actual blank windows. Keep all security boundaries despite the harness environment failure.

Remainder: 3394a-FIX-visibility-app-verification, immediately before release QA. Execute the committed harness and inspect screenshot once sandboxed Electron can start. Visibility implementation is complete but its requested in-app verification remains open; release gate stays closed.

Manual checks needed: Execution environment repair for sandboxed Electron, then automated harness. No owner product decision is needed.

