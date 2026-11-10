## STATE (updated 2026-11-10T09:40Z by claude-opus)
Last commit: (this commit) 1.6.9 FIX-tile-badge-overlap
Done: cp1 (.tile-br row), cp2 (8 video baselines Read + table), cp3 (qa:ui focus-ring check pass, badges on bottom edge), cp4 (review 3462h1d queued, report, log)
Next action: none; review 3462h1d runs next.
Failing: none (qa:ui known run-state rows music-mirage/gray/pink, jobs-studio only)
Files in progress (uncommitted): none of this task (pre-existing dirty planning/shots/baselines left alone)

# Task

Status: done
Model: opus
Agents: claude-opus
Id: FIX-tile-badge-overlap
Release: 1.6.9
Lane: A
Size: small
Depends: UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now
Owns: src/renderer/src/styles.css (media-tile overlay layout: .panel-chips, .dur-badge, .status-badges, .index), the media-tile component that renders those badges (find it with Grep for `panel-chips` in src/renderer/src), test/ui/baselines rows touched (video-*), planning/reports/FIX-tile-badge-overlap.md, planning/queue (review file only)
Must-not-touch: token values (--on-scrim, --scrim, --meter-off: task 3462h1c), native/, src/main/, export code, planning/reports/fidelity/SIGNOFF.md

# Goal
Layout fix for the media-tile badge overlap found in planning/reports/UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md (rated **medium**). `.panel-chips` ("shared"/P1/P2 chips, styles.css ~l.1739) and `.dur-badge` (length "2.0s", ~l.1311) are both `position:absolute; bottom:6px; right:6px`. In the 6 dark themes the "shared" chip is overstruck/garbled on every tile, and in every theme the length badge cannot be read under the chip.

## Platform fit
Reuses: existing chip-mini / badge styles and spacing tokens. Registers: nothing. Specialised: Video media grid tile. Tests: qa:ui video rows. New shared pattern: no.

## Checkpoints
1. Put the length badge and the panel chips in one bottom-right row (flex, `gap: var(--space-1)`; the length badge stays rightmost), or lift `.panel-chips` above the length badge. Choose the one that keeps both readable at the Compact tile size too. No overlap at Compact / Comfortable / Large tile sizes, and the hover â‹¯/âœ• buttons and status badges are not covered.
   Done when: `npm run typecheck` is clean; in a 1366x768@100 shot every tile shows "shared" and "2.0s" side by side, both readable.
2. Re-shoot `npm run qa:ui -- --matrix=nightly --only=1366x768@100`. Read video-{mirage,studio,hardware,light,gray,pink,hc,hc-light} and compare each with the previous baseline (Read both images). Difference table in the report (element | before | after | fixed). Update only the video-* rows, then `node planning/app/restore-baselines.mjs`.
   Done when: all 8 shots are Read and the table is written.
3. Keyboard: Tab to a tile; the focus ring is still fully visible and the badges do not cover it (1 harness check or a shot).
4. Queue the review `planning/queue/3462h1d-UIREVIEW-FIX-UIREVIEW-FIX-UIREVIEW-QA-all-themes-sweep-now.md` (template planning/templates/UIREVIEW-TEMPLATE.md, Opus), covering this task and 3462h1c. Report, STATE, CODEX-LOG line, commit (`(claude-opus)`).

## Manager decisions
- (reviewer decision) This is layout work, kept separate from the token fixes (manager decision of 3462h1a). One row for all bottom-right badges is preferred over stacking (less covering of the picture).
- Ink and scrim tokens stay unchanged.
