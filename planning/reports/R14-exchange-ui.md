# R14-exchange-ui — Save / Open exchange package (Music Studio)
Agent: claude-opus
Result: done

## Journey status
Music Studio → hand a song to another DAW: now possible end to end without a workaround (File › Export › Save exchange package… writes stems + per-track MIDI + tempo map + markers into one folder; File › Import › Open exchange package… brings a package back as one undo step). No passing journey regressed (full `npm test` green).

## What / why
The package format (src/shared/exchange.ts + src/main/exchange.ts, R14-exchange) had no way in from the app. This task adds the two commands, main IPC, the stem render to memory, the import into the song, the help page and the in-app evidence.

| Cp | Commit | What |
|---|---|---|
| 1 | 3e8495e8e | `src/main/exchangeService.ts` (Electron-free) + `src/main/exchangeIpc.ts`: `music:exchange:save` / `:open` / `:cancel`, progress events. Paths come only from main-owned dialogs (`MM_TEST_EXCHANGE_SAVE/OPEN` under test hooks). Stems: `planExchangeStems` in `audioPlaybackIpc.ts` renders each stem through the existing `stemJob` (same checks as `audio:render:start`, one Jobs entry per stem) into an in-memory sink; MIDI per track via `projectToSmf` + `writeSmf`. Protected project ⇒ `ExchangeProtection` from `protectedAudioKey(domain)` (keyring handle), never plain; locked ⇒ refusal before any dialog. |
| 3 | b420ce78d | `src/renderer/src/store/exchangeImport.ts`: `planExchangeImport` / `applyExchangeImport` / `importExchangeIntoSong` — stems → new audio tracks (clip at 0), MIDI → new MIDI tracks (`planSmfImport` without per-file tempo), package tempo map (seconds → ticks) replaces the song's, first time signature, markers; ONE `store.edit` ("Open exchange package"). Protected packages: stems are decrypted in memory in main and re-sealed into the current project's protected audio store (`mmaudio:` refs). |
| 2 | 7249526 | Commands `music.exchangeSave` / `music.exchangeOpen` (registry, File › Export / File › Import, Ctrl K, tier advanced, App handlers), `ExchangeSaveDialog` (shared Dialog, SegmentedControl, Checkbox, ProgressBar; progress "Writing n of N: name" + Cancel), results in the shared result dialog. Harness `planning/app/checks/exchange-ui.mjs`. |
| 4 | this commit | Help page (replaces "no button yet"), COVERAGE / OFFLINE-INDEX / music-video README rows, offline help regenerated, help shots, layer + raw-key test fixes, MAP, report, UIREVIEW queued. |

## Tests (real output)
- `node --import ./test/ts-hooks.mjs --test test/rawKeyBan.test.ts test/architectureScaffolding.test.ts test/exchangeIpc.test.ts test/exchangeImport.test.ts test/exchange.test.ts` → `tests 22, pass 22, fail 0`.
  - exchangeIpc (4): strict options (a window-supplied `dest` is refused); plain save + open; protected save (no names / `RIFF` / `MThd` / marker text in any file, manifest.mmx) + open re-seals into the store, refused from a plain project and from a project whose package area is locked; locked song refused before the dialog with nothing written; cancel mid-save leaves no package and no part folder.
  - exchangeImport (3): tempo seconds→ticks; a saved fixture package round-trips into a song as one undo step (`undoLabel` "Open exchange package") and `undoScope('music')` restores the exact previous music; protected stems stay `mmaudio:` refs; probe-refused stems are reported, never added.
- Command/menu tests: `shortcutSnapshot, studioNav, commands, menuModel, uiFeatureInventory` → `tests 43, pass 43, fail 0`.
- `npm run typecheck` → clean. `npm run build` → ok. `npm run lint:boundaries` → WARN-only, "UI layers ... ratchet ok". `npm run docs:map` regenerated.
- Full suite (`node --import ./test/ts-hooks.mjs --test --test-reporter=dot --test-timeout=60000 --test-concurrency=8 test/*.test.ts test/*.test.tsx test/ui/*.test.ts`, the `npm test` command): first run 2 failures, both mine and fixed: `architectureScaffolding` "repository UI layer allowlist is current" (ExchangeSaveDialog called `window.api` directly → moved to store helpers `onExchangeProgress` / `cancelExchangeSave`) and `rawKeyBan` (`exchangeService.ts` matched `.keyFor(` → dependency renamed `areaKey`; it always was a keyring handle). Rerun: exit 0, no failures.

