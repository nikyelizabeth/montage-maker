## STATE (updated 2026-11-11 by claude-opus)
Last commit: (this commit) checkpoint 5 - help page, inventory, full test + build; cp1 = 7ecd1d9c, cp2 = 737c1f72, cp3 = e2606aea, cp4 = def67a88
Done: 1 (Advanced sections + nav + technical summary; Advanced controls stay in ExportSetup.tsx so test/inspector.test.ts UI-8 passes unchanged; Dialog got headExtra/className slots), 2 (ExportNormal + ExportSummary + shared ui/ChoiceCards, Normal|Advanced switch in header, exportView app setting, editRender undo label "Export settings", Music Video audio goals hand over to the Music mix dialog; test/exportNormalView.test.tsx 5/5)
3 (RenderMixDialog = Music route with Normal goals + Advanced (Audio/Range/Metadata in one pane), mixRenderRequest identical to the old dialog, footer + summary from mixSummary; test/exportMusicRoute 4/4; 4 Music harness checks + legal check click the Advanced switch; ExportChecks quickChoice hidden in Normal only)
4 (harness 22/22 at 1366 + 1920, 84 shots, boards rendered + 5 side-by-sides, difference table in planning/reports/UX-export-normal-and-advanced-build.md)
5 (help page + shots, inventory, shared controls for the raw-control ratchet; full suite 3726/3723/0 fail/3 skip; build ok)
Next action: none - task done; UI review queued as planning/queue/3511c1-UIREVIEW-UX-export-normal-and-advanced-build.md.
Failing: none
Files in progress (uncommitted): none

# Task

Output: 7ecd1d9c, 737c1f72, e2606aea, def67a88 + final cp5 commit
Status: done
Model: opus
Agents: claude-opus
Id: UX-export-normal-and-advanced-build
Release: 1.6.10
Lane: A
Size: large
Depends: UX-export-normal-and-advanced (manager held it 2026-11-10 ~17:30; its spec + boards + exportGoals.ts are committed) AND a PASS verdict in planning/mockups/export-normal-advanced/SIGNOFF.md. If either is missing, stop with Result: waiting.
Owns: src/renderer/src/components/ExportSetup.tsx (+ new ExportNormal.tsx / ExportAdvanced.tsx / ExportSummary.tsx), src/renderer/src/components/RenderDialog.tsx (mount only), src/renderer/src/components/music/RenderMixDialog.tsx (Music goals route only), src/shared/exportGoals.ts, src/renderer/src/store/exportRequest.ts, src/shared/types.ts (optional `exportView` app-settings key only), i18n strings, styles for the new components (shared tokens/components), test/exportGoals.test.ts + new renderer tests, planning/app/checks (one export check), docs/help export page, planning/reports, planning/mockups/export-normal-advanced/
Must-not-touch: ExportRequest / RenderRequest wire format, RenderSettings field meanings, saved presets (load unchanged), export defaults, render pipeline (src/main render/encode, ffmpeg args), native/, entry-point commands and shortcuts
Overlap-ok: no

# Goal
Build the Export dialog redesign specified in planning/design/EXPORT-DIALOG.md (read it whole, it is short) to the boards in planning/mockups/export-normal-advanced/ (01-normal.html, 02-advanced.html; open with ?theme=&width=&studio=&variant=). One window, Normal | Advanced over the SAME settings.

# Manager decisions already made (by 3511b, do not reopen)
1. Capabilities come from `goalCapabilities(hardware.formatTests, testing, { audioRender, codecs: exportCodecs() })` (src/shared/exportGoals.ts), which already resolves every format through the 3495u2 backend registry (`formatBackends`, default context = build profile, Windows, no probe). Pass `backends: { profile, os, present }` only if the renderer already has the main process's probed encoder set; do not add a new IPC for it in this task.
2. Advanced controls without pipeline support (rate control, bitrate, keyframes, profile/level, chroma, scaling filter, pixel aspect, loudness normalise, true peak, captions/chapters, video metadata, preset import/export) are NOT rendered. No disabled fakes.
3. Video-only projects: "Audio only" is a reason line, never a card; the audio service is never started by the dialog.
4. View memory = optional app-settings key `exportView` ('normal' default); Quick UI mode opens Normal; switch always visible, same header place in both views.
5. Same as last time = re-apply current `project.render` + last exportRequest draft; My presets = existing `ExportPreset` list.
6. Picking a goal = `videoRecipePatch()` as ONE undo step "Export settings"; Custom detection = `recognizeVideoGoal()` with the last user selection as hint.

# Platform fit
Reuses: ExportChecks, ExportEstimatePanel, AudioQualityPicker, BatchFields, OutputDestination, AfterExportPicker, shared Button/Segmented/Popover components and tokens. Registers: no new commands (file.export, music.exportWav unchanged). Specialised: Music goal set + Length control. Tests: below. New shared pattern? Goal cards = segmented toggle group; if no shared component fits, add it to the component library first.

# Checkpoints (commit each; subject ends with "(Claude)")
1. Split ExportSetup into ExportAdvanced (today's controls regrouped into the 10 sections; Music 5) + the view switch; behaviour identical. Done when: existing export tests pass unchanged (`node --import ./test/ts-hooks.mjs --test test/exportRequest.test.ts test/exportGoals.test.ts` plus every test that Greps for ExportSetup/RenderDialog/exportFormats) + typecheck.
2. ExportNormal + ExportSummary: goal cards, Where/Size/Quality, summary + Why this? popover, Custom chip + Reset, unavailable/checking lines, quick picks. Done when: new renderer test covers goal pick -> settings patch, Advanced change -> Custom chip, Reset -> recognised goal, preset load in both views, view memory; `test/exportGoals.test.ts` still 10/10+.
3. Music route: music.exportWav opens the same window with Audio only / Stems / Mix mapped onto RenderRequest (container, bitDepth, dither, kbps, stems). Done when: a test shows each Music goal produces the same RenderRequest RenderMixDialog produced for those choices before.
4. A11y + themes: keyboard path from the spec, aria roles; harness shots of Normal + Advanced in all 7 themes at 1366x768 and 1920x1080 (Video, Music, Music Video) via `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/<export check>.mjs`. Done when: Read every board + shot, difference table in the report, side-by-sides via `npm run fidelity:compose`.
5. Help page (docs/help export page) with real shots + UI-FEATURE-INVENTORY entries; full `npm test` + `npm run build` before the last commit (CSS change rule). Done when: both green, quoted in planning/reports/UX-export-normal-and-advanced-build.md; Status: done.

A UI review task follows: planning/queue/3511c1-UIREVIEW-UX-export-normal-and-advanced-build.md (already queued).


## Runner 2026-11-11T00:31:26: held — agent reported 'Result: waiting' twice (Depends unmet). Manager re-queues when the dependency is done.


## Manager 2026-11-11 00:45
SIGNOFF.md verdict is now PASS-with-notes; Depends met. Apply the four notes in SIGNOFF.md in the build.
