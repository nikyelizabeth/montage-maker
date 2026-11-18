# R12b-track-presets-b — finish track presets (shots, UI review, help index)

Agent: cursor
Result: done

## What / why
Closes the open follow-ups from `planning/reports/R12b-track-presets.md` (lane B feature already shipped): real harness screenshots, one self UI review round with small dialog fixes, help-page image, and the help index line.

- Harness `planning/app/checks/r12b-track-presets.mjs`: strip ⋯ menu shows Save as preset… / Apply preset…; save dialog stores a strip preset; Arrange + Add track › From preset… opens the apply dialog with the saved row; New track from preset adds a track; help image via `npm run help:shot`.
- Dialog polish (Owns: TrackPresetDialog only): empty list uses shared `Notice`; when opened from a strip, **Apply to \<track\>** is the primary action and **New track from preset** is secondary (from Add track, New track stays primary).
- Help: image on `docs/help/music/track-presets.md`; one index link in `docs/help/README.md` next to mix snapshots.

Parent “Not done” items covered here: harness shots, self UI review (+ small fixes), help index. Manager security REVIEW of main IPC / preload / encrypted store stays with REVIEW-1.6.13 (Must-not-touch). No global preset browser (out of Owns).

## Commits
- (this commit) harness + shots + help image/index + dialog polish + report

## Tests (real output)
- `npm run typecheck`: clean.
- `node --import ./test/ts-hooks.mjs --test test/trackPresets.test.ts test/trackPresetStore.test.ts`: tests 15, pass 15, fail 0.
- Harness `planning/hw.ps1 check planning/app/checks/r12b-track-presets.mjs` (after `npm run build`): **15/15 passed** (twice: before and after dialog polish).
- `npm run build`: ok.
- Full `npm test` (once, before this commit): tests 5869, pass 5859, fail 0, cancelled 0, skipped 10.

## Screenshots
- `planning/app/shots/r12b-track-presets-strip-menu-mirage-1366x768.png`
- `planning/app/shots/r12b-track-presets-add-menu-mirage-1366x768.png`
- `planning/app/shots/r12b-track-presets-save-{mirage,light,hc}-1366x768.png`
- `planning/app/shots/r12b-track-presets-apply-{mirage,light,hc}-1366x768.png`
- Help: `docs/help/music/images/track-presets.png`

## UI self-review
No dedicated mockup PNG; compared against shared Dialog / RadioGroup / ListRow / Button patterns and the mixer strip ⋯ menu / Add track menu.

| Item | Result |
|---|---|
| Shared controls | Dialog, TextField, RadioGroup, ListRow, Notice, Button only (no raw colours/controls) |
| Save dialog | Title names the track; Strip only / Whole track radios readable in mirage, light, hc; primary Save preset |
| Apply dialog | List shows `name · Strip\|Track`; from Add track primary is New track from preset; from strip (after fix) Apply to track is primary |
| Strip ⋯ entries | Save as preset… / Apply preset… present and labelled |
| Add track menu | From preset… last item under Bus / Return |
| Empty state | Was raw `<p>`; now Notice tone="neutral" |
| Themes | mirage / light / hc at 1366x768; dialog and menus readable, no clipping of actions |
| Open menu behind dialog | Strip ⋯ panel can stay open while the save dialog is up (DetailsMenu lives in Mixer.tsx, outside Owns). Minor polish → queue-hold if wanted |

## Decisions
- Self-review only (task Size: small; feature dialog already existed from parent). No separate UIREVIEW queued.
- Did not edit Mixer.tsx to dismiss the ⋯ menu when the dialog opens (outside Owns).
- Did not regenerate offline help catalog (outside Owns; README index + page image are enough for this finish-up).

## Follow-ups
- Parent R12b-track-presets “Not done” items for shots / UIREVIEW / help index: **done** by this task.
- Manager security REVIEW of IPC/preload/encrypted store: REVIEW-1.6.13 (already Depends on this Id).
- Optional polish (queue-hold): close strip ⋯ when the preset dialog opens.

Manager: delete — none.
