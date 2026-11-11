# FIX-UX-settings-hardware-setup-review

Agent: codex
Result: done
Journey status: Settings hardware wizard now keeps section, rail, Next and Back consistent; MIDI inputs are visible at 1440x900 and 1366x768. Independent visual review and manager sign-off remain separate.

## What changed and acceptance

UI module: PreferencesDialog, HardwareSetupWizard, AudioDeviceSetup, SettingsCamerasPanel. Pure shared status text: settingsSections; tests: settingsSections.test.ts. No engine, native, security, project or recording behavior changed.

1. Selecting Cameras updates active step 3 and Next: done. Back returns to MIDI; MIDI scrolls into view, Audio returns to the top. Starting the wizard from other settings opens Audio. Leaving hardware settings closes the rail. Done has real review content; Finish closes the rail. Visible numbering skips the unavailable DMX step.
2. Discovery ends as soon as enumeration completes, independently of device opening; rejected setup clears searching and shows its error. Completed empty lists say No devices found. Unit coverage distinguishes searching, populated, empty and failed enumeration. Refresh enumeration uses the same loading lifetime.
3. Shared Button disclosure, closed by default, retains actual buffer/latency/round-trip/dropout statistics; ASIO channel selection remains visible outside it. Harness explicitly expands and collapses the statistics.
4. Camera preview has the requested Press Preview to start the camera label.
5. Codex decision: defer Reset section. Audio/MIDI, appearance, profile/security, storage and app preferences use different APIs; there is no authoritative visible-section reset contract or failure/rollback semantics. A generic reset risks unrelated settings. Task explicitly permits documenting this decision. No inert reset button added.
6. Current help/tutorial updated in docs/help/music/devices.md with a real wizard screenshot. Wizard hints no longer promise MIDI learn or saving a hardware profile.

## Validation (actual output)

`npm run typecheck`: exit 0, `tsc --noEmit`.

`node --import ./test/ts-hooks.mjs --test test/settingsSections.test.ts test/audioDevices.test.ts test/asioDevices.test.ts`:

```text
ℹ tests 42
ℹ suites 0
ℹ pass 42
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
```

`npm run build`: exit 0; final renderer `✓ built in 832ms`. Existing INEFFECTIVE_DYNAMIC_IMPORT warnings for storage/animatedWebp remain.

`npm run docs:map`: `Generated docs/MAP.md (1719 inventoried files).`
`npm run docs:map:check`: `docs/MAP.md is current.`

Final isolated harness via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-settings-hardware-setup.mjs [1366x768]`: `ALL PASSED 18` at EACH size. Includes Cameras active step 3 + Next: done, Done content, Back to MIDI, completed earlier rail marks, MIDI viewport visibility, statistics disclosure and preview label. Real Windows lists, no physical device measurement/recording claimed. Full npm test not run: task explicitly requests typecheck and touched tests; no CSS/tokens changed.

Initial harness failures (preserved): `FAILED 3/16` with `FAIL enumeration settles with honest status`, `FAIL MIDI active with next cameras and completed audio`, `FAIL MIDI inputs visible without manual scrolling`. The harness sampled discovery too soon, a shell-written Unicode checkmark became '?', and the viewport boundary was off by less than two pixels. Fixed the checks with bounded discovery polling, a Unicode escape and 2px tolerance. Added disclosure test initially printed `FAIL Advanced expands all statistics and collapses again` / `FAILED 1/18`: it checked collapse before React committed; fixed by waiting after both clicks. Final checks pass without bypassing assertions. These were in-development harness corrections, not quarantined tests.

## Images read and remaining board differences

Read planning/designs/concept/SettingsV1.png, final settings-midi-1440-{mirage,studio,hardware,light,gray,pink,hc,system}.png, both size MIDI/camera/audio shots in planning/app/shots/ux-settings-hardware-setup. System evidence resolves to Light for this run; this is rendering evidence, not a test of OS theme-change events. Screenshot collection covers all themes at both requested sizes; visual theme inspection at 1440, compact inspection in Mirage. No other scale/keyboard/screen-reader validation claimed.

Side-by-side: planning/reports/UX-settings-hardware-setup-fidelity.png. Screenshot library: planning/app/shots/ux-settings-hardware-setup/. Help shot: docs/help/music/images/settings-midi-wizard.png.

| Element | Board | Final app / remaining difference |
|---|---|---|
| Layout | Full-page settings with broad center | Existing centered shared Settings dialog; same nav/body/rail structure; more compact |
| Rail | Current MIDI, earlier step checked, Back / Next cameras | Matches navigation; theme pink retained; Done number is 4 because DMX unavailable |
| Audio/MIDI density | Audio and mapped-controller cards share one viewport | Statistics collapsed; inputs visible initially at 1440, MIDI step scrolls inputs into view at both sizes; full Audio + MIDI list still scrolls at compact size |
| MIDI rows | Mapped / Learn mapping cards | Existing port checkboxes and explicit Connect/Disconnect; learn polish deferred by manager |
| Chrome | Reset, Saved/CPU, global search chip | Reset deferred safely; existing Settings search/nav and outside status bar retained |
| Camera | Preview | Empty rectangle is labelled before Preview; physical preview not exercised |
| Detail | Clean studio settings | Existing platform/planned-feature information remains below MIDI; no controls removed |

All theme shots inspected have legible inputs/buttons/rail; no clipping of the MIDI list or Back/Next controls observed at requested sizes. This is builder comparison, not independent approval. Existing command/palette access to the wizard was not changed or re-audited.

## Decisions, scope and follow-up

Accent theme-driven; DMX hidden; no new MIDI Learn implementation. The required independent review is queued as planning/queue/UX-settings-hardware-setup1b-UIREVIEW-UX-settings-hardware-setup.md; that is the only next task created. Remaining visual polish follows the review-loop cap and goes to queue-hold, never another active fix round. SIGNOFF.md untouched.

Commit subject: `fix: align settings hardware wizard navigation and status (Codex)` (this report is in that single task commit). STATE and the appended log line stay unstaged because both files were already dirty on entry. The migrated task explicitly authorizes develop and overrides its old lane-b/(Claude) instruction. Documentation/help image and MAP updates satisfy the working contract alongside the task's narrow code Owns.

Pre-existing worktree dirt was extensive; no pre-existing path is included in this task commit. Initial `git log develop..lane-b` and `git diff --name-only develop...lane-b` produced no entries. Preserved dirty paths are listed in the companion entry-dirty report; the CODEX-LOG line points there.
