## STATE (updated 2026-11-22 by claude)
Last commit: see git log (FIX-ui-owner-pass-studios-repro)
Done: checkpoint 2 (staleBanner test, no repro, no code change), checkpoint 5
Next action: follow-up queue/1600t9e (harness shots, 1-item preview, Documents status toast)
Failing: none
Files in progress (uncommitted): none

# Task

Status: done
Id: FIX-ui-owner-pass-studios-repro
Release: 1.8.4b
Lane: A
Model: opus
Agents: claude
Size: small
Overlap-ok: yes
Depends: FIX-ui-owner-pass-studios
Owns: src/renderer/src/components/TimelineView.tsx (banner only); preview background / 1-item layout files; Documents status line; harness checks + shots under planning/app/shots/owner-pass-*
Must-not-touch: native/; docs/automation/exposed-commands.json; mixer files; stable data; project format

## Goal
Finish the parts of FIX-ui-owner-pass-studios that were not verified (see planning/reports/FIX-ui-owner-pass-studios.md).

## Checkpoints
1. Harness shots, Mirage + Light, 1366x768 and 2560x1440 (5120x1440 for padding): Documents, Video Quick, Video Advanced, Music Video. Done when shots exist as planning/app/shots/owner-pass-*.png and gutters are visible.
2. Stale banner (item 4): open a project with hand edits and a media probe that fills naturalDuration after load (recipeHash includes naturalDuration, src/shared/montage/generate.ts:41; banner at components/TimelineView.tsx:901). Done when a test shows the banner is absent after load and appears only after a real recipe change, and clears after rebuild/undo. Fix by restamping generatedFrom on load/probe if reproduced.
3. 1-item preview (item 5): preview background already follows render.background (preview/engine.ts:1013). Reproduce the 2-panel layout with one item; make a 1-item grid use a single full panel, or keep the layout and document why. Record the choice in planning/design/DESIGN-DECISIONS.md.
4. Documents status "Created text document.": show it in the status strip/toast instead of under the workspace (needs a small shared hook).
5. Run qaUi/shortcut/automation/uiSecurity tests and typecheck.

## Manager decisions
- No code speculation without a repro; items 4/5 stay unchanged until reproduced.