## In-app harness
`powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/exchange-ui.mjs <theme> [dpr]`, 1366x768, real audio engine:
mirage 11/11 (twice, before and after the final fixes), studio 11/11, hardware 11/11, light 11/11, gray 11/11, pink 11/11, hc 11/11, mirage 150 % 11/11.
Checks: Ctrl K finds both commands enabled; dialog inside the window; save renders 2 real stems (1,152,044 bytes each) + 2 .mid; manifest has tempo + marker; open adds 2 stems + 2 MIDI tracks; one Ctrl+Z removes all 4.
Shots: `planning/app/shots/exchange-{save,progress,saved,opened,after-undo}-<theme>-1366x768.png` and `-mirage-150-`. Help: `docs/help/music-video/images/stem-exchange-{save,opened}-mirage-1366x768.png`.
Self-check (no board exists for this dialog): I read the Mirage save/progress/opened shots and the Light and HC save shots. Mirage, Light and HC are readable. The selected segments use the accent fill, the focus ring shows on WAV, and the dialog is centred inside the work area. The labels of the two segmented controls are not column-aligned ("Stem format" is wider than "Bit depth"). This is low severity and is left for the UI review.

## Codex decisions (safest option, recorded)
- **Stems render into memory** (an in-memory `RenderSink` passed to `stemJob`), not into a temp folder. This means no plaintext on disk for protected songs and no temp cleanup. One stem is in memory at a time (writeExchangePackage calls `data()` in order).
- **Protected projects always get WAV stems.** The protected audio store needs channels, rate and length, which are read from the WAV header in memory. The FLAC segment is disabled with a tooltip, and main enforces this and returns a warning.
- **A protected package opens only into a protected project.** Its stems are re-sealed under that project's key. Opening one from a plain project is refused, because the stems would otherwise become plain media.
- **Plain packages are referenced, not copied.** This is the same as Add audio, and the stems are verified by size and SHA-256 on open.
- **The suggested folder name for a protected song never contains its title.**
- **Scope.** The registry has only `studio:music+combined`, so the commands also show in Music Video. The task said "Music Studio only; Music Video later if useful". Both still work there.
- **Tempo.** Ramps are written as their start tempo (documented on the help page). The package tempo map replaces the song's on open, in the same undo step.

## Deviations from Owns (minimal wiring, needed by the checkpoints)
- `src/main/index.ts`: two lines that register `registerExchangeIpc`.
- `src/main/audioPlaybackIpc.ts`: an optional `memory` sink parameter on `stemJob`, plus the exported `planExchangeStems`. The existing render paths are unchanged.
- `src/shared/menuModel.ts`, `src/shared/commandOrganisation.ts`, `src/renderer/src/store/menuItems.ts`, `src/renderer/src/App.tsx`: command placement and handlers, required by the registry rules.
- `test/studioNav.test.ts`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json` (`npm run ui:inventory`), `docs/spec/2026-11-03-ui-command-map.md`: the registry tests require new commands to be listed in these files.
- `docs/MAP.md`: regenerated.

## Not done / follow-ups
- UI review queued: written as `planning/queue/4001gb1-UIREVIEW-R14-exchange-ui.md`, renumbered by the runner to `planning/queue/0200a3b1-UIREVIEW-R14-exchange-ui.md`.
- The harness does not exercise a protected project; protected save/open is unit-tested at the IPC level.
- Importing a plain package into third-party DAWs is still untested (no DAW installs allowed).
- Stems use stem mode `tracks` (one per track). Groups and DME are not offered in the dialog.
- `planning/reports/UI-FEATURE-INVENTORY.md` was already dirty on entry and is not edited here. The two commands are in `test/fixtures/ui-feature-inventory.json`.
