# FIX-ui-owner-pass-studios

Agent: claude
Result: partial

## Done (src/renderer/src/styles.css, components/documents/DocumentsWorkspace.tsx)
1. Gutter: `.documents-workspace` now has `padding: var(--space-5) var(--space-7)`; Quick `.steps/.quick-body/.quick-nav` use `padding-inline: var(--space-7)` (24px, survives the ~8px window overflow seen in the owner shots).
2. Documents editor: the three aside groups (timing/outline/lyrics, backlinks/tasks/versions, chord track) sit in one collapsed `<details data-testid="documents-tools">` ("Tools: ..."); panels default closed; toggles inside `.documents-tools` get normal text colour with accent border + soft fill when pressed (was dim orange).
3. Quick: the 1500px side-by-side step-2 column is removed, so only the current step shows and the media grid uses the full width; Item length value + unit stay on one row (88px inputs, auto selects).

## Not done / findings
- Status line "Created text document." still renders under the workspace (now padded); no toast API exists in the renderer (`useToast`/`pushToast` not found), so moving it to the status strip needs a small shared hook: follow-up.
- Item 4 (banner): by code, the banner shows only when `arrangement.edited && generatedFrom !== recipeHash(project)` (TimelineView.tsx:901, store/project.ts:167-175). It cannot appear for an unedited arrangement; the owner's project probably carried hand edits. Not reproduced, no code change.
- Item 5 (1-item preview white/black halves): not investigated beyond observation: the shot is a 2-panel layout with one item; white is the panel background, black the empty panel. Needs harness repro and an owner decision on layout for 1 item.
- Harness shots (Mirage/Light, 1366x768, 2560x1440, 5120x1440) NOT taken this session; no visual verification done.

## Tests
- `npm run typecheck`: clean.
- qaUi + shortcutSnapshot + automation + uiSecurity: tests 113, pass 113, fail 0.
- Full `npm test`: tests 7259, pass 7247, fail 0.

Follow-up queued: planning/queue-b/1600t9d-UIREVIEW-ui-owner-pass-studios.md.
