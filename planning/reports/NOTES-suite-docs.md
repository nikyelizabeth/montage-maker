# NOTES-suite-docs — Documents writing chrome (Suite slice 13 attached to Notes)

Agent: claude-opus
Result: done
Commit: see CODEX-LOG line (single commit "NOTES-suite-docs: …")

## Journey status
No journey stage regressed: Documents create/edit/find/replace/recovery/tools paths keep their testids and behaviour; the
new chrome only adds controls. Writing/editing a document or lyrics note without leaving the suite: working.

## What / why
Board: planning/designs/concept/SuiteUI-documents.png (items 71–80, 391–400, 601–620, 831–840 — gaps only, per SuiteUI-NOTES.md).
Touched modules: `components/documents` (DocumentsWorkspace.tsx, new documentChrome.ts + documents.css), `shared/commands.ts`
(2 docs commands), test fixtures (shortcut snapshot, ui inventory).

- Writing mode (#79, #392, #840): `Writing mode` toggle in the Documents bar (aria-pressed; Esc leaves; Ctrl K
  `documents.writingMode`). Hides the document list, create buttons, rename/delete row, protected-project note, inspector and an
  unused find row; editor gets more rows and a calmer line height. Only applies to text/script documents.
- Collapsible inspector (#72, #400): right `Inspector` aside with a stats card (words, characters, lines, reading time) and the
  existing Tools details (outline, lyrics cues, backlinks, tasks, versions, chords). Collapse icon button + `Inspector` reopen
  button; Ctrl K `documents.toggleInspector`. Stays mounted when collapsed so pane toggles keep working; a Ctrl K pane toggle
  (outline/backlinks/…) reopens it.
- Page width (#601, #840): Narrow / Medium / Wide / Full labelled SegmentedControl; remembered (UI preference only, localStorage).
- Metadata separated from content (#74, #610): uppercase muted line "Document · Markdown · Page width medium" (+ scene count for
  scripts) with a rule above the text.
- Active document tab (#73, #78): accent underline + bold + aria-current on the selected tab.
- Find/replace less dominant (#75): compact, slightly muted until focused; hidden in writing mode unless a search is active.
- Stats bar (#608, #835): "N words · N characters · m:ss read · used / max".

Not in this slice (covered elsewhere / recorded in DESIGN-DECISIONS.md): rich lyric rendering with chord colouring, playhead line
highlight, section colours, empty-section card (ProjectNotes lyrics surfaces / NOTES-lyrics-follow); minimap, side-by-side compare,
markdown side-by-side preview, line numbers, rhyme mode, songwriting dashboard — none built, nothing clickable for them.

## Fidelity table (board vs app; from code — harness paused)
| Element | Board | App | Status |
|---|---|---|---|
| Menu row / studio bar | present | unchanged shell | ok (shell owned elsewhere) |
| Document tab bar, active tab clear | pink underline on active | accent underline + bold + aria-current | fixed |
| Metadata line above text | uppercase, rule below | uppercase muted line + rule | fixed |
| Page width in metadata | "PAGE WIDTH MEDIUM" | same + control to change it | fixed |
| Right Inspector with collapse | yes | yes (icon collapse, reopen button) | fixed |
| Backlinks / Outline cards | cards | existing Tools panes inside Inspector | partial — kept existing panes (Flexible) |
| Stats card | "Stats · 86w · 0:42" | stats card + stats line | fixed |
| Writing mode button | yes | yes, Esc leaves | fixed |
| Tempo field in inspector | yes | not added (tempo lives in transport) | MISSING — by decision |
| Chord line colouring / playhead line / empty section card | yes | plain text area | MISSING — ProjectNotes lyrics owns it |
| Left document list | none | kept (hidden in writing mode) | kept — removing a feature is not allowed |

## Usability / accessibility check (AGENT-PROMPT 12)
Keyboard: all new controls are shared Button/IconButton/SegmentedControl (focus ring from ui.css; roving arrows on the segmented
control); summary has a focus-visible ring. Labels: every control has text or a tooltip/aria-label ("Collapse inspector"). Text
>= 12px (`--font-sm`/`--font-md`). Hit targets: shared buttons, summary min-height `--hit-target-min`. Tokens only (`--border`,
`--muted`, `--accent`, `--surface-inspector`/`--panel`) so all themes follow. Transition only under prefers-reduced-motion:
no-preference. No unfinished feature is clickable.

## Tests (real output)
- `npm run typecheck`: ok (tsc --noEmit, no errors).
- `node --import ./test/ts-hooks.mjs --test test/documentsWritingMode.test.tsx`: tests 4, pass 4, fail 0.
- AGENT-PROMPT UI gate + document tests (`test/ui/qaUi.test.ts test/shortcutSnapshot.test.ts test/automation*.test.ts
  test/uiSecurity*.test.ts test/document{Workspace,Timing,GraphVersions,Chord}.test.ts test/documentsWritingMode.test.tsx`):
  144 pass, 0 fail (first run failed only on the shortcut snapshot id set; fixture updated with the 2 new held commands).
- `npm run ui:inventory`: "inventory complete: no missing menu items or shortcuts" (585 commands; also adds the ADR row a
  previous commit had not regenerated).
- `npm run design:check`: FAILED on pre-existing files not touched here (mixerCustomize.tsx raw colour, styles.css raw fontSize).
- Full `npm test`: tests 7669, pass 7656, fail 1 — `test/commands.test.ts` "the command map document lists every command id"
  (`documents.writingMode missing from the command map`). Fixed by adding the row to docs/spec/2026-11-03-ui-command-map.md;
  re-run `test/commands.test.ts`: 29 pass, 0 fail.
- `npm run build`: ok (electron-vite, main/preload/renderer built).
- `npm run docs:map:check`: stale → `npm run docs:map` regenerated docs/MAP.md (3302 files).
- In-app checks: harness paused (planning/NO-APP-HARNESS) — no app screenshots; reviewers judge from code/tests/board.

## Follow-ups
- UIREVIEW for this slice already exists in queue-hold (2170a08c-UIREVIEW-NOTES-suite-docs-b.md); manager places it.
- Help page note for Writing mode / Inspector / page width: docs/help was not in Owns for this slice (no in-app ? link added);
  leave to NOTES-help.
- Dirty paths found on entry (not committed, not mine): many planning/, test/ui/baselines, docs/HEALTH.md,
  src/renderer/src/components/nodecomp/nodeEdit.ts, docs/journeys/results/*.
