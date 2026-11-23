# VAR-UI-manager (1.8.4) — report

Agent: Claude
Result: done (UIREVIEW queued: planning/queue/2100a111-UIREVIEW-VAR-UI-manager.md)

## What and why
UI for the VAR-core linked variations: create / switch / duplicate / delete, inheritance badges with "Reset to master", and the conflict view (master vs mine). The preview uses the same `resolveVariation` as export (`previewProject` in `PreviewPlayer`), never a second player path. Every change is ONE `store.edit` step (undoable). Nothing deletes media or writes outside the sealed project save path; delete removes only the overlay.

## Touched modules
- New: `src/renderer/src/store/variations.ts` (ops glue + dialog state), `components/VariationsDialog.tsx` + `.css`, `components/VariationsHost.tsx` (command bindings, studio-bar `VariationSwitcher`, inspector `VariationClipSection`), `test/variationsUi.test.ts`, `planning/app/checks/var-ui-manager.mjs`.
- Edited (one or two lines each): `shared/commands.ts` (7 `variation.*` defs), `shared/menuModel.ts` (File › Variations), `shared/commandOrganisation.ts` (owner rule + tiers), `shared/automation/commandMeta.ts` (`^variation\.` held: not exposed to automation, `exposed-commands.json` untouched), `App.tsx` (mount host), `PreviewPlayer.tsx` (resolver), `HeaderStudioBars.tsx` (switcher, shown only when variations exist), `ClipInspector.tsx` (section, hidden when no variation is active).
- Docs/fixtures regenerated: `docs/spec/2026-11-03-ui-command-map.md`, `test/fixtures/shortcut-snapshot.json`, `test/fixtures/ui-feature-inventory.json`, `planning/reports/UI-FEATURE-INVENTORY.md` (also picks up podcast.open / takeStack rows that were never regenerated), `docs/MAP.md`.

## Commands (registered once, Ctrl K finds them)
variation.manage, .create, .duplicate, .switch (Next variation: master → variations → master), .delete (confirmation), .resolveConflict, .resetClip. `exportAll` not added (VAR-export-recipes has not landed; deferred to that task).

## Tests (real output)
- `npm run typecheck`: clean.
- `test/variationsUi.test.ts`: 6/6 pass (create+requires stamp+master untouched, resolver preview, override length, reset + undo, conflict raise/resolve/undo, duplicate/delete leave master identical and drop the `requires` stamp, switching is not an undo step, 7 commands).
- AGENT-PROMPT step 8 set (qaUi, shortcutSnapshot, automation*, uiSecurity*): first run failed twice and was fixed: automation allow-list (new commands held via commandMeta), shortcut snapshot (7 rows added). Final run of snapshot/reachability/commands/uxLabels/variationsUi: 50/50 pass.
- Full `npm test`: first run 7163 tests, 7150 pass, 1 fail (`uxLabelsShortlabel`: `variation.switch` shortLabel equalled its label); fixed to "Next"; that file re-run passes. Second full `npm test` after the fix: tests 7163, pass 7151, fail 0, skipped 12.
- `npm run build`: OK. `npm run lint:boundaries`: no new violations. `npm run docs:map` regenerated (check was stale).
- Harness `planning/hw.ps1 check planning/app/checks/var-ui-manager.mjs 1366x768 all`: all 14 checks PASS, 14 shots. Covered: no switcher before a variation; Ctrl K "New variation" → create → switcher in bar showing "Vertical"; inspector section "Inherited from master" → set length 1.5 → preview (resolver) 1.5 s while master stays 3 s → "Overridden here"; Next variation shows master; manager opens from Ctrl K; no conflicts when master unchanged; the "Rebuild" notice is identical before and after (pre-existing, not caused by variations); delete confirmation, master untouched after delete; switcher fits the 1366 bar.

## Shots (7 themes)
`planning/app/shots/var-bar-<mirage|studio|hardware|light|gray|pink|hc>-1366x768.png` (switcher in the studio bar, inspector section) and `var-manager-<theme>-1366x768.png` (manager). I read mirage and light (manager) and hc (bar): readable, switcher fits, no clipping. I did NOT read the other four theme shots one by one.

## Self-check (no mockup board: board-less by manager decision)
| element | expectation | app | status |
|---|---|---|---|
| Switcher | in studio bar, one control, not a page selector | after name/undo, only when variations exist; fits 1366 | ok |
| Manager rows | list master + variations, current marked | rows are plain (ListRow) with "Showing" badge | ok, rows look flat (low) |
| Default name | not duplicate | name defaults to kind label so the kind badge repeats it ("Vertical 9:16" twice) | open (low) |
| Conflict view | master vs mine, Keep mine / Take master | built and unit-tested; NOT in a harness shot | MISSING shot (UIREVIEW asked to take one) |
| Inspector | inherited/overridden/left out, Reset to master | verified in harness | ok |
| Other inspector sections while a variation is shown | honest | note says they change the master | known limit |
| Help text | behind "?" | InfoTip in dialog title | ok |

## Deviations / limits
- Variations cover the main arrangement only (VAR-core v1); other sequences refuse with a reason.
- The only editable own change is clip length (plus leave out / reset); the rest of the inspector edits the master.
- Lock mid-resolve: each resolution is a single pure op + single `store.edit`; there is no multi-step state to leave half applied. Not separately harness-tested.
- No targeted `qa:ui` pages and no baseline refresh were run (no existing page changes unless a project has variations).
- The working tree held many unrelated modified planning files before this task; they are not part of this commit.

## Follow-ups
- UIREVIEW-VAR-UI-manager queued (`2100a111`). Conflict-view shot to be taken there or in its fix round.
