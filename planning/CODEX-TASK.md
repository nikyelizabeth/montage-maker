## STATE (updated 2026-11-18T00:00 by claude-opus)
Last commit: (this commit) R14-exchange-ui cp2 (cp1 = 3e8495e8e, cp3 = b420ce78d)
Done: cp1 (main IPC music:exchange:save/open/cancel, exchangeService.ts, stems rendered to memory via stemJob, test/exchangeIpc.test.ts 4/4); cp3 (store/exchangeImport.ts: one undo "Open exchange package", test/exchangeImport.test.ts 3/3); cp2 (commands music.exchangeSave/Open in File > Export/Import + Ctrl K, ExchangeSaveDialog, harness planning/app/checks/exchange-ui.mjs mirage 11/11)
Next action: cp4: harness in light/hc/150% + all themes, help page docs/help/music-video/stem-exchange.md + rows + offline help regen, full npm test + build, report, queue 4001gb1-UIREVIEW-R14-exchange-ui.md.
Failing: none
Files in progress (uncommitted): none
Deviations: minimal edits outside Owns needed for wiring: src/main/index.ts (register), src/main/audioPlaybackIpc.ts (stemJob memory sink + exported planExchangeStems), docs/MAP.md (regen).

# Task
Status: ready
Model: opus
Agents: claude-opus
Id: R14-exchange-ui
Release: 1.6.16
Lane: A
Size: medium
Depends: R14-exchange
Overlap-ok: yes (manager 18:40: 1.6.16)
Owns: src/main/exchange*, src/main/**/exchangeIpc*, src/preload/index.ts (exchange bridge only), src/shared/commands.ts (exchange commands only), src/renderer/src/**/Exchange*, src/renderer/src/**/exchange*, test/**/exchange*, docs/help/music-video/stem-exchange.md, docs/help/COVERAGE.md (stem exchange row), docs/help/OFFLINE-INDEX.md (mv-stems row), docs/help/music-video/README.md (stem exchange row), src/shared/offlineHelpPages.generated.ts, planning/app/checks/exchange*, planning/reports/R14-exchange-ui.md
Must-not-touch: stable checkout/data; runner/release scripts; planning/queue-b; planning/queue-c; planning/queue-hold; MMENC2 format (src/main/chunked.ts); package format in src/shared/exchange.ts except additive fields with a version check
Patent: none known
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/exchange*.test.ts; full npm test + build before last commit; harness check exchange (1-2 checks, all themes shot of the dialog)
Placed-from: R14-exchange follow-up (claude-opus)
Cursor-suitable: no

# Goal
Make the finished exchange package (src/shared/exchange.ts + src/main/exchange.ts, commit c9ef496f1) usable: "Save exchange packageâ€¦" and "Open exchange packageâ€¦" commands in Music Studio (File/Export area + Ctrl K), with stems rendered via the existing stem render path and MIDI via the existing MIDI export, and import of a package back into the song (stems as audio tracks, MIDI as MIDI tracks, tempo map/markers applied with one undo).

## Platform fit
- Reuses: shared command registry (src/shared/commands.ts), shared Dialog/Button, existing stem render (`stemJob`, `renderFormatRequests` in src/shared/stemVariants.ts) and MIDI export, keyring `handleFor` for protected areas, ipcGuard for main-side path validation.
- Registers: two commands (save/open exchange package) in Ctrl K and the Music File menu.
- Specialised: Music Studio only (musicStudio flag); Music Video gets the same commands later if useful.
- Tests: IPC refuses renderer-supplied arbitrary paths (main picks paths via the save/open dialogs); protected project -> package sealed to the project's area (never plain); locked area -> clear refusal.
- New shared pattern? No.

## Checkpoints
1. Main IPC `exchange:save` / `exchange:open` (paths from main-owned dialogs only; protected source => `ExchangeProtection` from the keyring, never plain; entries produced one stem at a time). Done when an IPC-level test with a stub render passes for plain + protected + locked.
2. Renderer commands + small progress/result UI (shared components, all states, all themes, taskbar-safe). Done when the harness check shows save and open working on a fixture song in Mirage + Light + HC and 150 %.
3. Import into the song: stems -> audio tracks, MIDI -> MIDI tracks, tempo map + markers, one undo step; protected packages import as protected media only. Done when a store test round-trips a fixture package into a song and undo restores it.
4. Help page (replace "no button yet"), COVERAGE/OFFLINE-INDEX/README rows, regenerate offline help, harness shots, report, queue 4001gb1-UIREVIEW-R14-exchange-ui.md. Done when full npm test + build pass.

## Manager decisions (already made in R14-exchange)
- Package = folder, not a zip: other DAWs can import the stems/MIDI as plain files; no archive library needed.
- Protected = opaque `data/NNN.mmx` names + `manifest.mmx` (MMENC2 under the area key) + plain `exchange.json` marker without names; written from memory, no temp plaintext.
- A source flagged protected without a key is refused (no plain fallback). Existing destinations are never overwritten; writes go through a `.part-xxxx` sibling folder and a rename.
- Every entry has plain size + SHA-256 in the manifest; reads verify both (detects swapped/cut files even under the same key).
- Format version 1; readers refuse newer versions.

## Binding rules (every task)
- Read docs/MAP.md + touched module README/contracts before code; narrow Owns; reuse shared registries/tokens.
- No protected plaintext on disk/shared cache; RT thread never waits on IPC/disk/locks/renderer; video-only never starts audio service.
- User-visible feature ships docs/help + COVERAGE + harness shots; UI review task queued.
- Commit after tests with "<release> <area>: <Id> ... (<Agent>)".
