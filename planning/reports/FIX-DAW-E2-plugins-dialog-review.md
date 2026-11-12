# FIX-DAW-E2-plugins-dialog-review — Plugins dialog (Tools › Plugins…) review fixes

Agent: claude-opus
Result: done (all 8 checkpoints; the only fix round, no new UIREVIEW per review-loop cap)

Journey status: unchanged — Music Studio plugin listing journey still passes (scan, quarantine, search, filters); no journey stage regressed.

## What / why
Fixes the five medium findings (and the cheap low ones) of planning/reports/UIREVIEW-DAW-E2.md.

Touched modules: renderer `components/music/PluginBrowser.tsx`, `styles.css` (plugin dialog rules only), shared `ui/ui.css` (one SegmentedControl rule, see finding 5), help `docs/help/music/plugins.md` + image, harness `planning/app/checks/daw-e2-plugins.mjs`, `docs/MAP.md` (regenerated). No main/native/shared/plugin-cache code touched.

- cp1 Long list: the plugin table sits in its own scroll region (`.mu-plugins-scroll`, flex-shrinks, min 128 px from `--space-8`, sticky header row on `--surface-overlay`). The dialog body becomes a flex column via `:has(> .mu-plugins)` (App.tsx is outside Owns, so no className prop), and the dialog width is fixed to the L size (760 px, capped by the window) whatever the list holds.
- cp2 Row action: "Clear" → **Try again**, `aria-label="Try again: <file name>"`, hover title unchanged ("Read this file again at the next scan").
- cp3 Status: green "Ready" → neutral **Found** (hosting is DAW-E3; never implies "ready to use").
- cp4 Help image re-shot from a test folder `C:\Users\Public\Documents\MM Test VST3` (no Windows user name); help text says the shown folder is a test folder, not the real standard folder.
- cp5 Selected segment count: fixed in the shared component's own rule (`.ui-tabs-segmented .ui-tab.is-selected .ui-tab-badge { color: inherit; font-weight: 600 }`), tokens only. It applies to every SegmentedControl with a badge: the count now uses the selected fill's foreground (`--accent-fg`) instead of `--muted`.
- cp6 Low: "Standard VST3 folder" → "Standard" (full text in the title), one line, right column `nowrap`; quarantine detail is a muted `--font-xs` second line, not inline in brackets; action column `nowrap` so "Try again" never wraps.
- cp7 Keyboard: real Tab walk via CDP `Input.dispatchKeyEvent` (not synthetic DOM events).
- cp8 All 7 themes shot with the Quarantined filter selected.

## Commits
- see git log: "1.6.10 plugins: FIX-DAW-E2 …" (one commit; all checkpoints were validated together by one harness run).

