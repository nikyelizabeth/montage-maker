## STATE (updated 2026-11-10T17:45 by claude-opus)
Last commit: (this commit) UX-export-normal-and-advanced: spec, HTML boards, exportGoals.ts + tests
Done: model (src/shared/exportGoals.ts + test/exportGoals.test.ts 10/10), spec planning/design/EXPORT-DIALOG.md, boards planning/mockups/export-normal-advanced/ + SIGNOFF sheet, follow-ups queue/3511c (build) + queue/3511c1 (UI review)
Next action: manager SIGNOFF on planning/mockups/export-normal-advanced/SIGNOFF.md; then 3511c builds the UI. Status was set to held by the manager during this session; left as held.
Failing: none (full npm test 3445 pass / 0 fail / 1 skipped)
Files in progress (uncommitted): none

# Task

Status: held
Model: opus
Agents: claude-opus
Id: UX-export-normal-and-advanced
Release: 1.6.10
Lane: A
Size: large
Depends: 3514d (backend registry supplies "available + verified" recipes)
Owns: planning/mockups/export-normal-advanced/ (new mockups, both themes, 1280 + 1920), planning/design/EXPORT-DIALOG.md (new), src/renderer/src/components/ExportSetup.tsx (+ split into ExportNormal / ExportAdvanced / ExportSummary), src/shared/exportGoals.ts (new), store/exportRequest.ts, i18n strings, tests, qa-ui checks, planning/reports
Must-not-touch: ExportRequest wire format (both views edit the SAME request), saved presets (must load unchanged), export defaults, render pipeline

# Goal (owner 2026-11-09 14:57: "a normal export screen as well as advanced â€” do what's best, not easiest")
One Export window, two views of one request: Normal | Advanced switch at the top, remembered per user.
NORMAL (start from the goal):
1. "What's it for?" cards: Share online Â· Play anywhere Â· Another editor Â· Best quality Â· Audio only Â· Archive (Music studio shows Audio only / Stems / Mix first; Combined shows both). Plus "Same as last time" and saved presets as quick picks.
2. Three plain controls that change with the goal: Where (platform/editor/device) Â· Size (only sizes that make sense; "same as project" default) Â· Quality (Smaller file Â· Balanced Â· Best).
3. Summary line: format Â· size Â· fps Â· estimated size + time Â· which encoder (graphics card / CPU / Windows), "Recommended for X. Tested on this PC." + "Why this?" explaining the choice in one or two plain sentences.
4. Save to + What to export (whole / range / parts), inline checks (disk space, unsupported, protected-source notes) â€” existing ExportChecks/estimate reused.
5. Export (primary) + Add to queue.
Recipes come from exportGoals.ts â†’ resolved through the 3514d backend registry: only paths actually available and verified on this PC; never recommend from licensing assumptions; hidden goals/where-options if nothing verified (with a one-line reason, not a dead button).
ADVANCED (everything, grouped, left section list): Format and encoder (container, codec, encoder Auto/GPU/CPU/Windows, rate control CQ/VBR/CBR, bitrate, keyframes, profile/level, bit depth/chroma) Â· Video (resolution/custom, fps, scaling, field/pixel aspect) Â· Audio (codec, rate, bit depth, channels, bitrate, loudness target e.g. -14/-16/-23 LUFS, true-peak) Â· Colour and HDR Â· Range and parts Â· Captions and chapters (burn-in / sidecar) Â· Metadata Â· Several videos (batch) Â· After export Â· Presets (save/load/import/export). "Show technical summary" = read-only list of the resolved settings (no raw command editing).
SYNC RULES: switching views never loses settings; Advanced changes Normal can't express â†’ Normal shows a "Custom settings" chip + "Reset to recommended"; presets work in both; keyboard + screen-reader complete; logical CSS; PQ-3 strings.
Follow the design philosophy (protected/flexible tiers): existing Export entry points, shortcuts and the export-checks behaviour are protected. Mockups first (both views, light/dark, 1280/1920, Music/Video/Combined variants) â†’ manager SIGNOFF â†’ build â†’ screenshot fidelity + qa:ui + tests (goalâ†’recipe resolution, view sync, preset compatibility, "Custom" detection, a11y).

All-themes gate (owner 2026-11-09 15:03 "make sure all themes work"): every theme â€” Mirage, Studio, Hardware, Light, Gray, Pink, High contrast (and System following the OS) â€” must render correctly: readable text/contrast, no invisible or clipped controls, meters/waveforms/selection visible, focus rings visible. UI tasks: screenshot review in EVERY theme (not only Mirage/Light) before SIGNOFF. Release QA: run `npm run qa:ui -- --matrix=nightly` (all themes x 3 sizes x 2 scales) serially; any theme failure is HIGH.

Coordinate (manager 2026-11-09): 3554m-UX-library-export-screens also redesigns the export dialog â€” do 3514l and 3554m as ONE design; whichever runs first owns the export dialog, the other drops its export part.
