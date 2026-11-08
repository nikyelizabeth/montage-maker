# UX-app-wide-design-standard-d2

Agent: Claude
Result: done

## What / why
Checkpoint 1: raw colour and font-size literals in `src/renderer` moved to `--font`/colour tokens where a token fit; the rest (saved-data colours, canvas drawing, generated pictures, overlay handles) carry a `design-check-allow` marker with a reason. The `design:check` allowlist went from many files to empty. No behaviour change.
Commits: cp1 parts 1-10, `dab51ea7` through `83ce025f` (subjects start "1.6.8 UX-app-wide-design-standard-d2 cp1 part N").

## Checks (real output)
- `npm run design:check`: `design:check: OK (0 allowlisted raw literal lines in 0 files, none above the allowlist)`
- `npm run typecheck`: clean (no output after tsc).
- `npm test`: `tests 2672 / pass 2671 / fail 0 / cancelled 0 / skipped 1`
- `npm run build`: succeeded (electron-vite main, preload, renderer built).
- Harness: `planning/hw.ps1 check planning/app/checks/ux-b3-shell-shots.mjs` ran with `notes: []`. It captured Home, Appearance, menu, About dialog, toast and Command Search in Mirage and Light at 1280x800 and 3840x2160, plus lock screens at 1280x800. The shots are in `planning/app/shots/b3-*-{mirage,light}-*.png`. I viewed `b3-appearance-light-1280x800.png`: Light theme renders correctly and the Command Search overlay is readable.
- Not run separately: export parity. This task did not touch the export or render pipeline, and the full suite passed.

## Deviations / follow-ups
- There are no before screenshots, because the earlier parts did not capture them. This run's shots are the after state.
- `scripts/tmp-allow.mjs` is an obsolete one-line comment file. `git rm` was refused in this unattended mode, so it is still in the tree. Delete it when convenient. It is not referenced anywhere.
- Parent UX-app-wide-design-standard is complete on the design:check ratchet.
