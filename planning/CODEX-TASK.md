## STATE (updated 2026-11-11T18:50 by claude-opus)
Last commit: (this commit) 3514nbb1a: export versions UI review fixes
Done: 1, 2, 3, 4
Next action: none (task done; polish parked in planning/queue-hold/3514nbb1b-POLISH-export-versions.md)
Failing: none
Files in progress (uncommitted): none of mine (docs/MAP.md and other entry-dirty paths left untouched)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UIREVIEW-UX-export-several-versions
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-export-several-versions
Owns: src/renderer/src/components/ExportSetup.tsx, src/renderer/src/components/ExportEstimate.tsx, src/shared/estimate.ts, src/renderer/src/store/exportRequest.ts, src/renderer/src/styles.css (token-only), test/exportVersions.test.ts, planning/app/checks/ux-export-versions.mjs, planning/app/shots/ux-export-versions-*, docs/help/video/export-estimate-and-assistant.md (+ images), planning/reports/FIX-UIREVIEW-UX-export-several-versions.md, planning/reports/UI-FEATURE-INVENTORY.md
Must-not-touch: src/main/render.ts, src/main/sharedOutputs.ts, native/, any baseline, planning/reports/fidelity/SIGNOFF.md

# Goal
Fix the medium findings of planning/reports/UIREVIEW-UX-export-several-versions.md (read it first) in the Export window "Also make" / estimate text.
Only one fix round (review-loop cap): no further UIREVIEW is queued after this; remaining polish goes to queue-hold.

## Checkpoints
1. Encoder label agrees everywhere (review item 1, medium). The Normal goal summary line ("â€¦ Â· graphics card") must name the same
   encoder the estimate uses (e.g. "CPU (x264)" when Settings â€º Performance picks the CPU encoder). One source of truth for the label.
   Done when: a unit test (or the existing estimate test) shows the summary label follows the effective encoder, and the in-app check
   asserts the summary contains the same encoder word as the estimate in both its GPU and CPU runs.
2. "Video length" row truthful with versions (review item 2, medium). With versions on, do not claim 1920Ã—1080 for every file: e.g.
   "3 videos Â· 0:03 each Â· 1920Ã—1080, 1280Ã—720, 608Ã—1080 Â· 30 fps Â· â€¦" or move sizes to the per-file rows.
   Done when: test/exportVersions.test.ts (or estimate test) checks the row text; in-app check asserts it.
3. Cheap extras (low): footer/summary size says it is the total when several files ("â‰ˆ 3.1 MB for 3 files"); "Also make" stays visible
   but disabled for Part / Each panel with the reason in its "i" (ticks kept, not exported) instead of disappearing.
   Done when: in-app check covers both.
4. Re-shoot with `powershell -NoProfile -ExecutionPolicy Bypass -File planning/hw.ps1 check planning/app/checks/ux-export-versions.mjs`
   (1366x768 and 1440x900, all 7 themes). Read both the ExportV2 board and the new mirage/light/hc shots yourself and compare against the
   review table; write the result table in the report. Help page text/images updated if wording changed. typecheck + covered tests;
   full npm test once before the last commit (CSS rule).

## Manager decisions (already made by the reviewer)
- The compact "Also make" checkbox row is accepted (no ExportV2 thumbnail cards); 720p + vertical only; vertical 608Ã—1080 accepted.
- Repeated "Made together" reasons (item 6) and dialog-wide theme sameness (item 7) are not in this fix.