## Tests / checks (real output)
- `npm run typecheck`: ok (no output after `tsc --noEmit`).
- `npm test`: `tests 3942 / pass 3939 / fail 0 / cancelled 0 / skipped 3`.
- `npm run build`: ok.
- `npm run docs:map:check`: stale → `npm run docs:map` "Generated docs/MAP.md (1739 inventoried files)".
- `npm run harness:plugins` (isolated data, 1366x768): **22/22 passed**. Key lines:
  - `PASS row action reads "Try again" with a per-file accessible name [{"text":"Try again","aria":"Try again: Crashes On Scan.vst3"},{"text":"Try again","aria":"Try again: Not A Plugin.vst3"}]`
  - `PASS no row claims "Ready"`
  - `PASS no Windows user name in any shown folder path ["C:\\Users\\Public\\Documents\\MM Test VST3"]`
  - `PASS real Tab order: … {"walk":["Search plugins [ring]","Scan [ring]","All [ring]","Try again: Crashes On Scan.vst3 [ring]","Try again: Not A Plugin.vst3 [ring]","Add folder… [ring]","Close [ring]","Close [ring]",…]}` (the second "Close" is the dialog's × button, aria-label "Close"; then focus wraps to Search)
  - selected Quarantined count contrast: mirage/studio/hardware/gray/pink/hc **6.05**, light **4.6** (all ≥ 4.5)
  - `PASS 40 files: dialog has no own scrollbar, the list scrolls, Search/Scan/Add folder/Close in view, same width as empty {"vh":768,"dlg":{"w":760,"h":704,"top":32,"bottom":736},"dialogScrolls":false,"list":{"h":393,"sh":1593},"search":true,"scan":true,"addFolder":true,"close":true,"emptyW":760}`

## Screenshots (planning/app/shots/, all 1366x768)
Read by me: `daw-e2-plugins-1366x768.png` (= docs/help/music/images/plugins-quarantine.png, also Read), `fix-daw-e2-many-1366x768.png`, `fix-daw-e2-quarantined-mirage-1366x768.png`, `-light-`, `-hc-`.
Also shot (measured by the check, not individually Read): `fix-daw-e2-quarantined-studio/hardware/gray/pink-1366x768.png`.

## Before / after
| # | Element | Before (review) | After | Status |
|---|---|---|---|---|
| 1 | 40-row list at 1366x768 | dialog body scrolled; Close, Plugin folders, Add folder below the rows; Search/Scan scrolled away; width 646 vs 760 px | only the list scrolls (393 px of 1593 px); Search, Scan, filters, Plugin folders, Add folder, Close all in view; dialog 760 px empty and full | fixed |
| 2 | Row action | ghost "Clear", 40 identical names | "Try again", aria-label "Try again: <file>.vst3" | fixed |
| 3 | Scanned status | green "Ready" | neutral "Found" | fixed |
| 4 | Help image | `C:\Users\<owner>\AppData\Local\Temp\…` labelled standard folder | `C:\Users\Public\Documents\MM Test VST3`; help text says it is a test folder | fixed |
| 5 | Selected Quarantined count | faint muted-on-accent | `--accent-fg` + 600 weight, contrast 4.6–6.05 in all 7 themes | fixed (shared rule) |
| 6 | "Standard VST3 folder" | wrapped to 2 lines | "Standard", one line (full text in title) | fixed |
| 7 | Quarantine detail | inline "(exit code …)" | muted small second line | fixed |
| 8 | Ctrl K category "View" vs Tools menu | — | unchanged (src/shared/commands.ts outside Owns) | held: queue-hold/35201a1-POLISH-plugins-dialog.md |
| 9 | Ghost "Try again" has no border in HC | — | unchanged (shared ghost kind; review called it acceptable) | not changed |
| 10 | Keyboard order | untested | Search → Scan → filters → Try again ×2 → Add folder → Close → ×, rings visible | verified |

## Deviations / decisions
- Codex decision: dialog layout via `:has()` selectors in the plugin rules instead of a `className` on the UiDialog, because App.tsx is outside Owns. Same effect; scoped to dialogs whose body holds `.mu-plugins`.
- Codex decision: the selected-badge fix is in the shared `ui/ui.css` SegmentedControl rule (the task allowed this; ui.css was not listed in Owns but the Platform-fit section asks for exactly this). It affects every segmented control with a badge, always toward more contrast.
- The harness check "crash reason is shown" failed before this change too: since the sandboxed scan (DAW-E2b) the LPAC refuses the stub's module load before it can crash (known limit 3530b, planning/reports/DAW-E2b-sandboxed-scanner.md). The check now accepts the crash reason or the known sandbox-refusal reason; the help shot therefore shows "could not be read inside the plugin sandbox", which the help page already documents under Limits.
- The harness main window size moved from 1280x800 to 1366x768 (the task's measurement size); the old `daw-e2-plugins-1280x800.png` is no longer produced (Manager: delete `planning/app/shots/daw-e2-plugins-1280x800.png` if unwanted).
- `test/fixtures/ui-feature-inventory.json` and many planning/ files were dirty on entry (not mine): not committed.

## Follow-ups
- planning/queue-hold/35201a1-POLISH-plugins-dialog.md (low: Ctrl K category for `music.pluginBrowser`; long plugin names wrap in the Name column at 1366).
