## STATE (updated 2026-11-13 by Claude)
Last commit: see git log (SEC-import-remove-original-ui-check)
Done: cp1 (7-theme harness check, all pass), cp2 (help screenshots); cp3 optional, skipped
Next action: none, task done
Failing: none
Files in progress (uncommitted): none

# Task
Status: done
Model: sonnet
Id: SEC-import-remove-original-ui-check
Release: 1.6.11
Lane: A
Size: small
Depends: SEC-import-remove-original-limitations
Owns: Library ImportDialog (src/renderer/src/components/LibraryView.tsx ImportDialog only), docs/help/library/import-and-remove-original.md, planning/app/checks (new check), reports
Must-not-touch: encryption formats, src/main/library/copy.ts removal logic

Goal: finish checkpoint 2 of the parent: real harness UI check of the Originals box in the Import dialog in every theme (Mirage, Studio, Hardware, Light, Gray, Pink, High contrast), with screenshots into the help page.

Checkpoints
1. Harness check opens Library > Import (copy), ticks the option, screenshots in all themes (isolated MM_DATA, fixtures copied to a temp folder). Done when: readable warning, no clipped controls, in every theme; screenshots under planning/app/shots.
2. Copy shots into docs/help/library/images via `npm run help:shot` and reference them; remove the "not yet captured" line. Done when: page shows real screenshots.
3. Optional in-app proof with a temp file: import with trash and with delete, original gone, failed case keeps it.

Manager decisions (already made)
- Option off by default; applies to copies only; trash or delete is the user's choice; warning text and BitLocker advice as in the parent.
- Duplicates skipped by the import are never removed.
