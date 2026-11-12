## STATE (updated 2026-11-12 by claude-opus)
Last commit: (this commit) 1.6.11 ux: FIX-UX-clip-alternates-badge-review
Done: cp1, cp2, cp3, cp4 (review 3554ec1b already queued)
Next action: none; task done, re-review 3554ec1b follows.
Failing: npm run docs:map:check (stale hash from untracked files on entry; MAP.md left uncommitted)
Files in progress (uncommitted): docs/MAP.md (regenerated, not mine to commit)

Status: done
Model: opus
Agents: claude-opus
Id: FIX-UX-clip-alternates-badge-review
Release: 1.6.11
Lane: A
Size: small
Depends: UIREVIEW-UX-clip-alternates-b
Owns: src/renderer/src/components/TimelineView.tsx, src/shared/commands.ts, src/renderer/src/store/clipEdits.ts, test/clipAlternates.test.ts, docs/help/video/clip-alternates.md, planning/reports/, planning/app/checks/ux-clip-alternates-badge.mjs
Must-not-touch: native/

## Goal
Fix the differences listed in planning/reports/UIREVIEW-UX-clip-alternates-b.md.

## Checkpoints
1. (high) Stacked edge and `[nâ–¤]` mark must be visible on rows that draw thumbnails: draw them after `drawTimelineRowThumbs` (TimelineView.tsx ~4051-4052) or with a backing chip so they are readable over frames; the mark must not depend on the label being drawn. Done when: `npm run build`, rerun `planning/app/checks/ux-clip-alternates-badge.mjs` (7/7), Read the mirage + light + hc shots and the mark/edge are visible in the filmstrip rows.
2. (medium) Edge readability: wider edges (at least 3 px, full alpha with a 1 px contrast outline), not hidden by the selected clip's trim grip; also show something at rowH 8-14 (edge only, no text). Done when: shots in mirage, light, hc show the edge on a selected and an unselected clip.
3. (medium) Music pieces: register a command (for example `music.altNext`, shortcut Alt+] in Music Studio / Music Video scope, via the shared registry) calling `cycleMusicAlternate` through an undoable edit. Done when: command appears in Ctrl K and a test in test/clipAlternates.test.ts covers one cycle; if the music store has no safe edit path, record the gap in the report instead.
4. Then a new review `3554ec1b-UIREVIEW-UX-clip-alternates-badge-fix.md` (copy planning/templates/UIREVIEW-TEMPLATE.md structure, Depends: this id) must follow. Review-loop cap: leftovers go to queue-hold.

## Manager decisions already made
- Stacked edge stays drawn in TimelineView.tsx (drawTimelineRowBlocks / clip bars) with readableInk; no new shared pattern.
- Quick (non-editable) mode stays as is.
