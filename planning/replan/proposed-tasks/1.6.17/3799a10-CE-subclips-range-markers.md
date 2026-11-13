# Task

Status: proposed
Model: sonnet
Id: CE-subclips-ranges
Release: 1.6.17
Lane: A
Size: medium
Depends: CE-monitors
Owns: src/shared/montage (markers.ts, subclip.ts new), src/shared/oplayer/defs.ts, src/renderer/src/components (MarkersPanel.tsx, library panel), src/main (chapter export only), test/, docs/help
Must-not-touch: native/
Tests: npm run typecheck; test/markers.test.ts; test/subclip.test.ts (new); export chapter test; full npm test + build before last commit
Patent: none known
Common: COMMON.md

## Goal
Subclips: a named in/out range of a library item shown in the library as a child item (non-destructive, references the same source; works with protected media). Range markers: markers already carry `end`; add range creation from I/O marks, range display on the ruler, and export of range markers as chapters usable on YouTube (description text lines `0:00 Title`, first at 0:00, at least three, 10 s minimum rule documented) next to the existing MP4/MKV chapters.

## Checkpoints
1. Audit markers.ts / MarkersPanel / chapter export: what exists (point + range fields, chapters, CSV/text). Done when gaps are listed.
2. Subclip record + ops (`subclip.create/rename/remove`), drag subclip to timeline uses its marks, library shows it with a badge. Done when tests cover save/reopen, missing source, relink, protected source.
3. Range marker UI from I/O, YouTube chapter text export (copy + file), help. Done when screenshots inspected.
