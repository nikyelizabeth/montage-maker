## STATE (updated 2026-11-23 by claude-opus)
Last commit: 7184644be FIX-NOTES-panel-review cp3+cp4 (+ report commit after it)
Done: 1, 2, 3, 4, 5 (harness paused), 6 (re-review already queued: queue/2170a02c-UIREVIEW-NOTES-panel-b.md)
Next action: none — task done; re-review 2170a02c runs next.
Failing: none (timelineVisual 16 ms budget failed once under parallel build load, passes alone)
Files in progress (uncommitted): none

# Task

Status: done
Kind: fix
Model: opus
Agents: claude-opus
Id: FIX-NOTES-panel-review
Release: project-notes
Lane: A
Size: medium
Depends: UIREVIEW-NOTES-panel
Owns: src/renderer/ (Notes panel / Notes header button / studio layout reflow for the docked Notes panel only â€” keep bounded), src/shared/commands.ts (notes commands only), src/shared/menuModel.ts (Notes menu item only), src/shared/commandOrganisation.ts (notes tier only), src/shared/headerLayout.ts (Notes button budget only), test/notesPanel.test.tsx, test/ (header-layout / menu tests touched by the Notes item only), planning/app/checks/ (notes checks only), planning/app/shots/ (notes shots only), planning/reports/FIX-NOTES-panel-review.md
Must-not-touch: stable checkout/data; runner/release scripts; docs/automation/exposed-commands.json (commands stay held); weakening security/encryption/protected-media/parity tests; native/; other studios' layouts beyond making room for the docked panel; planning/reports/fidelity/SIGNOFF.md
Tests: npm run typecheck; node --import ./test/ts-hooks.mjs --test test/notesPanel.test.tsx; AGENT-PROMPT rule 8 UI gate; full npm test + npm run build before the last commit (CSS change)

# Goal
Fix the medium differences from planning/reports/UIREVIEW-NOTES-panel.md (boards ProjectNotes.png, ProjectNotes-light.png, ProjectNotes-video.png, ProjectNotes-ultrawide.png).

## Checkpoints
1. **Notes button at every size (#1, #3, #4).** Budget the Notes button in `studioBarLayout` (src/shared/headerLayout.ts) so it shows on Video, Music and Music Video bars at 1366Ã—768 and up (drop the `width >= 1440` gate in Header.tsx:343); place it in the right cluster before Help/Export as on the boards; give `notes.togglePanel` Primary tier in commandOrganisation.ts. Style: accent emphasis per board using existing Button kinds/tokens (no raw colours). Done when: header-layout test asserts the Notes button fits at 1366, 1440, 1920 for all three studios with no other Primary item pushed to overflow; notesPanel tests pass.
2. **Menu entry (#2).** Add Notes (`notes.togglePanel`, checked state) to the menu row (View or Tools â€” pick one, record decision) via src/shared/menuModel.ts; fix the Header.tsx comment. Done when: `npm run ui:inventory` reports complete and a menu test finds the item.
3. **Docked panel does not cover content (#5, #6).** When docked, the studio content (timeline, Video preview, mixer strip) narrows by the panel width instead of being overlaid; panel top aligns below the studio bar / sub-toolbar as on the boards. Clip thumbnails/waveforms/note previews stay fully visible (AGENT-PROMPT rule 11). Done when: a component test asserts the studio main area gets the reduced width / right inset while Notes is docked, and none when closed or undocked.
4. **Ultrawide (#17, low, optional).** Panel width scales up on very wide windows (e.g. clamp 380â€“520 px). Done when: unit test on the width helper.
5. **Evidence.** If planning/NO-APP-HARNESS still exists: mockup shots (`npm run mockup:shoot`) + write "harness paused"; otherwise app shots at 1366Ã—768 and 1920Ã—1080 in Mirage and Light (Music + Video), side-by-sides via `npm run fidelity:compose`. Report difference table re-compared against the boards.
6. **Re-review.** Write planning/queue-hold/2170a02c-UIREVIEW-NOTES-panel-fix.md (copy the structure of the UIREVIEW-NOTES-panel task: Kind uireview, Model opus, Depends FIX-NOTES-panel-review, Owns only its report + fidelity review images). Cap: this is the only FIX round; remaining differences after the re-review go to queue-hold for visual polish.

## Manager decisions (already made by the reviewer)
- Lyrics follow / timestamps / Insert current time / Sync to arrangement / NOTES lane / badges / their toggles are NOT in scope (later slices NOTES-lyrics-follow, NOTES-timeline, NOTES-track-v2).
- Hint lines ("Autosave Â· undo", "Esc closes panel", "Paste works") stay omitted (help-text rule 2026-11-08).
- All notes tab stays disabled with its tooltip until NOTES-all-view.
- Commands stay held (category Tools), no default shortcut.

Commit rule: one commit per checkpoint, subject ends with `(<Agent>)`; git add -f for new planning/ files.
