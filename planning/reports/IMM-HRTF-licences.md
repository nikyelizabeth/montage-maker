# IMM-HRTF-licences
Agent: Claude
Result: partial

## What
Chose the HRTF source for headphone monitoring: an owned synthesised spherical-head model, with an `HrtfProvider` adapter slot for a licensed dataset later. Written to `docs/spec/binaural-hrtf.md`, with rows in `docs/DEPENDENCIES.md` and one row in `planning/roadmap/DEFERRED-FEATURES.md`.

## Not done (honest gap)
Checkpoint 1 asks for every row to cite official text with a date. This session had no web access, so the candidate licence terms are from recollection and marked "needs verification" / "needs owner/legal" with the page to read. No row claims a verified licence. The decision (own model) does not depend on them, so binaural DSP is unblocked.

## Tests
None run; docs-only change. `docs:map:check` not run: the docs map was not checked for the new spec file.

## Follow-up
Anyone with web access reads the cited pages and dates the table before any dataset is adopted. That is only needed if a dataset is wanted; not blocking 1.8.8.

## Files
docs/spec/binaural-hrtf.md (new), docs/DEPENDENCIES.md, planning/roadmap/DEFERRED-FEATURES.md, this report.
