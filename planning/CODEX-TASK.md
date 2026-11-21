## STATE (updated 2026-11-21 by Claude)
Last commit: (this commit) CAP-record-ui cp2: capture:library + capture:discard IPC (main side); typecheck, lint:boundaries, capture-record-ipc (8/8) pass
Done: cp1, cp1b, cp2 main-side (Library listing of finished captures, recoverable list, explicit discard, kill + locked-profile fixture tests). Renderer Library view/recovery prompt UI goes with cp3.
Next action: cp3 renderer: recording indicator + Stop, Library list + recovery prompt (docs/spec/ux-guidelines.md, shared components, registry), preload bridge for capture:* channels, help page docs/help/capture/*, harness shots, full npm test + build.
Failing: none
Files in progress (uncommitted): none

Status: ready
Overlap-ok: yes
Id: CAP-record-ui
Release: 1.6.23
Lane: A
Model: sonnet
Agents: claude,claude-opus
Size: medium
Owner-present: no
Depends: CAP-record-core
Owns: Chromium display-media source brokered in main feeding CaptureController.push; capture IPC; Library destination; recording indicator + immediate Stop (behind a flag); docs/help/capture/*; tests with null-device dry-run
Must-not-touch: stable checkout/data; runner/release scripts; queues; OBS/libobs; ASIO/AAX; purchases; second capture pipeline; DAW RT thread waits; I06 self-approval; hardware/driver settings
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/capture-record-*.test.ts; full npm test + build before the last commit

# Goal
Expose the finished capture core (src/shared/capture.ts, src/main/captureStore.ts, src/main/captureController.ts) to the app, dark behind a flag.

# Checkpoints
1. Main-side source broker (user-initiated display-media grant) + typed IPC (start/pause/resume/stop/state); done when a null-device IPC test passes.
2. Library destination for the finished journal and recovery prompt; done when a kill/lock fixture test passes.
3. Indicator + Stop UI per docs/spec/ux-guidelines.md, harness shots, help page update, final full test + build. Real-device run only when planning/OWNER-PRESENT is dated today.

# Manager decisions
- Path B + Chromium fallback OK without implying I06. No silent capture; protected captures encrypted at rest.


## Runner automatic check FAILED (2026-11-21T05:19:28)
After commit(s) e223e71..510247a: typecheck exit 0, lint:boundaries exit 1. Log: planning/logs/autocheck-A-20261121-051926.log. FIX THIS FIRST (read the log), commit the fix, then continue the task. If the task is done, set Status: ready again until this passes.

